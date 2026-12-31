// Tests of the rules on their own. All pets here are made up.
import { describe, expect, it } from 'vitest';
import { buildQrText, MAX_QR_BYTES } from '../src/card/qr';
import { checkEntry, checkPet, type EntryFields } from '../src/records/check';
import { partsToDate } from '../src/records/date-parts';
import { isRealDate, showDate, todayString } from '../src/records/dates';
import { readV1 } from '../src/records/migrate';
import { boardingCheck, headline, statuses } from '../src/records/rules';
import type { Entry, Kind, Pet } from '../src/records/types';
import v1 from './fixtures/v1-records.json';

const TODAY = '2026-06-15';
const shot = (id: string, name: string, date: string, nextDue = '', kind: Kind = 'shot'): Entry =>
  ({ id, kind, name, date, nextDue });
const pet = (entries: Entry[], name = 'Biscuit'): Pet =>
  ({ id: 'p', name, type: 'Dog', birth: '2020-01-01', entries, added: 0 });
const ids = (entries: Entry[]) => entries.map((e) => e.id);

describe('late and due soon', () => {
  it('marks both shots and treatments, from the day after the due date', () => {
    const marks = statuses([
      shot('yesterday', 'A', '2025-01-01', '2026-06-14'),
      shot('today', 'B', '2025-01-01', '2026-06-15'),
      shot('treatment', 'C', '2025-01-01', '2026-06-14', 'treatment'),
      shot('in30', 'D', '2025-01-01', '2026-07-15'),
      shot('in31', 'E', '2025-01-01', '2026-07-16'),
      shot('none', 'F', '2025-01-01'),
    ], TODAY);
    expect(Object.fromEntries(marks)).toEqual({
      yesterday: 'late', today: 'soon', treatment: 'late', in30: 'soon', in31: 'ok', none: 'none',
    });
  });

  it('lets a newer dose replace an old one, ignoring capitals and spaces', () => {
    const marks = statuses([
      shot('old', 'Kennel Cough', '2024-01-01', '2025-01-01'),
      shot('new', '  kennel    COUGH ', '2026-01-01', '2027-01-01'),
    ], TODAY);
    expect(marks.get('old')).toBe('replaced');
    expect(marks.get('new')).toBe('ok');
    expect(headline([], TODAY).text).toBe('No records yet');
  });
});

describe('boarding check', () => {
  const day = '2026-08-10';

  it('due the day before is out of date; due on that day is fine', () => {
    const result = boardingCheck([
      shot('before', 'A', '2025-01-01', '2026-08-09'),
      shot('on', 'B', '2025-01-01', '2026-08-10'),
    ], day);
    expect(result.verdict).toBe('out');
    expect(ids(result.out)).toEqual(['before']);
    expect(ids(result.fine)).toEqual(['on']);
  });

  it('a newer dose clears an old one, for treatments too', () => {
    const result = boardingCheck([
      shot('old', 'Rabies', '2023-01-01', '2024-01-01'),
      shot('new', 'rabies', '2026-01-01', '2029-01-01'),
      shot('t1', 'Flea drops', '2026-01-01', '2026-02-01', 'treatment'),
      shot('t2', 'Flea drops', '2026-06-01', '2026-09-01', 'treatment'),
    ], day);
    expect(result.verdict).toBe('clear');
    expect(result.out).toEqual([]);
    expect(ids(result.fine).sort()).toEqual(['new', 't2']);
  });

  it('never calls a pet with no records, or no due dates, clear', () => {
    expect(boardingCheck([], day).verdict).toBe('no-records');
    expect(boardingCheck([shot('a', 'Rabies', '2026-01-01')], day).verdict).toBe('no-dates');
  });
});

describe('checking input', () => {
  const good: EntryFields = { kind: 'shot', name: 'Rabies', date: TODAY, nextDue: '2027-06-15' };
  const errors = (change: Partial<EntryFields>) => checkEntry({ ...good, ...change }, TODAY).errors.join(' ');

  it('refuses impossible dates, future given dates and due before given', () => {
    expect(errors({})).toBe('');
    expect(errors({ date: '2026-02-30' })).toContain('not a real date');
    expect(errors({ nextDue: '2027-02-30' })).toContain('not a real date');
    expect(errors({ date: '2026-06-16' })).toContain('in the future');
    expect(errors({ nextDue: '2026-06-14' })).toContain('before the date given');
    expect(errors({ nextDue: TODAY })).toBe('');
    expect(errors({ nextDue: '' })).toBe('');
    expect(errors({ name: '   ' })).toContain('empty');
  });

  it('checks pets', () => {
    const fields = { name: 'Biscuit', type: 'Dog', birth: '2020-02-29' };
    expect(checkPet(fields, TODAY).errors).toEqual([]);
    expect(checkPet({ ...fields, name: ' ' }, TODAY).errors[0]).toContain('empty');
    expect(checkPet({ ...fields, birth: '2021-02-29' }, TODAY).errors[0]).toContain('not a real date');
    expect(checkPet({ ...fields, birth: '2026-06-16' }, TODAY).errors[0]).toContain('future');
  });

  it('handles dates', () => {
    expect(isRealDate('2024-02-29')).toBe(true);
    expect(isRealDate('2026-04-31')).toBe(false);
    expect(todayString(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
    expect(showDate('2026-03-09')).toBe('09 Mar 2026');
    expect(partsToDate({ day: '', month: '', year: '' })).toBe('');
    expect(partsToDate({ day: '9', month: '3', year: '2026' })).toBe('2026-03-09');
    // Half filled or impossible must never pass for "no date".
    expect(partsToDate({ day: '30', month: '2', year: '2027' })).toBe('not-a-date');
    expect(partsToDate({ day: '3', month: '', year: '' })).toBe('not-a-date');
  });
});

describe('version 1 records', () => {
  it('are read unchanged, in the same order', () => {
    const pets = readV1(JSON.stringify(v1));
    expect(pets.map(({ added, ...rest }) => rest)).toEqual(v1.pets);
    expect(pets.map((p) => p.added)).toEqual([0, 1, 2]);
    expect(readV1(null)).toEqual([]);
  });

  it('are reported when damaged, not guessed at', () => {
    expect(() => readV1('{broken')).toThrow();
    expect(() => readV1('{"pets": 3}')).toThrow();
    expect(() => readV1('{"pets": [{"name": "x"}]}')).toThrow();
  });
});

describe('QR text', () => {
  it('holds pet and health facts, with late items first', () => {
    const facts = pet([
      shot('1', 'Rabies', '2024-01-01', '2025-01-01'),
      shot('2', 'rabies', '2026-01-01', '2029-01-01'),
      shot('3', 'Löwenherz', '2025-01-01', '2026-01-01'),
      shot('4', 'Deworming', '2026-01-01', '', 'treatment'),
    ], 'Zoë');
    expect(buildQrText(facts, TODAY)).toEqual({
      text: 'Pet: Zoë (Dog)\nBorn: 2020-01-01\nLöwenherz: late, was due 2026-01-01\nrabies: due 2029-01-01\nDeworming: no due date',
      left: 0,
    });
  });

  it('says when the list is cut short, keeping late items', () => {
    const entries = Array.from({ length: 40 }, (_, i) =>
      shot(String(i), `Vaccine número ${i}`, '2026-01-01', '2027-01-01'));
    entries.push(shot('late', 'Late one', '2025-01-01', '2026-01-01'));
    const { text, left } = buildQrText(pet(entries), TODAY);
    expect(new TextEncoder().encode(text).length).toBeLessThanOrEqual(MAX_QR_BYTES);
    expect(left).toBeGreaterThan(0);
    const lines = text.split('\n');
    expect(lines.at(-1)).toBe(`LIST CUT SHORT: ${left} more not shown`);
    expect(lines.length - 3 + left).toBe(41);
    expect(lines[2]).toBe('Late one: late, was due 2026-01-01');
  });
});
