import { buildApplication } from '../application/buildApplication.js';
import { createOpenClawTelegramDelivery } from '../infrastructure/delivery/openclaw/OpenClawTelegramDelivery.js';
import { createSqliteReminderRepository } from '../infrastructure/persistence/sqlite/SqliteReminderRepository.js';
import { createSystemClock } from '../infrastructure/time/SystemClock.js';

export function createApplication() {
  return buildApplication({
    reminderRepository: createSqliteReminderRepository(),
    reminderDelivery: createOpenClawTelegramDelivery(),
    clock: createSystemClock()
  });
}
