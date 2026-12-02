import { useEffect, useId, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import type { Member, Ministry, Paged } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { P } from '../auth/permissions';
import { Icon } from './Icons';

interface PageLink {
  to: string;
  label: string;
}

interface Found {
  members: Member[];
  ministries: Ministry[];
}

const EMPTY: Found = { members: [], ministries: [] };
const MIN_LENGTH = 2;

/**
 * Search box in the top bar. It asks the API's existing members and ministries lists
 * (their `search` filter), and matches page names here, so no extra server code is needed.
 */
export function GlobalSearch({ pages }: { pages: PageLink[] }) {
  const { can } = useAuth();
  const navigate = useNavigate();
  const listId = useId();
  const box = useRef<HTMLDivElement>(null);
  const latest = useRef(0);
  const canSeeMembers = can(P.membersView);

  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  // phones only: the box shrinks to an icon until it is tapped
  const [expanded, setExpanded] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const [found, setFound] = useState<Found>(EMPTY);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  const query = text.trim();
  const ready = query.length >= MIN_LENGTH;

  // Wait for a pause in typing, and ignore an answer that a newer search has replaced
  useEffect(() => {
    if (!ready) return;
    const ticket = ++latest.current;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setFailed(false);
      const [members, ministries] = await Promise.allSettled([
        canSeeMembers
          ? api.get<Paged<Member>>('/members', {
              search: query,
              pageSize: 5,
              archived: false
            })
          : Promise.resolve(null),
        api.get<Paged<Ministry>>('/ministries', { search: query, pageSize: 5 })
      ]);
      if (ticket !== latest.current) return;
      setFound({
        members: members.status === 'fulfilled' && members.value ? members.value.items : [],
        ministries: ministries.status === 'fulfilled' ? ministries.value.items : []
      });
      setFailed(members.status === 'rejected' && ministries.status === 'rejected');
      setLoading(false);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [query, ready, canSeeMembers]);

  // Close when clicking elsewhere
  useEffect(() => {
    function onDown(e: MouseEvent) {
      if (box.current && !box.current.contains(e.target as Node)) {
        setOpen(false);
        setExpanded(false);
      }
    }
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  const lower = query.toLowerCase();
  const pageHits = ready ? pages.filter((p) => p.label.toLowerCase().includes(lower)).slice(0, 4) : [];
  const total = pageHits.length + found.members.length + found.ministries.length;

  function done() {
    setOpen(false);
    setExpanded(false);
    setText('');
    setFound(EMPTY);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Escape') {
      setOpen(false);
      setExpanded(false);
    } else if (e.key === 'Enter' && ready) {
      const first =
        pageHits[0]?.to ??
        (found.members[0] && `/members/${found.members[0].id}`) ??
        (found.ministries[0] && `/ministries/${found.ministries[0].id}`);
      if (first) {
        navigate(first);
        done();
      }
    }
  }

  return (
    <div className={`search${expanded ? ' search-open' : ''}`} ref={box} role="search">
      <button
        type="button"
        className="search-toggle"
        aria-label="Search"
        aria-expanded={expanded}
        onClick={() => {
          setExpanded(true);
          // the input is shown by the next render
          window.setTimeout(() => input.current?.focus(), 0);
        }}
      >
        <Icon name="search" />
      </button>
      <Icon name="search" />
      <input
        ref={input}
        type="search"
        value={text}
        placeholder={canSeeMembers ? 'Search members, ministries, pages' : 'Search ministries, pages'}
        aria-label="Search"
        aria-controls={listId}
        aria-expanded={open && ready}
        autoComplete="off"
        onChange={(e) => {
          setText(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
      />
      <button
        type="button"
        className="search-close"
        aria-label="Close search"
        onClick={() => {
          setExpanded(false);
          setOpen(false);
        }}
      >
        <Icon name="close" />
      </button>
      {open && ready && (
        <div className="search-results" id={listId} aria-live="polite">
          {pageHits.length > 0 && <div className="search-group">Pages</div>}
          {pageHits.map((p) => (
            <Link key={p.to} to={p.to} className="search-item" onClick={done}>
              {p.label}
            </Link>
          ))}
          {found.members.length > 0 && <div className="search-group">Members</div>}
          {found.members.map((m) => (
            <Link key={m.id} to={`/members/${m.id}`} className="search-item" onClick={done}>
              {m.fullName}
              {(m.phone || m.email) && <span className="small muted">{m.phone ?? m.email}</span>}
            </Link>
          ))}
          {found.ministries.length > 0 && <div className="search-group">Ministries</div>}
          {found.ministries.map((m) => (
            <Link key={m.id} to={`/ministries/${m.id}`} className="search-item" onClick={done}>
              {m.name}
              <span className="small muted">{m.activeMemberCount} members</span>
            </Link>
          ))}
          {loading && total === 0 && <p className="search-empty">Searching...</p>}
          {!loading && failed && <p className="search-empty">Could not search right now.</p>}
          {!loading && !failed && total === 0 && <p className="search-empty">Nothing found for "{query}".</p>}
        </div>
      )}
    </div>
  );
}
