import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Upload } from 'lucide-react';
import { usePageMeta } from '../../context/LayoutContext';
import { useToast } from '../../context/ToastContext';
import { getExercise, updateExercise, setExerciseStatus, uploadExerciseImage, listCategories } from '../../services/adminWorkoutsService';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import FormField from '../../components/ui/FormField';
import Input from '../../components/ui/Input';
import Select from '../../components/ui/Select';
import Textarea from '../../components/ui/Textarea';
import Badge from '../../components/ui/Badge';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import LoadingState from '../../components/ui/LoadingState';
import ErrorState from '../../components/ui/ErrorState';
import { MUSCLE_GROUPS, LEVELS } from '../../utils/constants';
import { formatShort, number } from '../../utils/format';

export default function ExerciseEdit() {
  const { id } = useParams();
  usePageMeta('Edit Exercise', '', [{ label: 'Workouts', to: '/admin/workouts/exercises' }, { label: 'Catalogue', to: '/admin/workouts/exercises' }, { label: 'Edit' }]);
  const nav = useNavigate();
  const toast = useToast();
  const fileRef = useRef(null);
  const [state, setState] = useState({ loading: true, error: '', ex: null, stats: null });
  const [cats, setCats] = useState([]);
  const [f, setF] = useState(null);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);

  const load = () => {
    getExercise(id).then((d) => {
      setState({ loading: false, error: '', ex: d.exercise, stats: d.stats });
      const e = d.exercise;
      setF({ name: e.name, category: e.categoryId, muscleGroup: e.muscleGroup, equipment: e.equipment, difficulty: e.difficulty, instructions: e.instructions });
    }).catch((e) => setState({ loading: false, error: e.message, ex: null, stats: null }));
  };
  useEffect(() => { load(); listCategories().then((d) => setCats(d.items)); }, [id]); // eslint-disable-line

  if (state.loading) return <LoadingState />;
  if (state.error) return <Card><ErrorState message={state.error} onRetry={load} /></Card>;
  const { ex, stats } = state;
  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); setErrors({ ...errors, [k]: '' }); };

  const save = async (e) => {
    e.preventDefault();
    const er = {};
    if (f.name.trim().length < 2) er.name = 'Exercise name must be at least 2 characters';
    setErrors(er);
    if (Object.keys(er).length) return;
    setBusy(true);
    try { await updateExercise(id, f); toast.success('Exercise updated'); nav('/admin/workouts/exercises'); }
    catch (err) { setErrors(err.errors || {}); toast.error(err.message); } finally { setBusy(false); }
  };
  const toggle = async () => {
    setBusy(true);
    try { await setExerciseStatus(id, !ex.active); toast.success(ex.active ? 'Exercise disabled' : 'Exercise enabled'); setConfirm(false); load(); } catch (err) { toast.error(err.message); } finally { setBusy(false); }
  };
  const pick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!['image/png', 'image/jpeg'].includes(file.type) || file.size > 2 * 1024 * 1024) return toast.error('Use a PNG or JPG image under 2 MB.');
    try { await uploadExerciseImage(id, file); toast.success('Image updated'); load(); } catch (err) { toast.error(err.message); }
  };

  return (
    <div className="split">
      <Card title="Exercise" action={<span className="dim">ID {ex.code}</span>}>
        <form className="stack" onSubmit={save} noValidate style={{ gap: 14 }}>
          <div className="form-grid">
            <FormField label="Exercise name" htmlFor="ex-name" error={errors.name}><Input id="ex-name" value={f.name} onChange={set('name')} invalid={errors.name} /></FormField>
            <FormField label="Category" htmlFor="ex-cat" error={errors.category}><Select id="ex-cat" value={f.category} onChange={set('category')}>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></FormField>
            <FormField label="Muscle group" htmlFor="ex-mg"><Select id="ex-mg" value={f.muscleGroup} onChange={set('muscleGroup')}>{MUSCLE_GROUPS.map((m) => <option key={m}>{m}</option>)}</Select></FormField>
            <FormField label="Equipment" htmlFor="ex-eq" error={errors.equipment}><Input id="ex-eq" value={f.equipment} onChange={set('equipment')} invalid={errors.equipment} /></FormField>
            <FormField label="Difficulty" htmlFor="ex-df"><Select id="ex-df" value={f.difficulty} onChange={set('difficulty')}>{LEVELS.map((m) => <option key={m}>{m}</option>)}</Select></FormField>
          </div>
          <FormField label="Instructions" htmlFor="ex-ins" error={errors.instructions} hint={`${f.instructions.length}/1000`}><Textarea id="ex-ins" rows={4} maxLength={1000} value={f.instructions} onChange={set('instructions')} invalid={errors.instructions} /></FormField>
          <div className="avatar-upload">
            {ex.imageUrl ? <img src={ex.imageUrl} alt="" style={{ width: 64, height: 64, borderRadius: 12, objectFit: 'cover' }} /> : null}
            <div className="grow dim">Demo image (optional)<div style={{ fontSize: 12 }}>PNG or JPG, up to 2 MB</div></div>
            <input ref={fileRef} type="file" accept="image/png,image/jpeg" hidden onChange={pick} />
            <Button type="button" variant="secondary" size="sm" icon={Upload} onClick={() => fileRef.current.click()}>Upload</Button>
          </div>
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <Button type="button" variant="ghost" onClick={() => nav('/admin/workouts/exercises')}>Cancel</Button>
            <Button type="submit" loading={busy}>Save Exercise</Button>
          </div>
        </form>
      </Card>
      <div className="stack">
        <Card title="Summary">
          <div className="kv"><span>Status</span><Badge variant={ex.active ? 'success' : 'neutral'}>{ex.active ? 'Enabled' : 'Disabled'}</Badge></div>
          <div className="kv"><span>Used in plans</span><span>{number(stats.usedInPlans)}</span></div>
          <div className="kv"><span>Times logged</span><span>{number(stats.timesLogged)}</span></div>
          <div className="kv"><span>Last edited</span><span>{ex.lastEditedBy?.name ? `${formatShort(ex.lastEditedBy.at)} by ${ex.lastEditedBy.name}` : '-'}</span></div>
        </Card>
        <div className="notice"><span>Changes appear in the exercise catalogue for all users right away.</span></div>
        <Card>
          <h3 style={{ color: ex.active ? 'var(--danger)' : 'var(--success)' }}>{ex.active ? 'Disable Exercise' : 'Enable Exercise'}</h3>
          <p className="muted" style={{ margin: '8px 0 14px', lineHeight: 1.5 }}>{ex.active ? 'Hides it from the catalogue. Past logs stay intact.' : 'Shows it in the catalogue again.'}</p>
          <Button variant={ex.active ? 'danger' : 'secondary'} block onClick={() => setConfirm(true)}>{ex.active ? 'Disable Exercise' : 'Enable Exercise'}</Button>
        </Card>
      </div>
      <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} onConfirm={toggle} loading={busy} danger={ex.active} title={ex.active ? 'Disable exercise?' : 'Enable exercise?'} message={ex.active ? 'Users will no longer see this exercise in the catalogue. Existing logs and plans are kept.' : 'This exercise will be visible in the catalogue again.'} confirmLabel={ex.active ? 'Disable' : 'Enable'} />
    </div>
  );
}