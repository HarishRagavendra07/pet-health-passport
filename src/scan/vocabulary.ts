// Names that vets commonly print. A line with one of these is a shot or
// treatment; other lines only count when they sit under a table heading.
import type { Kind } from '../records/types';

const KNOWN: [name: string, kind: Kind, words: RegExp][] = [
  ['Rabies', 'shot', /\brabies\b/i],
  ['FVRCP', 'shot', /\b(feline distemper|panleuk\w*)\b/i], // before DHPP, the dog's distemper
  ['DHPP', 'shot', /\b(dhpp|da2pp|dhlpp|dapp|distemper|parvo(virus)?)\b/i],
  ['Bordetella', 'shot', /\b(bordetella|kennel cough)\b/i],
  ['Leptospirosis', 'shot', /\b(lepto|leptospirosis)\b/i],
  ['Lyme disease', 'shot', /\blyme\b/i],
  ['Canine influenza', 'shot', /\b(influenza|civ)\b/i],
  ['FVRCP', 'shot', /\bfvrcp\b/i],
  ['FeLV', 'shot', /\b(fe[l1i|]{1,2}v|feline leukemia)\b/i],
  ['Flea and tick treatment', 'treatment', /\b(flea|tick)\b/i],
  ['Heartworm prevention', 'treatment', /\bheartworm\b/i],
  ['Deworming', 'treatment', /\b(de-?worm\w*|worm(ing|er)\w*)\b/i],
  ['Dental cleaning', 'treatment', /\bdental\b/i],
];

// Flea, tick and worm medicines are often printed by brand. The brand is kept.
const BRANDS = /\b(simparica|nexgard|bravecto|credelio|frontline|advantix|advocate|stronghold|seresto|heartgard|interceptor|trifexis|drontal|milbemax|milpro|panacur|proheart)\b/i;

// Words that add nothing to the name, such as "Rabies vaccine (3 year)".
const EXTRA = /\b(vaccine|vaccination|booster|injection|shot|annual|canine|feline|tablets?|chews?|chewable|\d[\s-]*(year|yr)s?)\b/gi;
const SAME_THING = /\b(distemper|parvo(virus)?|hepatitis|parainfluenza|kennel cough|lepto|feline leukemia)\b/gi;

export interface NameRead {
  name: string;
  kind: Kind;
  known: boolean;
}

export function readName(printed: string): NameRead {
  const hit = KNOWN.find(([, , words]) => words.test(printed));
  const trimmed = printed.replace(/\s+/g, ' ').trim();
  if (!hit) {
    if (BRANDS.test(trimmed)) return { name: trimmed, kind: 'treatment', known: true };
    const treatment = /treatment|prevent|medication|tablet/i.test(trimmed);
    return { name: trimmed, kind: treatment ? 'treatment' : 'shot', known: false };
  }
  const [name, kind, words] = hit;
  // Use the short common name only if nothing else is left to tell apart
  // (so "Influenza H3N2" keeps its H3N2).
  const rest = trimmed
    .replace(EXTRA, '')
    .replace(new RegExp(words, 'gi'), '')
    .replace(SAME_THING, '')
    .replace(/\b(and|treatment|prevention|disease)\b|[^a-z0-9]/gi, '');
  return { name: rest ? trimmed : name, kind, known: true };
}
