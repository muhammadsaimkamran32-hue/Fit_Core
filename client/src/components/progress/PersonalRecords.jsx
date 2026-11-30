import { Plus, Trophy } from 'lucide-react';
import Card from '../ui/Card';
import Button from '../ui/Button';
import EmptyState from '../ui/EmptyState';
import { formatDate } from '../../utils/format';
import { fmtChange, fmtValue } from '../../utils/progress';

export default function PersonalRecords({ items, onAdd }) {
  return (
    <Card title="Personal Records" action={<Button size="sm" variant="secondary" icon={Plus} onClick={onAdd}>Add record</Button>}>
      {!items.length ? <EmptyState icon={Trophy} title="No records yet" text="Add your best lifts and times to track improvement." /> : (
        <div className="table-wrap">
          <table className="table" style={{ minWidth: 420 }}>
            <thead><tr><th>EXERCISE</th><th>PERSONAL BEST</th><th>DATE</th><th>CHANGE</th></tr></thead>
            <tbody>
              {items.map((p) => (
                <tr key={p.name}>
                  <td><b className="strong">{p.name}</b></td>
                  <td>{fmtValue(p.best, p.kind, p.unit)}</td>
                  <td>{formatDate(p.date, { month: 'short', day: 'numeric' })}</td>
                  <td>{p.change !== null ? <span className="chg">{fmtChange(p.change, p.kind, p.kind === 'time' ? '' : p.unit)}</span> : <span className="dim">First</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}