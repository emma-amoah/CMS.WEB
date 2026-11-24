import { useAuth } from '../auth/AuthContext';
import { PlanCard } from '../components/PlanCard';
import { ChurchProfileForm } from '../components/ChurchProfileForm';
import { ChangePasswordForm } from '../components/ChangePasswordForm';
import { PinForm } from '../components/PinForm';
import { ThemePreview } from '../components/ThemePreview';
import { useTheme, type ThemePreference } from '../theme';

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

export function SettingsPage() {
  const { pref, choose } = useTheme();
  const { hasAnyRole } = useAuth();

  function card(o: Option) {
    const selected = pref === o.value;
    return (
      <button key={o.value} type="button" className="theme-card" aria-pressed={selected} onClick={() => choose(o.value)}>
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

      {hasAnyRole('Admin', 'Pastor') && <ChurchProfileForm />}
      {hasAnyRole('Admin', 'Pastor') && <PlanCard />}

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

      <PinForm />
      <ChangePasswordForm />
    </>
  );
}
