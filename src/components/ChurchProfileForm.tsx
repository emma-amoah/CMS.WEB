import { useRef, useState, type FormEvent } from 'react';
import { useFeedback } from '../feedback/FeedbackProvider';
import { api, API_ROOT } from '../api/client';
import { monogram, PRODUCT_NAME, useBranding } from '../branding/BrandingContext';
import { useAsync } from '../hooks/useAsync';
import { ErrorBanner, Spinner } from './Feedback';
import { Field } from './Field';
import { UpgradeNotice } from './UpgradeNotice';
import { useEntitlements } from '../entitlements/EntitlementsContext';

interface ChurchProfile {
  name: string | null;
  hasLogo: boolean;
  hasDarkLogo: boolean;
  version: string;
}

const MAX_BYTES = 2 * 1024 * 1024;
const MAX_SIDE = 512;
const ACCEPT = 'image/png,image/jpeg,image/webp';

/** Reads the first bytes, so a renamed file or an SVG is refused whatever its extension says. */
async function looksLikeImage(file: File): Promise<boolean> {
  const b = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const png = b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
  const jpg = b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
  const webp = b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45;
  return png || jpg || webp;
}

/** Scales the picture down and re-saves it as a PNG, which also drops any hidden metadata (camera, location). */
async function prepare(file: File): Promise<Blob> {
  if (file.size > MAX_BYTES) throw new Error('That file is larger than 2 MB. Choose a smaller picture.');
  if (!(await looksLikeImage(file))) throw new Error('Use a PNG, JPG or WebP picture. SVG files are not accepted.');

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error('That picture could not be read. Try another file.');
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('That picture could not be prepared. Try another file.');
  return blob;
}

const PREVIEWS = ['light', 'dark', 'matte', 'summer', 'spring'] as const;

/** Settings > Church profile (Admin and Pastor). */
export function ChurchProfileForm() {
  const { ent } = useEntitlements();
  if (ent && !ent.allowCustomBranding) {
    return (
      <section className="card form">
        <h2>Church profile</h2>
        <p className="muted small">OVERSEER shows its own name and logo until your plan includes your own.</p>
        <UpgradeNotice feature="Your own church name and logo" planName={ent.planName} />
      </section>
    );
  }
  return <ChurchProfileEditor />;
}

function ChurchProfileEditor() {
  const { toast } = useFeedback();
  const { refresh, churchCode } = useBranding();
  const profile = useAsync(() => api.get<ChurchProfile>('/church-profile'), []);
  const [name, setName] = useState<string | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<{ light?: string; dark?: string }>({});
  const lightInput = useRef<HTMLInputElement>(null);
  const darkInput = useRef<HTMLInputElement>(null);

  if (profile.loading && !profile.data) return <Spinner label="Loading church profile..." />;
  if (profile.error && !profile.data) return <ErrorBanner error={profile.error} onRetry={profile.reload} />;
  const data = profile.data!;
  const shownName = name ?? data.name ?? '';
  const display = shownName || PRODUCT_NAME;

  const logoPath = (dark: boolean) => {
    const params = new URLSearchParams({ v: data.version });
    if (dark) params.set('dark', 'true');
    if (churchCode) params.set('code', churchCode);
    return `${API_ROOT}/branding/logo?${params}`;
  };
  const lightSrc = pending.light ?? (data.hasLogo ? logoPath(false) : null);
  const darkSrc = pending.dark ?? (data.hasDarkLogo ? logoPath(true) : null);

  async function saved(message: string) {
    toast.success(message);
    setPending({});
    profile.reload();
    await refresh();
  }

  async function saveName(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await api.put('/church-profile', { name: shownName.trim() || null });
      setName(null);
      await saved('Church name saved.');
    } catch (err) {
      setError(err as Error);
    } finally {
      setBusy(false);
    }
  }

  async function pick(file: File | undefined, dark: boolean) {
    if (!file) return;
    setError(null);
    setBusy(true);
    try {
      const blob = await prepare(file);
      const form = new FormData();
      form.append('file', blob, 'logo.png');
      await api.upload(`/church-profile/logo${dark ? '?dark=true' : ''}`, form);
      await saved(dark ? 'Dark-background logo saved.' : 'Logo saved.');
    } catch (err) {
      setError(err as Error);
    } finally {
      setBusy(false);
      if (lightInput.current) lightInput.current.value = '';
      if (darkInput.current) darkInput.current.value = '';
    }
  }

  async function remove(dark: boolean) {
    setError(null);
    setBusy(true);
    try {
      await api.del(`/church-profile/logo${dark ? '?dark=true' : ''}`);
      await saved('Logo removed.');
    } catch (err) {
      setError(err as Error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card form">
      <h2>Church profile</h2>
      <p className="muted small">
        Your church's name and logo appear at the top of the menu, on the sign-in page, in the browser tab and on printed reports.
      </p>
      <ErrorBanner error={error} />

      <form onSubmit={saveName} className="narrow-form">
        <Field label="Church name" htmlFor="churchName" hint="Leave empty to show OVERSEER.">
          <input id="churchName" maxLength={80} value={shownName} onChange={(e) => setName(e.target.value)} />
        </Field>
        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={busy || shownName.trim() === (data.name ?? '')}>
            Save name
          </button>
        </div>
      </form>

      <h3 className="theme-group">Logo</h3>
      <p className="muted small">
        PNG, JPG or WebP, up to 2 MB. A square or wide picture with a transparent background works best. It is resized for you.
      </p>
      <div className="logo-actions">
        <input ref={lightInput} type="file" accept={ACCEPT} hidden onChange={(e) => void pick(e.target.files?.[0], false)} />
        <button type="button" className="btn" disabled={busy} onClick={() => lightInput.current?.click()}>
          {data.hasLogo ? 'Replace logo' : 'Upload logo'}
        </button>
        {data.hasLogo && (
          <button type="button" className="btn btn-danger-outline" disabled={busy} onClick={() => void remove(false)}>
            Remove
          </button>
        )}
      </div>

      <h3 className="theme-group">Logo for dark backgrounds (optional)</h3>
      <p className="muted small">
        The menu is always dark. If your logo has dark lettering it can disappear there, so add a light version here.
      </p>
      <div className="logo-actions">
        <input ref={darkInput} type="file" accept={ACCEPT} hidden onChange={(e) => void pick(e.target.files?.[0], true)} />
        <button type="button" className="btn" disabled={busy || !data.hasLogo} onClick={() => darkInput.current?.click()}>
          {data.hasDarkLogo ? 'Replace dark version' : 'Upload dark version'}
        </button>
        {data.hasDarkLogo && (
          <button type="button" className="btn btn-danger-outline" disabled={busy} onClick={() => void remove(true)}>
            Remove
          </button>
        )}
      </div>

      <h3 className="theme-group">Preview</h3>
      <p className="muted small">Menu (left, uses the dark version if you added one) and sign-in (right) on every theme.</p>
      <div className="logo-previews-wrap">
        {/* the menu is dark in every theme, so it shows the dark version; the page area shows the normal one */}
        <div className="logo-previews" aria-label="How the logo looks on each theme">
          {PREVIEWS.map((theme) => (
            <div key={theme} className="logo-preview" data-theme-preview={theme}>
              <div className="logo-preview-side">
                {darkSrc || lightSrc ? <img src={darkSrc ?? lightSrc ?? ''} alt="" /> : <span>{monogram(display)}</span>}
              </div>
              <div className="logo-preview-main">
                {lightSrc ? <img src={lightSrc} alt="" /> : <span className="logo-preview-mono">{monogram(display)}</span>}
              </div>
              <span className="logo-preview-name">{theme}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
