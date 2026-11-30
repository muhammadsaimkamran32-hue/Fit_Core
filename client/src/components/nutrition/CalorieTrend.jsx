import { Flame } from 'lucide-react';
import Card from '../ui/Card';
import EmptyState from '../ui/EmptyState';
import BarChartCard from '../charts/BarChartCard';
import { number } from '../../utils/format';

const label = (key) => new Date(`${key}T12:00:00`).toLocaleDateString('en-US', { weekday: 'short' });
const full = (key) => new Date(`${key}T12:00:00`).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });

// Pichhle 7 din ki calories (asli logs se)
export default function CalorieTrend({ trend }) {
  const empty = trend.days.every((d) => d.kcal === 0);
  return (
    <Card title="Calorie Intake" action={<span className="muted">{trend.average ? `Avg ${number(trend.average)} kcal` : 'Last 7 days'}</span>}>
      {empty ? <EmptyState icon={Flame} title="No calories logged" text="Log meals for a few days and your trend will show up here." /> : (
        <>
          <BarChartCard data={trend.days.map((d) => ({ label: label(d.date), full: full(d.date), value: d.kcal }))} unit=" kcal" />
          <p className="dim" style={{ fontSize: 12, marginTop: 6 }}>Daily target: {number(trend.target)} kcal</p>
        </>
      )}
    </Card>
  );
}