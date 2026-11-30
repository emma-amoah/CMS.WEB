import { BOOKS } from './books';

/** One book is an array of chapters, each an array of verse texts (verse 1 is index 0). */
export type BookText = string[][];

const cache = new Map<number, Promise<BookText>>();

/** Downloads one book of the KJV (about 40 to 300 KB, cached by the browser for a month). */
export function loadBook(number: number): Promise<BookText> {
  let p = cache.get(number);
  if (!p) {
    p = fetch(`/bible/kjv/${String(number).padStart(2, '0')}.json`)
      .then((r) => {
        if (!r.ok) throw new Error('Could not load this book. Check your connection and try again.');
        return r.json() as Promise<BookText>;
      })
      .catch((e) => {
        cache.delete(number); // let a retry download it again
        throw e;
      });
    cache.set(number, p);
  }
  return p;
}

export interface Hit {
  book: number;
  chapter: number;
  verse: number;
  text: string;
}

export const MAX_HITS = 200;

/** Every verse containing all the words, in Bible order. Stops collecting after MAX_HITS. */
export function searchBook(number: number, text: BookText, words: string[]): Hit[] {
  const hits: Hit[] = [];
  for (let c = 0; c < text.length; c++) {
    for (let v = 0; v < text[c].length; v++) {
      const lower = text[c][v].toLowerCase();
      if (words.every((w) => lower.includes(w))) {
        hits.push({ book: number, chapter: c + 1, verse: v + 1, text: text[c][v] });
        if (hits.length >= MAX_HITS) return hits;
      }
    }
  }
  return hits;
}

/** Loads books in small batches so the phone is not asked for 66 downloads at once. */
export async function searchAll(words: string[], onProgress: (done: number) => void, isCancelled: () => boolean): Promise<Hit[]> {
  const hits: Hit[] = [];
  const BATCH = 6;
  for (let i = 0; i < BOOKS.length; i += BATCH) {
    const batch = BOOKS.slice(i, i + BATCH);
    const texts = await Promise.all(batch.map((b) => loadBook(b.number)));
    if (isCancelled()) return hits;
    batch.forEach((b, k) => {
      if (hits.length < MAX_HITS) hits.push(...searchBook(b.number, texts[k], words).slice(0, MAX_HITS - hits.length));
    });
    onProgress(Math.min(i + BATCH, BOOKS.length));
    if (hits.length >= MAX_HITS) break;
  }
  return hits;
}
