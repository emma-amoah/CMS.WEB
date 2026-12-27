import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { Placeholder } from '@tiptap/extensions';
import { ApiError, api } from '../api/client';
import type { PastorNote, PastorNoteTag } from '../api/types';
import { loadBook } from '../bible/data';
import { formatReference, parseReference } from '../bible/reference';
import { ErrorBanner, Spinner } from '../components/Feedback';
import { Icon } from '../components/Icons';
import { useFeedback } from '../feedback/FeedbackProvider';
import { useAsync } from '../hooks/useAsync';
import { printNote } from '../notes/printNote';
import { ScriptureRefs } from '../notes/scriptureRefs';
import { WORDS_PER_MINUTE, speakingMinutes } from '../notes/template';
import { safeHtml } from '../notes/safeHtml';

const SAVE_DELAY_MS = 1200;

type SaveState = 'saved' | 'saving' | 'unsaved' | 'error' | 'conflict';

const SAVE_LABEL: Record<SaveState, string> = {
  saved: 'Saved',
  saving: 'Saving…',
  unsaved: 'Unsaved changes',
  error: 'Could not save',
  conflict: 'Changed in another window'
};

export function NoteEditorPage() {
  const { id } = useParams();
  const note = useAsync(() => api.get<PastorNote>(`/pastor-notes/${id}`), [id]);

  if (note.loading && !note.data) return <Spinner />;
  if (note.error || !note.data) return <ErrorBanner error={note.error ?? new Error('Note not found.')} onRetry={note.reload} />;
  // key: a different note starts a fresh editor
  return <NoteEditor key={note.data.id} initial={note.data} />;
}

function wordsIn(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

function NoteEditor({ initial }: { initial: PastorNote }) {
  const navigate = useNavigate();
  const { toast, confirm } = useFeedback();

  const [title, setTitle] = useState(initial.title === 'Untitled' ? '' : initial.title);
  const [tags, setTags] = useState<string[]>(initial.tags);
  const [tagText, setTagText] = useState('');
  const [preachOn, setPreachOn] = useState(initial.preachOn ?? '');
  const [pinned, setPinned] = useState(initial.isPinned);
  const [status, setStatus] = useState<SaveState>('saved');
  const [stats, setStats] = useState(initial.wordCount);
  const [pulpit, setPulpit] = useState(false);
  const [verse, setVerse] = useState<{ reference: string; x: number; y: number } | null>(null);

  const known = useAsync(() => api.get<PastorNoteTag[]>('/pastor-notes/tags'), []);

  // What the autosave needs to read at the moment it runs, without restarting the timer
  const rowVersion = useRef(initial.rowVersion);
  const timer = useRef<number | undefined>(undefined);
  const inFlight = useRef(false);
  const again = useRef(false);
  const dirty = useRef(false);
  const fields = useRef({ title, tags, preachOn, pinned });
  fields.current = { title, tags, preachOn, pinned };
  const blocked = useRef(false); // a conflict stops autosave until the person reloads

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2, 3] }, link: false }),
      Placeholder.configure({ placeholder: 'Start writing…' }),
      ScriptureRefs.configure({ onOpen: (reference, rect) => setVerse({ reference, x: rect.left, y: rect.bottom }) })
    ],
    content: initial.body,
    shouldRerenderOnTransaction: true,
    editorProps: { attributes: { class: 'note-prose', 'aria-label': 'Note text' } },
    onUpdate: ({ editor: ed }) => {
      setStats(wordsIn(ed.getText({ blockSeparator: ' ' })));
      changed();
    }
  });

  const save = useCallback(async () => {
    if (!editor || blocked.current) return;
    if (inFlight.current) {
      again.current = true; // save once more when this one finishes, with the newest text
      return;
    }
    inFlight.current = true;
    dirty.current = false;
    setStatus('saving');
    try {
      const f = fields.current;
      const saved = await api.put<PastorNote>(`/pastor-notes/${initial.id}`, {
        title: f.title,
        body: editor.getHTML(),
        tags: f.tags,
        isPinned: f.pinned,
        preachOn: f.preachOn || null,
        rowVersion: rowVersion.current
      });
      rowVersion.current = saved.rowVersion;
      setStatus(dirty.current ? 'unsaved' : 'saved');
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        blocked.current = true;
        setStatus('conflict');
      } else {
        dirty.current = true;
        setStatus('error');
      }
    } finally {
      inFlight.current = false;
      if (again.current && !blocked.current) {
        again.current = false;
        void save();
      }
    }
  }, [editor, initial.id]);

  function changed() {
    if (blocked.current) return;
    dirty.current = true;
    setStatus('unsaved');
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void save(), SAVE_DELAY_MS);
  }

  // Title, tags, date and pin changes are saved the same way as typing
  const firstRun = useRef(true);
  useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }
    changed();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [title, tags, preachOn, pinned]);

  // Do not lose the last few seconds of typing when the tab is hidden or the page is left
  useEffect(() => {
    const flush = () => {
      if (dirty.current && !blocked.current) {
        window.clearTimeout(timer.current);
        void save();
      }
    };
    const onHide = () => document.visibilityState === 'hidden' && flush();
    const onLeave = (e: BeforeUnloadEvent) => {
      if (dirty.current && !blocked.current) {
        flush();
        e.preventDefault(); // asks the browser to confirm leaving while a save is still pending
      }
    };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('beforeunload', onLeave);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('beforeunload', onLeave);
      window.clearTimeout(timer.current);
      flush(); // leaving this page inside the app
    };
  }, [save]);

  function addTag(raw: string) {
    const t = raw.replace(/,/g, ' ').trim().toLowerCase().slice(0, 30);
    if (t && !tags.includes(t) && tags.length < 10) setTags([...tags, t]);
    setTagText('');
  }

  async function remove() {
    const ok = await confirm({
      title: 'Delete this note?',
      message: 'The writing is erased and cannot be recovered.',
      confirmLabel: 'Delete',
      tone: 'danger'
    });
    if (!ok) return;
    blocked.current = true;
    window.clearTimeout(timer.current);
    dirty.current = false;
    try {
      await api.del(`/pastor-notes/${initial.id}`);
      navigate('/notes');
    } catch (e) {
      blocked.current = false;
      toast.error(e as Error);
    }
  }

  async function back() {
    // A note that was never written in is not worth keeping
    const empty = !title.trim() && editor?.isEmpty;
    if (empty) {
      blocked.current = true;
      window.clearTimeout(timer.current);
      dirty.current = false;
      await api.del(`/pastor-notes/${initial.id}`).catch(() => undefined);
    }
    navigate('/notes');
  }

  function exportPdf() {
    if (!editor) return;
    if (!printNote(title.trim() || 'Untitled', editor.getHTML(), preachOn || null)) {
      toast.error(new Error('The print window was blocked. Allow pop-ups for this site and try again.'));
    }
  }

  const minutes = speakingMinutes(stats);

  return (
    <>
      <header className="page-header note-head">
        <button type="button" className="btn btn-small" onClick={back}>
          ← Notes
        </button>
        <span className={`save-state ${status}`} role="status">
          {SAVE_LABEL[status]}
          {status === 'error' && (
            <button type="button" className="linklike" onClick={() => void save()}>
              {' '}
              Retry
            </button>
          )}
        </span>
      </header>

      {status === 'conflict' && (
        <div className="banner banner-warning" role="alert">
          This note was changed in another window or device, so saving here is paused to avoid overwriting it.{' '}
          <button type="button" className="linklike" onClick={() => window.location.reload()}>
            Reload the latest
          </button>
        </div>
      )}

      <section className="card note-editor">
        <input
          className="note-title-input"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Title"
          maxLength={200}
          aria-label="Title"
        />

        <div className="note-fields">
          <label className="note-field">
            <span>For Sunday</span>
            <input type="date" value={preachOn} onChange={(e) => setPreachOn(e.target.value)} />
          </label>
          <div className="note-field note-field-tags">
            <span>Tags</span>
            <div className="tag-input">
              {tags.map((t) => (
                <span key={t} className="tag">
                  {t}
                  <button type="button" aria-label={`Remove tag ${t}`} onClick={() => setTags(tags.filter((x) => x !== t))}>
                    ×
                  </button>
                </span>
              ))}
              <input
                value={tagText}
                list="note-tag-options"
                onChange={(e) => (e.target.value.endsWith(',') ? addTag(e.target.value) : setTagText(e.target.value))}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addTag(tagText);
                  }
                }}
                onBlur={() => addTag(tagText)}
                placeholder={tags.length === 0 ? 'Add a tag' : ''}
                aria-label="Add a tag"
              />
              <datalist id="note-tag-options">
                {(known.data ?? []).map((t) => (
                  <option key={t.tag} value={t.tag} />
                ))}
              </datalist>
            </div>
          </div>
        </div>

        {editor && (
          <div className="note-toolbar" role="toolbar" aria-label="Formatting">
            <button
              type="button"
              className={editor.isActive('bold') ? 'on' : ''}
              onClick={() => editor.chain().focus().toggleBold().run()}
              aria-label="Bold"
              aria-pressed={editor.isActive('bold')}
            >
              <b>B</b>
            </button>
            <button
              type="button"
              className={editor.isActive('italic') ? 'on' : ''}
              onClick={() => editor.chain().focus().toggleItalic().run()}
              aria-label="Italic"
              aria-pressed={editor.isActive('italic')}
            >
              <i>I</i>
            </button>
            <button
              type="button"
              className={editor.isActive('underline') ? 'on' : ''}
              onClick={() => editor.chain().focus().toggleUnderline().run()}
              aria-label="Underline"
              aria-pressed={editor.isActive('underline')}
            >
              <u>U</u>
            </button>
            <span className="sep" />
            <button
              type="button"
              className={editor.isActive('heading', { level: 2 }) ? 'on' : ''}
              onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
              aria-label="Heading"
              aria-pressed={editor.isActive('heading', { level: 2 })}
            >
              H2
            </button>
            <button
              type="button"
              className={editor.isActive('heading', { level: 3 }) ? 'on' : ''}
              onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
              aria-label="Subheading"
              aria-pressed={editor.isActive('heading', { level: 3 })}
            >
              H3
            </button>
            <span className="sep" />
            <button
              type="button"
              className={editor.isActive('bulletList') ? 'on' : ''}
              onClick={() => editor.chain().focus().toggleBulletList().run()}
              aria-label="Bulleted list"
              aria-pressed={editor.isActive('bulletList')}
            >
              •
            </button>
            <button
              type="button"
              className={editor.isActive('orderedList') ? 'on' : ''}
              onClick={() => editor.chain().focus().toggleOrderedList().run()}
              aria-label="Numbered list"
              aria-pressed={editor.isActive('orderedList')}
            >
              1.
            </button>
            <button
              type="button"
              className={editor.isActive('blockquote') ? 'on' : ''}
              onClick={() => editor.chain().focus().toggleBlockquote().run()}
              aria-label="Quote"
              aria-pressed={editor.isActive('blockquote')}
            >
              “
            </button>
            <button type="button" onClick={() => editor.chain().focus().setHorizontalRule().run()} aria-label="Divider">
              —
            </button>
            <span className="sep" />
            <button type="button" onClick={() => editor.chain().focus().undo().run()} disabled={!editor.can().undo()} aria-label="Undo">
              ↶
            </button>
            <button type="button" onClick={() => editor.chain().focus().redo().run()} disabled={!editor.can().redo()} aria-label="Redo">
              ↷
            </button>
          </div>
        )}

        <EditorContent editor={editor} />

        <footer className="note-foot">
          <span className="muted small">
            {stats} words
            {stats > 0 && ` · ${minutes < 1 ? 'under a minute' : `about ${minutes} min`} spoken (${WORDS_PER_MINUTE} words a minute)`}
          </span>
          <span className="note-actions">
            <button
              type="button"
              className={`btn btn-small${pinned ? ' btn-primary' : ''}`}
              aria-pressed={pinned}
              onClick={() => setPinned(!pinned)}
            >
              <Icon name="pin" /> {pinned ? 'Pinned' : 'Pin'}
            </button>
            <button type="button" className="btn btn-small" onClick={() => setPulpit(true)}>
              Pulpit mode
            </button>
            <button type="button" className="btn btn-small" onClick={exportPdf}>
              PDF
            </button>
            <button type="button" className="btn btn-small btn-danger" onClick={remove}>
              Delete
            </button>
          </span>
        </footer>
      </section>

      {verse && <VersePopover reference={verse.reference} x={verse.x} y={verse.y} onClose={() => setVerse(null)} />}
      {pulpit && editor && <PulpitMode title={title.trim() || 'Untitled'} html={editor.getHTML()} onClose={() => setPulpit(false)} />}
    </>
  );
}

/** Shows the verse(s) a clicked reference points to, without leaving the note. */
function VersePopover({ reference, x, y, onClose }: { reference: string; x: number; y: number; onClose: () => void }) {
  const navigate = useNavigate();
  const ref = parseReference(reference);
  const root = useRef<HTMLDivElement>(null);
  const [lines, setLines] = useState<{ n: number; text: string }[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!ref || ref.chapter === null) return;
    let cancelled = false;
    loadBook(ref.book.number)
      .then((book) => {
        if (cancelled) return;
        const chapter = book[ref.chapter! - 1] ?? [];
        const start = ref.verseStart ?? 1;
        const end = Math.min(ref.verseEnd ?? (ref.verseStart ? start : chapter.length), chapter.length, start + 14);
        setLines(chapter.slice(start - 1, end).map((text, i) => ({ n: start + i, text })));
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reference]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    const onDown = (e: MouseEvent) => {
      const t = e.target as HTMLElement;
      if (root.current && !root.current.contains(t) && !t.closest('.scripture-ref')) onClose();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('mousedown', onDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('mousedown', onDown);
    };
  }, [onClose]);

  if (!ref || ref.chapter === null) return null;
  const heading = formatReference(ref.book, ref.chapter, ref.verseStart, ref.verseEnd);
  const left = Math.max(8, Math.min(x, window.innerWidth - Math.min(360, window.innerWidth - 16) - 8));

  return (
    <div
      className="verse-pop"
      ref={root}
      role="dialog"
      aria-label={heading}
      style={{ left, top: Math.min(y + 8, window.innerHeight - 220) }}
    >
      <div className="verse-pop-head">
        <strong>{heading}</strong>
        <button type="button" className="linklike" onClick={onClose} aria-label="Close">
          ×
        </button>
      </div>
      {failed ? (
        <p className="muted small">Could not load the verse.</p>
      ) : !lines ? (
        <p className="muted small">Loading…</p>
      ) : (
        <div className="verse-pop-text">
          {lines.map((l) => (
            <p key={l.n}>
              <sup>{l.n}</sup> {l.text}
            </p>
          ))}
        </div>
      )}
      <button
        type="button"
        className="btn btn-small"
        onClick={() =>
          navigate(
            `/bible?b=${ref.book.number}&c=${ref.chapter}${ref.verseStart ? `&v=${ref.verseStart === ref.verseEnd || !ref.verseEnd ? ref.verseStart : `${ref.verseStart}-${ref.verseEnd}`}` : ''}`
          )
        }
      >
        Open in Bible
      </button>
    </div>
  );
}

const PULPIT_SIZES = [1.4, 1.8, 2.3, 2.9, 3.6];

/** Large-type full screen for use at the pulpit. The screen is kept awake where the browser allows it. */
function PulpitMode({ title, html, onClose }: { title: string; html: string; onClose: () => void }) {
  const [size, setSize] = useState(1);
  const [light, setLight] = useState(false);

  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null;
    const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } };
    nav.wakeLock
      ?.request('screen')
      .then((l) => (lock = l))
      .catch(() => undefined);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      void lock?.release();
    };
  }, [onClose]);

  return (
    <div className={`pulpit${light ? ' light' : ''}`} role="dialog" aria-label="Pulpit mode">
      <div className="pulpit-bar">
        <strong>{title}</strong>
        <span>
          <button type="button" onClick={() => setSize((s) => Math.max(0, s - 1))} disabled={size === 0} aria-label="Smaller text">
            A−
          </button>
          <button
            type="button"
            onClick={() => setSize((s) => Math.min(PULPIT_SIZES.length - 1, s + 1))}
            disabled={size === PULPIT_SIZES.length - 1}
            aria-label="Larger text"
          >
            A+
          </button>
          <button type="button" onClick={() => setLight(!light)}>
            {light ? 'Dark' : 'Light'}
          </button>
          <button type="button" onClick={onClose}>
            Close
          </button>
        </span>
      </div>
      {/* html is what the editor itself generated from its own limited set of tags */}
      <div className="pulpit-text note-prose" style={{ fontSize: `${PULPIT_SIZES[size]}rem` }} dangerouslySetInnerHTML={{ __html: safeHtml(html) }} />
    </div>
  );
}
