import { appendFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../../..');
const LOG_PATH = process.env.AGENDA_SENTINEL_DELIVERY_LOG || path.join(ROOT, 'logs', 'delivery.log');

function logDelivery(entry) {
  mkdirSync(path.dirname(LOG_PATH), { recursive: true });
  appendFileSync(LOG_PATH, `${JSON.stringify(entry)}\n`, 'utf8');
}

function normalizeTelegramTarget(target) {
  if (target.startsWith('telegram:')) return target.slice('telegram:'.length);
  return target;
}

function sendViaOpenClawCli(reminder) {
  const target = normalizeTelegramTarget(reminder.user_chat_id);
  const args = [
    'message',
    'send',
    '--channel',
    reminder.channel || 'telegram',
    '--target',
    target,
    '--message',
    reminder.message_text
  ];

  if (reminder.account_id) {
    args.push('--account', reminder.account_id);
  }

  const raw = execFileSync('openclaw', args, { encoding: 'utf8' }).trim();
  return { ok: true, mode: 'openclaw-cli', raw };
}

export function createOpenClawTelegramDelivery() {
  return {
    async deliverReminder(reminder) {
      const mode = process.env.AGENDA_SENTINEL_DELIVERY_MODE || 'log';

      if (mode === 'log') {
        logDelivery({
          at: new Date().toISOString(),
          mode,
          reminderId: reminder.id,
          channel: reminder.channel,
          accountId: reminder.account_id,
          userChatId: reminder.user_chat_id,
          messageText: reminder.message_text
        });
        return { ok: true, mode };
      }

      if (mode === 'openclaw-cli') {
        const result = sendViaOpenClawCli(reminder);
        logDelivery({
          at: new Date().toISOString(),
          mode,
          reminderId: reminder.id,
          channel: reminder.channel,
          accountId: reminder.account_id,
          userChatId: reminder.user_chat_id,
          messageText: reminder.message_text,
          providerResult: result.raw
        });
        return result;
      }

      throw new Error(`Unsupported delivery mode: ${mode}`);
    }
  };
}
