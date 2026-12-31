// The rules of the app: checking input, saving records, finding late shots
// and writing the QR text. Nothing in here touches the page.
// Dates are text like "2026-03-09", so they can be compared with < and >.

export const STORAGE_KEY = 'pet-passport';
export const MAX_PET_NAME = 40;
export const MAX_PET_TYPE = 40;
export const MAX_ENTRY_NAME = 60;
export const MAX_QR_BYTES = 500; // keeps the QR code easy to scan on paper

// Today's date where the user is (not in UTC).
export function todayString(now = new Date()) {
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

export function isRealDate(text) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!match) return false;
  const [year, month, day] = match.slice(1).map(Number);
  // Date turns 30 February into 2 March, so a changed value means it was not real.
  const date = new Date(Date.UTC(year, month - 1, day));
  return year >= 1900 && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function tidy(text) {
  return String(text ?? '').normalize('NFC').trim().replace(/\s+/g, ' ');
}

// Two shots are "the same shot" if their names match after this.
export function sameNameKey(name) {
  return tidy(name).toLowerCase();
}

function checkText(value, label, max, errors) {
  if (!value) errors.push(`${label} is empty.`);
  else if (value.length > max) errors.push(`${label} is longer than ${max} characters.`);
}

export function checkPet(fields, today) {
  const pet = { name: tidy(fields.name), type: tidy(fields.type), birth: fields.birth ?? '' };
  const errors = [];
  checkText(pet.name, 'Pet name', MAX_PET_NAME, errors);
  checkText(pet.type, 'Type', MAX_PET_TYPE, errors);
  if (!isRealDate(pet.birth)) errors.push('Birth date is missing or is not a real date.');
  else if (pet.birth > today) errors.push('Birth date is in the future.');
  return { errors, value: pet };
}

export function checkEntry(fields, today) {
  const entry = {
    kind: fields.kind === 'treatment' ? 'treatment' : 'shot',
    name: tidy(fields.name),
    date: fields.date ?? '',
    nextDue: fields.nextDue ?? '', // empty means the vet gave no date
  };
  const errors = [];
  checkText(entry.name, 'Name', MAX_ENTRY_NAME, errors);
  if (!isRealDate(entry.date)) errors.push('Date given is missing or is not a real date.');
  else if (entry.date > today) errors.push('Date given is in the future.');
  if (entry.nextDue && !isRealDate(entry.nextDue)) {
    errors.push('Next due date is not a real date.');
  } else if (entry.nextDue && isRealDate(entry.date) && entry.nextDue < entry.date) {
    errors.push('Next due date is before the date given.');
  }
  return { errors, value: entry };
}

// For each shot name, the dose or doses with the latest date given.
// Older doses have been replaced, so they can no longer be late.
function newestDoses(entries) {
  const groups = new Map();
  for (const entry of entries) {
    if (entry.kind !== 'shot') continue;
    const key = sameNameKey(entry.name);
    const group = groups.get(key);
    if (!group || entry.date > group[0].date) groups.set(key, [entry]);
    else if (entry.date === group[0].date) group.push(entry);
  }
  return [...groups.values()];
}

const isPast = (entry, today) => entry.nextDue !== '' && entry.nextDue < today;

// The ids of the shots to mark OVERDUE.
export function lateIds(entries, today) {
  const late = newestDoses(entries).flat().filter((entry) => isPast(entry, today));
  return new Set(late.map((entry) => entry.id));
}

export function newestFirst(entries) {
  return [...entries].sort((a, b) => b.date.localeCompare(a.date));
}

// The text inside the QR code: pet name, each shot and when it is next due.
// `left` is how many shots did not fit.
export function buildQrText(pet, today) {
  // One line per shot name. If two doses share a day, use the earliest due date.
  const dueOrLast = (entry) => entry.nextDue || '9999';
  const shots = newestDoses(pet.entries).map(
    (group) => group.sort((a, b) => dueOrLast(a).localeCompare(dueOrLast(b)))[0],
  );
  // Late shots go first, so they are the last to be cut.
  shots.sort(
    (a, b) => isPast(b, today) - isPast(a, today) || dueOrLast(a).localeCompare(dueOrLast(b)),
  );
  const lines = shots.map((s) => `${s.name}: ${s.nextDue ? `due ${s.nextDue}` : 'no due date'}`);

  const write = (count) => {
    const left = lines.length - count;
    const text = [`Pet: ${pet.name}`, ...(lines.length ? lines.slice(0, count) : ['No shots saved'])];
    if (left) text.push(`LIST CUT SHORT: ${left} more not shown`);
    return { text: text.join('\n'), left };
  };
  const size = (text) => new TextEncoder().encode(text).length;

  let count = lines.length;
  while (count > 0 && size(write(count).text) > MAX_QR_BYTES) count -= 1;
  return write(count);
}

// Throws if the saved text is damaged, so that it is never written over.
export function loadData(storage) {
  const saved = storage.getItem(STORAGE_KEY);
  if (saved === null) return { pets: [] };
  const data = JSON.parse(saved);
  if (!Array.isArray(data?.pets)) throw new Error('Saved records are damaged.');
  return data;
}

export function saveData(storage, data) {
  storage.setItem(STORAGE_KEY, JSON.stringify(data));
}
