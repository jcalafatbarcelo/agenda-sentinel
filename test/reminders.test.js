import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFile, execFileSync } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

function freshStoreDir() {
  return mkdtempSync(path.join(tmpdir(), 'agenda-sentinel-test-'));
}

function runNode(args, env) {
  return execFileSync('node', args, {
    cwd: process.cwd(),
    env: { ...process.env, ...env },
    encoding: 'utf8'
  });
}

test('create, update and cancel reminder lifecycle', () => {
  const dir = freshStoreDir();
  const dbPath = path.join(dir, 'reminders.db');
  const env = { AGENDA_SENTINEL_DB_PATH: dbPath };

  runNode(['src/commands/init-db.js'], env);

  const created = JSON.parse(runNode([
    'src/commands/create-reminder.js',
    '--calendar-event-id', 'evt-1',
    '--title', 'Test reminder',
    '--message-text', 'Hello reminder',
    '--remind-at', '2026-04-22T09:45:00Z',
    '--event-start-at', '2026-04-22T10:00:00Z',
    '--user-chat-id', 'telegram:123',
    '--account-id', 'kali',
    '--max-retries', '4'
  ], env));

  assert.equal(created.status, 'pending');
  assert.equal(created.calendar_event_id, 'evt-1');
  assert.ok(existsSync(dbPath));

  const updated = JSON.parse(runNode([
    'src/commands/update-reminder.js',
    '--id', created.id,
    '--title', 'Updated title',
    '--remind-at', '2026-04-22T09:50:00Z'
  ], env));

  assert.equal(updated.title, 'Updated title');
  assert.equal(updated.remind_at, '2026-04-22T09:50:00Z');

  const cancelled = JSON.parse(runNode([
    'src/commands/cancel-reminder.js',
    '--id', created.id
  ], env));

  assert.equal(cancelled.status, 'cancelled');
  assert.ok(cancelled.cancelled_at);

  rmSync(dir, { recursive: true, force: true });
});

test('claimDueReminders only claims pending reminders due now or earlier', () => {
  const dir = freshStoreDir();
  const dbPath = path.join(dir, 'reminders.db');
  const env = { AGENDA_SENTINEL_DB_PATH: dbPath };

  runNode(['src/commands/init-db.js'], env);

  const due = JSON.parse(runNode([
    'src/commands/create-reminder.js',
    '--title', 'Due',
    '--message-text', 'Due now',
    '--remind-at', '2020-04-22T09:00:00Z',
    '--user-chat-id', 'telegram:123',
    '--account-id', 'kali'
  ], env));

  runNode([
    'src/commands/create-reminder.js',
    '--title', 'Future',
    '--message-text', 'Future later',
    '--remind-at', '2999-04-22T11:00:00Z',
    '--user-chat-id', 'telegram:123',
    '--account-id', 'kali'
  ], env);

  const dispatchOut = runNode(['src/worker/dispatch-reminders.js'], {
    ...env,
    AGENDA_SENTINEL_DELIVERY_MODE: 'log',
    AGENDA_SENTINEL_DELIVERY_LOG: path.join(dir, 'delivery.log')
  });

  assert.match(dispatchOut, new RegExp(due.id));
  assert.match(dispatchOut, /"status": "sent"/);

  const pending = JSON.parse(runNode([
    'src/commands/list-reminders.js',
    '--status', 'pending',
    '--limit', '10'
  ], env));
  assert.equal(pending.length, 1);
  assert.equal(pending[0].title, 'Future');

  rmSync(dir, { recursive: true, force: true });
});

test('claimDueReminders handles reminders stored with non-Z offsets correctly', () => {
  const dir = freshStoreDir();
  const dbPath = path.join(dir, 'reminders.db');
  const env = { AGENDA_SENTINEL_DB_PATH: dbPath };

  runNode(['src/commands/init-db.js'], env);

  runNode([
    'src/commands/create-reminder.js',
    '--title', 'Offset due',
    '--message-text', 'Timezone-aware due reminder',
    '--remind-at', '2026-04-22T07:45:00+02:00',
    '--user-chat-id', 'telegram:123',
    '--account-id', 'kali'
  ], env);

  const dispatchOut = runNode(['src/worker/dispatch-reminders.js'], {
    ...env,
    AGENDA_SENTINEL_DELIVERY_MODE: 'log',
    AGENDA_SENTINEL_DELIVERY_LOG: path.join(dir, 'delivery.log')
  });

  assert.match(dispatchOut, /"status": "sent"/);

  const sent = JSON.parse(runNode([
    'src/commands/list-reminders.js',
    '--status', 'sent',
    '--limit', '10'
  ], env));
  assert.equal(sent.length, 1);
  assert.equal(sent[0].title, 'Offset due');

  rmSync(dir, { recursive: true, force: true });
});

test('createReminder is idempotent for duplicate dedupe keys', () => {
  const dir = freshStoreDir();
  const dbPath = path.join(dir, 'reminders.db');
  const env = { AGENDA_SENTINEL_DB_PATH: dbPath };

  runNode(['src/commands/init-db.js'], env);

  const args = [
    'src/commands/create-reminder.js',
    '--calendar-event-id', 'evt-dup',
    '--title', 'Duplicate-safe',
    '--message-text', 'Same reminder twice',
    '--remind-at', '2026-04-22T09:45:00Z',
    '--user-chat-id', 'telegram:123',
    '--account-id', 'kali'
  ];

  const first = JSON.parse(runNode(args, env));
  const second = JSON.parse(runNode(args, env));

  assert.equal(second.id, first.id);

  const allReminders = JSON.parse(runNode(['src/commands/list-reminders.js', '--limit', '10'], env));
  assert.equal(allReminders.length, 1);

  rmSync(dir, { recursive: true, force: true });
});

test('updateReminder rebuilds dedupe key when calendar event id changes', () => {
  const dir = freshStoreDir();
  const dbPath = path.join(dir, 'reminders.db');
  const env = { AGENDA_SENTINEL_DB_PATH: dbPath };

  runNode(['src/commands/init-db.js'], env);

  const created = JSON.parse(runNode([
    'src/commands/create-reminder.js',
    '--title', 'Pending event id',
    '--message-text', 'Track update',
    '--remind-at', '2026-04-22T09:45:00Z',
    '--user-chat-id', 'telegram:123',
    '--account-id', 'kali'
  ], env));

  const updated = JSON.parse(runNode([
    'src/commands/update-reminder.js',
    '--id', created.id,
    '--calendar-event-id', 'evt-real',
    '--title', 'Pending event id'
  ], env));

  assert.equal(updated.calendar_event_id, 'evt-real');
  assert.equal(updated.dedupe_key, 'evt-real#2026-04-22T09:45:00Z#telegram#telegram:123#Pending event id');

  rmSync(dir, { recursive: true, force: true });
});

test('parallel createReminder calls do not fail with database locked', async () => {
  const dir = freshStoreDir();
  const dbPath = path.join(dir, 'reminders.db');
  const env = { ...process.env, AGENDA_SENTINEL_DB_PATH: dbPath };

  runNode(['src/commands/init-db.js'], env);

  const tasks = Array.from({ length: 12 }, (_, index) => execFileAsync('node', [
    'src/commands/create-reminder.js',
    '--calendar-event-id', `evt-par-${index}`,
    '--title', `Parallel ${index}`,
    '--message-text', `Parallel reminder ${index}`,
    '--remind-at', `2026-04-22T09:${String(index).padStart(2, '0')}:00Z`,
    '--user-chat-id', 'telegram:123',
    '--account-id', 'kali'
  ], {
    cwd: process.cwd(),
    env,
    encoding: 'utf8'
  }));

  const results = await Promise.all(tasks);
  assert.equal(results.length, 12);

  const reminders = JSON.parse(runNode(['src/commands/list-reminders.js', '--limit', '20'], env));
  assert.equal(reminders.length, 12);

  rmSync(dir, { recursive: true, force: true });
});
