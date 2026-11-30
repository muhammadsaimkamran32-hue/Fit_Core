import { NavLink } from 'react-router-dom';
import StatCard from '../ui/StatCard';

// Reusable: 4 stat cards + tabs. tabs = [[to, label, end?]]
export default function SectionTabs({ tabs, cards, loading, right }) {
  return (
    <>
      <div className="grid grid-4">
        {cards.map((c) => <StatCard key={c.label} loading={loading} label={c.label} value={c.value} tone={c.tone} />)}
      </div>
      <div className="row between wrap">
        <nav className="tabs" aria-label="Sections">
          {tabs.map(([to, label, end]) => <NavLink key={to} to={to} end={end} className={({ isActive }) => (isActive ? 'on' : '')}>{label}</NavLink>)}
        </nav>
        {right}
      </div>
    </>
  );
}