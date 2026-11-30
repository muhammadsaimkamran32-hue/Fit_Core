import { Link } from 'react-router-dom';
import { Pencil, Play } from 'lucide-react';
import Badge from '../ui/Badge';

// "My Routines" ka ek card
export default function WorkoutCard({ routine, onLog }) {
  return (
    <article className="card card-hover stack" style={{ gap: 10 }}>
      <div className="row between"><h3 className="truncate">{routine.name}</h3><Badge variant="info">{routine.categoryName}</Badge></div>
      <p className="muted" style={{ fontSize: 12.5 }}>{routine.exercisesCount} exercises · {routine.totalSets} sets</p>
      {routine.tags.length > 0 && <div className="row wrap" style={{ gap: 6 }}>{routine.tags.map((t) => <span className="tag" key={t}>#{t}</span>)}</div>}
      <div className="row" style={{ marginTop: 'auto' }}>
        <button className="btn btn-primary btn-sm" onClick={() => onLog(routine)}><Play size={14} />Log it</button>
        <Link className="btn btn-secondary btn-sm" to={`/workouts/routines/${routine.id}/edit`}><Pencil size={14} />Edit</Link>
      </div>
    </article>
  );
}