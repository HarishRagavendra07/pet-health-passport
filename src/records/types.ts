export type Kind = 'shot' | 'treatment';

export interface Clippings {
  line: Blob;
  given?: Blob;
  due?: Blob;
}

/** One shot or treatment. */
export interface Entry {
  id: string;
  kind: Kind;
  name: string;
  date: string; // date given
  nextDue: string; // "" means the vet gave no date
  /** Small pictures of where on the vet paper this was read. */
  clippings?: Clippings;
}

export interface Pet {
  id: string;
  name: string;
  type: string;
  birth: string;
  entries: Entry[];
  /** A photo the user chose, or the address of a drawn sample portrait. */
  photo?: Blob | string;
  sample?: boolean;
  /** Keeps pets in the order they were added. */
  added: number;
}
