// Turns the lines the text reader found into shots and treatments.
import type { Kind } from '../records/types';
import { findDates, type PaperDate } from './paper-dates';
import { readName } from './vocabulary';

export interface Box { x: number; y: number; width: number; height: number }
export interface Word { text: string; confidence: number; box: Box }
export interface Line { words: Word[] }

export interface FoundItem {
  name: string;
  kind: Kind;
  given?: PaperDate;
  due?: PaperDate;
  /** Where each date is on the paper. */
  givenBox?: Box;
  dueBox?: Box;
  /** Where on the paper the line is. */
  box: Box;
  /** Why the name needs checking, if it does. */
  nameDoubt?: 'unknown-name' | 'faint';
  /** The text reader was unsure about a date. */
  faintDate: boolean;
  /** The paper seems to give a next due date, but it could not be read. */
  dueMissed: boolean;
}

/** A line that may be a record, but was not understood. The user decides. */
export interface SkippedLine { text: string; item: FoundItem }

export interface Reading { items: FoundItem[]; skipped: SkippedLine[] }

// Below this (out of 100) the text reader is guessing.
const SURE = 70;

// Lines with a date that are about something else.
const NOT_A_RECORD = /\b(birth|born|dob|printed|invoice|visit date|since|phone|total)\b/i;

function around(boxes: Box[]): Box {
  const x = Math.min(...boxes.map((b) => b.x));
  const y = Math.min(...boxes.map((b) => b.y));
  return {
    x,
    y,
    width: Math.max(...boxes.map((b) => b.x + b.width)) - x,
    height: Math.max(...boxes.map((b) => b.y + b.height)) - y,
  };
}

/** Leaves out stray marks above or below the line, so its box stays tight. */
function sameRow(words: Word[]) {
  const middle = (w: Word) => w.box.y + w.box.height / 2;
  const sorted = [...words].sort((a, b) => middle(a) - middle(b));
  const typical = sorted[Math.floor(sorted.length / 2)];
  return words.filter((w) => Math.abs(middle(w) - middle(typical)) < typical.box.height &&
    w.box.height < typical.box.height * 2);
}

/** Where the "given" and "next due" columns are, if this line is a table heading. */
function readHeading({ words }: Line) {
  if (words.some((w) => /\d/.test(w.text))) return undefined;
  const due = words.findIndex((w) => /^(next|due|expir\w*|exp|until|renewal)\b/i.test(w.text));
  // The "date" of "Due date" is part of the due heading, not a heading of its own.
  const partOfDue = (i: number) => i === due + 1 && due >= 0 &&
    words[i].box.x - (words[due].box.x + words[due].box.width) < words[i].box.height;
  const given = words.find((w) => /^(given|administered|vaccinated)\b/i.test(w.text)) ??
    words.find((w, i) => /^date\b/i.test(w.text) && !partOfDue(i));
  return due >= 0 && given ? { due: words[due].box.x, given: given.box.x } : undefined;
}

const MONTH_WORD = '(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?';
const NO_YEAR_YET = new RegExp(`(\\b\\d{1,2}(?:st|nd|rd|th)?\\s+${MONTH_WORD}|\\b${MONTH_WORD}\\s+\\d{1,2}(?:st|nd|rd|th)?),?$`, 'i');

/** Joins a date that was split: "2 September" on one line and "2027" on the next. */
function joinSplitDates(lines: Line[]): Line[] {
  const joined: Line[] = [];
  for (const { words } of lines) {
    const last = joined.at(-1);
    const isYear = /^(19|20)\d{2}[.,;]?$/.test(words[0]?.text ?? '');
    if (last && isYear && NO_YEAR_YET.test(last.words.map((w) => w.text).join(' '))) {
      joined[joined.length - 1] = { words: [...last.words, words[0]] };
      if (words.length > 1) joined.push({ words: words.slice(1) });
    } else joined.push({ words });
  }
  return joined;
}

export function parseLines(lines: Line[]): Reading {
  const items: FoundItem[] = [];
  const skipped: SkippedLine[] = [];
  let columns: { due: number; given: number } | undefined;

  for (const line of joinSplitDates(lines)) {
    // Table borders are often read as "|" or "[". Leave them out.
    const words = line.words.filter((w) => /[a-z0-9]/i.test(w.text));
    const text = words.map((w) => w.text).join(' ');
    const dates = findDates(text);
    if (!dates.length) {
      columns = readHeading(line) ?? columns;
      // A known name with numbers, but no date we can read: do not hide it.
      if (!/\d/.test(text) || !readName(text).known) continue;
    }

    // Which words make up each part of the line?
    let position = 0;
    const placed = words.map((word) => {
      const start = position;
      position += word.text.length + 1;
      return { ...word, start, end: start + word.text.length };
    });
    const wordsIn = (from: number, to: number) => placed.filter((w) => w.start < to && w.end > from);

    const cleanName = (part: string) => part
      .replace(/(?<!-)\b(given|date|on)\b\s*:?/gi, '')
      .replace(/^[^a-z]+|[^a-z0-9)]+$/gi, '');
    let nameStart = 0;
    let nameEnd = dates[0]?.start ?? text.search(/\d/);
    let printed = cleanName(text.slice(0, nameEnd));
    if (dates.length && printed.length < 3) { // the date comes first: "14 Nov 2026 - Rabies, due 14 Nov 2029"
      nameStart = dates[0].end;
      const after = text.slice(nameStart, dates[1]?.start).split(/\b(?:next|due|expir\w*|until)\b/i)[0];
      nameEnd = nameStart + after.length;
      printed = cleanName(after);
    }
    if (NOT_A_RECORD.test(printed)) continue;
    const { name, kind, known } = readName(printed);
    const understood = dates.length > 0 && printed.length >= 3 && (known || columns !== undefined);

    let [given, due] = dates as (PaperDate | undefined)[];
    // Use the table heading when the columns are the other way round,
    // or when the only date sits under "next due".
    if (columns) {
      const x = (date: PaperDate) => wordsIn(date.start, date.end)[0].box.x;
      const isDue = (date: PaperDate) =>
        Math.abs(x(date) - columns!.due) < Math.abs(x(date) - columns!.given);
      if (given && due && columns.due < columns.given) [given, due] = [due, given];
      else if (given && !due && isDue(given)) [given, due] = [undefined, given];
    } else if (given && !due && /\bdue\b/i.test(text.slice(0, given.start))) {
      [given, due] = [undefined, given];
    }

    // Words such as "next due", or numbers in the due column, with no date found there.
    const rest = placed.filter((w) => w.start >= (given?.end ?? nameEnd));
    const dueMissed = !due && (/\b(due|expir\w*|until|next)\b/i.test(rest.map((w) => w.text).join(' ')) ||
      rest.some((w) => columns && /\d/.test(w.text) &&
        Math.abs(w.box.x - columns.due) < Math.abs(w.box.x - columns.given)));

    const doubtful = (from: number, to: number) => wordsIn(from, to).some((w) => w.confidence < SURE);
    const boxOf = (date?: PaperDate) =>
      date && around(sameRow(wordsIn(date.start, date.end)).map((w) => w.box));
    const item: FoundItem = {
      givenBox: boxOf(given),
      dueBox: boxOf(due),
      name,
      kind,
      given,
      due,
      box: around(sameRow(words).map((w) => w.box)),
      nameDoubt: !known ? 'unknown-name' : doubtful(nameStart, nameEnd) ? 'faint' : undefined,
      faintDate: dates.some((d) => doubtful(d.start, d.end)),
      dueMissed,
    };
    if (understood) items.push(item);
    else skipped.push({ text, item });
  }
  return { items, skipped };
}
