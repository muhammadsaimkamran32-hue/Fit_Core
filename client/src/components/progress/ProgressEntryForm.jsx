import { useState } from 'react';
import Card from '../ui/Card';
import Button from '../ui/Button';
import FormField from '../ui/FormField';
import Input from '../ui/Input';
import Select from '../ui/Select';
import { addRecord } from '../../services/progressService';
import { useToast } from '../../context/ToastContext';
import useUnits from '../../hooks/useUnits';
import { METRICS } from '../../utils/progress';
import { todayKey } from '../../utils/dates';

const blank = () => ({ metric: 'weight', value: '', date: todayKey(), note: '' });

export default function ProgressEntryForm({ onSaved }) {
  const toast = useToast();
  const u = useUnits();
  const [f, setF] = useState(blank());
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); setErrors({ ...errors, [k]: '' }); };

  const submit = async (e) => {
    e.preventDefault();
    const er = {};
    if (f.value === '' || !(Number(f.value) > 0)) er.value = 'Enter a value';
    if (!f.date) er.date = 'Choose a date';
    setErrors(er);
    if (Object.keys(er).length) return;
    setBusy(true);
    try {
      // Input user ki unit (lb / in / mi) mein hai; database ko hamesha metric (kg / cm / km) bhejte hain
      await addRecord({ ...f, value: u.parse(f.value, METRICS[f.metric].unit), date: new Date(`${f.date}T12:00:00`).toISOString() });
      toast.success('Progress saved');
      setF({ ...blank(), metric: f.metric });
      onSaved();
    } catch (err) { setErrors(err.errors || {}); toast.error(err.message); } finally { setBusy(false); }
  };

  return (
    <Card title="Log Progress">
      <form className="stack" onSubmit={submit} noValidate style={{ gap: 12 }}>
        <FormField label="Metric" htmlFor="p-metric" error={errors.metric}>
          <Select id="p-metric" value={f.metric} onChange={set('metric')}>{Object.entries(METRICS).map(([k, m]) => <option key={k} value={k}>{m.label} ({u.label(m.unit)})</option>)}</Select>
        </FormField>
        <div className="form-grid">
          <FormField label={`Value (${u.label(METRICS[f.metric].unit)})`} htmlFor="p-val" error={errors.value}><Input id="p-val" type="number" inputMode="decimal" step="0.1" placeholder={u.isImperial ? '159.6' : '72.4'} value={f.value} onChange={set('value')} invalid={errors.value} /></FormField>
          <FormField label="Date" htmlFor="p-date" error={errors.date}><Input id="p-date" type="date" max={todayKey()} value={f.date} onChange={set('date')} invalid={errors.date} /></FormField>
        </div>
        <FormField label="Note" optional htmlFor="p-note" error={errors.note}><Input id="p-note" maxLength={100} placeholder="e.g. morning, fasted" value={f.note} onChange={set('note')} /></FormField>
        <Button type="submit" loading={busy} block>Save Entry</Button>
      </form>
    </Card>
  );
}