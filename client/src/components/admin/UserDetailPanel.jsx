import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Lock, Pencil } from 'lucide-react';
import Avatar from '../ui/Avatar';
import StatusBadge from '../ui/StatusBadge';
import Skeleton from '../ui/Skeleton';
import ErrorState from '../ui/ErrorState';
import StatusChangePanel from './StatusChangePanel';
import { getUser } from '../../services/adminUsersService';
import { useAdminAuth } from '../../hooks/useAuth';
import { formatDate, lastLogin, formatShort } from '../../utils/format';

export default function UserDetailPanel({ userId, onUserUpdated }) {
  const { can } = useAdminAuth();
  const [state, setState] = useState({ loading: true, error: '', user: null, stats: null });
  const load = () => {
    setState((s) => ({ ...s, loading: true, error: '' }));
    getUser(userId)
      .then((d) => setState({ loading: false, error: '', ...d }))
      .catch((e) => setState((s) => ({ ...s, loading: false, error: e.message })));
  };
  useEffect(load, [userId]);

  if (state.loading && !state.user) return <div className="stack"><Skeleton height={56} /><Skeleton height={20} /><Skeleton height={20} /><Skeleton height={20} /></div>;
  if (state.error && !state.user) return <ErrorState message={state.error} onRetry={load} />;
  const u = state.user;
  const changed = () => { load(); onUserUpdated(); }; // status badla => detail + list dono refresh

  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="row">
        <Avatar name={u.name} src={u.avatarUrl} size={56} />
        <div className="grow"><b className="truncate" style={{ display: 'block', fontSize: 16 }}>{u.name}</b><span className="muted">@{u.username}</span></div>
        <StatusBadge status={u.status} />
      </div>
      <div>
        <div className="kv"><span>Email</span><span>{u.email}</span></div>
        <div className="kv"><span>Registered</span><span>{formatDate(u.createdAt)}</span></div>
        <div className="kv"><span>Last login</span><span>{lastLogin(u.lastLoginAt)}</span></div>
        <div className="kv"><span>Workouts logged</span><span>{state.stats?.workoutsLogged ?? 0}</span></div>
      </div>
      <div className="row dim" style={{ fontSize: 12 }}><Lock size={13} />Passwords and tokens are never shown.</div>
      <div>
        <b style={{ display: 'block', marginBottom: 6 }}>Status History</b>
        {(u.statusHistory || []).slice(0, 4).map((h, i) => (
          <div className="kv" key={i} style={{ alignItems: 'flex-start' }}>
            <span style={{ color: 'var(--text)' }}>
              {h.reason === 'Account created' ? 'Account created' : `${h.previousStatus || '-'} → ${h.status}`}
              {h.reason && h.reason !== 'Account created' && <small className="dim" style={{ display: 'block', fontWeight: 400 }}>{h.reason}{h.changedByName ? ` · ${h.changedByName}` : ''}</small>}
            </span>
            <span className="dim">{formatShort(h.at)}</span>
          </div>
        ))}
      </div>
      {can('accountStatus', 'edit')
        ? <StatusChangePanel key={u.status} user={u} onChanged={changed} />
        : <div className="notice"><Lock size={16} />Your role can view this account but cannot change its status.</div>}
      {can('users', 'edit') && <Link className="btn btn-secondary btn-sm" to={`/admin/users/${u.id}/edit`}><Pencil size={15} />Edit user</Link>}
    </div>
  );
}