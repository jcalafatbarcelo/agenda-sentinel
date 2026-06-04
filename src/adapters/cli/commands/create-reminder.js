import { parseArgs, requireArgs } from '../shared/cli.js';
import { createApplication } from '../../../interfaces/composition-root.js';
import { createReminder } from '../../../application/use-cases/CreateReminder.js';

const args = parseArgs(process.argv.slice(2));
requireArgs(args, ['title', 'message-text', 'remind-at', 'user-chat-id']);
const app = createApplication();
const reminder = await createReminder({
  calendarEventId: args['calendar-event-id'],
  userChatId: args['user-chat-id'],
  channel: args.channel || 'telegram',
  accountId: args['account-id'] || null,
  title: args.title,
  messageText: args['message-text'],
  eventStartAt: args['event-start-at'] || null,
  remindAt: args['remind-at'],
  maxRetries: args['max-retries'] ? Number(args['max-retries']) : 3
}, app);

console.log(JSON.stringify(reminder, null, 2));
