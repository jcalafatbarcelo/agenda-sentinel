import { assertIsoDateTime } from './shared.js';

export async function createReminder(input, { reminderRepository }) {
  assertIsoDateTime(input.remindAt, '--remind-at');
  if (input.eventStartAt) {
    assertIsoDateTime(input.eventStartAt, '--event-start-at');
  }

  await reminderRepository.initDb();
  return reminderRepository.createReminder(input);
}
