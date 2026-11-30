import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Card from '../ui/Card';
import Button from '../ui/Button';
import FormField from '../ui/FormField';
import Input from '../ui/Input';
import Select from '../ui/Select';
import Textarea from '../ui/Textarea';
import { createSession } from '../../services/workoutService';
import { useToast } from '../../context/ToastContext';

// datetime-local ke liye "YYYY-MM-DDTHH:mm" (local time)
const nowLocal = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };
const blank = () => ({ name: '', category: '', durationMin: '', calories: '', date: nowLocal(), notes: '' });

export default function WorkoutLogForm({ categories, prefill, onSaved }) {
  const toast = useToast();
  const [f, setF] = useState(blank());
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  // Routine ke "Log it" button se name + type bhar jata hai
  useEffect(() => { if (prefill) setF((s) => ({ ...s, name: prefill.name, category: prefill.category })); }, [prefill]);
  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); setErrors({ ...errors, [k]: '' }); };

  const submit = async (e) => {
    e.preventDefault();
    const er = {};
    if (f.name.trim().length < 2) er.name = 'Enter a workout name';
    if (!f.category) er.category = 'Choose a type';
    if (!(Number(f.durationMin) >= 1 && Number(f.durationMin) <= 600)) er.durationMin = '1 to 600 minutes';
    if (f.calories !== '' && !(Number(f.calories) >= 0 && Number(f.calories) <= 5000)) er.calories = '0 to 5000';
    if (!f.date) er.date = 'Choose a date';
    setErrors(er);
    if (Object.keys(er).length) return;
    setBusy(true);
    try {
      const res = await createSession({ ...f, date: new Date(f.date).toISOString() });
      toast.success(res.session.status === 'planned' ? 'Workout planned' : 'Workout saved');
      setF(blank());
      onSaved();
    } catch (err) {
      setErrors(err.errors || {});
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card title="Log a Workout" action={<Link to="/workouts/routines/new" style={{ fontSize: 12.5 }}>New Routine</Link>}>
      <form className="stack" onSubmit={submit} noValidate style={{ gap: 12 }}>
        <FormField label="Workout Name" htmlFor="w-name" error={errors.name}><Input id="w-name" placeholder="e.g. Morning Run" value={f.name} onChange={set('name')} invalid={errors.name} /></FormField>
        <FormField label="Workout Type" htmlFor="w-cat" error={errors.category}>
          <Select id="w-cat" value={f.category} onChange={set('category')} invalid={errors.category}><option value="">Select type</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
        </FormField>
        <div className="form-grid">
          <FormField label="Duration (min)" htmlFor="w-dur" error={errors.durationMin}><Input id="w-dur" type="number" inputMode="numeric" placeholder="45" value={f.durationMin} onChange={set('durationMin')} invalid={errors.durationMin} /></FormField>
          <FormField label="Calories (kcal)" htmlFor="w-cal" error={errors.calories}><Input id="w-cal" type="number" inputMode="numeric" placeholder="400" value={f.calories} onChange={set('calories')} invalid={errors.calories} /></FormField>
        </div>
        <FormField label="Date & time" htmlFor="w-date" error={errors.date} hint="A future date saves it as Planned"><Input id="w-date" type="datetime-local" value={f.date} onChange={set('date')} invalid={errors.date} /></FormField>
        <FormField label="Notes" htmlFor="w-notes" error={errors.notes}><Textarea id="w-notes" rows={3} maxLength={300} placeholder="How did it feel?" value={f.notes} onChange={set('notes')} invalid={errors.notes} /></FormField>
        <Button type="submit" loading={busy} block>Save Workout</Button>
      </form>
    </Card>
  );
}