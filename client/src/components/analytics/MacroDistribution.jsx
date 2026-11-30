import { Cell, Pie, PieChart, ResponsiveContainer } from 'recharts';
import { PieChart as PieIcon } from 'lucide-react';
import Card from '../ui/Card';
import EmptyState from '../ui/EmptyState';
import useThemeColors from '../../hooks/useThemeColors';
import { number } from '../../utils/format';

// Calories ke hisaab se protein/carbs/fat ka hissa (logged dino ka daily average)
export default function MacroDistribution({ distribution: d }) {
  const c = useThemeColors();
  const rows = [['Protein', d.percent.protein, d.protein, c.primary], ['Carbs', d.percent.carbs, d.carbs, c.accent], ['Fat', d.percent.fat, d.fat, c.amber]];
  return (
    <Card title="Macronutrient Distribution">
      {!d.loggedDays ? <EmptyState icon={PieIcon} title="No data yet" text="Log meals with macros to see your split." /> : (
        <>
          <div className="row" style={{ gap: 16, flexWrap: 'wrap' }}>
            <div style={{ position: 'relative', width: 130, height: 130, flexShrink: 0 }}>
              <ResponsiveContainer><PieChart><Pie data={rows.map(([name, , g]) => ({ name, value: g }))} dataKey="value" innerRadius={44} outerRadius={62} paddingAngle={3} stroke="none" animationDuration={800}>{rows.map((r, i) => <Cell key={i} fill={r[3]} />)}</Pie></PieChart></ResponsiveContainer>
              <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', textAlign: 'center', pointerEvents: 'none' }}><div><b style={{ fontSize: 20, fontStyle: 'italic' }}>{number(d.kcal)}</b><div className="dim" style={{ fontSize: 10 }}>kcal / day</div></div></div>
            </div>
            <div className="stack" style={{ gap: 10, flex: 1, minWidth: 120 }}>
              {rows.map(([n, p, g, col]) => <div key={n}><div className="row" style={{ gap: 8 }}><i style={{ width: 9, height: 9, borderRadius: 9, background: col }} /><span className="muted">{n}</span></div><b>{p}% · {Math.round(g)} g</b></div>)}
            </div>
          </div>
          <p className="dim" style={{ fontSize: 12, marginTop: 10 }}>Daily average over {d.loggedDays} logged day{d.loggedDays > 1 ? 's' : ''}</p>
        </>
      )}
    </Card>
  );
}