/** Local calendar dates as YYYY-MM-DD. Avoids UTC shifts from date-only ISO strings. */

export function formatKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function todayKey(now: Date = new Date()): string {
  return formatKey(now);
}

export function parseKey(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y || 1970, (m || 1) - 1, d || 1);
}

export function shiftDate(iso: string, days: number): string {
  const date = parseKey(iso);
  date.setDate(date.getDate() + days);
  return formatKey(date);
}

export function createdOn(iso: string | undefined): string {
  if (!iso) return '1970-01-01';
  return iso.slice(0, 10);
}
