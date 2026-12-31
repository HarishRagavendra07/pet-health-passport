// Checks what the user typed or confirmed before it is saved.
import { isRealDate } from './dates';
import { tidy } from './names';
import type { Entry, Pet } from './types';

export const MAX_PET_NAME = 40;
export const MAX_PET_TYPE = 40;
export const MAX_ENTRY_NAME = 60;

function checkText(value: string, label: string, max: number, errors: string[]) {
  if (!value) errors.push(`${label} is empty.`);
  else if (value.length > max) errors.push(`${label} is longer than ${max} characters.`);
}

export type PetFields = Pick<Pet, 'name' | 'type' | 'birth'>;
export type EntryFields = Pick<Entry, 'kind' | 'name' | 'date' | 'nextDue'>;

export function checkPet(fields: PetFields, today: string) {
  const pet = { name: tidy(fields.name), type: tidy(fields.type), birth: fields.birth };
  const errors: string[] = [];
  checkText(pet.name, 'Pet name', MAX_PET_NAME, errors);
  checkText(pet.type, 'Type', MAX_PET_TYPE, errors);
  if (!isRealDate(pet.birth)) errors.push('Birth date is missing or is not a real date.');
  else if (pet.birth > today) errors.push('Birth date is in the future.');
  return { errors, value: pet };
}

export function checkEntry(fields: EntryFields, today: string) {
  const entry: EntryFields = {
    kind: fields.kind === 'treatment' ? 'treatment' : 'shot',
    name: tidy(fields.name),
    date: fields.date,
    nextDue: fields.nextDue, // empty means the vet gave no date
  };
  const errors: string[] = [];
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
