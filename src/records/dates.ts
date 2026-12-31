// Dates are text like "2026-03-09" everywhere in the app, so they can be
// compared with < and >. This file is the only place that does date maths.

export const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const two = (n: number) => String(n).padStart(2, '0');

/** Builds "yyyy-mm-dd", or "" if there is no such day (like 30 February). */
export function makeDate(year: number, month: number, day: number): string {
  const date = new Date(Date.UTC(year, month - 1, day));
  const real =
    year >= 1900 && year <= 2200 &&
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  return real ? `${year}-${two(month)}-${two(day)}` : '';
}

export function isRealDate(text: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  return !!match && makeDate(Number(match[1]), Number(match[2]), Number(match[3])) !== '';
}

/** Today where the user is (not in UTC). */
export function todayString(now = new Date()): string {
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

export function addDays(date: string, days: number): string {
  const moved = new Date(`${date}T00:00:00Z`);
  moved.setUTCDate(moved.getUTCDate() + days);
  return moved.toISOString().slice(0, 10);
}

/** "2026-03-09" becomes "09 Mar 2026", the way passports write dates. */
export function showDate(date: string): string {
  if (!isRealDate(date)) return '';
  const [year, month, day] = date.split('-');
  return `${day} ${MONTHS[Number(month) - 1].slice(0, 3)} ${year}`;
}
