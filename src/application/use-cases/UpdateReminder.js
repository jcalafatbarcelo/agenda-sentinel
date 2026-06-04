import { assertIsoDateTime } from './shared.js';

export async function updateReminder(id, patch, { reminderRepository }) {
  if (patch.remindAt) {
    assertIsoDateTime(patch.remindAt, '--remind-at');
  }
  if (patch.eventStartAt) {
    assertIsoDateTime(patch.eventStartAt, '--event-start-at');
  }

  await reminderRepository.initDb();
  return reminderRepository.updateReminder(id, patch);
}
