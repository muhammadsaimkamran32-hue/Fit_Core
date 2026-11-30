import { MapPin, Percent, Scale } from 'lucide-react';
import StatCard from '../ui/StatCard';
import useUnits from '../../hooks/useUnits';
import { fmtChange } from '../../utils/progress';

// Current Weight / Body Fat / Total Distance (PDF ke 3 cards)
export default function ProgressStatCards({ data, loading }) {
  const u = useUnits();
  const w = data?.weight, f = data?.bodyFat, d = data?.distance;
  return (
    <div className="grid grid-3">
      <StatCard loading={loading} label="Current Weight" icon={Scale} value={w?.current != null ? u.w(w.current) : '-'} unit={w?.current ? u.wUnit : ''} sub={w?.change != null ? `${fmtChange(u.w(w.change), 'weight', u.wUnit)} in ${data.range} days` : 'Log 2 weights to see change'} tone={w?.change != null ? 'up' : ''} />
      <StatCard loading={loading} label="Body Fat" icon={Percent} value={f?.current ?? '-'} unit={f?.current ? '%' : ''} sub={f?.change != null ? `${fmtChange(f.change, 'bodyFat', '%')} since last entry` : 'Not logged yet'} tone={f?.change != null ? 'up' : ''} />
      <StatCard loading={loading} label="Total Distance" icon={MapPin} value={u.dist(d?.total ?? 0)} unit={u.distUnit} sub={d?.change != null ? `${fmtChange(u.dist(d.change), 'distance', u.distUnit)} vs previous 30 days` : 'Last 30 days'} tone={d?.change != null ? 'up' : ''} />
    </div>
  );
}