// Tests of the parts that turn read text into records, without a picture.
import { describe, expect, it } from 'vitest';
import { reviewState, toReview } from '../src/records/review';
import { findDates } from '../src/scan/paper-dates';
import { parseLines, type Line } from '../src/scan/parse';

/** A line of read text. Columns are separated by two or more spaces. */
function line(text: string, y = 0, confidence = 95): Line {
  return {
    words: [...text.matchAll(/\S+/g)].map((match) => ({
      text: match[0],
      confidence,
      box: { x: match.index * 10, y, width: match[0].length * 10, height: 20 },
    })),
  };
}

describe('dates on paper', () => {
  it('reads the usual ways of writing them', () => {
    for (const text of ['2026-03-09', 'Mar 9, 2026', 'March 9th 2026', '9 March 2026', '09-Mar-2026', '03/29/2026']) {
      const [date] = findDates(text);
      expect(date.iso, text).toBe(text === '03/29/2026' ? '2026-03-29' : '2026-03-09');
      expect(date.problem, text).toBeUndefined();
    }
    expect(findDates('14 September 2026')[0].iso).toBe('2026-09-14');
  });

  it('marks a date that could be either way round, with both readings', () => {
    const [date] = findDates('03/04/2025');
    expect(date.problem).toBe('unclear');
    expect(date.choices).toEqual(['2025-03-04', '2025-04-03']);
    expect(findDates('04/04/2025')[0].problem).toBeUndefined();
  });

  it('keeps impossible and two-digit dates for the user to check', () => {
    expect(findDates('02/30/2026')[0]).toMatchObject({ iso: '', problem: 'impossible', day: 30, month: 2 });
    expect(findDates('Mar 9, 26')[0].problem).toBe('short-year');
  });
});

describe('lines on paper', () => {
  it('finds names and dates, and ignores other lines', () => {
    const items = parseLines([
      line('Date of birth: 2020-01-01'),
      line('Service          Date given    Next due'),
      line('Rabies vaccine   2026-01-05    2027-01-05'),
      line('Mystery tonic    2026-01-05    2026-02-05'),
      line('Printed 2026-01-05'),
    ]);
    expect(items.map((i) => [i.name, i.given?.iso, i.due?.iso, i.nameDoubt])).toEqual([
      ['Rabies', '2026-01-05', '2027-01-05', undefined],
      ['Mystery tonic', '2026-01-05', '2026-02-05', 'unknown-name'],
    ]);
  });

  it('follows the table heading when the columns are the other way round', () => {
    const [item] = parseLines([
      line('Service   Next due     Date given'),
      line('DHPP      2027-01-05   2026-01-05'),
    ]);
    expect([item.given?.iso, item.due?.iso]).toEqual(['2026-01-05', '2027-01-05']);
  });

  it('keeps a name apart when more than the usual words are printed', () => {
    const [a, b] = parseLines([line('Canine Influenza H3N2  2026-01-05'), line('Bordetella (Kennel Cough)  2026-01-05')]);
    expect([a.name, b.name]).toEqual(['Canine Influenza H3N2', 'Bordetella']);
  });
});

describe('the check list', () => {
  const found = (text: string, confidence = 95) => toReview(parseLines([line(text, 0, confidence)])[0], text);

  it('blocks unclear and faint items until they are confirmed', () => {
    for (const item of [found('Rabies 03/04/2025'), found('Rabies 2026-01-05', 40)]) {
      expect(reviewState([item], [], '2026-06-15')[0].blocked).toBe(true);
      expect(reviewState([{ ...item, doubts: [] }], [], '2026-06-15')[0].blocked).toBe(false);
    }
  });

  it('leaves out repeats unless the user asks for them', () => {
    const item = found('Rabies 2026-01-05');
    const saved = [{ id: 'x', kind: 'shot' as const, name: 'RABIES', date: '2026-01-05', nextDue: '' }];
    expect(reviewState([item], saved, '2026-06-15')[0]).toMatchObject({ repeat: 'saved', included: false });
    expect(reviewState([{ ...item, addAgain: true }], saved, '2026-06-15')[0].included).toBe(true);
    const twice = reviewState([item, { ...item, id: 'again' }], [], '2026-06-15');
    expect(twice.map((c) => [c.repeat, c.included])).toEqual([[undefined, true], ['paper', false]]);
  });
});
