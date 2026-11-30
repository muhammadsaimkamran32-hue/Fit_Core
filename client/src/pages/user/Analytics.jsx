import { useState } from 'react';
import { CalendarDays } from 'lucide-react';
import { usePageMeta } from '../../context/LayoutContext';
import useFetch from '../../hooks/useFetch';
import { getAnalytics } from '../../services/analyticsService';
import RangeSwitcher from '../../components/analytics/RangeSwitcher';
import LiftingProgressChart from '../../components/analytics/LiftingProgressChart';
import WorkoutFrequencyChart from '../../components/analytics/WorkoutFrequencyChart';
import ExerciseHistory from '../../components/analytics/ExerciseHistory';
import CalorieIntakeChart from '../../components/analytics/CalorieIntakeChart';
import MacroDistribution from '../../components/analytics/MacroDistribution';
import ConsumptionTrends from '../../components/analytics/ConsumptionTrends';
import Card from '../../components/ui/Card';
import Skeleton from '../../components/ui/Skeleton';
import ErrorState from '../../components/ui/ErrorState';
import { formatDate } from '../../utils/format';

export default function Analytics() {
  usePageMeta('Analytics', 'Charts and trends from your workout and nutrition records.');
  const [range, setRange] = useState(30);
  const { data, loading, error, reload } = useFetch(() => getAnalytics(range), [range]);
  const ph = loading && !data;
  if (error && !data) return <Card><ErrorState message={error} onRetry={reload} /></Card>;

  return (
    <>
      <div className="row between wrap">
        <span className="muted row" style={{ gap: 8 }}><CalendarDays size={16} />{data?.upTo ? `Showing records up to ${formatDate(data.upTo)}` : 'No records yet'}</span>
        <RangeSwitcher value={range} onChange={setRange} />
      </div>
      <div className="grid grid-3">
        {ph ? [1, 2, 3, 4, 5, 6].map((i) => <Card key={i}><Skeleton height={250} /></Card>) : (
          <>
            <LiftingProgressChart lifting={data.lifting} />
            <WorkoutFrequencyChart frequency={data.frequency} />
            <ExerciseHistory items={data.history} />
            <CalorieIntakeChart nutrition={data.nutrition} />
            <MacroDistribution distribution={data.distribution} />
            <ConsumptionTrends nutrition={data.nutrition} />
          </>
        )}
      </div>
    </>
  );
}