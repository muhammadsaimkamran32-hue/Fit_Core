import { Link } from 'react-router-dom';
import { Dumbbell, Flame, Scale, Target, Check, Circle } from 'lucide-react';
import Card from '../../components/ui/Card';
import StatCard from '../../components/ui/StatCard';
import ProgressBar from '../../components/ui/ProgressBar';
import Skeleton from '../../components/ui/Skeleton';
import ErrorState from '../../components/ui/ErrorState';
import WorkoutFrequencyChart from '../../components/dashboard/WorkoutFrequencyChart';
import RecentWorkouts from '../../components/dashboard/RecentWorkouts';
import NutritionLog from '../../components/dashboard/NutritionLog';
import ProgressSummary from '../../components/dashboard/ProgressSummary';
import GoalsSnapshot from '../../components/dashboard/GoalsSnapshot';
import { usePageMeta } from '../../context/LayoutContext';
import { useAuth } from '../../hooks/useAuth';
import useFetch from '../../hooks/useFetch';
import { getDashboard } from '../../services/dashboardService';
import { number } from '../../utils/format';
import useUnits from '../../hooks/useUnits';

// Profile completeness: user ke asli fields se calculate
const checks = (u) => [
  ['Add a profile photo', !!u.avatarUrl], ['Add your location', !!u.location], ['Add your date of birth', !!u.dateOfBirth],
  ['Add your height', !!u.heightCm], ['Add your current weight', !!u.currentWeightKg], ['Write a short bio', !!u.bio],
];

export default function Dashboard() {
  const { user } = useAuth();
    const u = useUnits();
  usePageMeta(`Welcome back, ${user.name.split(' ')[0]}`, 'Here is your personalized fitness overview.');
  const { data, loading, error, reload } = useFetch(getDashboard, []);
  const list = checks(user);
  const pct = Math.round((list.filter(([, d]) => d).length / list.length) * 100);
  const w = data?.week;
  const n = data?.nutrition;
  const g = data?.goals;
  const p = data?.progress;
  const ph = loading && !data;

  return (
    <>
      <div className="grid grid-4">
        <StatCard loading={ph} label="Workouts This Week" icon={Dumbbell} value={w?.workouts} sub={w ? `${w.minutes} min in the last 7 days` : ''} />
        <StatCard loading={ph} label="Calories Today" icon={Flame} value={n?.kcal} unit="kcal" sub={n ? `of ${number(n.target)} kcal target` : ''} tone={n && n.kcal > n.target ? 'down' : ''} />
        <StatCard loading={ph} label="Current Weight" icon={Scale} value={p?.weight != null ? u.w(p.weight) : '-'} unit={p?.weight ? u.wUnit : ''} sub={p?.goal ? `Goal ${u.w(p.goal)} ${u.wUnit}` : 'Log it on the Progress page'} />
        <StatCard loading={ph} label="Goals Achieved" icon={Target} value={g?.achieved} sub={g ? `of ${g.total} goals` : ''} tone={g?.achieved ? 'up' : ''} />
      </div>

      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))' }}>
        {error && !data ? <Card><ErrorState message={error} onRetry={reload} /></Card> : ph ? <Card><Skeleton height={230} /></Card> : <WorkoutFrequencyChart days={w.days} />}
        {ph ? <Card><Skeleton height={230} /></Card> : <ProgressSummary progress={p} />}
      </div>

      <div className="grid grid-2">
        {ph ? <><Card><Skeleton height={160} /></Card><Card><Skeleton height={160} /></Card></> : (
          <>
            <RecentWorkouts items={data?.recent || []} />
            <NutritionLog nutrition={n} />
          </>
        )}
      </div>

      <div className="grid grid-2">
        {ph ? <Card><Skeleton height={140} /></Card> : <GoalsSnapshot goals={g} />}
        <Card title="Complete your profile" action={<b style={{ color: 'var(--primary)' }}>{pct}%</b>}>
          <ProgressBar value={pct} />
          <div className="stack" style={{ gap: 8, marginTop: 14 }}>
            {list.map(([t, done]) => (
              <div className="row" key={t} style={{ color: done ? 'var(--muted)' : 'var(--text)' }}>
                {done ? <Check size={16} style={{ color: 'var(--success)' }} /> : <Circle size={16} className="dim" />}
                <span style={{ textDecoration: done ? 'line-through' : 'none' }}>{t}</span>
              </div>
            ))}
          </div>
          {pct < 100 && <Link className="btn btn-secondary btn-sm" to="/profile" style={{ marginTop: 14 }}>Update profile</Link>}
        </Card>
      </div>
    </>
  );
}