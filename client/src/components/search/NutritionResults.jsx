import { Link } from 'react-router-dom';
import { Apple } from 'lucide-react';
import Badge from '../ui/Badge';
import Highlight from './Highlight';

const variant = { breakfast: 'warning', lunch: 'success', dinner: 'info', snack: 'neutral' };

export default function NutritionResults({ data, q, showAll, onViewAll }) {
  if (!data.items.length) return null;
  return (
    <section>
      <div className="row between" style={{ marginBottom: 6 }}><span className="eyebrow-sm">NUTRITION ENTRIES</span>{showAll && data.total > data.items.length && <button className="link-btn" onClick={onViewAll}>View all</button>}</div>
      {data.items.map((e) => (
        <Link className="result" to="/nutrition" key={e.id}>
          <span className="res-ic blue"><Apple size={16} /></span>
          <span className="grow"><b><Highlight text={e.name} q={q} /></b><small className="dim" style={{ display: 'block' }}>{Math.round(e.kcal)} kcal · {new Date(e.eatenAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</small></span>
          <Badge variant={variant[e.meal]}>{e.meal[0].toUpperCase() + e.meal.slice(1)}</Badge>
        </Link>
      ))}
    </section>
  );
}