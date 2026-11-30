import { Link } from 'react-router-dom';
import { Menu } from 'lucide-react';
import { useLayout } from '../../context/LayoutContext';
import GlobalSearchBox from './GlobalSearchBox';
import NotificationBell from './NotificationBell';
import UserMenu from './UserMenu';

export default function Topbar({ variant, user, onLogout, searchPlaceholder, searchTarget, bellTo, rootCrumb }) {
  const { meta, setDrawerOpen } = useLayout();
  const crumbs = meta.crumbs;
  return (
    <header className="topbar">
      <button className="btn-icon menu-btn" onClick={() => setDrawerOpen(true)} aria-label="Open menu"><Menu size={20} /></button>
      <div className="titles">
        {variant === 'admin' && (
          <div className="crumbs">
            {rootCrumb}{' '}
            {crumbs?.length
              ? crumbs.map((c, i) => <span key={i}> / {c.to ? <Link to={c.to} style={{ color: 'inherit' }}>{c.label}</Link> : <b>{c.label}</b>}</span>)
              : <span>/ <b>{meta.title}</b></span>}
          </div>
        )}
        <h1 className="truncate">{meta.title}</h1>
        {variant === 'user' && meta.subtitle && <p className="page-sub truncate">{meta.subtitle}</p>}
      </div>
      <GlobalSearchBox placeholder={searchPlaceholder} target={searchTarget} />
      <NotificationBell to={bellTo} />
      <UserMenu user={user} variant={variant} onLogout={onLogout} />
    </header>
  );
}   