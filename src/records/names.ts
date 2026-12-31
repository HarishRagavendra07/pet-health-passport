export const tidy = (text: unknown) =>
  String(text ?? '').normalize('NFC').trim().replace(/\s+/g, ' ');

/** Two records are for the same thing if their names match after this. */
export const nameKey = (name: string) => tidy(name).toLowerCase();
