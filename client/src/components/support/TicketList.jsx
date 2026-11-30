import { LifeBuoy, Plus } from 'lucide-react';
import Card from '../ui/Card';
import Button from '../ui/Button';
import Badge from '../ui/Badge';
import EmptyState from '../ui/EmptyState';
import Skeleton from '../ui/Skeleton';
import { STATUS } from '../../utils/support';
import { timeAgo } from '../../utils/format';

export default function TicketList({ data, loading, selected, filter, onFilter, onSelect, onNew }) {
  const items = data?.items || [];
  return (
    <Card title="My tickets" action={<Button size="sm" icon={Plus} onClick={onNew}>New ticket</Button>}>
      <div className="pills small" style={{ marginBottom: 12 }}>
        {[['', 'All'], ['active', 'Active'], ['done', 'Done']].map(([k, l]) => <button key={k} className={filter === k ? 'on' : ''} onClick={() => onFilter(k)}>{l}{k === 'active' && data?.activeCount ? ` · ${data.activeCount}` : ''}</button>)}
      </div>
      {loading && !data ? <div className="stack"><Skeleton height={64} /><Skeleton height={64} /></div>
        : !items.length ? <EmptyState icon={LifeBuoy} title="No tickets" text="Need help? Create a ticket and we will get back to you." />
        : (
          <div className="stack" style={{ gap: 8 }}>
            {items.map((t) => (
              <button key={t.id} className={`tk ${selected === t.id ? 'on' : ''} ${t.unread ? 'unread' : ''}`} onClick={() => onSelect(t.id)}>
                <div className="row between" style={{ gap: 8 }}><b className="truncate">{t.subject}</b>{t.unread && <i className="udot" aria-label="New reply" />}</div>
                <small className="dim truncate" style={{ display: 'block', margin: '2px 0 6px' }}>{t.preview}</small>
                <div className="row between"><span className="row" style={{ gap: 8 }}><Badge variant={STATUS[t.status].variant}>{STATUS[t.status].label}</Badge><small className="dim">{t.code}</small></span><small className="dim">{timeAgo(t.lastMessageAt)}</small></div>
              </button>
            ))}
          </div>
        )}
    </Card>
  );
}   