import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { usePageMeta } from '../../context/LayoutContext';
import { useToast } from '../../context/ToastContext';
import { getMeta, getRoutine, createRoutine, updateRoutine, deleteRoutine } from '../../services/workoutService';
import TagEditor from '../../components/workouts/TagEditor';
import ExerciseRow from '../../components/workouts/ExerciseRow';
import RoutineSummary from '../../components/workouts/RoutineSummary';
import ExercisePicker from '../../components/workouts/ExercisePicker';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import FormField from '../../components/ui/FormField';
import Input from '../../components/ui/Input';
import Select from '../../components/ui/Select';
import Badge from '../../components/ui/Badge';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import LoadingState from '../../components/ui/LoadingState';
import ErrorState from '../../components/ui/ErrorState';

export default function WorkoutEditor() {
  const { id } = useParams();
  const isNew = !id;
  usePageMeta('Workout Editor', 'Create or edit a routine and its exercises.');
  const nav = useNavigate();
  const toast = useToast();
  const [state, setState] = useState({ loading: !isNew, error: '', updatedAt: null });
  const [cats, setCats] = useState([]);
  const [f, setF] = useState({ name: '', category: '', tags: [], exercises: [] });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [picker, setPicker] = useState(false);
  const [confirm, setConfirm] = useState(false);

  const load = () => {
    getRoutine(id).then(({ routine: r }) => {
      setState({ loading: false, error: '', updatedAt: r.updatedAt });
      setF({ name: r.name, category: r.categoryId, tags: r.tags, exercises: r.exercises });
    }).catch((e) => setState({ loading: false, error: e.message, updatedAt: null }));
  };
  useEffect(() => { getMeta().then((d) => setCats(d.categories)); if (!isNew) load(); }, [id]); // eslint-disable-line

  if (state.loading) return <LoadingState />;
  if (state.error) return <Card><ErrorState message={state.error} onRetry={load} /></Card>;
  const catName = cats.find((c) => c.id === f.category)?.name;
  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); setErrors({ ...errors, [k]: '' }); };
  const addEx = (x) => {
    if (f.exercises.some((e) => e.exercise === x.id)) return toast.error('Already in this routine');
    setF({ ...f, exercises: [...f.exercises, { exercise: x.id, name: x.name, sets: 3, reps: 10, weight: '', notes: '' }] });
    setErrors({ ...errors, exercises: '' });
  };

  const save = async (e) => {
    e.preventDefault();
    const er = {};
    if (f.name.trim().length < 2) er.name = 'Routine name must be at least 2 characters';
    if (!f.category) er.category = 'Choose a category';
    if (!f.exercises.length) er.exercises = 'Add at least one exercise';
    setErrors(er);
    if (Object.keys(er).length) return;
    setBusy(true);
    try {
      if (isNew) await createRoutine(f); else await updateRoutine(id, f);
      toast.success(isNew ? 'Routine saved' : 'Routine updated');
      nav('/workouts');
    } catch (err) {
      setErrors(err.errors && Object.keys(err.errors).length ? err.errors : { exercises: err.message });
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    setBusy(true);
    try { await deleteRoutine(id); toast.success('Routine deleted'); nav('/workouts'); } catch (err) { toast.error(err.message); setBusy(false); }
  };

  return (
    <form className="split" onSubmit={save} noValidate>
      <div className="stack">
        <Card title="Routine Details" action={!isNew ? <Badge variant="info">Editing</Badge> : null}>
          <div className="stack" style={{ gap: 12 }}>
            <div className="form-grid">
              <FormField label="Routine Name" htmlFor="r-name" error={errors.name}><Input id="r-name" placeholder="e.g. Push Day" value={f.name} onChange={set('name')} invalid={errors.name} /></FormField>
              <FormField label="Category" htmlFor="r-cat" error={errors.category}><Select id="r-cat" value={f.category} onChange={set('category')} invalid={errors.category}><option value="">Select</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></FormField>
            </div>
            <FormField label="Tags" error={errors.tags} hint="Press Enter, comma or space to add"><TagEditor tags={f.tags} onChange={(tags) => setF({ ...f, tags })} /></FormField>
          </div>
        </Card>

        <Card title="Exercises" action={<span className="muted">{f.exercises.length} exercises · {f.exercises.reduce((a, x) => a + (Number(x.sets) || 0), 0)} sets</span>}>
          {errors.exercises && <div className="field-error" style={{ marginBottom: 10 }}>{errors.exercises}</div>}
          <div className="stack" style={{ gap: 10 }}>
            {f.exercises.map((x, i) => (
              <ExerciseRow key={x.exercise} index={i} row={x}
                onChange={(row) => setF({ ...f, exercises: f.exercises.map((e, n) => (n === i ? row : e)) })}
                onRemove={() => setF({ ...f, exercises: f.exercises.filter((_, n) => n !== i) })} />
            ))}
            {!f.exercises.length && <div className="dim" style={{ padding: 16, textAlign: 'center', border: '1.5px dashed var(--border-soft)', borderRadius: 14 }}>No exercises yet. Add one from the catalogue.</div>}
            <Button type="button" variant="secondary" icon={Plus} onClick={() => setPicker(true)} style={{ alignSelf: 'flex-start' }}>Add Exercise</Button>
          </div>
        </Card>
      </div>

      <div className="stack">
        <RoutineSummary categoryName={catName} exercises={f.exercises} updatedAt={state.updatedAt} />
        <Card title="Actions">
          <div className="stack" style={{ gap: 10 }}>
            <Button type="submit" loading={busy} block>Save Routine</Button>
            <Button type="button" variant="ghost" block onClick={() => nav('/workouts')}>Cancel</Button>
            {!isNew && <Button type="button" variant="danger" block onClick={() => setConfirm(true)}>Delete Routine</Button>}
          </div>
        </Card>
      </div>

      <ExercisePicker open={picker} onClose={() => setPicker(false)} pickedIds={f.exercises.map((x) => x.exercise)} onPick={addEx} />
      {!isNew && <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} onConfirm={remove} loading={busy} danger title="Delete routine?" message="This routine will be permanently removed. Your logged workouts are not affected." confirmLabel="Delete" />}
    </form>
  );
}