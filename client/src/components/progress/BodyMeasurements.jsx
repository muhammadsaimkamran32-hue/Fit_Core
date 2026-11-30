import { Ruler } from 'lucide-react';
import Card from '../ui/Card';
import useUnits from '../../hooks/useUnits';
import { fmtChange } from '../../utils/progress';

export default function BodyMeasurements({ items }) {
  const u = useUnits();
  const any = items.some((m) => m.value !== null);
  return (
    <Card title="Body Measurements">
      {!any && <p className="dim" style={{ marginBottom: 8, display: 'flex', gap: 8, alignItems: 'center' }}><Ruler size={14} />Log a measurement to see it here.</p>}
      {items.map((m) => (
        <div className="kv" key={m.metric}>
          <span>{m.label}</span>
          <span className="row" style={{ gap: 10, justifyContent: 'flex-end' }}>
            <b>{m.value !== null ? u.fmtLen(m.value) : '-'}</b>
            {m.change !== null && <span className="chg">{fmtChange(u.len(m.change), 'cm', u.lenUnit)}</span>}
          </span>
        </div>
      ))}
    </Card>
  );
}