import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import Brand from '../layout/Brand';
import { useAuth } from '../../hooks/useAuth';

const links = [['Features', '#features'], ['Services', '#services'], ['How It Works', '#how'], ['About', '#about'], ['Contact', '#contact']];

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const { user } = useAuth();
  return (
    <header className="l-nav">
      <div className="l-nav-in">
        <Brand />
        <nav className="l-links" aria-label="Site">
          {links.map(([l, h]) => <a key={h} href={h}>{l}</a>)}
          {user ? (
            <Link className="btn btn-primary btn-sm" to="/dashboard">Dashboard</Link>
          ) : (
            <>
              <Link to="/login">Login</Link>
              <Link className="btn btn-primary btn-sm" to="/register">Get Started</Link>
            </>
          )}
        </nav>
        <button className="btn-icon l-menu-btn" onClick={() => setOpen((o) => !o)} aria-label="Menu">{open ? <X size={20} /> : <Menu size={20} />}</button>
      </div>
      {open && (
        <div className="stack" style={{ padding: '4px 24px 18px' }}>
          {links.map(([l, h]) => <a key={h} href={h} onClick={() => setOpen(false)} style={{ color: 'var(--muted)', padding: '8px 0' }}>{l}</a>)}
          <div className="row">
            {user ? <Link className="btn btn-primary btn-sm" to="/dashboard">Dashboard</Link> : <><Link className="btn btn-secondary btn-sm" to="/login">Login</Link><Link className="btn btn-primary btn-sm" to="/register">Get Started</Link></>}
          </div>
        </div>
      )}
    </header>
  );
}