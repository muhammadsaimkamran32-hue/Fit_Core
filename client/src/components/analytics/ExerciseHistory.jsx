import { ListChecks } from 'lucide-react';
import Card from '../ui/Card';
import EmptyState from '../ui/EmptyState';

// Aapke routines ke exercises: sets x reps aur weight
export default function ExerciseHistory({ items }) {
  return (
    <Card title="Exercise History" action={<span className="muted">From your routines</span>}>
      {!items.length ? <EmptyState icon={ListChecks} title="No exercises yet" text="Create a routine with exercises to see them here." /> : (
        <div className="table-wrap">
          <table className="table" style={{ minWidth: 300 }}>
            <thead><tr><th>EXERCISE</th><th>SETS × REPS</th><th>WEIGHT</th></tr></thead>
            <tbody>
              {items.map((x) => (
                <tr key={x.name}><td><b className="strong">{x.name}</b><small className="dim" style={{ display: 'block' }}>{x.routine}</small></td><td>{x.sets} × {x.reps}</td><td style={{ color: 'var(--primary)', fontWeight: 700 }}>{x.weight ? `${x.weight} kg` : '-'}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}