import { Link } from 'react-router-dom';
import { Users } from 'lucide-react';
import Card from '../ui/Card';
import Avatar from '../ui/Avatar';
import StatusBadge from '../ui/StatusBadge';
import EmptyState from '../ui/EmptyState';
import { formatShort } from '../../utils/format';

export default function RecentUsersTable({ users }) {
  return (
    <Card title="Recent Registered Users" action={<Link to="/admin/users" style={{ fontSize: 12.5 }}>View all</Link>}>
      {!users.length ? (
        <EmptyState icon={Users} title="No users yet" text="New registrations will appear here." />
      ) : (
        <div className="stack" style={{ gap: 6 }}>
          {users.map((u) => (
            <div className="row" key={u.id} style={{ padding: '8px 0', borderBottom: '1px solid var(--border-soft)' }}>
              <Avatar name={u.name} src={u.avatarUrl} size={34} className="muted-avatar" />
              <div className="grow">
                <b className="truncate" style={{ display: 'block' }}>{u.name}</b>
                <span className="dim" style={{ fontSize: 12 }}>@{u.username}</span>
              </div>
              <span className="dim" style={{ fontSize: 12 }}>{formatShort(u.createdAt)}</span>
              <StatusBadge status={u.status} />
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}