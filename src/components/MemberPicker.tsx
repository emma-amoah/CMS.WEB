import { useEffect, useState } from 'react';
import { api } from '../api/client';
import type { MemberLookup } from '../api/types';

interface Props {
  id: string;
  value: MemberLookup | null;
  onChange: (member: MemberLookup | null) => void;
  emptyLabel?: string;
}

/** Search-as-you-type member chooser backed by GET /members/lookup (max 20 results). */
export function MemberPicker({ id, value, onChange, emptyLabel = 'Nobody selected' }: Props) {
  const [query, setQuery] = useState('');
  const [matches, setMatches] = useState<MemberLookup[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setMatches([]);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      api
        .get<MemberLookup[]>('/members/lookup', { q })
        .then((result) => {
          if (cancelled) return;
          setError(null);
          setMatches(result);
        })
        .catch((e: Error) => !cancelled && setError(e.message));
    }, 300);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query]);

  return (
    <div className="member-picker">
      <div className="picked">
        {value ? (
          <>
            <strong>{value.fullName}</strong>
            <button type="button" className="btn btn-small" onClick={() => onChange(null)}>
              Clear
            </button>
          </>
        ) : (
          <span className="muted">{emptyLabel}</span>
        )}
      </div>

      <input
        id={id}
        type="search"
        placeholder="Search by name (2+ letters)"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        aria-label="Search members"
      />
      {error && <div className="field-error">{error}</div>}

      {matches.length > 0 && (
        <ul className="pick-list">
          {matches.map((m) => (
            <li key={m.id}>
              <button
                type="button"
                onClick={() => {
                  onChange(m);
                  setQuery('');
                  setMatches([]);
                }}
              >
                {m.fullName}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
