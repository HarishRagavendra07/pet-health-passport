// What the QR code says, and the code itself. Only pet and health facts go in.
import QRCode from 'qrcode';
import { newestDoses } from '../records/rules';
import { nameKey } from '../records/names';
import type { Entry, Pet } from '../records/types';

export const MAX_QR_BYTES = 500; // keeps the code easy to scan on paper

const size = (text: string) => new TextEncoder().encode(text).length;

/** `left` is how many shots and treatments did not fit. */
export function buildQrText(pet: Pet, today: string): { text: string; left: number } {
  const dueOrLast = (entry: Entry) => entry.nextDue || '9999';
  // One line per name. If two doses share a day, the earliest due date wins.
  const byName = new Map<string, Entry>();
  for (const entry of newestDoses(pet.entries).sort((a, b) => dueOrLast(a).localeCompare(dueOrLast(b)))) {
    const key = `${entry.kind}:${nameKey(entry.name)}`;
    if (!byName.has(key)) byName.set(key, entry);
  }
  // Sorted by due date, so late ones come first and are the last to be cut.
  const lines = [...byName.values()].map((e) =>
    `${e.name}: ${e.nextDue ? `${e.nextDue < today ? 'late, was due' : 'due'} ${e.nextDue}` : 'no due date'}`);

  const write = (count: number) => {
    const left = lines.length - count;
    const text = [
      `Pet: ${pet.name} (${pet.type})`,
      `Born: ${pet.birth}`,
      ...(lines.length ? lines.slice(0, count) : ['No records saved']),
      ...(left ? [`LIST CUT SHORT: ${left} more not shown`] : []),
    ].join('\n');
    return { text, left };
  };
  let count = lines.length;
  while (count > 0 && size(write(count).text) > MAX_QR_BYTES) count -= 1;
  return write(count);
}

// The bytes are given as UTF-8, so names with accents read back correctly.
const segments = (text: string) => [{ mode: 'byte' as const, data: new TextEncoder().encode(text) }];
const OPTIONS = { errorCorrectionLevel: 'M' as const, margin: 4 };

export const qrSvg = (text: string) => QRCode.toString(segments(text), { ...OPTIONS, type: 'svg' });

/** A QR picture at most `room` pixels wide, with every square the same whole size. */
export async function qrCanvas(text: string, room: number) {
  const squares = QRCode.create(segments(text), OPTIONS).modules.size + OPTIONS.margin * 2;
  const canvas = document.createElement('canvas');
  await QRCode.toCanvas(canvas, segments(text), { ...OPTIONS, scale: Math.floor(room / squares) });
  return canvas;
}
