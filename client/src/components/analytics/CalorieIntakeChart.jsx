import { Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Flame } from 'lucide-react';
import Card from '../ui/Card';
import EmptyState from '../ui/EmptyState';
import useThemeColors from '../../hooks/useThemeColors';
import { number } from '../../utils/format';

const label = (k, daily, n) => new Date(`${k}T12:00:00`).toLocaleDateString('en-US', daily && n <= 7 ? { weekday: 'short' } : { month: 'short', day: 'numeric' });
const full = (k) => new Date(`${k}T12:00:00`).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });

// Roz (ya hafta-wise average) calories + target ki dotted line
export default function CalorieIntakeChart({ nutrition }) {
  const c = useThemeColors();
  const daily = nutrition.unit === 'day';
  const data = nutrition.items.map((x) => ({ label: label(x.key, daily, nutrition.items.length), full: daily ? full(x.key) : `Week of ${full(x.key)}`, value: x.kcal }));
  const empty = data.every((d) => d.value === 0);
  return (
    <Card title="Calorie Intake" action={<span className="muted">{daily ? 'Per day' : 'Weekly avg'}</span>}>
      {empty ? <EmptyState icon={Flame} title="No meals logged" text="Log meals to see your calorie intake." /> : (
        <>
          <div className="chart-box">
            <ResponsiveContainer>
              <BarChart data={data} margin={{ top: 8, right: 4, left: -14, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke={c.border} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: c.dim, fontSize: 11 }} interval="preserveStartEnd" minTickGap={18} />
                <YAxis tickLine={false} axisLine={false} tick={{ fill: c.dim, fontSize: 11 }} width={44} />
                <Tooltip cursor={{ fill: 'rgba(255,255,255,.04)' }} contentStyle={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, fontSize: 12 }} labelFormatter={(_, p) => p?.[0]?.payload?.full} formatter={(v) => [`${number(v)} kcal`, 'Calories']} />
                <ReferenceLine y={nutrition.target} stroke={c.primary} strokeDasharray="5 4" />
                <Bar dataKey="value" fill={c.accent} fillOpacity={0.85} radius={[6, 6, 6, 6]} animationDuration={800} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="dim" style={{ fontSize: 12, marginTop: 6 }}>Target {number(nutrition.target)} kcal (dotted line)</p>
        </>
      )}
    </Card>
  );
}   