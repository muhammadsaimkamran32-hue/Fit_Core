import { NavLink } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import Brand from './Brand';
import Avatar from '../ui/Avatar';

// sections: [{ label?, items:[{to,label,icon,end}] }]
export default function Sidebar({ variant, sections, user, subtitle, onLogout, onNavigate }) {
  return (
    <>
      <Brand variant={variant} to={variant === 'admin' ? '/admin' : '/dashboard'} />
      <nav aria-label="Main navigation">
        {sections.map((s, i) => (
          <div key={s.label || i}>
            {s.label && <div className="nav-label">{s.label}</div>}
            {s.items.map((it) => (
              <NavLink key={it.to} to={it.to} end={it.end} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={onNavigate}>
                <it.icon size={19} strokeWidth={2} />
                {it.label}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>
      <div className="side-foot">
        <div className="user-chip">
          <Avatar name={user?.name} src={user?.avatarUrl} size={40} className={variant === 'admin' ? 'muted-avatar' : ''} />
          <div className="who">
            <b className="truncate">{user?.name}</b>
            <span className="truncate" style={{ display: 'block' }}>{subtitle}</span>
          </div>
          <button className="btn-icon" onClick={onLogout} aria-label="Sign out" title="Sign out"><LogOut size={17} /></button>
        </div>
      </div>
    </>
  );
}