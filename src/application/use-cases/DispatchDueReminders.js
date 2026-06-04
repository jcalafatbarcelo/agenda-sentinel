export async function dispatchDueReminders(input, { reminderRepository, reminderDelivery, clock }) {
  await reminderRepository.initDb();

  const due = await reminderRepository.claimDueReminders(
    clock.nowIso(),
    input.batchSize ?? 20
  );

  if (!due.length) {
    return [];
  }

  const results = [];
  for (const reminder of due) {
    try {
      const delivery = await reminderDelivery.deliverReminder(reminder);
      await reminderRepository.markSent(reminder.id);
      results.push({ id: reminder.id, status: 'sent', delivery });
    } catch (error) {
      const retryCount = Number(reminder.retry_count || 0) + 1;
      const maxRetries = Number(reminder.max_retries || 3);
      const updated = await reminderRepository.markFailed(reminder.id, error.message, retryCount, maxRetries);
      results.push({ id: reminder.id, status: updated.status, error: error.message, retryCount });
    }
  }

  return results;
}
