import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 20, textAlign: 'center' }}>
      <div className="stack" style={{ alignItems: 'center', gap: 12 }}>
        <span className="grad-text" style={{ fontSize: 'clamp(64px,14vw,120px)', fontWeight: 800, fontStyle: 'italic', lineHeight: 1 }}>404</span>
        <h2>Page not found</h2>
        <p className="muted">The page you are looking for does not exist or was moved.</p>
        <Link className="btn btn-primary" to="/">Go home</Link>
      </div>
    </div>
  );
}