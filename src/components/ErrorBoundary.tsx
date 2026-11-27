import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
  /** "app" takes over the whole screen; "page" keeps the menu and replaces only the page area. */
  scope: 'app' | 'page';
}

interface State {
  error: Error | null;
}

/** Catches a crash while drawing the screen and shows a calm message instead of a blank page. */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Screen crashed:', error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;

    const full = this.props.scope === 'app';
    return (
      <div className={full ? 'crash crash-full' : 'crash'} role="alert">
        <div className="crash-card">
          {full && <img className="crash-logo" src="/brand/wordmark-light.png" alt="Overseer" width={182} height={52} />}
          <h1>Something went wrong</h1>
          <p>
            We could not show this screen. Nothing you saved has been lost. Try again, and if it keeps happening, tell your
            administrator.
          </p>
          <div className="crash-actions">
            <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
              Reload the page
            </button>
            {full ? (
              <a className="btn" href="/">
                Go to the start
              </a>
            ) : (
              <button type="button" className="btn" onClick={() => this.setState({ error: null })}>
                Try again
              </button>
            )}
          </div>
          <details className="crash-details">
            <summary>Details for your administrator</summary>
            <code>{this.state.error.message}</code>
          </details>
        </div>
      </div>
    );
  }
}
