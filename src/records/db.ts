// Saves pets in the browser's database. Each pet holds its own records.
import Dexie, { liveQuery, type EntityTable } from 'dexie';
import { readV1, V1_KEY } from './migrate';
import type { Entry, Pet } from './types';

const db = new Dexie('pet-passport-v2') as Dexie & {
  pets: EntityTable<Pet, 'id'>;
  meta: EntityTable<{ key: string }, 'key'>;
};
db.version(1).stores({ pets: 'id, added', meta: 'key' });

export const newId = () => crypto.randomUUID();

/** All pets, updated whenever they change (in this tab or another). */
export const allPets = liveQuery(() => db.pets.orderBy('added').toArray());

/**
 * On the very first open: bring version 1 records over, or add the sample pets
 * if there are none. The "ready" mark is saved together with the pets, so this
 * happens once, and deleted pets never come back.
 */
export async function setUp(loadSamples: () => Promise<Pet[]>): Promise<'ready' | 'v1-damaged'> {
  if (await db.meta.get('ready')) return 'ready';
  let old: Pet[];
  try {
    old = readV1(localStorage.getItem(V1_KEY));
  } catch {
    return 'v1-damaged'; // try again next time, and leave the old copy alone
  }
  const pets = old.length ? old : await loadSamples();
  await db.transaction('rw', db.pets, db.meta, async () => {
    if (await db.meta.get('ready')) return; // another tab got there first
    await db.pets.bulkPut(pets);
    await db.meta.put({ key: 'ready' });
  });
  return 'ready';
}

/** Reads the newest copy of a pet, changes it and saves it, all in one step. */
function changePet(id: string, change: (pet: Pet) => void) {
  return db.transaction('rw', db.pets, async () => {
    const pet = await db.pets.get(id);
    if (!pet) throw new Error('This pet was deleted, maybe in another tab.');
    change(pet);
    await db.pets.put(pet);
  });
}

export async function addPet(fields: Omit<Pet, 'id' | 'entries' | 'added'>): Promise<string> {
  const id = newId();
  await db.pets.add({ ...fields, id, entries: [], added: Date.now() });
  return id;
}

export const updatePet = (id: string, fields: Partial<Pet>) =>
  changePet(id, (pet) => void Object.assign(pet, fields));

export const deletePet = (id: string) => db.pets.delete(id);

export const removeSamples = () => db.pets.filter((pet) => !!pet.sample).delete();

export const addEntries = (petId: string, entries: Entry[]) =>
  changePet(petId, (pet) => void pet.entries.push(...entries));

export const updateEntry = (petId: string, entry: Entry) =>
  changePet(petId, (pet) => {
    const index = pet.entries.findIndex((e) => e.id === entry.id);
    if (index < 0) throw new Error('This record was deleted, maybe in another tab.');
    pet.entries[index] = { ...pet.entries[index], ...entry };
  });

export const deleteEntry = (petId: string, entryId: string) =>
  changePet(petId, (pet) => {
    pet.entries = pet.entries.filter((e) => e.id !== entryId);
  });
