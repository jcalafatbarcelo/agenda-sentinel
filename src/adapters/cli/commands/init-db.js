import { DB_PATH } from '../../../infrastructure/persistence/sqlite/SqliteReminderRepository.js';
import { createApplication } from '../../../interfaces/composition-root.js';
import { initReminderStore } from '../../../application/use-cases/InitReminderStore.js';

await initReminderStore(createApplication());
console.log(`Initialized database at ${DB_PATH}`);
