import { Check, Plus, Target, Trash2 } from 'lucide-react';
import Card from '../ui/Card';
import Button from '../ui/Button';
import ProgressBar from '../ui/ProgressBar';
import EmptyState from '../ui/EmptyState';
import Badge from '../ui/Badge';
import { goalValue } from '../../utils/progress';

const left = (d) => { const n = Math.ceil((new Date(d) - Date.now()) / 86400000); return n < 0 ? 'Overdue' : n === 0 ? 'Due today' : `${n} d left`; };

export default function GoalsPanel({ data, onAdd, onDelete }) {
  const items = data?.items || [];
  return (
    <Card title="Goals" action={<span className="row"><span className="muted">{data ? `${data.summary.achieved} of ${data.summary.total} achieved` : ''}</span><Button size="sm" variant="secondary" icon={Plus} onClick={onAdd}>New</Button></span>}>
      {!items.length ? <EmptyState icon={Target} title="No goals yet" text="Set a goal and we will track your progress automatically." /> : (
        <div className="stack" style={{ gap: 14 }}>
          {items.map((g) => (
            <div key={g.id}>
              <div className="row between" style={{ marginBottom: 6, alignItems: 'flex-start' }}>
                <div style={{ minWidth: 0 }}><b style={{ display: 'block' }}>{g.status === 'achieved' && <Check size={14} style={{ color: 'var(--success)', verticalAlign: '-2px' }} />} {g.title}</b>
                  <span className="dim" style={{ fontSize: 12 }}>{g.type === 'workout_frequency' ? `${g.currentValue} of ${g.targetValue} this week` : `${goalValue(g, g.currentValue)} → ${goalValue(g, g.targetValue)}`}</span></div>
                <span className="row" style={{ gap: 6, flexShrink: 0 }}>
                  {g.status === 'achieved' ? <Badge variant="success">Achieved</Badge> : g.deadline && <Badge variant={left(g.deadline) === 'Overdue' ? 'danger' : 'neutral'}>{left(g.deadline)}</Badge>}
                  <button className="btn-icon" style={{ width: 30, minHeight: 30 }} onClick={() => onDelete(g)} aria-label={`Delete ${g.title}`}><Trash2 size={13} /></button>
                </span>
              </div>
              <ProgressBar value={g.percent} />
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}