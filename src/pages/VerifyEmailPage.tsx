import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import { AuthBrand } from '../branding/BrandLogo';
import { ThemeToggle } from '../components/ThemeToggle';
import { Spinner } from '../components/Feedback';

type Outcome = 'working' | 'done' | 'failed';

/** Opened from the emailed link: /verify-email?email=...&token=... Confirms the email, which starts the free trial. */
export function VerifyEmailPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [email] = useState(params.get('email') ?? '');
  const [token] = useState(params.get('token') ?? '');
  const [outcome, setOutcome] = useState<Outcome>('working');
  const [message, setMessage] = useState('');
  const [resent, setResent] = useState(false);
  const started = useRef(false);

  // Take the token out of the address bar and history, then confirm once
  useEffect(() => {
    if (params.has('token')) navigate('/verify-email', { replace: true });
    if (started.current) return;
    started.current = true;
    if (!email || !token) {
      setMessage('This link is incomplete. Open the link from your email again.');
      setOutcome('failed');
      return;
    }
    api
      .post('/signup/verify', { email, token }, false)
      .then(() => setOutcome('done'))
      .catch((e: Error) => {
        setMessage(e.message || 'This link is not valid or has expired.');
        setOutcome('failed');
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function resend() {
    try {
      await api.post('/signup/resend', { email }, false);
    } catch {
      // same quiet answer as always
    }
    setResent(true);
  }

  return (
    <div className="login-wrap">
      <div className="auth-theme">
        <ThemeToggle />
      </div>
      <div className="card login-card">
        <AuthBrand bare />
        {outcome === 'working' && <Spinner label="Confirming your email..." />}
        {outcome === 'done' && (
          <>
            <h1>You're in</h1>
            <p className="muted">Your email is confirmed and your free trial has started. Sign in to set up your church.</p>
            <Link to="/login" className="btn btn-primary btn-block">
              Sign in
            </Link>
          </>
        )}
        {outcome === 'failed' && (
          <>
            <h1>We could not confirm that</h1>
            <p className="muted">{message}</p>
            {email &&
              (resent ? (
                <p className="small">If that email has an unconfirmed church, a new link is on its way.</p>
              ) : (
                <button type="button" className="btn btn-block" onClick={() => void resend()}>
                  Send me a new link
                </button>
              ))}
            <p className="center small">
              <Link to="/login">Back to sign in</Link>
            </p>
          </>
        )}
      </div>
    </div>
  );
}
