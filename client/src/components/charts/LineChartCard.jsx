import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import useThemeColors from '../../hooks/useThemeColors';
import ChartTooltip from './ChartTooltip';

export default function LineChartCard({ data, unit = '' }) {
  const c = useThemeColors();
  return (
    <div className="chart-box">
      <ResponsiveContainer>
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -22, bottom: 0 }}>
          <defs>
            <linearGradient id="areaFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={c.primary} stopOpacity={0.35} />
              <stop offset="100%" stopColor={c.primary} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke={c.border} />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: c.dim, fontSize: 11 }} interval="preserveStartEnd" minTickGap={28} />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: c.dim, fontSize: 11 }} width={40} />
          <Tooltip content={<ChartTooltip unit={unit} />} />
          <Area type="monotone" dataKey="value" stroke={c.primary} strokeWidth={2.4} fill="url(#areaFill)" animationDuration={900} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}