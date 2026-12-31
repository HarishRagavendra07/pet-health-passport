// What is late, what is due soon, and what will be out of date on a chosen day.
import { addDays } from './dates';
import { nameKey } from './names';
import type { Entry } from './types';

export const SOON_DAYS = 30;

export type Status = 'late' | 'soon' | 'ok' | 'none' | 'replaced';

export const STATUS_WORDS: Record<Status, string> = {
  late: 'Late',
  soon: 'Due soon',
  ok: 'Up to date',
  none: 'No due date',
  replaced: 'Replaced',
};

/** The latest dose of each shot and treatment. Older ones no longer count. */
export function newestDoses(entries: Entry[]): Entry[] {
  const groups = new Map<string, Entry[]>();
  for (const entry of entries) {
    const key = `${entry.kind}:${nameKey(entry.name)}`;
    const group = groups.get(key);
    if (!group || entry.date > group[0].date) groups.set(key, [entry]);
    else if (entry.date === group[0].date) group.push(entry);
  }
  return [...groups.values()].flat();
}

export function statuses(entries: Entry[], today: string): Map<string, Status> {
  const current = new Set(newestDoses(entries));
  const soon = addDays(today, SOON_DAYS);
  return new Map(entries.map((entry) => {
    let status: Status = 'ok';
    if (!current.has(entry)) status = 'replaced';
    else if (!entry.nextDue) status = 'none';
    else if (entry.nextDue < today) status = 'late';
    else if (entry.nextDue <= soon) status = 'soon';
    return [entry.id, status];
  }));
}

/** The one-line summary at the top of a passport. */
export function headline(entries: Entry[], today: string): { status: Status; text: string } {
  if (!entries.length) return { status: 'none', text: 'No records yet' };
  const all = [...statuses(entries, today).values()];
  const count = (status: Status) => all.filter((s) => s === status).length;
  const late = count('late');
  const soon = count('soon');
  if (late) return { status: 'late', text: `${late} late${soon ? `, ${soon} due soon` : ''}` };
  if (soon) return { status: 'soon', text: `${soon} due soon, nothing late` };
  if (count('ok')) return { status: 'ok', text: 'Nothing late or due soon' };
  return { status: 'none', text: 'No due dates saved' };
}

export interface BoardingCheck {
  /** "clear" only says that no saved due date has passed by then. */
  verdict: 'no-records' | 'no-dates' | 'out' | 'clear';
  out: Entry[];
  fine: Entry[];
  noDate: Entry[];
}

export function boardingCheck(entries: Entry[], day: string): BoardingCheck {
  const current = newestDoses(entries).sort((a, b) => a.nextDue.localeCompare(b.nextDue));
  const out = current.filter((e) => e.nextDue && e.nextDue < day);
  const fine = current.filter((e) => e.nextDue >= day);
  const noDate = current.filter((e) => !e.nextDue);
  let verdict: BoardingCheck['verdict'] = 'clear';
  if (!current.length) verdict = 'no-records';
  else if (out.length) verdict = 'out';
  else if (!fine.length) verdict = 'no-dates';
  return { verdict, out, fine, noDate };
}

export const newestFirst = (entries: Entry[]) =>
  [...entries].sort((a, b) => b.date.localeCompare(a.date) || a.name.localeCompare(b.name));
