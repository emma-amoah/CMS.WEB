import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <div className="crash crash-full crash-light">
      <div className="crash-card">
        <h1>Page not found</h1>
        <p>The page you are looking for does not exist or has moved.</p>
        <div className="crash-actions">
          <Link className="btn btn-primary" to="/">
            Go to the start
          </Link>
        </div>
      </div>
    </div>
  );
}
