#!/usr/bin/env node
/**
 * Agenda Sentinel scheduler watcher (NO LLM involved).
 * Checks every 120s if the scheduler process is alive; restarts it if not.
 * Sends a Telegram notification only when it detects and recovers from a crash
 * (with a cooldown to avoid spam).
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PID_FILE = path.join(ROOT, 'logs', 'scheduler.pid');
const WATCHER_PID_FILE = path.join(ROOT, 'logs', 'watcher.pid');
const WATCHER_LOG = path.join(ROOT, 'logs', 'watcher.log');
const SCHEDULER_SCRIPT = path.join(ROOT, 'src', 'worker', 'scheduler.js');
const POLL_MS = 120_000;

// Notification config
const NOTIFY_COOLDOWN_MS = 30 * 60 * 1000; // 30 min between notifications
const NOTIFY_CHAT = process.env.AGENDA_SENTINEL_NOTIFY_CHAT || null; // required for notifications
const NOTIFY_ACCOUNT = process.env.AGENDA_SENTINEL_NOTIFY_ACCOUNT || null;

let lastNotifyAt = 0;
let consecutiveDeaths = 0;
let consecutiveHealthy = 0;
const HEALTHY_THRESHOLD = 5; // ticks before resetting death counter

function log(msg) {
  const line = JSON.stringify({ at: new Date().toISOString(), msg });
  console.log(line);
  try { writeFileSync(WATCHER_LOG, line + '\n', { flag: 'a' }); } catch {}
}

function readPid(file) {
  try {
    const pid = readFileSync(file, 'utf-8').trim();
    return pid ? Number(pid) : null;
  } catch { return null; }
}

function isAlive(pid) {
  if (!pid) return false;
  try { return process.kill(pid, 0); }
  catch { return false; }
}

function sendNotification(text) {
  if (!NOTIFY_CHAT) {
    log(`Notification suppressed (AGENDA_SENTINEL_NOTIFY_CHAT not set): ${text}`);
    return false;
  }
  try {
    const target = NOTIFY_CHAT.startsWith('telegram:')
      ? NOTIFY_CHAT.slice('telegram:'.length)
      : NOTIFY_CHAT;
    const args = ['message', 'send', '--channel', 'telegram', '--target', target, '--message', text];
    if (NOTIFY_ACCOUNT) args.push('--account', NOTIFY_ACCOUNT);
    execFileSync('openclaw', args, { encoding: 'utf8', timeout: 10_000 });
    return true;
  } catch (err) {
    log(`Notification failed: ${err.message}`);
    return false;
  }
}

function maybeNotify(event) {
  const now = Date.now();
  if (now - lastNotifyAt < NOTIFY_COOLDOWN_MS) {
    log(`Suppressing notification (cooldown, last was ${Math.round((now - lastNotifyAt) / 1000)}s ago)`);
    return;
  }
  lastNotifyAt = now;
  const ok = sendNotification(event);
  log(ok ? `Notification sent: ${event}` : `Notification failed: ${event}`);
}

function startScheduler() {
  log('Scheduler not alive. Starting...');
  const child = spawn(process.execPath, [SCHEDULER_SCRIPT], {
    stdio: 'inherit',
    env: process.env,
    detached: false
  });
  const pid = child.pid;
  writeFileSync(PID_FILE, String(pid));
  consecutiveDeaths++;
  log(`Scheduler started (pid=${pid}, deaths=${consecutiveDeaths})`);

  // Notify on first death in a burst (cooldown prevents spam)
  if (consecutiveDeaths === 1) {
    maybeNotify(`⚠️ Agenda Sentinel scheduler se detuvo inesperadamente. Reiniciado automáticamente (pid=${pid}).`);
  } else if (consecutiveDeaths >= 3) {
    // If it keeps dying, escalate with a stronger message (still rate-limited)
    maybeNotify(`🔴 Agenda Sentinel scheduler sigue inestable (reinicio #${consecutiveDeaths}). Revisar logs/scheduler.err.log.`);
  }
}

function saveWatcherPid() {
  writeFileSync(WATCHER_PID_FILE, String(process.pid));
}

function tick() {
  const pid = readPid(PID_FILE);
  if (pid && isAlive(pid)) {
    consecutiveHealthy++;
    if (consecutiveHealthy >= HEALTHY_THRESHOLD && consecutiveDeaths > 0) {
      log(`Scheduler stable after ${consecutiveDeaths} death(s), resetting counter`);
      consecutiveDeaths = 0;
    }
    log(`Scheduler alive (pid=${pid})`);
    return;
  }
  consecutiveHealthy = 0;
  startScheduler();
}

// Write watcher PID on start
saveWatcherPid();
log(`Watcher started (pid=${process.pid}, poll=${POLL_MS}ms${NOTIFY_CHAT ? `, notify_chat=${NOTIFY_CHAT}` : ', notifications disabled'})`);
tick();
setInterval(tick, POLL_MS);
