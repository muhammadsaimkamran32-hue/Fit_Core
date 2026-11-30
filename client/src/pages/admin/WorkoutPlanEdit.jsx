import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowDown, ArrowUp, Plus, X } from 'lucide-react';
import { usePageMeta } from '../../context/LayoutContext';
import { useToast } from '../../context/ToastContext';
import useDebounce from '../../hooks/useDebounce';
import { getPlan, createPlan, updatePlan, setPlanStatus, listCategories, listExercises } from '../../services/adminWorkoutsService';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import FormField from '../../components/ui/FormField';
import Input from '../../components/ui/Input';
import Select from '../../components/ui/Select';
import Textarea from '../../components/ui/Textarea';
import Badge from '../../components/ui/Badge';
import Modal from '../../components/ui/Modal';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import LoadingState from '../../components/ui/LoadingState';
import ErrorState from '../../components/ui/ErrorState';
import { LEVELS } from '../../utils/constants';
import { formatShort, number } from '../../utils/format';

const blank = { name: '', category: '', level: 'Beginner', description: '', exercises: [] };

export default function WorkoutPlanEdit() {
  const { id } = useParams();
  const isNew = !id;
  usePageMeta(isNew ? 'New Workout Plan' : 'Edit Workout Plan', '', [{ label: 'Workouts', to: '/admin/workouts' }, { label: 'Plans', to: '/admin/workouts' }, { label: isNew ? 'New' : 'Edit' }]);
  const nav = useNavigate();
  const toast = useToast();
  const [state, setState] = useState({ loading: !isNew, error: '', plan: null });
  const [cats, setCats] = useState([]);
  const [f, setF] = useState(blank);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [picker, setPicker] = useState({ open: false, q: '', items: [], loading: false });
  const [confirm, setConfirm] = useState(false);
  const dq = useDebounce(picker.q, 300);

  const load = () => {
    getPlan(id).then(({ plan }) => {
      setState({ loading: false, error: '', plan });
      setF({ name: plan.name, category: plan.categoryId, level: plan.level, description: plan.description, exercises: plan.exercises });
    }).catch((e) => setState({ loading: false, error: e.message, plan: null }));
  };
  useEffect(() => { listCategories().then((d) => setCats(d.items)); if (!isNew) load(); }, [id]); // eslint-disable-line

  // "Add from catalogue" popup: sirf enabled exercises, search ke saath
  useEffect(() => {
    if (!picker.open) return;
    setPicker((p) => ({ ...p, loading: true }));
    listExercises({ search: dq, status: 'enabled', limit: 12 }).then((d) => setPicker((p) => ({ ...p, items: d.items, loading: false }))).catch(() => setPicker((p) => ({ ...p, loading: false })));
  }, [picker.open, dq]);

  if (state.loading) return <LoadingState />;
  if (state.error) return <Card><ErrorState message={state.error} onRetry={load} /></Card>;
  const plan = state.plan;
  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); setErrors({ ...errors, [k]: '' }); };
  const setEx = (i, patch) => setF({ ...f, exercises: f.exercises.map((x, n) => (n === i ? { ...x, ...patch } : x)) });
  const move = (i, d) => { const a = [...f.exercises]; const j = i + d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; setF({ ...f, exercises: a }); };
  const add = (x) => { if (f.exercises.some((e) => e.exercise === x.id)) return toast.error('Already in this plan'); setF({ ...f, exercises: [...f.exercises, { exercise: x.id, name: x.name, sets: 3, reps: 10 }] }); setErrors({ ...errors, exercises: '' }); };

  const save = async (e) => {
    e.preventDefault();
    const er = {};
    if (f.name.trim().length < 2) er.name = 'Plan name must be at least 2 characters';
    if (!f.category) er.category = 'Choose a category';
    if (!f.exercises.length) er.exercises = 'Add at least one exercise';
    setErrors(er);
    if (Object.keys(er).length) return;
    setBusy(true);
    try {
      const body = { ...f, exercises: f.exercises.map((x) => ({ exercise: x.exercise, sets: Number(x.sets), reps: Number(x.reps) })) };
      if (isNew) await createPlan(body); else await updatePlan(id, body);
      toast.success(isNew ? 'Plan created' : 'Plan updated');
      nav('/admin/workouts');
    } catch (err) { setErrors(err.errors || { exercises: err.message }); toast.error(err.message); } finally { setBusy(false); }
  };
  const toggle = async () => {
    setBusy(true);
    try { await setPlanStatus(id, !plan.active); toast.success(plan.active ? 'Plan disabled' : 'Plan enabled'); setConfirm(false); load(); } catch (err) { toast.error(err.message); } finally { setBusy(false); }
  };

  return (
    <div className="split">
      <Card title="Workout Plan" action={plan?.lastEditedBy?.name ? <span className="dim">Last edited {formatShort(plan.lastEditedBy.at)} by {plan.lastEditedBy.name}</span> : null}>
        <form className="stack" onSubmit={save} noValidate style={{ gap: 14 }}>
          <div className="form-grid">
            <FormField label="Plan name" htmlFor="p-name" error={errors.name}><Input id="p-name" value={f.name} onChange={set('name')} invalid={errors.name} /></FormField>
            <FormField label="Category" htmlFor="p-cat" error={errors.category}><Select id="p-cat" value={f.category} onChange={set('category')} invalid={errors.category}><option value="">Select</option>{cats.filter((c) => c.active || c.id === f.category).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></FormField>
            <FormField label="Level" htmlFor="p-lv"><Select id="p-lv" value={f.level} onChange={set('level')}>{LEVELS.map((l) => <option key={l}>{l}</option>)}</Select></FormField>
          </div>
          <FormField label="Description" htmlFor="p-desc" error={errors.description} hint={`${f.description.length}/500`}><Textarea id="p-desc" rows={3} maxLength={500} value={f.description} onChange={set('description')} invalid={errors.description} /></FormField>

          <div>
            <div className="row between" style={{ marginBottom: 8 }}><b>Exercises in plan</b><Button type="button" variant="secondary" size="sm" icon={Plus} onClick={() => setPicker({ open: true, q: '', items: [], loading: true })}>Add from catalogue</Button></div>
            {errors.exercises && <div className="field-error" style={{ marginBottom: 8 }}>{errors.exercises}</div>}
            <div className="stack" style={{ gap: 8 }}>
              {f.exercises.map((x, i) => (
                <div className="plan-row" key={x.exercise}>
                  <span className="plan-no">{i + 1}</span>
                  <b className="grow truncate">{x.name}{x.active === false && <span className="dim"> (disabled)</span>}</b>
                  <input className="input mini" type="number" min="1" max="20" value={x.sets} onChange={(e) => setEx(i, { sets: e.target.value })} aria-label="Sets" />
                  <span className="dim">×</span>
                  <input className="input mini" type="number" min="1" max="100" value={x.reps} onChange={(e) => setEx(i, { reps: e.target.value })} aria-label="Reps" />
                  <button type="button" className="btn-icon" onClick={() => move(i, -1)} aria-label="Move up" disabled={i === 0}><ArrowUp size={15} /></button>
                  <button type="button" className="btn-icon" onClick={() => move(i, 1)} aria-label="Move down" disabled={i === f.exercises.length - 1}><ArrowDown size={15} /></button>
                  <button type="button" className="btn-icon" onClick={() => setF({ ...f, exercises: f.exercises.filter((_, n) => n !== i) })} aria-label="Remove"><X size={15} /></button>
                </div>
              ))}
              {!f.exercises.length && <div className="dim" style={{ padding: 14, textAlign: 'center', border: '1.5px dashed var(--border-soft)', borderRadius: 14 }}>No exercises yet. Use "Add from catalogue".</div>}
            </div>
          </div>
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <Button type="button" variant="ghost" onClick={() => nav('/admin/workouts')}>Cancel</Button>
            <Button type="submit" loading={busy}>Save Plan</Button>
          </div>
        </form>
      </Card>

      <div className="stack">
        <Card title="Summary">
          <div className="kv"><span>Status</span><Badge variant={isNew || plan?.active ? 'success' : 'neutral'}>{isNew || plan?.active ? 'Enabled' : 'Disabled'}</Badge></div>
          <div className="kv"><span>Exercises</span><span>{f.exercises.length}</span></div>
          <div className="kv"><span>Total sets</span><span>{f.exercises.reduce((a, x) => a + (Number(x.sets) || 0), 0)}</span></div>
          <div className="kv"><span>Used by users</span><span>{number(plan?.usersCount || 0)}</span></div>
        </Card>
        <div className="notice"><span>Disabling a plan hides it from new users. Existing user history is kept.</span></div>
        {!isNew && (
          <Card>
            <h3 style={{ color: plan.active ? 'var(--danger)' : 'var(--success)' }}>{plan.active ? 'Disable Plan' : 'Enable Plan'}</h3>
            <p className="muted" style={{ margin: '8px 0 14px', lineHeight: 1.5 }}>{plan.active ? 'Hides this plan from the app. It can be enabled again.' : 'Shows this plan in the app again.'}</p>
            <Button variant={plan.active ? 'danger' : 'secondary'} block onClick={() => setConfirm(true)}>{plan.active ? 'Disable Plan' : 'Enable Plan'}</Button>
          </Card>
        )}
      </div>

      <Modal open={picker.open} onClose={() => setPicker({ ...picker, open: false })} title="Add from catalogue">
        <div className="stack">
          <Input autoFocus placeholder="Search exercises" value={picker.q} onChange={(e) => setPicker({ ...picker, q: e.target.value })} aria-label="Search catalogue" />
          <div className="stack" style={{ gap: 6, maxHeight: 320, overflowY: 'auto' }}>
            {picker.loading ? <LoadingState /> : picker.items.map((x) => (
              <button type="button" key={x.id} className="row-card" onClick={() => add(x)}>
                <span className="grow"><b style={{ display: 'block' }}>{x.name}</b><span className="dim" style={{ fontSize: 12 }}>{x.categoryName} · {x.muscleGroup}</span></span>
                {f.exercises.some((e) => e.exercise === x.id) ? <Badge variant="success">Added</Badge> : <Plus size={16} />}
              </button>
            ))}
            {!picker.loading && !picker.items.length && <div className="dim" style={{ textAlign: 'center', padding: 16 }}>No exercises found</div>}
          </div>
          <div className="row" style={{ justifyContent: 'flex-end' }}><Button onClick={() => setPicker({ ...picker, open: false })}>Done</Button></div>
        </div>
      </Modal>
      {!isNew && <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} onConfirm={toggle} loading={busy} danger={plan.active} title={plan.active ? 'Disable plan?' : 'Enable plan?'} message={plan.active ? 'New users will no longer see this plan. Existing user history is kept.' : 'This plan will be visible to users again.'} confirmLabel={plan.active ? 'Disable' : 'Enable'} />}
    </div>
  );
}