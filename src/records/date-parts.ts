// A date as the three boxes on screen: day, month and year. This lets the
// app say "there is no 30 February" instead of silently changing it.
import { makeDate } from './dates';

export interface DateParts { day: string; month: string; year: string }

export const emptyParts = (): DateParts => ({ day: '', month: '', year: '' });

export function dateToParts(date: string): DateParts {
  if (!date) return emptyParts();
  const [year, month, day] = date.split('-').map(Number);
  return { day: String(day), month: String(month), year: String(year) };
}

/**
 * "" if all three boxes are empty, the date if they make a real day, and
 * otherwise a marker that every date check refuses.
 */
export function partsToDate({ day, month, year }: DateParts): string {
  if (!day.trim() && !month && !year.trim()) return '';
  const whole = /^\d{1,2}$/.test(day.trim()) && /^\d{4}$/.test(year.trim()) && !!month;
  return (whole && makeDate(Number(year), Number(month), Number(day))) || 'not-a-date';
}
