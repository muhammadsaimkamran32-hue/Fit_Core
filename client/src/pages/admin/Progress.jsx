import { useState } from 'react';
import { Lock } from 'lucide-react';
import { usePageMeta } from '../../context/LayoutContext';
import useFetch from '../../hooks/useFetch';
import useMediaQuery from '../../hooks/useMediaQuery';
import { getProgressSummary } from '../../services/adminProgressService';
import StatCard from '../../components/ui/StatCard';
import Card from '../../components/ui/Card';
import Select from '../../components/ui/Select';
import Skeleton from '../../components/ui/Skeleton';
import ErrorState from '../../components/ui/ErrorState';
import DataTable from '../../components/ui/DataTable';
import BarChartCard from '../../components/charts/BarChartCard';
import { fmtChange } from '../../utils/progress';
import { number } from '../../utils/format';

const monthLabel = (m) => new Date(`${m}-15T12:00:00`).toLocaleDateString('en-US', { month: 'short' });
const monthFull = (m) => new Date(`${m}-15T12:00:00`).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

export default function AdminProgress() {
  usePageMeta('Progress Management', '', [{ label: 'Progress' }]);
  const mobile = useMediaQuery('(max-width: 767px)');
  const [months, setMonths] = useState(6);
  const { data, loading, error, reload } = useFetch(() => getProgressSummary(months), [months]);
  const ph = loading && !data;
  if (error && !data) return <Card><ErrorState message={error} onRetry={reload} /></Card>;
  const s = data?.stats;

  // Average sirf tab: kam se kam `cohort` users ka data ho
  const avg = (m) => (m.suppressed ? <span className="dim" title={`Needs data from at least ${data.cohort} users`}>Not enough users</span> : m.avgChange === null ? <span className="dim">-</span> : <b style={{ color: 'var(--success)' }}>{fmtChange(m.avgChange, m.key, m.unit)}</b>);
  const columns = [
    { key: 'label', header: 'METRIC', render: (m) => <b className="strong">{m.label}</b> },
    { key: 'users', header: 'USERS LOGGING', render: (m) => number(m.users) },
    { key: 'entries', header: 'ENTRIES', render: (m) => number(m.entries) },
    { key: 'avgChange', header: 'AVG. CHANGE', render: avg },
  ];

  return (
    <>
      <div className="grid grid-4">
        <StatCard loading={ph} label="Users Logging Weight" value={s?.usersLoggingWeight} sub="Last 30 days" />
        <StatCard loading={ph} label="Avg. Weight Change (30d)" value={s ? (s.avgWeightSuppressed ? 'Not enough users' : s.avgWeightChange === null ? '-' : fmtChange(s.avgWeightChange, 'weight', 'kg')) : ''} sub="Per user with 2+ entries" />
        <StatCard loading={ph} label="Goals Achieved" value={s ? `${s.goalsAchievedPercent}%` : ''} sub={s ? `of ${number(s.totalGoals)} goals` : ''} />
        <StatCard loading={ph} label="Personal Records Set" value={s?.personalRecords} sub="All time" />
      </div>

      <div className="notice"><Lock size={16} /><span>Aggregate statistics only. Individual measurements and private records are not shown here and need a separate approved permission workflow.{data && ` Averages appear once at least ${data.cohort} users contribute.`}</span></div>

      <div className="split">
        <Card title="Average Weight Change by Month" action={<Select value={months} onChange={(e) => setMonths(Number(e.target.value))} aria-label="Months" style={{ width: 'auto', minHeight: 38 }}><option value={3}>Last 3 months</option><option value={6}>Last 6 months</option><option value={12}>Last 12 months</option></Select>}>
          {ph ? <Skeleton height={230} /> : data.monthly.every((m) => m.avg === null)
            ? <p className="dim" style={{ padding: '60px 0', textAlign: 'center' }}>Not enough weight data yet to show a monthly average.</p>
            : <BarChartCard data={data.monthly.map((m) => ({ label: monthLabel(m.month), full: `${monthFull(m.month)} · ${m.users} users`, value: m.avg ?? 0 }))} unit=" kg" />}
        </Card>
        <Card title="Goal Completion">
          {ph ? <Skeleton height={200} /> : (
            <div className="stack" style={{ gap: 16 }}>
              {data.goalCompletion.map((g) => (
                <div key={g.type}>
                  <div className="row between" style={{ marginBottom: 6 }}><span className="muted">{g.label}</span><b>{g.percent}%</b></div>
                  <div className="progress"><i style={{ width: `${g.percent}%` }} /></div>
                  <span className="dim" style={{ fontSize: 11.5 }}>{g.achieved} of {g.total} achieved</span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Card title="Progress Logging by Metric" action={<span className="muted">Last 30 days</span>}>
        {mobile ? (
          <div className="stack" style={{ gap: 10 }}>
            {ph ? [1, 2, 3].map((i) => <Skeleton key={i} height={60} />) : data.metrics.map((m) => (
              <div className="row-card" key={m.key}><div className="grow"><b>{m.label}</b><div className="dim" style={{ fontSize: 12 }}>{number(m.users)} users · {number(m.entries)} entries</div></div>{avg(m)}</div>
            ))}
          </div>
        ) : <DataTable columns={columns} rows={data?.metrics || []} rowKey="key" loading={ph} skeletonRows={9} />}
      </Card>
    </>
  );
}