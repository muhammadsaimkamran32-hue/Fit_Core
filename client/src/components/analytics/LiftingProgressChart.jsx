import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Dumbbell } from 'lucide-react';
import Card from '../ui/Card';
import EmptyState from '../ui/EmptyState';
import useThemeColors from '../../hooks/useThemeColors';

const short = (d) => new Date(`${d}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

// Weight-type personal records ki history (top 3 exercises)
export default function LiftingProgressChart({ lifting }) {
  const c = useThemeColors();
  const colors = [c.primary, c.accent, c.amber];
  return (
    <Card title="Lifting-Weight Progress" action={<span className="muted">kg</span>}>
      {!lifting.names.length ? <EmptyState icon={Dumbbell} title="No lifting records" text="Add weight personal records on the Progress page to see lift trends." /> : (
        <div className="chart-box">
          <ResponsiveContainer>
            <LineChart data={lifting.rows} margin={{ top: 8, right: 10, left: -18, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke={c.border} />
              <XAxis dataKey="date" tickFormatter={short} tickLine={false} axisLine={false} tick={{ fill: c.dim, fontSize: 11 }} minTickGap={24} />
              <YAxis tickLine={false} axisLine={false} tick={{ fill: c.dim, fontSize: 11 }} width={40} domain={['auto', 'auto']} />
              <Tooltip contentStyle={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, fontSize: 12 }} labelFormatter={short} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              {lifting.names.map((n, i) => <Line key={n} type="monotone" dataKey={n} stroke={colors[i]} strokeWidth={2.4} dot={{ r: 3 }} connectNulls animationDuration={800} />)}
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}