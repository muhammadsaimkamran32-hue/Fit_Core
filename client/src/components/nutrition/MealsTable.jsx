import { Trash2, Utensils } from 'lucide-react';
import Card from '../ui/Card';
import Badge from '../ui/Badge';
import EmptyState from '../ui/EmptyState';
import DataTable from '../ui/DataTable';
import useMediaQuery from '../../hooks/useMediaQuery';
import { number } from '../../utils/format';

const mealVariant = { breakfast: 'warning', lunch: 'success', dinner: 'info', snack: 'neutral' };
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const time = (d) => new Date(d).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

export default function MealsTable({ entries, totals, loading, onDelete }) {
  const mobile = useMediaQuery('(max-width: 767px)');
  const del = (e) => <button className="btn-icon" onClick={() => onDelete(e)} aria-label={`Remove ${e.name}`}><Trash2 size={15} /></button>;
  const columns = [
    { key: 'meal', header: 'MEAL', render: (e) => <Badge variant={mealVariant[e.meal]}>{cap(e.meal)}</Badge> },
    { key: 'name', header: 'FOOD', render: (e) => <span><b className="strong">{e.name}</b><small className="dim" style={{ display: 'block' }}>{e.servingLabel}</small></span> },
    { key: 'kcal', header: 'CALORIES', render: (e) => `${Math.round(e.kcal)} kcal` },
    { key: 'protein', header: 'PROTEIN', render: (e) => `${e.protein} g` },
    { key: 'eatenAt', header: 'TIME', render: (e) => time(e.eatenAt) },
    { key: 'a', header: '', render: del },
  ];
  return (
    <Card title="Today's Meals" action={<span className="muted">{entries.length} items</span>}>
      {!loading && !entries.length ? <EmptyState icon={Utensils} title="No meals logged" text="Search the food database or quick-add what you ate." /> : mobile ? (
        <div className="stack" style={{ gap: 10 }}>
          {entries.map((e) => (
            <div className="row-card" key={e.id}>
              <div className="grow"><b style={{ display: 'block' }}>{e.name}</b><span className="dim" style={{ fontSize: 12 }}>{e.servingLabel} · {time(e.eatenAt)}</span><div className="row" style={{ gap: 6, marginTop: 6 }}><Badge variant={mealVariant[e.meal]}>{cap(e.meal)}</Badge><span className="muted" style={{ fontSize: 12 }}>{Math.round(e.kcal)} kcal · {e.protein} g protein</span></div></div>
              {del(e)}
            </div>
          ))}
        </div>
      ) : <DataTable columns={columns} rows={entries} loading={loading} skeletonRows={4} />}
      {entries.length > 0 && <div className="table-foot"><span>Total</span><b style={{ color: 'var(--primary)', fontStyle: 'italic' }}>{number(Math.round(totals.kcal))} kcal · {Math.round(totals.protein)} g protein</b></div>}
    </Card>
  );
}