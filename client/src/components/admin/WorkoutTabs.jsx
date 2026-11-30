import { NavLink } from 'react-router-dom';
import StatCard from '../ui/StatCard';

const TABS = [['/admin/workouts', 'Workout Plans', true], ['/admin/workouts/exercises', 'Exercise Catalogue'], ['/admin/workouts/categories', 'Categories']];

// 4 stat cards + 3 tabs (Plans / Exercise Catalogue / Categories) - teeno pages isi se shuru hote hain
export default function WorkoutTabs({ cards, loading, right }) {
  return (
    <>
      <div className="grid grid-4">
        {cards.map((c) => <StatCard key={c.label} loading={loading} label={c.label} value={c.value} tone={c.tone} />)}
      </div>
      <div className="row between wrap">
        <nav className="tabs" aria-label="Workout sections">
          {TABS.map(([to, label, end]) => <NavLink key={to} to={to} end={end} className={({ isActive }) => (isActive ? 'on' : '')}>{label}</NavLink>)}
        </nav>
        {right}
      </div>
    </>
  );
}