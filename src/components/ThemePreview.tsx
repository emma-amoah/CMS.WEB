/** A tiny mock-up of the app (sidebar, card, button, chart colours) drawn with the theme's own colours. */
export function ThemePreview({ name }: { name: 'light' | 'dark' | 'matte' | 'summer' | 'spring' | 'crimson' }) {
  return (
    <div className="theme-preview" data-theme-preview={name} aria-hidden="true">
      <div className="tp-side">
        <i />
        <i />
        <i />
        <i />
      </div>
      <div className="tp-main">
        <div className="tp-card">
          <i />
          <b />
        </div>
        <div className="tp-dots">
          <span style={{ background: 'var(--c-teal)' }} />
          <span style={{ background: 'var(--c-blue)' }} />
          <span style={{ background: 'var(--c-orange)' }} />
          <span style={{ background: 'var(--c-purple)' }} />
          <span style={{ background: 'var(--c-rose)' }} />
        </div>
      </div>
    </div>
  );
}
