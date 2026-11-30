import { useState } from 'react';
import { Download, FileText } from 'lucide-react';
import { usePageMeta } from '../../context/LayoutContext';
import useFetch from '../../hooks/useFetch';
import { getAdminAnalytics, exportUrl } from '../../services/adminAnalyticsService';
import Card from '../../components/ui/Card';
import Input from '../../components/ui/Input';
import Skeleton from '../../components/ui/Skeleton';
import ErrorState from '../../components/ui/ErrorState';
import LineChartCard from '../../components/charts/LineChartCard';
import BarChartCard from '../../components/charts/BarChartCard';
import { todayKey, shiftDay } from '../../utils/dates';
import { number } from '../../utils/format';

const MAX_DAYS = 180;
const short = (k) => new Date(`${k}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const diffDays = (a, b) => Math.round((new Date(`${b}T12:00:00Z`) - new Date(`${a}T12:00:00Z`)) / 86400000) + 1;

// +12% badge: bad=true ho to badhna laal (jaise support requests)
function Change({ value, bad }) {
  if (value === null || value === undefined) return <span className="dim">no prior data</span>;
  const good = bad ? value <= 0 : value >= 0;
  return <span className={`delta ${good ? 'good' : 'bad'}`}>{value > 0 ? '+' : ''}{value}%</span>;
}

export default function AdminAnalytics() {
  usePageMeta('Analytics & Reports', '', [{ label: 'Analytics' }]);
  const today = todayKey();
  const [preset, setPreset] = useState(30);
  const [from, setFrom] = useState(shiftDay(today, -29));
  const [to, setTo] = useState(today);
  const days = from && to ? diffDays(from, to) : 0;
  const invalid = !from || !to || from > to ? 'Choose a valid date range.' : days > MAX_DAYS ? `Date range can be at most ${MAX_DAYS} days.` : '';
  const { data, loading, error, reload } = useFetch(() => (invalid ? Promise.resolve(null) : getAdminAnalytics({ from, to })), [from, to, invalid]);
  const ph = loading && !data;

  const pick = (n) => { setPreset(n); setFrom(shiftDay(today, -(n - 1))); setTo(today); };
  const custom = (setter) => (e) => { setPreset(0); setter(e.target.value); };
  const t = data?.totals;
  const label = (d) => short(d.date);

  return (
    <>
      <div className="row between wrap" style={{ gap: 12 }}>
        <div className="filters-bar">
          {[7, 30, 90].map((n) => <button key={n} className={`btn btn-sm ${preset === n ? 'btn-primary' : 'btn-secondary'}`} onClick={() => pick(n)}>{n} Days</button>)}
          <Input type="date" value={from} max={to || today} onChange={custom(setFrom)} aria-label="From date" />
          <Input type="date" value={to} min={from} max={today} onChange={custom(setTo)} aria-label="To date" />
        </div>
        <div className="row">
          <a className={`btn btn-secondary ${invalid ? 'disabled' : ''}`} href={invalid ? undefined : exportUrl('csv', { from, to })}><Download size={16} />Export CSV</a>
          <a className={`btn btn-primary ${invalid ? 'disabled' : ''}`} href={invalid ? undefined : exportUrl('pdf', { from, to })}><FileText size={16} />Export PDF</a>
        </div>
      </div>
      {invalid && <div className="alert-error" role="alert">{invalid}</div>}
      {error && !data ? <Card><ErrorState message={error} onRetry={reload} /></Card> : (
        <div className="grid grid-2">
          <Card title="New Registrations" action={<span className="row" style={{ gap: 10 }}><b>{t ? number(t.registrations.value) : ''}</b>{t && <Change value={t.registrations.change} />}</span>}>
            {ph ? <Skeleton height={230} /> : <LineChartCard data={data.series.map((d) => ({ label: label(d), full: d.date, value: d.registrations }))} unit=" new" />}
          </Card>
          <Card title="Daily Active Users" action={<span className="row" style={{ gap: 10 }}><b>{t ? `${t.activeUsers.value} avg` : ''}</b>{t && <Change value={t.activeUsers.change} />}</span>}>
            {ph ? <Skeleton height={230} /> : <LineChartCard data={data.series.map((d) => ({ label: label(d), full: d.date, value: d.activeUsers }))} unit=" users" />}
          </Card>
          <Card title="Workout Sessions per Week" action={<span className="row" style={{ gap: 10 }}><b>{t ? number(t.workouts.value) : ''}</b>{t && <Change value={t.workouts.change} />}</span>}>
            {ph ? <Skeleton height={230} /> : <BarChartCard data={data.weekly.map((w) => ({ label: w.label, full: `${short(w.from)} - ${short(w.to)}`, value: w.workouts }))} unit=" sessions" />}
          </Card>
          <Card title="Support Requests Opened" action={<span className="row" style={{ gap: 10 }}><b>{t ? number(t.support.value) : ''}</b>{t && <Change value={t.support.change} bad />}</span>}>
            {ph ? <Skeleton height={230} /> : <BarChartCard data={data.weekly.map((w) => ({ label: w.label, full: `${short(w.from)} - ${short(w.to)}`, value: w.support }))} unit=" requests" />}
          </Card>
        </div>
      )}
      <p className="dim" style={{ fontSize: 12 }}>Active users = users who logged a workout, meal or progress entry that day. All figures are aggregates; compared with the previous period of the same length.</p>
    </>
  );
}