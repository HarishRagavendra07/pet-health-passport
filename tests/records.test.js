// Logic tests. All pets here are made up.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  todayString, isRealDate, checkPet, checkEntry, lateIds, buildQrText,
  loadData, saveData, MAX_QR_BYTES,
} from '../records.js';

const TODAY = '2026-06-15';
const shot = (id, name, date, nextDue = '') => ({ id, kind: 'shot', name, date, nextDue });

test('due yesterday is late; due today or later is not', () => {
  const entries = [
    shot('yesterday', 'A', '2025-01-01', '2026-06-14'),
    shot('today', 'B', '2025-01-01', '2026-06-15'),
    shot('tomorrow', 'C', '2025-01-01', '2026-06-16'),
    shot('none', 'D', '2025-01-01'),
  ];
  assert.deepEqual([...lateIds(entries, TODAY)], ['yesterday']);
});

test('a newer dose clears the old late mark, ignoring capitals and spaces', () => {
  const old = shot('old', 'Kennel Cough', '2024-01-01', '2025-01-01');
  const newer = shot('new', '  kennel    COUGH ', '2026-01-01', '2027-01-01');
  assert.deepEqual([...lateIds([old, newer], TODAY)], []);
  assert.deepEqual([...lateIds([newer, old], TODAY)], []);
  // A different shot does not clear it.
  assert.deepEqual([...lateIds([old, shot('x', 'Rabies', '2026-01-01')], TODAY)], ['old']);
  // A newer dose that is itself late is the one marked.
  const lateAgain = shot('again', 'kennel cough', '2025-02-01', '2026-02-01');
  assert.deepEqual([...lateIds([old, lateAgain], TODAY)], ['again']);
});

test('bad input is refused', () => {
  const good = { kind: 'shot', name: 'Rabies', date: '2026-06-15', nextDue: '2027-06-15' };
  const errorsFor = (changes) => checkEntry({ ...good, ...changes }, TODAY).errors;
  assert.deepEqual(errorsFor({}), []);
  assert.match(errorsFor({ name: '   ' })[0], /empty/);
  assert.match(errorsFor({ date: '2026-02-30' })[0], /not a real date/);
  assert.match(errorsFor({ nextDue: '2027-02-30' })[0], /not a real date/);
  assert.match(errorsFor({ date: '2026-06-16' })[0], /future/);
  assert.match(errorsFor({ nextDue: '2026-06-14' })[0], /before/);
  assert.deepEqual(errorsFor({ nextDue: good.date }), []);
  assert.deepEqual(errorsFor({ nextDue: '' }), []);

  const pet = { name: 'Biscuit', type: 'Dog', birth: '2020-02-29' };
  assert.deepEqual(checkPet(pet, TODAY).errors, []);
  assert.match(checkPet({ ...pet, name: ' ' }, TODAY).errors[0], /empty/);
  assert.match(checkPet({ ...pet, birth: '2021-02-29' }, TODAY).errors[0], /not a real date/);
  assert.match(checkPet({ ...pet, birth: '2026-06-16' }, TODAY).errors[0], /future/);
});

test('dates', () => {
  assert.equal(isRealDate('2024-02-29'), true);
  assert.equal(isRealDate('2026-04-31'), false);
  assert.equal(isRealDate('0002-01-01'), false);
  assert.equal(todayString(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
});

test('QR text holds the pet name, latest shots and due dates', () => {
  const pet = {
    name: 'Zoë', type: 'Cat', birth: '2020-01-01',
    entries: [
      shot('1', 'Rabies', '2024-01-01', '2025-01-01'),
      shot('2', 'rabies', '2026-01-01', '2029-01-01'),
      shot('3', 'Löwenherz', '2025-01-01', '2026-01-01'),
      { ...shot('4', 'Deworming', '2026-01-01'), kind: 'treatment' },
    ],
  };
  assert.deepEqual(buildQrText(pet, TODAY), {
    text: 'Pet: Zoë\nLöwenherz: due 2026-01-01\nrabies: due 2029-01-01',
    left: 0,
  });
});

test('too many facts: the QR text says the list is cut short, keeping late shots', () => {
  const entries = Array.from({ length: 40 }, (_, i) =>
    shot(String(i), `Vaccine número ${i}`, '2026-01-01', '2027-01-01'));
  entries.push(shot('late', 'Late one', '2025-01-01', '2026-01-01'));
  const { text, left } = buildQrText({ name: 'Pip', entries }, TODAY);
  assert.ok(new TextEncoder().encode(text).length <= MAX_QR_BYTES);
  assert.ok(left > 0);
  const lines = text.split('\n');
  assert.equal(lines.at(-1), `LIST CUT SHORT: ${left} more not shown`);
  assert.equal(lines.length - 2 + left, 41);
  assert.equal(lines[1], 'Late one: due 2026-01-01');
});

test('saving and loading; damaged records are reported, not replaced', () => {
  const map = new Map();
  const storage = { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, v) };
  assert.deepEqual(loadData(storage), { pets: [] });
  saveData(storage, { pets: [{ id: 'a' }] });
  assert.deepEqual(loadData(storage), { pets: [{ id: 'a' }] });
  storage.setItem('pet-passport', '{broken');
  assert.throws(() => loadData(storage));
});

test('the QR library copy matches the pinned package', async () => {
  const copy = await readFile(new URL('../vendor/qrcode.js', import.meta.url), 'utf8');
  const original = await readFile(
    new URL('../node_modules/qrcode-generator/dist/qrcode.mjs', import.meta.url), 'utf8');
  assert.equal(copy, original);
});
