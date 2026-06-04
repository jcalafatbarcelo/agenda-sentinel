export function nowIso() {
  return new Date().toISOString();
}

export function isIsoDateTime(value) {
  return !Number.isNaN(Date.parse(value));
}

export function toSqlLiteral(value) {
  return `'${String(value).replaceAll("'", "''")}'`;
}
