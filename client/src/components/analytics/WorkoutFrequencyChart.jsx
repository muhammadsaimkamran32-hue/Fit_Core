import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Dumbbell } from 'lucide-react';
import Card from '../ui/Card';
import EmptyState from '../ui/EmptyState';
import useThemeColors from '../../hooks/useThemeColors';

const day = (k) => new Date(`${k}T12:00:00`).toLocaleDateString('en-US', { weekday: 'short' });
const short = (k) => new Date(`${k}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

// 7 din: roz ke workouts; 30/90 din: hafta-wise (W1, W2...)
export default function WorkoutFrequencyChart({ frequency }) {
  const c = useThemeColors();
  const daily = frequency.unit === 'day';
  const data = frequency.items.map((x) => ({ label: daily ? day(x.key) : x.key, full: daily ? short(x.key) : `${short(x.from)} - ${short(x.to)}`, value: x.value }));
  const max = Math.max(...data.map((d) => d.value));
  return (
    <Card title="Workout Frequency" action={<span className="muted">{frequency.total} workouts · Avg {frequency.avgPerWeek}/week</span>}>
      {frequency.total === 0 ? <EmptyState icon={Dumbbell} title="No workouts in this range" text="Log workouts to see how often you train." /> : (
        <div className="chart-box">
          <ResponsiveContainer>
            <BarChart data={data} margin={{ top: 14, right: 4, left: -22, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke={c.border} />
              <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: c.dim, fontSize: 11 }} />
              <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: c.dim, fontSize: 11 }} width={40} />
              <Tooltip cursor={{ fill: 'rgba(255,255,255,.04)' }} contentStyle={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, fontSize: 12 }} labelFormatter={(_, p) => p?.[0]?.payload?.full} formatter={(v) => [v, 'Workouts']} />
              <Bar dataKey="value" radius={[8, 8, 8, 8]} label={{ position: 'top', fill: c.muted, fontSize: 11 }} animationDuration={800}>
                {data.map((d, i) => <Cell key={i} fill={d.value === max ? c.primary : c.primary2} fillOpacity={d.value === max ? 1 : 0.7} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}