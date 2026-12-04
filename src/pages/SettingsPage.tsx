import { useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { P } from '../auth/permissions';
import { ChurchDetailsCard } from '../components/ChurchDetailsCard';
import { PlanCard } from '../components/PlanCard';
import { ChangePasswordForm } from '../components/ChangePasswordForm';
import { PinForm } from '../components/PinForm';
import { PushToggle } from '../components/PushToggle';
import { ThemePreview } from '../components/ThemePreview';
import { originOf, useTheme, type ThemePreference } from '../theme';

interface Option {
  value: ThemePreference;
  label: string;
  note: string;
}

const CLASSIC: Option[] = [
  { value: 'system', label: 'Same as device', note: 'Follows your device and changes with it' },
  { value: 'light', label: 'Light', note: 'Clean and bright' },
  { value: 'dark', label: 'Dark', note: 'Easy on the eyes at night' }
];

const CHURCH: Option[] = [
  { value: 'matte', label: 'Matte Stone', note: 'Flat chapel-stone greys with altar-cloth wine' },
  { value: 'summer', label: 'Summer Linen', note: 'Sun-washed linen, terracotta and sea blue' },
  { value: 'spring', label: 'Spring Garden', note: 'Fresh greens with a touch of blossom pink' },
  { value: 'crimson', label: 'Crimson Velvet', note: 'Deep burgundy and rich red on soft blush' }
];

type TabId = 'customization' | 'notifications' | 'security' | 'church' | 'plans';

export function SettingsPage() {
  const { pref, choose } = useTheme();
  const { can } = useAuth();
  const [params, setParams] = useSearchParams();

  const canManageChurch = can(P.churchProfile);
  const tabs: { id: TabId; label: string }[] = [
    { id: 'customization', label: 'Customization' },
    { id: 'notifications', label: 'Notifications' },
    { id: 'security', label: 'Security' },
    ...(canManageChurch ? [{ id: 'church' as const, label: 'Church' }, { id: 'plans' as const, label: 'Plans' }] : [])
  ];
  const wanted = params.get('tab');
  const tab: TabId = tabs.some((t) => t.id === wanted) ? (wanted as TabId) : 'customization';

  // On a phone the later tabs start off screen: bring the open one into view (a notification can land on "Plans")
  const tabList = useRef<HTMLDivElement>(null);
  useEffect(() => {
    tabList.current?.querySelector('.active')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [tab, canManageChurch]);

  function pick(id: TabId) {
    setParams(id === 'customization' ? {} : { tab: id }, { replace: true });
  }

  function card(o: Option) {
    const selected = pref === o.value;
    return (
      <button key={o.value} type="button" className="theme-card" aria-pressed={selected} onClick={(e) => choose(o.value, originOf(e.currentTarget))}>
        {o.value === 'system' ? (
          <div className="theme-split">
            <ThemePreview name="light" />
            <ThemePreview name="dark" />
          </div>
        ) : (
          <ThemePreview name={o.value} />
        )}
        <span className="theme-card-name">
          {o.label}
          {selected && <span className="tick">Selected</span>}
        </span>
        <span className="theme-card-note">{o.note}</span>
      </button>
    );
  }

  return (
    <>
      <header className="page-header">
        <h1>Settings</h1>
      </header>

      <div ref={tabList} className="set-tabs" role="tablist" aria-label="Settings sections">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`set-tab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls="set-panel"
            className={tab === t.id ? 'active' : ''}
            onClick={() => pick(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div id="set-panel" className="panel-in" role="tabpanel" aria-labelledby={`set-tab-${tab}`} key={tab}>
        {tab === 'customization' && (
          <>
            <section className="card form">
              <h2>Appearance</h2>
              <p className="muted small">Choose how the app looks. It is remembered on this device.</p>

              <h3 className="theme-group">Classic</h3>
              <div className="theme-grid" role="group" aria-label="Classic themes">
                {CLASSIC.map(card)}
              </div>

              <h3 className="theme-group">Church themes</h3>
              <div className="theme-grid" role="group" aria-label="Church themes">
                {CHURCH.map(card)}
              </div>
            </section>
          </>
        )}

        {tab === 'notifications' && (
          <section className="card form">
            <h2>Alerts on this device</h2>
            <PushToggle />
            <p className="muted small">
              This is for this browser or app only. To get alerts on another phone or computer, open Overseer there and turn them on too.
            </p>
          </section>
        )}

        {tab === 'security' && (
          <>
            <PinForm />
            <ChangePasswordForm />
          </>
        )}

        {tab === 'church' && canManageChurch && <ChurchDetailsCard />}

        {tab === 'plans' && canManageChurch && <PlanCard />}
      </div>
    </>
  );
}
