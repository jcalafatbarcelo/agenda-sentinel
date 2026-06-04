/**
 * Phase 1 port shape for reminder persistence.
 *
 * Concrete adapters are still provided by the current store layer while the
 * application layer is introduced incrementally.
 */
export function createReminderRepositoryPort(operations) {
  return Object.freeze({ ...operations });
}
