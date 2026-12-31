// The made-up pets shown to someone who has no records yet.
import type { Pet } from './types';

export async function loadSamplePets(): Promise<Pet[]> {
  const response = await fetch('samples/pets.json');
  if (!response.ok) throw new Error('The sample pets could not be loaded.');
  return response.json();
}
