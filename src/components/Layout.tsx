import { useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import type { RoleName } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { P } from '../auth/permissions';
import type { Permission } from '../auth/permissions';
import { ErrorBoundary } from './ErrorBoundary';
import { SubscriptionBanner } from './SubscriptionBanner';
import { SidebarBrand } from '../branding/BrandLogo';
import { GlobalSearch } from './GlobalSearch';
import { MobileNav } from './MobileNav';
import { useMyPhoto } from '../hooks/useMyPhoto';
import { Icon, type IconName } from './Icons';
import { TopbarBrand } from '../branding/BrandLogo';
import { ThemeToggle } from './ThemeToggle';
import { NotificationBell } from './NotificationBell';
import { SyncStatusIndicator } from './SyncStatusIndicator';

const STORAGE_KEY = 'cms.sidebarCollapsed';

function readCollapsed(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false; // storage can be blocked; the sidebar just starts expanded
  }
}

interface NavEntry {
  to: string;
  label: string;
  icon: IconName;
  end?: boolean;
  /** omitted = every signed-in user; otherwise the person's role must allow at least one of these abilities */
  can?: Permission[];
  /** hidden for these roles (the platform operator has no member home) */
  hideFor?: RoleName[];
  /** hidden when the role allows one of these (people with the dashboard do not need the member home) */
  hideWhenCan?: Permission[];
}

// The API enforces the same rules; this only decides what to show
const NAV: NavEntry[] = [
  { to: '/', label: 'Home', icon: 'house', end: true, hideFor: ['SuperAdmin'], hideWhenCan: [P.reportsView] },
  {
    to: '/',
    label: 'Dashboard',
    icon: 'dashboard',
    end: true,
    can: [P.reportsView]
  },
  {
    to: '/members',
    label: 'Members',
    icon: 'members',
    can: [P.membersView]
  },
  {
    to: '/gatherings',
    label: 'Attendance',
    icon: 'attendance',
    can: [P.attendanceManage]
  },
  {
    to: '/giving',
    label: 'Giving',
    icon: 'giving',
    can: [P.givingManage, P.reportsView]
  },
  {
    to: '/reports',
    label: 'Reports',
    icon: 'reports',
    can: [P.reportsView, P.reportsAttendance]
  },
  { to: '/give', label: 'Give', icon: 'giving' },
  { to: '/calendar', label: 'Calendar', icon: 'calendar' },
  { to: '/bible', label: 'Bible', icon: 'book' },
  { to: '/notes', label: 'Notes', icon: 'edit', can: [P.pastorNotesUse] },
  { to: '/ministries', label: 'Ministries', icon: 'ministries' },
  { to: '/messages', label: 'Messages', icon: 'message', can: [P.smsSend] },
  { to: '/users', label: 'Users', icon: 'users', can: [P.usersManage] },
  { to: '/roles', label: 'Roles', icon: 'key', can: [P.rolesManage] }
];

function initials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join('') || '?'
  );
}

export function Layout() {
  const location = useLocation();
  const { user, hasAnyRole, can } = useAuth();
  const photo = useMyPhoto();

  const [collapsed, setCollapsed] = useState(readCollapsed);

  function toggle() {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(STORAGE_KEY, next ? '1' : '0');
      } catch {
        // not persisted, still works for this visit
      }
      return next;
    });
  }

  const linkClass = ({ isActive }: { isActive: boolean }) => `nav-link${isActive ? ' active' : ''}`;
  const visible = NAV.filter(
    (item) =>
      (!item.can || can(...item.can)) &&
      !(item.hideFor && hasAnyRole(...item.hideFor)) &&
      !(item.hideWhenCan && can(...item.hideWhenCan))
  );
  // When the labels are hidden, the tooltip carries the name
  const tip = (label: string) => (collapsed ? label : undefined);

  return (
    <div className={`shell${collapsed ? ' collapsed' : ''}`}>
      <aside className="sidebar">
        <SidebarBrand collapsed={collapsed} />

        <nav className="nav" aria-label="Main">
          {visible.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} className={linkClass} title={tip(item.label)} aria-label={item.label}>
              <Icon name={item.icon} />
              <span className="label">{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-user">
            <div className="user-name">{user?.fullName}</div>
            <div className="small muted">{user?.roleName ?? user?.roles.join(', ')}</div>
          </div>
          <div className="user-initials" title={user?.fullName} aria-hidden="true">
            {photo ? <img src={photo} alt="" /> : initials(user?.fullName ?? '')}
          </div>

          <NavLink to="/me" end className={linkClass} title={tip('My profile')} aria-label="My profile">
            <Icon name="profile" />
            <span className="label">My profile</span>
          </NavLink>
          <NavLink to="/settings" className={linkClass} title={tip('Settings')} aria-label="Settings">
            <Icon name="settings" />
            <span className="label">Settings</span>
          </NavLink>
          <button
            type="button"
            className="nav-link sidebar-btn collapse-toggle"
            title={collapsed ? 'Expand sidebar' : undefined}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!collapsed}
            onClick={toggle}
          >
            <Icon name={collapsed ? 'expand' : 'collapse'} />
            <span className="label">Collapse</span>
          </button>
        </div>
      </aside>

      <main className="content">
        <header className="topbar">
          <TopbarBrand />
          <GlobalSearch pages={visible.map((item) => ({ to: item.to, label: item.label }))} />
          <div className="topbar-right">
            <span className="topbar-date">
              {new Date().toLocaleDateString('en-GB', {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
                year: 'numeric'
              })}
            </span>
            <SyncStatusIndicator />
            <ThemeToggle />
            <NotificationBell />
            <NavLink to="/me" end className="topbar-avatar" aria-label="My profile" title={user?.fullName}>
              {photo ? <img src={photo} alt="" /> : initials(user?.fullName ?? '')}
            </NavLink>
          </div>
        </header>
        <SubscriptionBanner />
        <ErrorBoundary key={location.pathname} scope="page">
          <div className="page-reveal">
            <Outlet />
          </div>
        </ErrorBoundary>
      </main>

      <MobileNav items={visible.map(({ to, label, icon, end }) => ({ to, label, icon, end }))} />
    </div>
  );
}
