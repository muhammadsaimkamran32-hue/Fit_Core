import { useState } from 'react';
import { History, Plus } from 'lucide-react';
import Card from '../ui/Card';
import Button from '../ui/Button';
import EmptyState from '../ui/EmptyState';
import { repeatEntry } from '../../services/nutritionService';
import { useToast } from '../../context/ToastContext';
import { defaultMeal, nowTime, toIso } from '../../utils/dates';

// Haal ke foods: ek click mein dobara log (is din, abhi ke time par)
export default function RecentFoods({ items, day, onAdded }) {
  const toast = useToast();
  const [busy, setBusy] = useState('');
  const again = async (x) => {
    setBusy(x.id);
    try { await repeatEntry(x.id, { meal: defaultMeal(), eatenAt: toIso(day, nowTime()) }); toast.success(`${x.name} added`); onAdded(); } catch (err) { toast.error(err.message); } finally { setBusy(''); }
  };
  return (
    <Card title="Recent Foods">
      {!items.length ? <EmptyState icon={History} title="Nothing yet" text="Foods you log will appear here so you can add them again quickly." /> : (
        <div className="stack" style={{ gap: 4 }}>
          {items.map((x) => (
            <div className="row between" key={x.id} style={{ padding: '8px 0', borderBottom: '1px solid var(--border-soft)' }}>
              <div style={{ minWidth: 0 }}><b className="truncate" style={{ display: 'block' }}>{x.name}</b><span className="dim" style={{ fontSize: 12 }}>{x.servingLabel} · {Math.round(x.kcal)} kcal</span></div>
              <Button size="sm" variant="secondary" icon={Plus} loading={busy === x.id} onClick={() => again(x)}>Add</Button>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}