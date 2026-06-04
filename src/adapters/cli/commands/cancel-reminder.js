import { parseArgs, requireArgs } from '../shared/cli.js';
import { createApplication } from '../../../interfaces/composition-root.js';
import { cancelReminder } from '../../../application/use-cases/CancelReminder.js';

const args = parseArgs(process.argv.slice(2));
requireArgs(args, ['id']);

const app = createApplication();
const reminder = await cancelReminder(args.id, app);
console.log(JSON.stringify(reminder, null, 2));
