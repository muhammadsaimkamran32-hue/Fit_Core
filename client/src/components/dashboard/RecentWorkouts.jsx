import { Link } from 'react-router-dom';
import { Dumbbell } from 'lucide-react';
import Card from '../ui/Card';
import Badge from '../ui/Badge';
import EmptyState from '../ui/EmptyState';
import { timeAgo } from '../../utils/format';

export default function RecentWorkouts({ items }) {
  return (
    <Card title="Recent Workouts" action={<Link to="/workouts" style={{ fontSize: 12.5 }}>View all</Link>}>
      {!items.length ? <EmptyState icon={Dumbbell} title="Nothing logged" text="Your latest sessions will be listed here." /> : (
        <div className="stack" style={{ gap: 4 }}>
          {items.map((w) => (
            <div className="row between" key={w.id} style={{ padding: '9px 0', borderBottom: '1px solid var(--border-soft)' }}>
              <div style={{ minWidth: 0 }}><b className="truncate" style={{ display: 'block' }}>{w.name}</b><span className="dim" style={{ fontSize: 12 }}>{w.durationMin} min · {timeAgo(w.date)}</span></div>
              <div className="row" style={{ gap: 6 }}><Badge variant="info">{w.categoryName}</Badge>{w.status === 'planned' && <Badge variant="warning">Planned</Badge>}</div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}