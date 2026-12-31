// Finds dates written on a paper. Vets write them in many ways.
import { makeDate, MONTHS } from '../records/dates';

export interface PaperDate {
  /** The numbers as written, even if there is no such day. */
  year: number;
  month: number;
  day: number;
  /** The date in the app's form, or "" if there is no such day. */
  iso: string;
  /** Why the user must check this date, if they must. */
  problem?: 'unclear' | 'impossible' | 'short-year';
  /** For an unclear date, both possible readings. */
  choices?: string[];
  start: number; // position in the line of text
  end: number;
}

const MONTH = '(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?';

// Each pattern comes with a way to turn its match into [year, month, day].
type Parts = { year: string; month: number; day: number; other?: [number, number] };
const PATTERNS: [RegExp, (m: RegExpExecArray) => Parts][] = [
  // 2026-03-09
  [/\b(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})\b/g,
    (m) => ({ year: m[1], month: +m[2], day: +m[3] })],
  // Mar 9, 2026
  [new RegExp(`\\b${MONTH}\\s*(\\d{1,2})(?!\\d)(?:st|nd|rd|th)?[\\s,.]+(\\d{4}|\\d{2})\\b`, 'gi'),
    (m) => ({ year: m[3], month: monthNumber(m[1]), day: +m[2] })],
  // 9 March 2026
  [new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?[\\s-]*${MONTH}[\\s,-]*(\\d{4}|\\d{2})\\b`, 'gi'),
    (m) => ({ year: m[3], month: monthNumber(m[2]), day: +m[1] })],
  // 03/09/2026 (month first) or 09.03.2026 (dots: day first)
  [/\b(\d{1,2})([/.-])(\d{1,2})\2(\d{4}|\d{2})\b/g, (m) => {
    const [a, b] = [+m[1], +m[3]];
    const dayFirst = a > 12 || (m[2] === '.' && b <= 12);
    const [month, day] = dayFirst ? [b, a] : [a, b];
    const unclear = a <= 12 && b <= 12 && a !== b;
    return { year: m[4], month, day, other: unclear ? [day, month] : undefined };
  }],
];

const monthNumber = (word: string) =>
  MONTHS.findIndex((m) => m.toLowerCase().startsWith(word.slice(0, 3).toLowerCase())) + 1;

function read(match: RegExpExecArray, parts: Parts): PaperDate {
  const year = parts.year.length === 2 ? 2000 + Number(parts.year) : Number(parts.year);
  const iso = makeDate(year, parts.month, parts.day);
  const date: PaperDate = { year, month: parts.month, day: parts.day, iso, start: match.index, end: match.index + match[0].length };
  if (!iso) date.problem = 'impossible';
  else if (parts.other) {
    date.problem = 'unclear';
    date.choices = [iso, makeDate(year, ...parts.other)];
  } else if (parts.year.length === 2) date.problem = 'short-year';
  return date;
}

/** All the dates in one line, left to right. */
export function findDates(line: string): PaperDate[] {
  const found: PaperDate[] = [];
  for (const [pattern, toParts] of PATTERNS) {
    for (const match of line.matchAll(pattern)) {
      const date = read(match as RegExpExecArray, toParts(match as RegExpExecArray));
      if (!found.some((d) => date.start < d.end && d.start < date.end)) found.push(date);
    }
  }
  return found.sort((a, b) => a.start - b.start);
}
