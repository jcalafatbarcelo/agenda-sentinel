import crypto from 'node:crypto';
import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { nowIso } from '../../../lib/time.js';
import { openDb } from './db.js';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../../..');
export const DB_PATH = process.env.AGENDA_SENTINEL_DB_PATH || path.join(ROOT, 'data', 'reminders.db');
const SCHEMA_PATH = path.join(ROOT, 'sql', 'schema.sql');
const SQLITE_BUSY_TIMEOUT_MS = Number(process.env.AGENDA_SENTINEL_SQLITE_BUSY_TIMEOUT_MS || 5000);
const DEFAULT_STALE_SENDING_SECONDS = Number(process.env.AGENDA_SENTINEL_STALE_SENDING_SECONDS || 300);
const DEDUPE_FIELDS = ['calendarEventId', 'remindAt', 'channel', 'userChatId', 'title'];

function ensureParentDir() {
  mkdirSync(path.dirname(DB_PATH), { recursive: true });
}

function normalizeReminderRecord(reminder) {
  return {
    calendarEventId: reminder.calendar_event_id,
    remindAt: reminder.remind_at,
    channel: reminder.channel,
    userChatId: reminder.user_chat_id,
    title: reminder.title
  };
}

function shouldRebuildDedupeKey(patch) {
  return DEDUPE_FIELDS.some((field) => Object.hasOwn(patch, field));
}

export function buildDedupeKey({ calendarEventId, remindAt, channel, userChatId, title }) {
  return [calendarEventId || 'manual', remindAt, channel, userChatId, title].join('#');
}

export function createSqliteReminderRepository() {
  ensureParentDir();
  const db = openDb(DB_PATH);

  async function setupPragmas() {
    await db.exec(`PRAGMA busy_timeout = ${SQLITE_BUSY_TIMEOUT_MS};`);
    await db.exec('PRAGMA synchronous=NORMAL;');
    await db.exec('PRAGMA journal_mode=WAL;');
  }

  return {
    async initDb() {
      const schema = readFileSync(SCHEMA_PATH, 'utf8');
      await setupPragmas();
      await db.exec(schema);
    },
    async createReminder(input) {
      await setupPragmas();
      const timestamp = nowIso();
      const id = input.id || crypto.randomUUID();
      const dedupeKey = input.dedupeKey || buildDedupeKey(input);
      await db.run(`
        INSERT INTO reminders (
          id, calendar_event_id, user_chat_id, channel, account_id, title, message_text,
          event_start_at, remind_at, status, retry_count, max_retries, last_error,
          sent_at, cancelled_at, dedupe_key, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 0, ?, NULL, NULL, NULL, ?, ?, ?)
        ON CONFLICT(dedupe_key) DO NOTHING;
      `, [
        id,
        input.calendarEventId || null,
        input.userChatId,
        input.channel,
        input.accountId || null,
        input.title,
        input.messageText,
        input.eventStartAt || null,
        input.remindAt,
        Number(input.maxRetries ?? 3),
        dedupeKey,
        timestamp,
        timestamp
      ]);
      return (await this.getReminderById(id)) ?? this.getReminderByDedupeKey(dedupeKey);
    },
    async updateReminder(id, patch) {
      const existing = await this.getReminderById(id);
      if (!existing) return null;
      const normalizedPatch = { ...patch };
      if (shouldRebuildDedupeKey(normalizedPatch)) {
        normalizedPatch.dedupeKey = buildDedupeKey({ ...normalizeReminderRecord(existing), ...normalizedPatch });
      }

      const fields = { ...normalizedPatch, updatedAt: nowIso() };
      const map = {
        calendarEventId: 'calendar_event_id', userChatId: 'user_chat_id', messageText: 'message_text',
        eventStartAt: 'event_start_at', remindAt: 'remind_at', accountId: 'account_id',
        retryCount: 'retry_count', maxRetries: 'max_retries', lastError: 'last_error',
        sentAt: 'sent_at', cancelledAt: 'cancelled_at', dedupeKey: 'dedupe_key', updatedAt: 'updated_at'
      };
      const keys = Object.keys(fields);
      const setClause = keys.map((k) => `${map[k] || k} = ?`).join(', ');
      const values = keys.map((k) => fields[k]);
      await db.run(`UPDATE reminders SET ${setClause} WHERE id = ?;`, [...values, id]);
      return this.getReminderById(id);
    },
    async cancelReminder(id) {
      return this.updateReminder(id, { status: 'cancelled', cancelledAt: nowIso() });
    },
    async getReminderById(id) {
      return db.get('SELECT * FROM reminders WHERE id = ?;', [id]);
    },
    async getReminderByDedupeKey(dedupeKey) {
      return db.get('SELECT * FROM reminders WHERE dedupe_key = ?;', [dedupeKey]);
    },
    async listReminders({ status, limit = 50 } = {}) {
      if (status) return db.all('SELECT * FROM reminders WHERE status = ? ORDER BY julianday(remind_at) ASC LIMIT ?;', [status, Number(limit)]);
      return db.all('SELECT * FROM reminders ORDER BY julianday(remind_at) ASC LIMIT ?;', [Number(limit)]);
    },
    async requeueStaleSendingReminders(now = nowIso(), staleAfterSeconds = DEFAULT_STALE_SENDING_SECONDS) {
      if (staleAfterSeconds <= 0) return [];
      const staleDays = Number(staleAfterSeconds) / 86400;
      await db.run(`
        UPDATE reminders
        SET status = 'pending', updated_at = ?
        WHERE status = 'sending' AND julianday(updated_at) <= julianday(?) - ?;
      `, [now, now, staleDays]);
      return db.all(`SELECT * FROM reminders WHERE status = 'pending' AND updated_at = ?;`, [now]);
    },
    async claimDueReminders(now = nowIso(), limit = 20) {
      await this.requeueStaleSendingReminders(now);
      const due = await db.all(`
        SELECT id FROM reminders
        WHERE status = 'pending' AND julianday(remind_at) <= julianday(?)
        ORDER BY julianday(remind_at) ASC
        LIMIT ?;
      `, [now, Number(limit)]);
      if (!due.length) return [];
      const ids = due.map((r) => r.id);
      const placeholders = ids.map(() => '?').join(',');
      await db.run(`UPDATE reminders SET status = 'sending', updated_at = ? WHERE id IN (${placeholders});`, [now, ...ids]);
      return db.all(`SELECT * FROM reminders WHERE id IN (${placeholders});`, ids);
    },
    async markSent(id, sentAt = nowIso()) {
      return this.updateReminder(id, { status: 'sent', sentAt, lastError: null });
    },
    async markFailed(id, errorMessage, retryCount, maxRetries) {
      const nextStatus = retryCount >= maxRetries ? 'failed' : 'pending';
      return this.updateReminder(id, { status: nextStatus, retryCount, lastError: errorMessage });
    }
  };
}
