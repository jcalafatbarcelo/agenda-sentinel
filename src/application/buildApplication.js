import { createClockPort } from './ports/ClockPort.js';
import { createReminderDeliveryPort } from './ports/ReminderDeliveryPort.js';
import { createReminderRepositoryPort } from './ports/ReminderRepository.js';

export function buildApplication({ reminderRepository, reminderDelivery, clock }) {
  return {
    reminderRepository: createReminderRepositoryPort(reminderRepository),
    reminderDelivery: createReminderDeliveryPort(reminderDelivery),
    clock: createClockPort(clock)
  };
}
