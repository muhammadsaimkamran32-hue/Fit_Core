import { useState } from 'react';
import { Search } from 'lucide-react';
import Card from '../ui/Card';
import Button from '../ui/Button';
import FormField from '../ui/FormField';
import Input from '../ui/Input';
import Select from '../ui/Select';
import { addEntry } from '../../services/nutritionService';
import { useToast } from '../../context/ToastContext';
import { MEALS } from '../../utils/constants';
import { defaultMeal, nowTime, toIso } from '../../utils/dates';

const blank = () => ({ name: '', meal: defaultMeal(), time: nowTime(), kcal: '', protein: '' });

// Custom food jo catalogue mein nahi: naam + calories (+ protein)
export default function QuickAddFood({ day, onAdded, onSearch }) {
  const toast = useToast();
  const [f, setF] = useState(blank());
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); setErrors({ ...errors, [k]: '' }); };

  const submit = async (e) => {
    e.preventDefault();
    const er = {};
    if (f.name.trim().length < 2) er.name = 'Enter a food name';
    if (!(Number(f.kcal) >= 0) || f.kcal === '') er.kcal = 'Calories required';
    if (f.protein !== '' && !(Number(f.protein) >= 0)) er.protein = 'Invalid';
    if (!f.time) er.time = 'Choose a time';
    setErrors(er);
    if (Object.keys(er).length) return;
    setBusy(true);
    try { await addEntry({ name: f.name, meal: f.meal, eatenAt: toIso(day, f.time), kcal: f.kcal, protein: f.protein }); toast.success('Added to your log'); setF(blank()); onAdded(); }
    catch (err) { setErrors(err.errors || {}); toast.error(err.message); } finally { setBusy(false); }
  };

  return (
    <Card title="Quick Add Food" action={<button className="link-btn" onClick={onSearch}><Search size={13} /> Search database</button>}>
      <form className="stack" onSubmit={submit} noValidate style={{ gap: 12 }}>
        <FormField label="Food Name" htmlFor="q-name" error={errors.name}><Input id="q-name" placeholder="e.g. Chicken wrap" value={f.name} onChange={set('name')} invalid={errors.name} /></FormField>
        <div className="form-grid">
          <FormField label="Meal" htmlFor="q-meal"><Select id="q-meal" value={f.meal} onChange={set('meal')}>{MEALS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select></FormField>
          <FormField label="Time" htmlFor="q-time" error={errors.time}><Input id="q-time" type="time" value={f.time} onChange={set('time')} invalid={errors.time} /></FormField>
          <FormField label="Calories (kcal)" htmlFor="q-kcal" error={errors.kcal}><Input id="q-kcal" type="number" inputMode="decimal" placeholder="350" value={f.kcal} onChange={set('kcal')} invalid={errors.kcal} /></FormField>
          <FormField label="Protein (g)" htmlFor="q-p" error={errors.protein}><Input id="q-p" type="number" inputMode="decimal" placeholder="25" value={f.protein} onChange={set('protein')} invalid={errors.protein} /></FormField>
        </div>
        <Button type="submit" loading={busy} block>Add to Log</Button>
      </form>
    </Card>
  );
}