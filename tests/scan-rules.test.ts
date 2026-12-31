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
    const { items, skipped } = parseLines([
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
    expect(skipped).toEqual([]);
  });

  it('follows the table heading when the columns are the other way round', () => {
    const { items: [item] } = parseLines([
      line('Service   Next due     Date given'),
      line('DHPP      2027-01-05   2026-01-05'),
    ]);
    expect([item.given?.iso, item.due?.iso]).toEqual(['2026-01-05', '2027-01-05']);
  });

  it('keeps a name apart when more than the usual words are printed', () => {
    const { items: [a, b] } = parseLines([line('Canine Influenza H3N2  2026-01-05'), line('Bordetella (Kennel Cough)  2026-01-05')]);
    expect([a.name, b.name]).toEqual(['Canine Influenza H3N2', 'Bordetella']);
  });
});

describe('nothing is dropped in silence', () => {
  it('shows lines it does not understand, with what it could read', () => {
    const { items, skipped } = parseLines([
      line('Zylkene capsules 2026-01-05'),
      line('Rabies 2O26-O1-05'), // letters read instead of zeros
      line('2026-03-01'),
      line('Phone 555 0100'),
      line('Invoice 2026-01-05'),
    ]);
    expect(items).toEqual([]);
    expect(skipped.map((s) => [s.text, s.item.name, s.item.given?.iso])).toEqual([
      ['Zylkene capsules 2026-01-05', 'Zylkene capsules', '2026-01-05'],
      ['Rabies 2O26-O1-05', 'Rabies', undefined],
      ['2026-03-01', '', '2026-03-01'],
    ]);
  });

  it('joins a date that is split over two lines', () => {
    const { items, skipped } = parseLines([
      line('Kennel cough given 2 September 2026, next due 2 September', 0),
      line('2027', 40),
      line('Rabies given March 3, 2026, next due March 3,', 80),
      line('2029 at our clinic', 120),
    ]);
    expect(items.map((i) => [i.name, i.given?.iso, i.due?.iso, i.dueMissed])).toEqual([
      ['Bordetella', '2026-09-02', '2027-09-02', false],
      ['Rabies', '2026-03-03', '2029-03-03', false],
    ]);
    expect(items[0].dueBox?.height).toBe(20); // the close-up stays on the first line
    expect(skipped).toEqual([]);
  });

  it('asks when a next due date is there but cannot be read', () => {
    const heading = line('Service   Date given   Expires');
    const missed = [
      parseLines([line('Rabies given 2026-01-05, next due 2O27')]),
      parseLines([heading, line('Rabies    2026-01-05   2O27-1-5')]),
    ];
    for (const { items: [item] } of missed) {
      const review = toReview(item, 'x');
      expect(review.doubts).toMatchObject([{ field: 'due', accept: 'There is no date' }]);
      expect(reviewState([review], [], '2026-06-15')[0].blocked).toBe(true);
    }
    expect(parseLines([line('Rabies given 2026-01-05')]).items[0].dueMissed).toBe(false);
    expect(parseLines([heading, line('Rabies    2026-01-05')]).items[0].dueMissed).toBe(false);
  });

  it('reads papers that put the date first', () => {
    const { items, skipped } = parseLines([
      line('14 Nov 2026 - Rabies booster, due again 14 Nov 2029'),
      line('22 Oct 2026 Bravecto spot-on'),
      line('14 Nov 2026 - Nail trim'),
      line('20 Dec 2026 Invoice'),
    ]);
    expect(items.map((i) => [i.name, i.given?.iso, i.due?.iso])).toEqual([
      ['Rabies', '2026-11-14', '2029-11-14'],
      ['Bravecto spot-on', '2026-10-22', undefined],
    ]);
    expect(skipped.map((s) => s.item.name)).toEqual(['Nail trim']);
  });

  it('knows other column titles', () => {
    for (const [title, row] of [
      ['Vaccine   Administered   Expires', 'Tonic     2026-01-05     2027-01-05'],
      ['Vaccine   Due date       Date', 'Tonic     2027-01-05     2026-01-05'],
      ['Vaccine   Date           Expiry', 'Tonic     2026-01-05     2027-01-05'],
    ]) {
      const { items: [item] } = parseLines([line(title), line(row)]);
      expect([item?.given?.iso, item?.due?.iso], title).toEqual(['2026-01-05', '2027-01-05']);
    }
  });

  it('knows more names', () => {
    const read = (text: string) => {
      const { items: [item] } = parseLines([line(`${text} 2026-01-05`)]);
      return [item?.name, item?.kind];
    };
    expect(read('Worming tablet')).toEqual(['Deworming', 'treatment']);
    expect(read('Heartworm prevention')).toEqual(['Heartworm prevention', 'treatment']);
    expect(read('Simparica Trio')).toEqual(['Simparica Trio', 'treatment']);
    expect(read('Feline distemper')).toEqual(['FVRCP', 'shot']);
    expect(read('Distemper')).toEqual(['DHPP', 'shot']);
  });
});

describe('the check list', () => {
  const found = (text: string, confidence = 95) => toReview(parseLines([line(text, 0, confidence)]).items[0], text);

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
