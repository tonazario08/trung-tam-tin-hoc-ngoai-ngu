export function toAttendanceIsoDate(value: string): string | null {
  const parts = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value.trim());
  if (!parts) return null;

  const [, day, month, year] = parts;
  const isoDate = `${year}-${month}-${day}`;
  const parsed = new Date(isoDate);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === isoDate
    ? isoDate
    : null;
}
