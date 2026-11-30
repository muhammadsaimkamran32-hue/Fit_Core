import { Cell, Pie, PieChart, ResponsiveContainer } from 'recharts';
import Card from '../ui/Card';
import useThemeColors from '../../hooks/useThemeColors';
import { number } from '../../utils/format';

export default function DailyCaloriesCard({ totals, targets }) {
  const c = useThemeColors();
  const rows = [['Protein', totals.protein, c.primary], ['Carbs', totals.carbs, c.accent], ['Fat', totals.fat, c.amber]];
  const any = rows.some((r) => r[1] > 0);
  const left = targets.calories - totals.kcal;
  return (
    <Card title="Daily Calories">
      <div className="row" style={{ gap: 18, flexWrap: 'wrap' }}>
        <div style={{ position: 'relative', width: 140, height: 140, flexShrink: 0 }}>
          <ResponsiveContainer>
            <PieChart>
              <Pie data={any ? rows.map(([name, value]) => ({ name, value })) : [{ name: 'none', value: 1 }]} dataKey="value" innerRadius={48} outerRadius={66} paddingAngle={any ? 3 : 0} stroke="none" animationDuration={800}>
                {(any ? rows : [[0, 0, 'rgba(255,255,255,.08)']]).map((r, i) => <Cell key={i} fill={r[2]} />)}
              </Pie>
            </PieChart>
          </ResponsiveContainer>
          <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', textAlign: 'center', pointerEvents: 'none' }}>
            <div><b style={{ fontSize: 22, fontStyle: 'italic' }}>{number(Math.round(totals.kcal))}</b><div className="dim" style={{ fontSize: 10 }}>of {number(targets.calories)} kcal</div></div>
          </div>
        </div>
        <div className="stack" style={{ gap: 10, flex: 1, minWidth: 120 }}>
          {rows.map(([n, v, col]) => <div className="row between" key={n}><span className="row" style={{ gap: 8 }}><i style={{ width: 9, height: 9, borderRadius: 9, background: col }} />{n}</span><b>{Math.round(v)} g</b></div>)}
          <span className="dim" style={{ fontSize: 12 }}>{left >= 0 ? `${number(Math.round(left))} kcal left today` : `${number(Math.round(-left))} kcal over target`}</span>
        </div>
      </div>
    </Card>
  );
}