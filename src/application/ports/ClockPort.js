/**
 * Phase 1 port shape for time access.
 */
export function createClockPort(operations) {
  return Object.freeze({ ...operations });
}
