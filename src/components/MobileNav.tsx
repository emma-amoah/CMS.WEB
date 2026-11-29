import { useEffect, useState, type CSSProperties } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { Icon, type IconName } from './Icons';

export interface MobileNavItem {
  to: string;
  label: string;
  icon: IconName;
  end?: boolean;
}

/** The bar has five slots. When everything fits it all sits on the bar; otherwise four pages and "More". */
const SLOTS = 5;

// Settings is reached from My profile, so it does not take a slot here
const ACCOUNT: MobileNavItem[] = [{ to: '/me', label: 'My profile', icon: 'profile', end: true }];

/**
 * Floating, pinned bottom bar for phones. The desktop sidebar is hidden at this width
 * (see the max-width: 760px block in index.css).
 */
export function MobileNav({ items }: { items: MobileNavItem[] }) {
  const location = useLocation();
  const [open, setOpen] = useState(false);

  // Going to another page closes the sheet
  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  // Pages first, then the account links, so a user with few pages (a member) gets them all on the bar
  const all = [...items, ...ACCOUNT];
  const needsMore = all.length > SLOTS;
  const bar = needsMore ? all.slice(0, SLOTS - 1) : all;
  const rest = needsMore ? all.slice(SLOTS - 1) : [];
  const moreActive = rest.some((item) => location.pathname.startsWith(item.to) && item.to !== '/');
  const linkClass = ({ isActive }: { isActive: boolean }) => `mnav-link${isActive ? ' active' : ''}`;
  const sheetClass = ({ isActive }: { isActive: boolean }) => `mnav-tile${isActive ? ' active' : ''}`;

  return (
    <div className="mnav-root">
      {open && needsMore && <button type="button" className="mnav-scrim" aria-label="Close menu" onClick={() => setOpen(false)} />}

      {open && needsMore && (
        <div className="mnav-sheet" role="dialog" aria-label="More pages">
          <div className="mnav-grid">
            {rest.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end} className={sheetClass}>
                <Icon name={item.icon} />
                <span>{item.label}</span>
              </NavLink>
            ))}
          </div>
        </div>
      )}

      <nav className="mnav" aria-label="Main" style={{ '--mnav-n': bar.length + (needsMore ? 1 : 0) } as CSSProperties}>
        {bar.map((item) => (
          <NavLink key={item.to} to={item.to} end={item.end} className={linkClass}>
            <Icon name={item.icon} />
            <span>{item.label}</span>
          </NavLink>
        ))}
        {needsMore && (
          <button
            type="button"
            className={`mnav-link${open || moreActive ? ' active' : ''}`}
            aria-expanded={open}
            aria-label={open ? 'Close menu' : 'More'}
            onClick={() => setOpen((v) => !v)}
          >
            <Icon name={open ? 'close' : 'more'} />
            <span>{open ? 'Close' : 'More'}</span>
          </button>
        )}
      </nav>
    </div>
  );
}
