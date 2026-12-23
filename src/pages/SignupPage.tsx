import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ApiError, api } from '../api/client';
import { AuthBrand } from '../branding/BrandLogo';
import { storeChurchCode } from '../branding/BrandingContext';
import { ChurchLocationFields, EMPTY_LOCATION, locationPayload, type ChurchLocation } from '../components/ChurchLocationFields';
import { ThemeToggle } from '../components/ThemeToggle';
import { ErrorBanner } from '../components/Feedback';
import { Field } from '../components/Field';
import { PasswordInput, checkNewPassword } from '../components/PasswordInput';
import { PlanComparison } from '../components/PlanComparison';

interface SignUpResponse {
  email: string;
  churchCode: string;
  trialDays: number;
}

interface CodeCheck {
  code: string;
  available: boolean;
  reason: string | null;
}

/** "Christ Temple, Accra!" -> "christ-temple-accra". The API makes the final decision; this only suggests. */
function suggestCode(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 30)
    .replace(/-+$/, '');
}

/** "Christ Temple" -> "CT". The same rule as the API, which has the final say. */
function suggestPrefix(name: string): string {
  const words = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f']/g, '')
    .toUpperCase()
    .split(/[^A-Z]+/)
    .filter(Boolean);
  const meaningful = words.filter((w) => !['THE', 'OF', 'AND', 'IN', 'FOR'].includes(w));
  if (meaningful.length >= 2) return meaningful.slice(0, 4).map((w) => w[0]).join('');
  const one = meaningful[0] ?? words[0] ?? '';
  return one.length >= 2 ? one.slice(0, 2) : '';
}

/** A church starts its own free trial. The back office can still create churches by hand. */
/** The same choices as the API. */
const CHURCH_ROLES = ['General Overseer / Head Pastor', 'Branch Pastor', 'Church Administrator', 'Secretary', 'Finance Officer'];

/** 0 or +233, then nine digits starting 2, 3 or 5. Spaces, hyphens and brackets are ignored. */
const isGhanaPhone = (value: string) => /^(0|\+?233)[235]\d{8}$/.test(value.replace(/[\s\-()]/g, ''));

export function SignupPage() {
  const [churchName, setChurchName] = useState('');
  const [code, setCode] = useState('');
  const [codeEdited, setCodeEdited] = useState(false);
  const [codeCheck, setCodeCheck] = useState<CodeCheck | null>(null);
  const [location, setLocation] = useState<ChurchLocation>(EMPTY_LOCATION);
  const [prefix, setPrefix] = useState('');
  const [prefixEdited, setPrefixEdited] = useState(false);
  const shownPrefix = prefixEdited ? prefix : suggestPrefix(churchName);
  const [structure, setStructure] = useState('');
  const [parent, setParent] = useState('');
  const [role, setRole] = useState('');
  const [authorised, setAuthorised] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<SignUpResponse | null>(null);
  const [resent, setResent] = useState(false);
  const fieldErrors = error instanceof ApiError ? error.fieldErrors : {};

  // The message sits at the top of a long form: bring it into view
  useEffect(() => {
    if (error) document.querySelector('.signup-card h1')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [error]);

  // Until the church types its own code, follow the name
  useEffect(() => {
    if (!codeEdited) setCode(suggestCode(churchName));
  }, [churchName, codeEdited]);

  // Is the code free? Asked a moment after typing stops
  useEffect(() => {
    if (code.length < 3) {
      setCodeCheck(null);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      api
        .get<CodeCheck>('/signup/code', { code })
        .then((r) => !cancelled && setCodeCheck(r))
        .catch(() => !cancelled && setCodeCheck(null));
    }, 400);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [code]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const problem = checkNewPassword(password, confirm);
    if (problem) {
      setError(new Error(problem.replace('The new password', 'The password')));
      return;
    }
    const missing = !structure
      ? 'Choose the church type.'
      : structure === 'Branch' && !parent.trim()
        ? 'Enter the name of your denomination.'
        : !role
          ? 'Choose your role in the church.'
          : !isGhanaPhone(phone)
            ? 'Enter a Ghana phone number, such as 024 123 4567 or +233 24 123 4567.'
            : null;
    if (missing) {
      setError(new Error(missing));
      return;
    }
    setBusy(true);
    try {
      const r = await api.post<SignUpResponse>(
        '/signup',
        {
          churchName: churchName.trim(),
          churchCode: code || null,
          dateFounded: location.foundedOn || null,
          region: location.region,
          town: location.town.trim(),
          area: locationPayload(location).area,
          memberIdPrefix: shownPrefix || null,
          fullName: fullName.trim(),
          email: email.trim(),
          phone: phone.trim(),
          structure,
          parentDenomination: structure === 'Branch' ? parent.trim() : null,
          role,
          confirmAuthority: authorised,
          password,
          acceptTerms: accepted
        },
        false
      );
      storeChurchCode(r.churchCode);
      setDone(r);
    } catch (err) {
      setError(err as Error);
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    try {
      await api.post('/signup/resend', { email: done?.email }, false);
      setResent(true);
    } catch {
      // the same quiet answer as always; nothing useful to tell
    }
  }

  if (done) {
    return (
      <div className="login-wrap">
        <div className="auth-theme">
          <ThemeToggle />
        </div>
        <div className="card login-card">
          <AuthBrand bare />
          <h1>Check your email</h1>
          <p className="muted">
            We sent a confirmation link to <strong>{done.email}</strong>. Open it to start your {done.trialDays}-day free trial.
          </p>
          <p className="muted">
            Your church code is <strong>{done.churchCode}</strong>. Staff need it to sign in, so keep it handy.
          </p>
          <p className="small muted">Nothing arrived? Check your spam folder.</p>
          {resent ? (
            <p className="small">Sent again. It can take a minute.</p>
          ) : (
            <button type="button" className="btn btn-block" onClick={() => void resend()}>
              Send the link again
            </button>
          )}
          <p className="center small">
            <Link to="/login">Back to sign in</Link>
          </p>
        </div>
      </div>
    );
  }

  const codeHint = codeCheck
    ? codeCheck.available
      ? `Free. People sign in with ${codeCheck.code}.`
      : (codeCheck.reason ?? 'That code cannot be used.')
    : 'Letters, numbers and hyphens. Suggested from your church name.';

  return (
    <div className="login-wrap">
      <div className="auth-theme">
        <ThemeToggle />
      </div>
      <form className="card login-card signup-card" onSubmit={submit} noValidate>
        <AuthBrand bare />
        <h1>Start your free trial</h1>
        <p className="muted">A month free, no card needed. Set up your church in a few minutes.</p>
        <ErrorBanner error={error} />

        <h2 className="signup-section">Your church</h2>
        <div className="signup-grid">
          <Field label="Church name" htmlFor="churchName" required errors={fieldErrors.churchName}>
            <input id="churchName" value={churchName} onChange={(e) => setChurchName(e.target.value)} maxLength={150} autoFocus />
          </Field>
          <Field label="Church type" htmlFor="structure" required errors={fieldErrors.structure}>
            <select id="structure" value={structure} onChange={(e) => setStructure(e.target.value)}>
              <option value="">Choose one</option>
              <option value="Independent">Independent or headquarters</option>
              <option value="Branch">Branch of a denomination</option>
            </select>
          </Field>
          {structure === 'Branch' && (
            <Field label="Denomination name" htmlFor="parentDenomination" required errors={fieldErrors.parentDenomination} hint="The church your branch belongs to.">
              <input id="parentDenomination" value={parent} maxLength={120} onChange={(e) => setParent(e.target.value)} />
            </Field>
          )}
          <Field label="Church code" htmlFor="churchCode" errors={fieldErrors.churchCode} hint={codeHint}>
            <input
              id="churchCode"
              value={code}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              maxLength={30}
              onChange={(e) => {
                setCodeEdited(true);
                setCode(e.target.value.toLowerCase());
              }}
              aria-invalid={codeCheck ? !codeCheck.available : undefined}
            />
          </Field>
          <ChurchLocationFields idPrefix="signup" value={location} onChange={setLocation} required errors={fieldErrors} dateErrorKey="dateFounded" />
          <Field
            label="Membership ID initials"
            htmlFor="memberIdPrefix"
            errors={fieldErrors.memberIdPrefix}
            hint={`2 to 4 letters. Members get IDs like ${shownPrefix || 'CT'} 6784577. This cannot be changed later.`}
          >
            <input
              id="memberIdPrefix"
              value={shownPrefix}
              maxLength={4}
              autoCapitalize="characters"
              onChange={(e) => {
                setPrefixEdited(true);
                setPrefix(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''));
              }}
            />
          </Field>
        </div>

        <h2 className="signup-section">You</h2>
        <div className="signup-grid">
          <Field label="Your name" htmlFor="fullName" required errors={fieldErrors.fullName}>
            <input id="fullName" value={fullName} onChange={(e) => setFullName(e.target.value)} maxLength={150} autoComplete="name" />
          </Field>
          <Field label="Your role in the church" htmlFor="role" required errors={fieldErrors.role}>
            <select id="role" value={role} onChange={(e) => setRole(e.target.value)}>
              <option value="">Choose your role</option>
              {CHURCH_ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Email" htmlFor="email" required errors={fieldErrors.email} hint="We send a link to confirm it. You sign in with this email.">
            <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={256} autoComplete="username" />
          </Field>
          <Field label="Phone" htmlFor="phone" required errors={fieldErrors.phone} hint="A Ghana number, such as 024 123 4567.">
            <input id="phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={30} autoComplete="tel" />
          </Field>
          <Field label="Password" htmlFor="password" required errors={fieldErrors.password} hint="At least 10 characters.">
            <PasswordInput id="password" value={password} onChange={setPassword} autoComplete="new-password" show={show} />
          </Field>
          <Field label="Confirm password" htmlFor="confirm" required>
            <PasswordInput id="confirm" value={confirm} onChange={setConfirm} autoComplete="new-password" show={show} />
          </Field>
        </div>
        <label className="check">
          <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} /> Show passwords
        </label>

        <label className="check signup-terms">
          <input type="checkbox" checked={authorised} onChange={(e) => setAuthorised(e.target.checked)} />
          <span>I confirm I am authorised to create and manage an account on behalf of this church.</span>
        </label>

        <label className="check signup-terms">
          <input type="checkbox" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} />
          <span>
            I agree to the{' '}
            <Link to="/terms" target="_blank">
              Terms of Service
            </Link>{' '}
            and{' '}
            <Link to="/privacy" target="_blank">
              Privacy Policy
            </Link>
            .
          </span>
        </label>

        <button type="submit" className="btn btn-primary btn-block" disabled={busy || !accepted || !authorised || codeCheck?.available === false}>
          {busy ? 'Creating your church...' : 'Create my church'}
        </button>
        <p className="center small">
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
      </form>
      <section className="signup-plans">
        <h2>After your free trial</h2>
        <p className="muted small">Pick a plan by the size of your church. You can change it any time.</p>
        <PlanComparison help />
      </section>
    </div>
  );
}
