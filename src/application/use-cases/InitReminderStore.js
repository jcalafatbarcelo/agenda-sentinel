export async function initReminderStore({ reminderRepository }) {
  await reminderRepository.initDb();
}
