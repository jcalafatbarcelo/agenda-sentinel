import { parseArgs } from '../shared/cli.js';
import { createApplication } from '../../../interfaces/composition-root.js';
import { listReminders } from '../../../application/use-cases/ListReminders.js';

const args = parseArgs(process.argv.slice(2));
const app = createApplication();
const reminders = await listReminders({
  status: args.status,
  limit: args.limit ? Number(args.limit) : 50
}, app);
console.log(JSON.stringify(reminders, null, 2));
