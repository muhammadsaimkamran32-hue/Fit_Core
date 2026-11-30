import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, ScanLine, Sparkles } from 'lucide-react';
import { usePageMeta } from '../../context/LayoutContext';
import useFetch from '../../hooks/useFetch';
import { useToast } from '../../context/ToastContext';
import { getMeta, listRoutines, listSessions, sessionSummary, completeSession, deleteSession } from '../../services/workoutService';
import WorkoutFilters from '../../components/workouts/WorkoutFilters';
import WorkoutHistoryTable from '../../components/workouts/WorkoutHistoryTable';
import WorkoutLogForm from '../../components/workouts/WorkoutLogForm';
import WorkoutCard from '../../components/workouts/WorkoutCard';
import PlanPicker from '../../components/workouts/PlanPicker';
import WorkoutScanner from './WorkoutScanner';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Pagination from '../../components/ui/Pagination';
import ErrorState from '../../components/ui/ErrorState';
import EmptyState from '../../components/ui/EmptyState';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import { number } from '../../utils/format';

export default function Workouts() {
  usePageMeta('Workouts', 'Plan, log and review every session.');
  const toast = useToast();
  const [type, setType] = useState('');
  const [page, setPage] = useState(1);
  const [prefill, setPrefill] = useState(null);
  const [plansOpen, setPlansOpen] = useState(false);
  const [scanOpen, setScanOpen] = useState(false);
  const [toDelete, setToDelete] = useState(null);
  const meta = useFetch(getMeta, []);
  const routines = useFetch(listRoutines, []);
  const summary = useFetch(sessionSummary, []);
  const { data, loading, error, reload } = useFetch(() => listSessions({ category: type, page, limit: 7 }), [type, page]);
  const categories = meta.data?.categories || [];
  const pg = data?.pagination;
  const refresh = () => { reload(); summary.reload(); };
  const from = pg && pg.total ? (pg.page - 1) * pg.limit + 1 : 0;

  const complete = async (r) => { try { await completeSession(r.id); toast.success('Marked as completed'); refresh(); } catch (e) { toast.error(e.message); } };
  const remove = async () => { try { await deleteSession(toDelete.id); toast.success('Workout deleted'); setToDelete(null); refresh(); } catch (e) { toast.error(e.message); } };
  const logRoutine = (r) => { setPrefill({ name: r.name, category: r.categoryId, at: Date.now() }); document.getElementById('log-form')?.scrollIntoView({ behavior: 'smooth' }); };

  return (
    <>
      <div className="row between wrap">
        <WorkoutFilters categories={categories} value={type} onChange={(v) => { setType(v); setPage(1); }} />
       <span className="row">
          <span className="muted">{number(summary.data?.thisMonth ?? 0)} sessions this month</span>
          <Button size="sm" icon={ScanLine} onClick={() => setScanOpen(true)}>Scan Workout (AI)</Button>
        </span>
      </div>

      <div className="split">
        <Card title="Workout History" action={<span className="muted">{type ? 'Filtered' : 'All time'}</span>}>
          {error && !data ? <ErrorState message={error} onRetry={reload} /> : <WorkoutHistoryTable rows={data?.items || []} loading={loading && !data} onComplete={complete} onDelete={setToDelete} />}
          {pg && pg.total > 0 && (
            <div className="table-foot"><span>Showing {from} to {Math.min(pg.page * pg.limit, pg.total)} of {number(pg.total)} workouts</span>{pg.pages > 1 && <Pagination page={pg.page} pages={pg.pages} onChange={setPage} />}</div>
          )}
        </Card>
        <div id="log-form"><WorkoutLogForm categories={categories} prefill={prefill} onSaved={refresh} /></div>
      </div>

      <Card title="My Routines" action={
        <span className="row">
          <Button variant="secondary" size="sm" icon={Sparkles} onClick={() => setPlansOpen(true)}>Browse plans</Button>
          <Link className="btn btn-primary btn-sm" to="/workouts/routines/new"><Plus size={15} />New Routine</Link>
        </span>
      }>
        {routines.error && !routines.data ? <ErrorState message={routines.error} onRetry={routines.reload} /> : !routines.data?.items.length && !routines.loading ? (
          <EmptyState title="No routines yet" text="Create your own routine, or add one of the ready-made plans." />
        ) : (
          <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))' }}>
            {(routines.data?.items || []).map((r) => <WorkoutCard key={r.id} routine={r} onLog={logRoutine} />)}
          </div>
        )}
      </Card>
      <WorkoutScanner open={scanOpen} onClose={() => setScanOpen(false)} categories={categories} onSaved={refresh} /> 
      <PlanPicker open={plansOpen} onClose={() => setPlansOpen(false)} templates={meta.data?.templates || []} onAdded={routines.reload} />
      <ConfirmDialog open={!!toDelete} onClose={() => setToDelete(null)} onConfirm={remove} danger title="Delete workout?" message={`"${toDelete?.name}" will be removed from your history.`} confirmLabel="Delete" />
    </>
  );
}