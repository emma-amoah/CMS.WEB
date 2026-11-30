import { BOOKS, type BibleBook } from './books';

export interface BibleReference {
  book: BibleBook;
  /** null when only a book was given ("Romans") */
  chapter: number | null;
  verseStart: number | null;
  /** Same as verseStart for a single verse */
  verseEnd: number | null;
}

const KEY = new Map<string, BibleBook>();
for (const b of BOOKS) {
  KEY.set(squash(b.name), b);
  KEY.set(squash(b.abbr), b);
  for (const a of b.aliases) if (!KEY.has(a)) KEY.set(a, b);
}

function squash(s: string): string {
  return s.toLowerCase().replace(/[.\s]/g, '');
}

/**
 * Reads "John 3:16", "1 Cor 13", "ps 23:1-6", "Romans". Returns null when it is not a reference
 * (so the caller can treat the text as a word search instead). Chapter and verse are checked against
 * the book's chapter count; a verse number past the end of a chapter is clipped by the reader.
 */
export function parseReference(text: string): BibleReference | null {
  const m = /^\s*((?:[1-3]|i{1,3})?\s*[a-z][a-z\s.]*?)\s*\.?\s*(?:(\d{1,3})(?:\s*[:.]\s*(\d{1,3})(?:\s*[-–—]\s*(\d{1,3}))?)?)?\s*$/i.exec(
    text
  );
  if (!m) return null;
  const typed = squash(m[1]);
  // A bare two-letter word ("is", "am", "he") is far more likely a word to search for than a book
  if (!m[2] && typed.length < 3) return null;
  const book = KEY.get(typed);
  if (!book) return null;

  const chapter = m[2] ? Number(m[2]) : null;
  if (chapter !== null && (chapter < 1 || chapter > book.chapters)) return null;

  const start = m[3] ? Number(m[3]) : null;
  let end = m[4] ? Number(m[4]) : start;
  if (start !== null && end !== null && end < start) end = start;
  return { book, chapter, verseStart: start, verseEnd: end };
}

/** "John 3:16", "John 3:16-18", "John 3" */
export function formatReference(book: BibleBook, chapter: number, start?: number | null, end?: number | null): string {
  if (!start) return `${book.name} ${chapter}`;
  return end && end !== start ? `${book.name} ${chapter}:${start}-${end}` : `${book.name} ${chapter}:${start}`;
}

export interface FoundReference {
  /** Position in the text where the reference starts and ends */
  from: number;
  to: number;
  text: string;
  ref: BibleReference;
}

// A capitalised book name, then a chapter, then optionally :verse or :verse-verse ("Romans 8:28", "1 Cor 13", "Song of Solomon 2:1")
const IN_TEXT = /\b(?:(?:[1-3]|I{1,3})\s?)?[A-Z][a-z]+(?:\s+of\s+[A-Z][a-z]+)?\.?\s+\d{1,3}(?:\s?:\s?\d{1,3}(?:\s?[-–]\s?\d{1,3})?)?/g;

/** Finds scripture references inside ordinary text (a sermon note). Only ones with a chapter count, so a lone "Mark" is left alone. */
export function findReferences(text: string): FoundReference[] {
  const found: FoundReference[] = [];
  for (const m of text.matchAll(IN_TEXT)) {
    const ref = parseReference(m[0]);
    if (ref && ref.chapter !== null) found.push({ from: m.index, to: m.index + m[0].length, text: m[0], ref });
  }
  return found;
}
