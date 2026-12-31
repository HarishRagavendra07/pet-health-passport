// Reads what version 1 saved. Version 1 kept everything as one piece of text
// in localStorage. That copy is only ever read, so it stays as a safety net.
import type { Pet } from './types';

export const V1_KEY = 'pet-passport';

/** Returns [] if there was no version 1, and throws if its records are damaged. */
export function readV1(saved: string | null): Pet[] {
  if (saved === null) return [];
  const data = JSON.parse(saved);
  const damaged = () => new Error('Version 1 records are damaged.');
  if (!Array.isArray(data?.pets)) throw damaged();
  return data.pets.map((pet: Pet, index: number) => {
    if (!pet?.id || !Array.isArray(pet.entries)) throw damaged();
    return { ...pet, added: index };
  });
}
