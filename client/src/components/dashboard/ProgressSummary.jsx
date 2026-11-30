import { Link } from 'react-router-dom';
import { Scale } from 'lucide-react';
import { Area, AreaChart, ResponsiveContainer } from 'recharts';
import Card from '../ui/Card';
import EmptyState from '../ui/EmptyState';
import useThemeColors from '../../hooks/useThemeColors';
import useUnits from '../../hooks/useUnits';
import { fmtChange } from '../../utils/progress';

// Weight + chhota sparkline + waist change (asli progress records se)
export default function ProgressSummary({ progress }) {
  const c = useThemeColors();
  const u = useUnits();
  const spark = progress.series.map((v, i) => ({ i, v }));
  return (
    <Card title="Progress Summary" action={<Link to="/progress" style={{ fontSize: 12.5 }}>View</Link>}>
      {progress.weight == null ? <EmptyState icon={Scale} title="No weight logged" text="Log your weight to start tracking progress." action={<Link className="btn btn-secondary btn-sm" to="/progress">Log progress</Link>} /> : (
        <>
          <div className="row between">
            <div><b style={{ fontSize: 30, fontStyle: 'italic' }}>{u.w(progress.weight)}</b> <span className="muted">{u.wUnit}</span>{progress.goal && <div className="dim" style={{ fontSize: 12 }}>Goal {u.w(progress.goal)} {u.wUnit}</div>}</div>
            {spark.length > 1 && <div style={{ width: 130, height: 50 }}><ResponsiveContainer><AreaChart data={spark}><Area type="monotone" dataKey="v" stroke={c.primary} fill={c.primary} fillOpacity={0.15} strokeWidth={2} dot={false} /></AreaChart></ResponsiveContainer></div>}
          </div>
          {progress.waist != null && <div className="kv" style={{ marginTop: 10 }}><span>Waist</span><span className="row" style={{ gap: 8, justifyContent: 'flex-end' }}><b>{u.fmtLen(progress.waist)}</b>{progress.waistChange !== null && <span className="chg">{fmtChange(u.len(progress.waistChange), 'cm', u.lenUnit)}</span>}</span></div>}
        </>
      )}
    </Card>
  );
}