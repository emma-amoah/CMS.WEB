import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BOOKS, bookByNumber } from '../bible/books';
import { MAX_HITS, loadBook, searchAll, searchBook, type BookText, type Hit } from '../bible/data';
import { formatReference, parseReference } from '../bible/reference';
import { ErrorBanner, Spinner } from '../components/Feedback';
import { Icon } from '../components/Icons';
import { useFeedback } from '../feedback/FeedbackProvider';

const POSITION_KEY = 'cms.bible.position';
const SIZE_KEY = 'cms.bible.size';
const SIZES = [0.95, 1.05, 1.2, 1.4, 1.7];

function readStore(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null; // storage can be blocked; the reader simply forgets between visits
  }
}
function writeStore(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* nothing to do */
  }
}

/** "3" -> {start 3, end 3}; "3-5" -> {3, 5}; anything else -> none */
function parseVerses(v: string | null): { start: number; end: number } | null {
  const m = /^(\d{1,3})(?:-(\d{1,3}))?$/.exec(v ?? '');
  if (!m) return null;
  const start = Number(m[1]);
  return { start, end: Math.max(start, Number(m[2] ?? m[1])) };
}

function Highlighted({ text, words }: { text: string; words: string[] }) {
  if (words.length === 0) return <>{text}</>;
  const re = new RegExp(`(${words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi');
  return <>{text.split(re).map((part, i) => (i % 2 === 1 ? <mark key={i}>{part}</mark> : <span key={i}>{part}</span>))}</>;
}

/**
 * The Bible reader (King James Version). Opens at /bible, or at a place with
 * /bible?b=43&c=3&v=16-18 (book number, chapter, verse or verse range), which is what links from other pages use.
 */
export function BiblePage() {
  const { toast } = useFeedback();
  const [params, setParams] = useSearchParams();

  // Where we are: the link first, then where the person stopped last time, then John 1
  const saved = useMemo(() => {
    const m = /^(\d+):(\d+)$/.exec(readStore(POSITION_KEY) ?? '');
    return m ? { b: Number(m[1]), c: Number(m[2]) } : { b: 43, c: 1 };
  }, []);
  const bookNo = Math.min(66, Math.max(1, Number(params.get('b')) || saved.b));
  const book = bookByNumber(bookNo)!;
  const chapter = Math.min(book.chapters, Math.max(1, Number(params.get('c')) || (params.get('b') ? 1 : saved.c)));
  const range = parseVerses(params.get('v'));

  const [text, setText] = useState<BookText | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [tries, setTries] = useState(0);
  const [picked, setPicked] = useState<number[]>([]);
  const [size, setSize] = useState(() => {
    const n = Number(readStore(SIZE_KEY));
    return Number.isInteger(n) && n >= 0 && n < SIZES.length ? n : 1;
  });

  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<'book' | 'all'>('book');
  const [hits, setHits] = useState<Hit[] | null>(null);
  const [searchWords, setSearchWords] = useState<string[]>([]);
  const [progress, setProgress] = useState<number | null>(null);
  const searchRun = useRef(0);
  const firstHighlight = useRef<HTMLParagraphElement | null>(null);

  function go(b: number, c: number, v?: { start: number; end: number } | null) {
    const next: Record<string, string> = { b: String(b), c: String(c) };
    if (v) next.v = v.start === v.end ? String(v.start) : `${v.start}-${v.end}`;
    setParams(next);
    setHits(null);
    setPicked([]);
    window.scrollTo({ top: 0 });
  }

  // Load the book being read
  useEffect(() => {
    let cancelled = false;
    setError(null);
    loadBook(bookNo)
      .then((t) => !cancelled && setText(t))
      .catch((e: Error) => !cancelled && setError(e));
    return () => {
      cancelled = true;
    };
  }, [bookNo, tries]);

  useEffect(() => {
    writeStore(POSITION_KEY, `${bookNo}:${chapter}`);
  }, [bookNo, chapter]);

  // A linked verse scrolls into view once the text is there
  useEffect(() => {
    if (range && text) firstHighlight.current?.scrollIntoView({ block: 'center' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, bookNo, chapter, params.get('v')]);

  const verses = text && text[chapter - 1] ? text[chapter - 1] : null;
  const hasPrev = bookNo > 1 || chapter > 1;
  const hasNext = bookNo < 66 || chapter < book.chapters;

  function step(dir: -1 | 1) {
    if (dir === -1) {
      if (chapter > 1) go(bookNo, chapter - 1);
      else if (bookNo > 1) go(bookNo - 1, bookByNumber(bookNo - 1)!.chapters);
    } else if (chapter < book.chapters) go(bookNo, chapter + 1);
    else if (bookNo < 66) go(bookNo + 1, 1);
  }

  function changeSize(delta: number) {
    const next = Math.min(SIZES.length - 1, Math.max(0, size + delta));
    setSize(next);
    writeStore(SIZE_KEY, String(next));
  }

  async function submitSearch(e: FormEvent) {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;

    const ref = parseReference(q);
    if (ref) {
      go(ref.book.number, ref.chapter ?? 1, ref.verseStart ? { start: ref.verseStart, end: ref.verseEnd ?? ref.verseStart } : null);
      setQuery('');
      return;
    }

    const words = q
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length > 1 || /\d/.test(w));
    if (words.length === 0) return;
    const run = ++searchRun.current;
    setSearchWords(words);
    setPicked([]);
    try {
      if (scope === 'book') {
        setHits(searchBook(bookNo, await loadBook(bookNo), words));
      } else {
        setHits([]);
        setProgress(0);
        const found = await searchAll(
          words,
          (n) => run === searchRun.current && setProgress(n),
          () => run !== searchRun.current
        );
        if (run === searchRun.current) setHits(found);
      }
    } catch (err) {
      toast.error(err as Error);
    } finally {
      if (run === searchRun.current) setProgress(null);
    }
  }

  function togglePick(verse: number) {
    setPicked((p) => (p.includes(verse) ? p.filter((x) => x !== verse) : [...p, verse].sort((a, b) => a - b)));
  }

  // Joins the chosen verses into one passage with its reference, as it would be quoted
  function pickedPassage(): { reference: string; body: string } | null {
    if (!verses || picked.length === 0) return null;
    const parts: string[] = [];
    let runStart = picked[0];
    let prev = picked[0];
    const closeRun = () => parts.push(runStart === prev ? `${runStart}` : `${runStart}-${prev}`);
    for (const v of picked.slice(1)) {
      if (v === prev + 1) prev = v;
      else {
        closeRun();
        runStart = v;
        prev = v;
      }
    }
    closeRun();
    const reference = `${book.name} ${chapter}:${parts.join(', ')}`;
    return { reference, body: picked.map((v) => verses[v - 1]).join(' ') };
  }

  async function copyPicked() {
    const p = pickedPassage();
    if (!p) return;
    const quote = `“${p.body}” (${p.reference}, KJV)`;
    try {
      await navigator.clipboard.writeText(quote);
      toast.success('Copied.');
      setPicked([]);
    } catch {
      toast.error(new Error('Could not copy. Select the text and copy it by hand.'));
    }
  }

  async function sharePicked() {
    const p = pickedPassage();
    if (!p || !navigator.share) return;
    try {
      await navigator.share({ text: `“${p.body}” (${p.reference}, KJV)` });
      setPicked([]);
    } catch {
      /* the person closed the share sheet */
    }
  }

  return (
    <>
      <header className="page-header">
        <h1>Bible</h1>
        <span className="muted small">King James Version</span>
      </header>

      <section className="card bible-controls">
        <form className="bible-search" onSubmit={submitSearch} role="search">
          <div className="bible-search-box">
            <Icon name="search" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Go to John 3:16, or search for a word"
              aria-label="Go to a verse or search for a word"
              enterKeyHint="search"
            />
          </div>
          <select value={scope} onChange={(e) => setScope(e.target.value as 'book' | 'all')} aria-label="Where to search words">
            <option value="book">Words: {book.name}</option>
            <option value="all">Words: whole Bible</option>
          </select>
          <button type="submit" className="btn btn-primary">
            Go
          </button>
        </form>

        <div className="bible-pick">
          <select value={bookNo} onChange={(e) => go(Number(e.target.value), 1)} aria-label="Book">
            <optgroup label="Old Testament">
              {BOOKS.filter((b) => b.testament === 'OT').map((b) => (
                <option key={b.number} value={b.number}>
                  {b.name}
                </option>
              ))}
            </optgroup>
            <optgroup label="New Testament">
              {BOOKS.filter((b) => b.testament === 'NT').map((b) => (
                <option key={b.number} value={b.number}>
                  {b.name}
                </option>
              ))}
            </optgroup>
          </select>
          <select value={chapter} onChange={(e) => go(bookNo, Number(e.target.value))} aria-label="Chapter">
            {Array.from({ length: book.chapters }, (_, i) => i + 1).map((c) => (
              <option key={c} value={c}>
                Chapter {c}
              </option>
            ))}
          </select>
          <div className="bible-size" role="group" aria-label="Text size">
            <button type="button" onClick={() => changeSize(-1)} disabled={size === 0} aria-label="Smaller text">
              A−
            </button>
            <button type="button" onClick={() => changeSize(1)} disabled={size === SIZES.length - 1} aria-label="Larger text">
              A+
            </button>
          </div>
        </div>
      </section>

      {hits !== null || progress !== null ? (
        <section className="card bible-results" aria-live="polite">
          <div className="bible-results-head">
            <strong>
              {progress !== null
                ? `Searching the Bible… ${progress} of 66 books`
                : hits && hits.length === 0
                  ? 'No verses found'
                  : `${hits!.length}${hits!.length >= MAX_HITS ? '+' : ''} verses`}
            </strong>
            <button
              type="button"
              className="btn btn-small"
              onClick={() => {
                searchRun.current++;
                setHits(null);
                setProgress(null);
              }}
            >
              Back to reading
            </button>
          </div>
          {hits && hits.length > 0 && (
            <ul className="bible-hits">
              {hits.map((h) => (
                <li key={`${h.book}-${h.chapter}-${h.verse}`}>
                  <button type="button" onClick={() => go(h.book, h.chapter, { start: h.verse, end: h.verse })}>
                    <strong>{formatReference(bookByNumber(h.book)!, h.chapter, h.verse)}</strong>
                    <span>
                      <Highlighted text={h.text} words={searchWords} />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {scope === 'all' && progress === null && hits && hits.length >= MAX_HITS && (
            <p className="muted small">Showing the first {MAX_HITS}. Add another word to narrow it down.</p>
          )}
        </section>
      ) : (
        <section className="card bible-reader" style={{ ['--bible-size' as string]: `${SIZES[size]}rem` }}>
          <div className="bible-title">
            <button type="button" className="btn btn-small" onClick={() => step(-1)} disabled={!hasPrev} aria-label="Previous chapter">
              ←
            </button>
            <h2>
              {book.name} {chapter}
            </h2>
            <button type="button" className="btn btn-small" onClick={() => step(1)} disabled={!hasNext} aria-label="Next chapter">
              →
            </button>
          </div>

          <ErrorBanner error={error} onRetry={() => setTries((t) => t + 1)} />
          {!error && !verses && <Spinner />}
          {verses && (
            <div className="bible-text">
              {verses.map((v, i) => {
                const n = i + 1;
                const linked = range !== null && n >= range.start && n <= range.end;
                const isPicked = picked.includes(n);
                return (
                  <p
                    key={n}
                    ref={linked && n === range!.start ? firstHighlight : undefined}
                    className={`bible-verse${linked ? ' linked' : ''}${isPicked ? ' picked' : ''}`}
                    onClick={() => togglePick(n)}
                  >
                    <sup>{n}</sup> {v}
                  </p>
                );
              })}
            </div>
          )}

          {verses && (
            <div className="bible-title bible-foot">
              <button type="button" className="btn btn-small" onClick={() => step(-1)} disabled={!hasPrev}>
                ← Previous
              </button>
              <button type="button" className="btn btn-small" onClick={() => step(1)} disabled={!hasNext}>
                Next →
              </button>
            </div>
          )}
        </section>
      )}

      {picked.length > 0 && (
        <div className="bible-picked" role="region" aria-label="Selected verses">
          <span>{pickedPassage()?.reference}</span>
          <button type="button" className="btn btn-small btn-primary" onClick={copyPicked}>
            Copy
          </button>
          {typeof navigator !== 'undefined' && 'share' in navigator && (
            <button type="button" className="btn btn-small" onClick={sharePicked}>
              Share
            </button>
          )}
          <button type="button" className="btn btn-small" onClick={() => setPicked([])}>
            Clear
          </button>
        </div>
      )}
    </>
  );
}
