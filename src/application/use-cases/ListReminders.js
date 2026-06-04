import { parseLimit } from './shared.js';

export async function listReminders(filters, { reminderRepository }) {
  await reminderRepository.initDb();
  return reminderRepository.listReminders({
    status: filters.status,
    limit: parseLimit(filters.limit, 50)
  });
}
