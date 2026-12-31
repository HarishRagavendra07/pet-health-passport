// The list the user checks after a scan, before anything is saved.
import type { PaperDate } from '../scan/paper-dates';
import type { FoundItem } from '../scan/parse';
import { checkEntry, type EntryFields } from './check';
import { emptyParts, partsToDate, type DateParts } from './date-parts';
import { nameKey } from './names';
import type { Entry, Kind } from './types';

export type Field = 'name' | 'given' | 'due';

/** Something the user must confirm. */
export interface Doubt {
  field: Field;
  reason: string;
  /** Both readings of a date such as 03/04/2025. */
  choices?: string[];
  /** What the button to accept it says, if not "It is right". */
  accept?: string;
}

export interface ReviewItem {
  id: string;
  kind: Kind;
  name: string;
  given: DateParts;
  due: DateParts;
  box: FoundItem['box'];
  givenBox?: FoundItem['box'];
  dueBox?: FoundItem['box'];
  doubts: Doubt[];
  /** The user said to add it although it is already saved. */
  addAgain: boolean;
  removed: boolean;
}

const partsOf = (date?: PaperDate): DateParts =>
  date
    ? { day: String(date.day), month: String(date.month), year: String(date.year) }
    : emptyParts();

function dateDoubt(field: Field, date: PaperDate | undefined, faint: boolean): Doubt[] {
  if (date?.problem === 'unclear') {
    return [{ field, reason: 'The day and month could be either way round.', choices: date.choices }];
  }
  if (date?.problem === 'short-year') {
    return [{ field, reason: 'The paper gives only two digits of the year.' }];
  }
  if (date && !date.problem && faint) return [{ field, reason: 'The print was hard to read.' }];
  return [];
}

export function toReview(found: FoundItem, id: string): ReviewItem {
  const doubts: Doubt[] = [];
  if (found.nameDoubt === 'unknown-name') doubts.push({ field: 'name', reason: 'This name is new to the app.' });
  if (found.nameDoubt === 'faint') doubts.push({ field: 'name', reason: 'The name was hard to read.' });
  doubts.push(...dateDoubt('given', found.given, found.faintDate));
  doubts.push(...dateDoubt('due', found.due, found.faintDate));
  if (found.dueMissed) {
    doubts.push({
      field: 'due',
      reason: 'The paper seems to give a date here, but it could not be read. Tap Change to type it.',
      accept: 'There is no date',
    });
  }
  return {
    id,
    kind: found.kind,
    name: found.name,
    given: partsOf(found.given),
    due: partsOf(found.due),
    box: found.box,
    givenBox: found.givenBox,
    dueBox: found.dueBox,
    doubts,
    addAgain: false,
    removed: false,
  };
}

export const fieldsOf = (item: ReviewItem): EntryFields => ({
  kind: item.kind,
  name: item.name,
  date: partsToDate(item.given),
  nextDue: partsToDate(item.due),
});

const sameDose = (a: EntryFields, b: EntryFields) =>
  a.date !== '' && a.date === b.date && nameKey(a.name) === nameKey(b.name);

/** For each item: is it a repeat, will it be saved, and what stops it. */
export function reviewState(items: ReviewItem[], saved: Entry[], today: string) {
  const earlier: EntryFields[] = [];
  return items.map((item) => {
    const fields = fieldsOf(item);
    const repeatSaved = saved.some((entry) => sameDose(entry, fields));
    const repeatHere = earlier.some((other) => sameDose(other, fields));
    if (!item.removed) earlier.push(fields);
    const repeat = repeatSaved ? 'saved' : repeatHere ? 'paper' : undefined;
    const included = !item.removed && (!repeat || item.addAgain);
    const { errors, value } = checkEntry(fields, today);
    return {
      item,
      repeat,
      included,
      errors,
      value,
      /** Would be saved, but is wrong or not yet confirmed. */
      blocked: included && (errors.length > 0 || item.doubts.length > 0),
    };
  });
}
