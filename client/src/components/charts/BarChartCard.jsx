import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import useThemeColors from '../../hooks/useThemeColors';
import ChartTooltip from './ChartTooltip';

// data: [{ label, value }]; sabse bada bar highlighted
export default function BarChartCard({ data, unit = '' }) {
  const c = useThemeColors();
  const max = Math.max(...data.map((d) => d.value), 0);
  return (
    <div className="chart-box">
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 8, right: 4, left: -22, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke={c.border} />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: c.dim, fontSize: 11 }} />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: c.dim, fontSize: 11 }} width={40} />
          <Tooltip cursor={{ fill: 'rgba(255,255,255,.04)' }} content={<ChartTooltip unit={unit} />} />
          <Bar dataKey="value" radius={[8, 8, 8, 8]} animationDuration={900}>
            {data.map((d, i) => <Cell key={i} fill={d.value === max && max > 0 ? c.primary : c.primary2} fillOpacity={d.value === max && max > 0 ? 1 : 0.7} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}