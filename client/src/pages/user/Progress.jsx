import { useState } from 'react';
import { usePageMeta } from '../../context/LayoutContext';
import useFetch from '../../hooks/useFetch';
import { useToast } from '../../context/ToastContext';
import { getSummary, deleteRecord } from '../../services/progressService';
import { listGoals, deleteGoal } from '../../services/goalService';
import ProgressStatCards from '../../components/progress/ProgressStatCards';
import WeightTrendChart from '../../components/progress/WeightTrendChart';
import BodyMeasurements from '../../components/progress/BodyMeasurements';
import PersonalRecords from '../../components/progress/PersonalRecords';
import ProgressEntryForm from '../../components/progress/ProgressEntryForm';
import RecentEntries from '../../components/progress/RecentEntries';
import GoalsPanel from '../../components/progress/GoalsPanel';
import GoalForm from '../../components/progress/GoalForm';
import PrModal from '../../components/progress/PrModal';
import Card from '../../components/ui/Card';
import Skeleton from '../../components/ui/Skeleton';
import ErrorState from '../../components/ui/ErrorState';
import ConfirmDialog from '../../components/ui/ConfirmDialog';

export default function Progress() {
  usePageMeta('Progress', 'Track body metrics and personal bests.');
  const toast = useToast();
  const [range, setRange] = useState(30);
  const [goalOpen, setGoalOpen] = useState(false);
  const [prOpen, setPrOpen] = useState(false);
  const [delGoal, setDelGoal] = useState(null);
  const [delRec, setDelRec] = useState(null);
  const sum = useFetch(() => getSummary(range), [range]);
  const goals = useFetch(listGoals, []);
  const d = sum.data;
  const ph = sum.loading && !d;
  // Koi bhi entry badli => progress + goals dono refresh (goal auto-achieve ho sakta hai)
  const refresh = () => { sum.reload(); goals.reload(); };

  const removeGoal = async () => { try { await deleteGoal(delGoal.id); toast.success('Goal deleted'); setDelGoal(null); goals.reload(); } catch (e) { toast.error(e.message); } };
  const removeRec = async () => { try { await deleteRecord(delRec.id); toast.success('Entry deleted'); setDelRec(null); refresh(); } catch (e) { toast.error(e.message); } };

  if (sum.error && !d) return <Card><ErrorState message={sum.error} onRetry={sum.reload} /></Card>;
  return (
    <>
      <ProgressStatCards data={d} loading={ph} />
      <div className="split">
        {ph ? <Card><Skeleton height={260} /></Card> : <WeightTrendChart series={d.series} goal={d.weight.goal} range={range} onRange={setRange} />}
        {ph ? <Card><Skeleton height={260} /></Card> : <BodyMeasurements items={d.measurements} />}
      </div>
      <div className="split">
        <div className="stack">
          <PersonalRecords items={d?.prs || []} onAdd={() => setPrOpen(true)} />
          <RecentEntries items={d?.recent || []} onDelete={setDelRec} />
        </div>
        <div className="stack">
          <ProgressEntryForm onSaved={refresh} />
          <GoalsPanel data={goals.data} onAdd={() => setGoalOpen(true)} onDelete={setDelGoal} />
        </div>
      </div>

      <GoalForm open={goalOpen} onClose={() => setGoalOpen(false)} onSaved={goals.reload} />
      <PrModal open={prOpen} onClose={() => setPrOpen(false)} onSaved={refresh} />
      <ConfirmDialog open={!!delGoal} onClose={() => setDelGoal(null)} onConfirm={removeGoal} danger title="Delete goal?" message={`"${delGoal?.title}" will be removed.`} confirmLabel="Delete" />
      <ConfirmDialog open={!!delRec} onClose={() => setDelRec(null)} onConfirm={removeRec} danger title="Delete entry?" message={`${delRec?.label}: ${delRec?.value} ${delRec?.unit} will be removed.`} confirmLabel="Delete" />
    </>
  );
}