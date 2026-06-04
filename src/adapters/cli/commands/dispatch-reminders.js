import { createApplication } from '../../../interfaces/composition-root.js';
import { dispatchDueReminders } from '../../../application/use-cases/DispatchDueReminders.js';

const app = createApplication();
const results = await dispatchDueReminders({
  batchSize: process.env.AGENDA_SENTINEL_BATCH_SIZE ? Number(process.env.AGENDA_SENTINEL_BATCH_SIZE) : 20
}, app);

if (!results.length) {
  console.log('No due reminders');
  process.exit(0);
}

console.log(JSON.stringify(results, null, 2));
