import { Dumbbell } from 'lucide-react';
import Card from '../ui/Card';
import EmptyState from '../ui/EmptyState';
import BarChartCard from '../charts/BarChartCard';

const label = (key) => new Date(`${key}T12:00:00`).toLocaleDateString('en-US', { weekday: 'short' });
const full = (key) => new Date(`${key}T12:00:00`).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });

// Pichhle 7 din ke workout minutes (asli completed sessions se)
export default function WorkoutFrequencyChart({ days }) {
  const empty = days.every((d) => d.minutes === 0);
  return (
    <Card title="Workout Frequency" action={<span className="muted">Minutes · last 7 days</span>}>
      {empty
        ? <EmptyState icon={Dumbbell} title="No workouts this week" text="Log a workout and your weekly chart will appear here." />
        : <BarChartCard data={days.map((d) => ({ label: label(d.date), full: full(d.date), value: d.minutes }))} unit=" min" />}
    </Card>
  );
}