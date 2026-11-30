import { Check, Dumbbell, Flame, Pencil, RotateCcw, X } from 'lucide-react';
import Button from '../ui/Button';
import FormField from '../ui/FormField';
import Input from '../ui/Input';
import Select from '../ui/Select';
import { MEALS } from '../../utils/constants';

// Meal ke wahi fields jo NutritionEntry mein hain: food name, calories, protein (+ meal & time jo manual add mein bhi hote hain)
export default function FoodConfirmForm({ values, onChange, errors, editing, onEdit, onConfirm, onRetry, onCancel, busy }) {
  const set = (k) => (e) => onChange({ ...values, [k]: e.target.value });
  const ro = !editing;
  return (
    <form className="stack" style={{ gap: 14 }} noValidate onSubmit={(e) => { e.preventDefault(); onConfirm(); }}>
      <div className="macros">
        <label className={`macro kcal ${errors.kcal ? 'bad' : ''} ${editing ? 'edit' : ''}`}>
          <span className="m-ico"><Flame size={16} /></span>
          <span className="m-lab">Calories</span>
          <span className="m-val"><input type="number" inputMode="decimal" value={values.kcal} onChange={set('kcal')} readOnly={ro} aria-label="Calories (kcal)" /><small>kcal</small></span>
          {errors.kcal && <span className="m-err">{errors.kcal}</span>}
        </label>
        <label className={`macro protein ${errors.protein ? 'bad' : ''} ${editing ? 'edit' : ''}`}>
          <span className="m-ico"><Dumbbell size={16} /></span>
          <span className="m-lab">Protein</span>
          <span className="m-val"><input type="number" inputMode="decimal" value={values.protein} onChange={set('protein')} readOnly={ro} aria-label="Protein (g)" /><small>g</small></span>
          {errors.protein && <span className="m-err">{errors.protein}</span>}
        </label>
      </div>

      <FormField label="Detected Food" htmlFor="ai-name" error={errors.name}><Input id="ai-name" value={values.name} onChange={set('name')} disabled={ro} maxLength={80} invalid={errors.name} /></FormField>
      <div className="form-grid">
        <FormField label="Meal" htmlFor="ai-meal"><Select id="ai-meal" value={values.meal} onChange={set('meal')}>{MEALS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select></FormField>
        <FormField label="Time" htmlFor="ai-time" error={errors.time}><Input id="ai-time" type="time" value={values.time} onChange={set('time')} invalid={errors.time} /></FormField>
      </div>

      <Button type="submit" icon={Check} loading={busy} style={{ width: '100%' }}>Confirm &amp; Save Meal</Button>
      <div className="scan-actions tight sub">
        <Button type="button" variant="secondary" size="sm" icon={Pencil} onClick={onEdit} disabled={busy}>{editing ? 'Editing…' : 'Edit Details'}</Button>
        <Button type="button" variant="secondary" size="sm" icon={RotateCcw} onClick={onRetry} disabled={busy}>Retry Scanning</Button>
        <Button type="button" variant="secondary" size="sm" icon={X} onClick={onCancel} disabled={busy}>Cancel</Button>
      </div>
    </form>
  );
}