import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Scale } from 'lucide-react';
import Card from '../ui/Card';
import EmptyState from '../ui/EmptyState';
import useThemeColors from '../../hooks/useThemeColors';
import useUnits from '../../hooks/useUnits';

const short = (d) => new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

// Weight trend (asli weight records) + goal weight ki dotted line (user ki unit mein)
export default function WeightTrendChart({ series, goal, range, onRange }) {
  const c = useThemeColors();
  const u = useUnits();
  const data = series.map((s) => ({ label: short(s.date), value: u.w(s.value) }));
  const g = goal ? u.w(goal) : null;
  const vals = data.map((d) => d.value).concat(g ? [g] : []);
  const lo = Math.floor(Math.min(...vals) - 1), hi = Math.ceil(Math.max(...vals) + 1);
  return (
    <Card title="Weight Trend" action={
      <div className="seg-mini" role="tablist" aria-label="Range">
        {[7, 30, 90].map((r) => <button key={r} className={range === r ? 'on' : ''} onClick={() => onRange(r)}>{r}D</button>)}
      </div>
    }>
      {!data.length ? <EmptyState icon={Scale} title="No weight entries" text="Log your weight to see your trend here." /> : (
        <div className="chart-box">
          <ResponsiveContainer>
            <AreaChart data={data} margin={{ top: 10, right: 12, left: -18, bottom: 0 }}>
              <defs><linearGradient id="wFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={c.primary} stopOpacity={0.3} /><stop offset="100%" stopColor={c.primary} stopOpacity={0} /></linearGradient></defs>
              <CartesianGrid vertical={false} stroke={c.border} />
              <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: c.dim, fontSize: 11 }} minTickGap={26} />
              <YAxis domain={[lo, hi]} tickLine={false} axisLine={false} tick={{ fill: c.dim, fontSize: 11 }} width={40} />
              <Tooltip contentStyle={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, fontSize: 12 }} formatter={(v) => [`${v} ${u.wUnit}`, 'Weight']} />
              {g && <ReferenceLine y={g} stroke={c.accent} strokeDasharray="5 4" label={{ value: `Goal ${g} ${u.wUnit}`, fill: c.accent, fontSize: 11, position: 'insideBottomRight' }} />}
              <Area type="monotone" dataKey="value" stroke={c.primary} strokeWidth={2.4} fill="url(#wFill)" dot={{ r: 3, fill: c.primary }} animationDuration={900} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}