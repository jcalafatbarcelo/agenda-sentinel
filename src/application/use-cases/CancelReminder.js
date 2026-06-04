export async function cancelReminder(id, { reminderRepository }) {
  await reminderRepository.initDb();
  return reminderRepository.cancelReminder(id);
}
