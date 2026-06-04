import { readFileSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../..');
const WATCHER_PID_FILE = path.join(ROOT, 'logs', 'watcher.pid');
const WATCHER_SCRIPT = path.join(ROOT, 'scripts', 'ensure-scheduler.js');
const POLL_MS = Number(process.env.AGENDA_SENTINEL_POLL_MS || 60_000);
const WATCHER_CHECK_MS = 120_000; // check watcher every 2 min

const dispatchScript = new URL('./dispatch-reminders.js', import.meta.url);
const dispatchScriptPath = dispatchScript.pathname;
let running = false;

// -- Dispatch --
function tick() {
  if (running) {
    console.log(JSON.stringify({ at: new Date().toISOString(), level: 'warn', message: 'Previous dispatch still running, skipping tick' }));
    return;
  }

  running = true;
  const child = spawn(process.execPath, [dispatchScriptPath], {
    stdio: 'inherit',
    env: process.env
  });

  child.on('exit', (code, signal) => {
    running = false;
    console.log(JSON.stringify({
      at: new Date().toISOString(),
      level: code === 0 ? 'info' : 'error',
      message: 'Dispatch tick finished',
      code,
      signal
    }));
  });
}

// -- Mutual supervision: scheduler watches watcher --
function isWatcherAlive() {
  try {
    const pid = Number(readFileSync(WATCHER_PID_FILE, 'utf-8').trim());
    if (!pid) return false;
    process.kill(pid, 0); // throws if not alive
    return true;
  } catch { return false; }
}

function startWatcher() {
  console.log(JSON.stringify({ at: new Date().toISOString(), level: 'warn', message: 'Watcher not alive, starting...' }));
  const child = spawn(process.execPath, [WATCHER_SCRIPT], {
    stdio: 'inherit',
    env: process.env,
    detached: false
  });
  console.log(JSON.stringify({ at: new Date().toISOString(), level: 'info', message: `Watcher started (pid=${child.pid})` }));
}

function checkWatcher() {
  if (!isWatcherAlive()) {
    startWatcher();
  }
}

console.log(JSON.stringify({ at: new Date().toISOString(), level: 'info', message: 'Agenda Sentinel scheduler started', pollMs: POLL_MS }));
tick();
checkWatcher();
setInterval(tick, POLL_MS);
setInterval(checkWatcher, WATCHER_CHECK_MS);
