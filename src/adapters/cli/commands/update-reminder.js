import { parseArgs, requireArgs } from '../shared/cli.js';
import { createApplication } from '../../../interfaces/composition-root.js';
import { updateReminder } from '../../../application/use-cases/UpdateReminder.js';

const args = parseArgs(process.argv.slice(2));
requireArgs(args, ['id']);

const patch = {};
if (args.title) patch.title = args.title;
if (args['message-text']) patch.messageText = args['message-text'];
if (args['remind-at']) patch.remindAt = args['remind-at'];
if (args['event-start-at']) patch.eventStartAt = args['event-start-at'];
if (args['calendar-event-id']) patch.calendarEventId = args['calendar-event-id'];
if (args['user-chat-id']) patch.userChatId = args['user-chat-id'];
if (args.channel) patch.channel = args.channel;
if (args['account-id']) patch.accountId = args['account-id'];
if (args.status) patch.status = args.status;
if (args['max-retries']) patch.maxRetries = Number(args['max-retries']);

const app = createApplication();
const reminder = await updateReminder(args.id, patch, app);
console.log(JSON.stringify(reminder, null, 2));
