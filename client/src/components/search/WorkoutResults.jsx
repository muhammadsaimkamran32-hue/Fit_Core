import { Link } from 'react-router-dom';
import { Dumbbell } from 'lucide-react';
import Badge from '../ui/Badge';
import Highlight from './Highlight';

export default function WorkoutResults({ data, q, showAll, onViewAll }) {
  if (!data.items.length) return null;
  return (
    <section>
      <div className="row between" style={{ marginBottom: 6 }}><span className="eyebrow-sm">WORKOUTS</span>{showAll && data.total > data.items.length && <button className="link-btn" onClick={onViewAll}>View all</button>}</div>
      {data.items.map((w) => (
        <Link className="result" to="/workouts" key={w.id}>
          <span className="res-ic"><Dumbbell size={16} /></span>
          <span className="grow"><b><Highlight text={w.name} q={q} /></b><small className="dim" style={{ display: 'block' }}>{w.durationMin} min{w.calories ? ` · ${w.calories} kcal` : ''} · {new Date(w.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</small></span>
          <Badge variant="info">{w.categoryName}</Badge>
        </Link>
      ))}
    </section>
  );
}