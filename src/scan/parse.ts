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
}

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
function readHeading(line: Line) {
  const due = line.words.find((w) => /^(next|due)\b/i.test(w.text));
  const given = line.words.find((w) => /^(date|given|administered)\b/i.test(w.text));
  return due && given ? { due: due.box.x, given: given.box.x } : undefined;
}

export function parseLines(lines: Line[]): FoundItem[] {
  const items: FoundItem[] = [];
  let columns: { due: number; given: number } | undefined;

  for (const line of lines) {
    // Table borders are often read as "|" or "[". Leave them out.
    const words = line.words.filter((w) => /[a-z0-9]/i.test(w.text));
    const text = words.map((w) => w.text).join(' ');
    const dates = findDates(text);
    if (!dates.length) {
      columns = readHeading(line) ?? columns;
      continue;
    }

    // Which words make up each part of the line?
    let position = 0;
    const placed = words.map((word) => {
      const start = position;
      position += word.text.length + 1;
      return { ...word, start, end: start + word.text.length };
    });
    const wordsIn = (from: number, to: number) => placed.filter((w) => w.start < to && w.end > from);

    const printed = text.slice(0, dates[0].start)
      .replace(/\b(given|date|on)\b\s*:?/gi, '')
      .replace(/^[^a-z]+|[^a-z0-9)]+$/gi, '');
    if (printed.length < 3 || NOT_A_RECORD.test(printed)) continue;
    const { name, kind, known } = readName(printed);
    if (!known && !columns) continue;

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

    const doubtful = (from: number, to: number) => wordsIn(from, to).some((w) => w.confidence < SURE);
    const boxOf = (date?: PaperDate) =>
      date && around(wordsIn(date.start, date.end).map((w) => w.box));
    items.push({
      givenBox: boxOf(given),
      dueBox: boxOf(due),
      name,
      kind,
      given,
      due,
      box: around(sameRow(words).map((w) => w.box)),
      nameDoubt: !known ? 'unknown-name' : doubtful(0, dates[0].start) ? 'faint' : undefined,
      faintDate: dates.some((d) => doubtful(d.start, d.end)),
    });
  }
  return items;
}
