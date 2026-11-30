import { Check, Dumbbell, Trash2 } from 'lucide-react';
import DataTable from '../ui/DataTable';
import Badge from '../ui/Badge';
import EmptyState from '../ui/EmptyState';
import Skeleton from '../ui/Skeleton';
import useMediaQuery from '../../hooks/useMediaQuery';

const typeVariant = (n = '') => ({ strength: 'success', cardio: 'info', hiit: 'warning' }[n.toLowerCase()] || 'neutral');
const when = (d) => { const x = new Date(d); return `${x.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} · ${x.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`; };
const statusBadge = (s) => <Badge variant={s === 'completed' ? 'success' : 'info'}>{s === 'completed' ? 'Completed' : 'Planned'}</Badge>;

export default function WorkoutHistoryTable({ rows, loading, onComplete, onDelete }) {
  const mobile = useMediaQuery('(max-width: 767px)');
  const actions = (r) => (
    <span className="row" style={{ gap: 6 }}>
      {r.status === 'planned' && <button className="btn-icon" onClick={() => onComplete(r)} aria-label={`Mark ${r.name} completed`} title="Mark completed"><Check size={15} /></button>}
      <button className="btn-icon" onClick={() => onDelete(r)} aria-label={`Delete ${r.name}`} title="Delete"><Trash2 size={15} /></button>
    </span>
  );
  const columns = [
    { key: 'name', header: 'WORKOUT', render: (r) => <span><b className="strong">{r.name}</b><small className="dim" style={{ display: 'block' }}>{when(r.date)}</small></span> },
    { key: 'categoryName', header: 'TYPE', render: (r) => <Badge variant={typeVariant(r.categoryName)}>{r.categoryName}</Badge> },
    { key: 'durationMin', header: 'DURATION', render: (r) => `${r.durationMin} min` },
    { key: 'calories', header: 'CALORIES', render: (r) => (r.calories ? `${r.calories} kcal` : '-') },
    { key: 'status', header: 'STATUS', render: (r) => statusBadge(r.status) },
    { key: 'a', header: '', render: actions },
  ];
  if (!loading && !rows.length) return <EmptyState icon={Dumbbell} title="No workouts yet" text="Log your first workout with the form, or pick a routine below." />;
  if (mobile) {
    return (
      <div className="stack" style={{ gap: 10 }}>
        {loading ? [1, 2, 3].map((i) => <Skeleton key={i} height={70} />) : rows.map((r) => (
          <div className="row-card" key={r.id}>
            <div className="grow">
              <b style={{ display: 'block' }}>{r.name}</b>
              <span className="dim" style={{ fontSize: 12 }}>{when(r.date)} · {r.durationMin} min{r.calories ? ` · ${r.calories} kcal` : ''}</span>
              <div className="row" style={{ gap: 6, marginTop: 6 }}><Badge variant={typeVariant(r.categoryName)}>{r.categoryName}</Badge>{statusBadge(r.status)}</div>
            </div>
            {actions(r)}
          </div>
        ))}
      </div>
    );
  }
  return <DataTable columns={columns} rows={rows} loading={loading} skeletonRows={7} />;
}