import { Link } from 'react-router-dom';
import { ListChecks } from 'lucide-react';
import Card from '../ui/Card';
import EmptyState from '../ui/EmptyState';
import { timeAgo } from '../../utils/format';

export default function AdminActivityList({ items }) {
  return (
    <Card title="Administrative Activity" action={<Link to="/admin/activity-logs" style={{ fontSize: 12.5 }}>Audit log</Link>}>
      {!items.length ? (
        <EmptyState icon={ListChecks} title="No activity yet" />
      ) : (
        <div className="stack" style={{ gap: 6 }}>
          {items.map((a) => (
            <div className="row between" key={a.id || a._id} style={{ padding: '8px 0', borderBottom: '1px solid var(--border-soft)', alignItems: 'flex-start' }}>
              <div style={{ minWidth: 0 }}>
                <b className="truncate" style={{ display: 'block' }}>{a.actionLabel}{a.targetLabel ? ` ${a.targetLabel}` : ''}</b>
                <span className="dim" style={{ fontSize: 12 }}>{a.adminName}</span>
              </div>
              <span className="dim" style={{ fontSize: 12, whiteSpace: 'nowrap' }}>{timeAgo(a.createdAt)}</span>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}