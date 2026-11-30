import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Utensils } from 'lucide-react';
import Card from '../ui/Card';
import EmptyState from '../ui/EmptyState';
import useThemeColors from '../../hooks/useThemeColors';

const label = (k) => new Date(`${k}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

// Roz ke carbs / protein / fat grams ki lines
export default function ConsumptionTrends({ nutrition }) {
  const c = useThemeColors();
  const empty = nutrition.items.every((x) => x.kcal === 0);
  return (
    <Card title="Daily Consumption Trends" action={<span className="muted">grams</span>}>
      {empty ? <EmptyState icon={Utensils} title="No data yet" text="Log meals to see your macro trends." /> : (
        <div className="chart-box">
          <ResponsiveContainer>
            <LineChart data={nutrition.items} margin={{ top: 8, right: 10, left: -18, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke={c.border} />
              <XAxis dataKey="key" tickFormatter={label} tickLine={false} axisLine={false} tick={{ fill: c.dim, fontSize: 11 }} minTickGap={22} />
              <YAxis tickLine={false} axisLine={false} tick={{ fill: c.dim, fontSize: 11 }} width={40} />
              <Tooltip contentStyle={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, fontSize: 12 }} labelFormatter={label} formatter={(v, n) => [`${v} g`, n]} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Line type="monotone" dataKey="carbs" name="Carbs" stroke={c.accent} strokeWidth={2.2} dot={false} animationDuration={800} />
              <Line type="monotone" dataKey="protein" name="Protein" stroke={c.primary} strokeWidth={2.2} dot={false} animationDuration={800} />
              <Line type="monotone" dataKey="fat" name="Fat" stroke={c.amber} strokeWidth={2.2} dot={false} animationDuration={800} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}