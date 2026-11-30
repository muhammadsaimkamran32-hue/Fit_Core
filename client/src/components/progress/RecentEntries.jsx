import { Trash2 } from 'lucide-react';
import Card from '../ui/Card';
import EmptyState from '../ui/EmptyState';
import useUnits from '../../hooks/useUnits';
import { formatDate } from '../../utils/format';

export default function RecentEntries({ items, onDelete }) {
  const u = useUnits();
  return (
    <Card title="Recent Entries">
      {!items.length ? <EmptyState title="No entries yet" text="Your logged weight and measurements will be listed here." /> : (
        <div className="stack" style={{ gap: 2 }}>
          {items.map((r) => {
            const s = u.show(r.value, r.unit);
            return (
              <div className="row between" key={r.id} style={{ padding: '8px 0', borderBottom: '1px solid var(--border-soft)' }}>
                <div><b>{r.label}: {s.value} {s.unit}</b><div className="dim" style={{ fontSize: 12 }}>{formatDate(r.date, { month: 'short', day: 'numeric', year: 'numeric' })}{r.note ? ` · ${r.note}` : ''}</div></div>
                <button className="btn-icon" onClick={() => onDelete(r)} aria-label={`Delete ${r.label} entry`}><Trash2 size={15} /></button>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}