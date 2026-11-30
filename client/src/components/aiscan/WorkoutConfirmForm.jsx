import { Check, Pencil, RotateCcw, X } from 'lucide-react';
import Button from '../ui/Button';
import FormField from '../ui/FormField';
import Input from '../ui/Input';
import Select from '../ui/Select';

const t = (ms) => new Date(ms).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', second: '2-digit' });
const dur = (ms) => { const s = Math.round(ms / 1000); return `${Math.floor(s / 60)} min ${s % 60} s`; };

// WorkoutSession ke wahi fields: name, type (category), duration, calories, date. Reps notes mein save hoti hain.
export default function WorkoutConfirmForm({ detected, values, onChange, categories, errors, editing, onEdit, onConfirm, onRetry, onCancel, busy }) {
  const set = (k) => (e) => onChange({ ...values, [k]: e.target.value });
  const ro = !editing;
  return (
    <form className="stack" style={{ gap: 12 }} noValidate onSubmit={(e) => { e.preventDefault(); onConfirm(); }}>
      <div className="notice"><span><b>Detected:</b> {detected.label} · {detected.reps} reps · active {dur(detected.activeMs)} (total {dur(detected.totalMs)}, {t(detected.startedAt)} to {t(detected.endedAt)}). Correct anything that is not right. Nothing is saved until you confirm.</span></div>
      <FormField label="Exercise" htmlFor="aw-name" error={errors.name}><Input id="aw-name" value={values.name} onChange={set('name')} disabled={ro} maxLength={80} invalid={errors.name} /></FormField>
      <FormField label="Workout Type" htmlFor="aw-cat" error={errors.category}>
        <Select id="aw-cat" value={values.category} onChange={set('category')} disabled={ro} invalid={errors.category}><option value="">Select type</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
      </FormField>
      <div className="form-grid">
        <FormField label="Duration (min)" htmlFor="aw-dur" error={errors.durationMin}><Input id="aw-dur" type="number" inputMode="numeric" value={values.durationMin} onChange={set('durationMin')} disabled={ro} invalid={errors.durationMin} /></FormField>
        <FormField label="Repetitions" htmlFor="aw-reps" error={errors.reps}><Input id="aw-reps" type="number" inputMode="numeric" value={values.reps} onChange={set('reps')} disabled={ro} invalid={errors.reps} /></FormField>
        <FormField label="Calories (kcal)" htmlFor="aw-cal" error={errors.calories} optional><Input id="aw-cal" type="number" inputMode="numeric" value={values.calories} onChange={set('calories')} disabled={ro} invalid={errors.calories} /></FormField>
        <FormField label="Started at" htmlFor="aw-date" error={errors.date}><Input id="aw-date" type="datetime-local" value={values.date} onChange={set('date')} disabled={ro} invalid={errors.date} /></FormField>
      </div>
      <div className="scan-actions">
        <Button type="submit" icon={Check} loading={busy}>Confirm &amp; Save Workout</Button>
        <Button type="button" variant="secondary" icon={Pencil} onClick={onEdit} disabled={busy}>{editing ? 'Editing…' : 'Edit Details'}</Button>
        <Button type="button" variant="secondary" icon={RotateCcw} onClick={onRetry} disabled={busy}>Retry Detection</Button>
        <Button type="button" variant="secondary" icon={X} onClick={onCancel} disabled={busy}>Cancel</Button>
      </div>
    </form>
  );
}