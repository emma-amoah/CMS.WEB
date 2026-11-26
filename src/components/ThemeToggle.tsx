import { originOf, useTheme } from '../theme';
import { Icon } from './Icons';

/** Quick light/dark switch for the signed-out pages. Signed-in users change this under Settings. */
export function ThemeToggle() {
  const { effective, choose } = useTheme();
  const label = effective === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';
  return (
    <button
      type="button"
      className="theme-toggle"
      onClick={(e) => choose(effective === 'dark' ? 'light' : 'dark', originOf(e.currentTarget))}
      aria-label={label}
      title={label}
    >
      <Icon name={effective === 'dark' ? 'sun' : 'moon'} />
    </button>
  );
}
