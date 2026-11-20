import { ApiError } from '../api/client';

export function Spinner({ label = 'Loading...' }: { label?: string }) {
  return (
    <div className="spinner-wrap" role="status" aria-live="polite">
      <span className="spinner" aria-hidden="true" />
      <span className="muted">{label}</span>
    </div>
  );
}

interface ErrorBannerProps {
  error: Error | null | undefined;
  onRetry?: () => void;
}

export function ErrorBanner({ error, onRetry }: ErrorBannerProps) {
  if (!error) return null;
  const traceId = error instanceof ApiError ? error.traceId : undefined;

  return (
    <div className="banner banner-error" role="alert">
      <div>
        <strong>{error.message}</strong>
        {traceId && <div className="small muted">Reference: {traceId}</div>}
      </div>
      {onRetry && (
        <button type="button" className="btn btn-small" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}

export function SuccessBanner({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div className="banner banner-success" role="status">
      {message}
    </div>
  );
}
