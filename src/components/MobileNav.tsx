import { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { Icon, type IconName } from './Icons';

export interface MobileNavItem {
  to: string;
  label: string;
  icon: IconName;
  end?: boolean;
}

/** How many sections sit on the bar itself; the rest go behind "More" */
const BAR_SLOTS = 4;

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

  const bar = items.slice(0, BAR_SLOTS);
  const rest = items.slice(BAR_SLOTS);
  const moreActive = rest.some((item) => location.pathname.startsWith(item.to) && item.to !== '/');
  const linkClass = ({ isActive }: { isActive: boolean }) => `mnav-link${isActive ? ' active' : ''}`;
  const sheetClass = ({ isActive }: { isActive: boolean }) => `mnav-tile${isActive ? ' active' : ''}`;

  return (
    <div className="mnav-root">
      {open && <button type="button" className="mnav-scrim" aria-label="Close menu" onClick={() => setOpen(false)} />}

      {open && (
        <div className="mnav-sheet" role="dialog" aria-label="More pages">
          <div className="mnav-grid">
            {rest.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end} className={sheetClass}>
                <Icon name={item.icon} />
                <span>{item.label}</span>
              </NavLink>
            ))}
            <NavLink to="/me" end className={sheetClass}>
              <Icon name="profile" />
              <span>My profile</span>
            </NavLink>
            <NavLink to="/settings" className={sheetClass}>
              <Icon name="settings" />
              <span>Settings</span>
            </NavLink>
          </div>
        </div>
      )}

      <nav className="mnav" aria-label="Main">
        {bar.map((item) => (
          <NavLink key={item.to} to={item.to} end={item.end} className={linkClass}>
            <Icon name={item.icon} />
            <span>{item.label}</span>
          </NavLink>
        ))}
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
      </nav>
    </div>
  );
}
