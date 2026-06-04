import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { openDb } from '../src/infrastructure/persistence/sqlite/db.js';

function freshStoreDir() {
  return mkdtempSync(path.join(tmpdir(), 'agenda-sentinel-worker-test-'));
}

test('dispatch worker sends due reminders in log mode and marks them as sent', () => {
  const dir = freshStoreDir();
  const dbPath = path.join(dir, 'reminders.db');
  const logPath = path.join(dir, 'delivery.log');
  const env = {
    ...process.env,
    AGENDA_SENTINEL_DB_PATH: dbPath,
    AGENDA_SENTINEL_DELIVERY_LOG: logPath,
    AGENDA_SENTINEL_DELIVERY_MODE: 'log'
  };

  execFileSync('node', ['src/commands/init-db.js'], {
    cwd: process.cwd(),
    env,
    encoding: 'utf8'
  });

  execFileSync('node', [
    'src/commands/create-reminder.js',
    '--title', 'Worker test',
    '--message-text', 'Worker delivery test',
    '--remind-at', '2020-04-22T09:00:00Z',
    '--user-chat-id', 'telegram:123',
    '--account-id', 'kali'
  ], {
    cwd: process.cwd(),
    env,
    encoding: 'utf8'
  });

  const output = execFileSync('node', ['src/worker/dispatch-reminders.js'], {
    cwd: process.cwd(),
    env: {
      ...env,
      TZ: 'UTC'
    },
    encoding: 'utf8'
  });

  assert.match(output, /"status": "sent"/);
  assert.equal(existsSync(logPath), true);

  const log = readFileSync(logPath, 'utf8');
  assert.match(log, /Worker delivery test/);

  const sentList = execFileSync('node', ['src/commands/list-reminders.js', '--status', 'sent'], {
    cwd: process.cwd(),
    env,
    encoding: 'utf8'
  });
  assert.match(sentList, /Worker test/);

  rmSync(dir, { recursive: true, force: true });
});

test('dispatch worker requeues stale sending reminders before delivering them', async () => {
  const dir = freshStoreDir();
  const dbPath = path.join(dir, 'reminders.db');
  const logPath = path.join(dir, 'delivery.log');
  const env = {
    ...process.env,
    AGENDA_SENTINEL_DB_PATH: dbPath,
    AGENDA_SENTINEL_DELIVERY_LOG: logPath,
    AGENDA_SENTINEL_DELIVERY_MODE: 'log',
    AGENDA_SENTINEL_STALE_SENDING_SECONDS: '300'
  };

  execFileSync('node', ['src/commands/init-db.js'], {
    cwd: process.cwd(),
    env,
    encoding: 'utf8'
  });

  const created = JSON.parse(execFileSync('node', [
    'src/commands/create-reminder.js',
    '--title', 'Stale sending',
    '--message-text', 'Recover me',
    '--remind-at', '2020-04-22T09:00:00Z',
    '--user-chat-id', 'telegram:123',
    '--account-id', 'kali'
  ], {
    cwd: process.cwd(),
    env,
    encoding: 'utf8'
  }));

  execFileSync('node', ['src/commands/update-reminder.js', '--id', created.id, '--status', 'sending'], {
    cwd: process.cwd(),
    env,
    encoding: 'utf8'
  });

  const db = openDb(dbPath);
  await db.run("UPDATE reminders SET updated_at = ? WHERE id = ?;", ['2020-04-22T08:00:00Z', created.id]);

  const output = execFileSync('node', ['src/worker/dispatch-reminders.js'], {
    cwd: process.cwd(),
    env,
    encoding: 'utf8'
  });

  assert.match(output, /"status": "sent"/);

  const sentList = execFileSync('node', ['src/commands/list-reminders.js', '--status', 'sent'], {
    cwd: process.cwd(),
    env,
    encoding: 'utf8'
  });
  assert.match(sentList, /Stale sending/);

  rmSync(dir, { recursive: true, force: true });
});
