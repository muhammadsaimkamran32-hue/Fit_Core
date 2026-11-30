import { Cell, Pie, PieChart, ResponsiveContainer } from 'recharts';
import { number } from '../../utils/format';

// data: [{ name, value, color }]
export default function DonutChartCard({ data, centerLabel, centerValue }) {
  const total = data.reduce((a, b) => a + b.value, 0);
  const shown = total ? data : [{ name: 'No data', value: 1, color: 'rgba(255,255,255,.08)' }];
  return (
    <div className="row" style={{ gap: 18, flexWrap: 'wrap' }}>
      <div style={{ position: 'relative', width: 150, height: 150, flexShrink: 0 }}>
        <ResponsiveContainer>
          <PieChart>
            <Pie data={shown} dataKey="value" innerRadius={50} outerRadius={70} paddingAngle={total ? 3 : 0} stroke="none" animationDuration={900}>
              {shown.map((d, i) => <Cell key={i} fill={d.color} />)}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', textAlign: 'center', pointerEvents: 'none' }}>
          <div><b style={{ fontSize: 20 }}>{number(centerValue ?? total)}</b><div className="dim" style={{ fontSize: 10, letterSpacing: '.1em' }}>{centerLabel}</div></div>
        </div>
      </div>
      <div className="stack" style={{ gap: 10, flex: 1, minWidth: 140 }}>
        {data.map((d) => (
          <div className="row between" key={d.name}>
            <span className="row" style={{ gap: 8 }}><i style={{ width: 9, height: 9, borderRadius: 9, background: d.color }} />{d.name}</span>
            <b>{total ? Math.round((d.value / total) * 100) : 0}%</b>
          </div>
        ))}
      </div>
    </div>
  );
}