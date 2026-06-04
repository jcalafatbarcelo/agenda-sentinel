export function assertIsoDateTime(value, fieldName) {
  if (Number.isNaN(Date.parse(value))) {
    throw new Error(`${fieldName} must be a valid ISO datetime`);
  }
}

export function parseLimit(value, fallback) {
  return value ? Number(value) : fallback;
}
