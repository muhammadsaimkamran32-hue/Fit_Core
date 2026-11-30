import { Link } from 'react-router-dom';
import { Flame } from 'lucide-react';
import Card from '../ui/Card';
import Badge from '../ui/Badge';
import EmptyState from '../ui/EmptyState';

const mealVariant = { breakfast: 'warning', lunch: 'success', dinner: 'info', snack: 'neutral' };
const cap = (s) => s[0].toUpperCase() + s.slice(1);

// Aaj ke meals + macros (asli logs se)
export default function NutritionLog({ nutrition }) {
  const items = nutrition.entries.slice(-4);
  return (
    <Card title="Nutrition Log" action={<Link to="/nutrition" style={{ fontSize: 12.5 }}>View all</Link>}>
      {!items.length ? <EmptyState icon={Flame} title="No meals logged today" text="Log your first meal and today's macros will show up here." action={<Link className="btn btn-secondary btn-sm" to="/nutrition">Log a meal</Link>} /> : (
        <>
          <div className="stack" style={{ gap: 4 }}>
            {items.map((e) => (
              <div className="row between" key={e.id} style={{ padding: '9px 0', borderBottom: '1px solid var(--border-soft)' }}>
                <div className="row" style={{ minWidth: 0 }}><Badge variant={mealVariant[e.meal]}>{cap(e.meal)}</Badge><b className="truncate">{e.name}</b></div>
                <span className="muted" style={{ whiteSpace: 'nowrap' }}>{Math.round(e.kcal)} kcal</span>
              </div>
            ))}
          </div>
          <p className="dim" style={{ fontSize: 12, marginTop: 10 }}>Protein {Math.round(nutrition.protein)} g · Carbs {Math.round(nutrition.carbs)} g · Fat {Math.round(nutrition.fat)} g</p>
        </>
      )}
    </Card>
  );
}