import { useState } from 'react';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import FormField from '../ui/FormField';
import Input from '../ui/Input';
import Select from '../ui/Select';
import { addPr } from '../../services/progressService';
import { useToast } from '../../context/ToastContext';
import { PR_KINDS, PR_NAMES, parseTime } from '../../utils/progress';
import { todayKey } from '../../utils/dates';

const blank = () => ({ name: '', kind: 'weight', value: '', date: todayKey() });

export default function PrModal({ open, onClose, onSaved }) {
  const toast = useToast();
  const [f, setF] = useState(blank());
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); setErrors({ ...errors, [k]: '' }); };

  const save = async () => {
    const er = {};
    if (f.name.trim().length < 2) er.name = 'Enter the exercise or activity';
    const value = f.kind === 'time' ? parseTime(f.value) : Number(f.value);
    if (!(value > 0)) er.value = f.kind === 'time' ? 'Use mm:ss, e.g. 24:35' : 'Enter a value';
    setErrors(er);
    if (Object.keys(er).length) return;
    setBusy(true);
    try { await addPr({ name: f.name, kind: f.kind, value, date: new Date(`${f.date}T12:00:00`).toISOString() }); toast.success('Personal record saved'); setF(blank()); onSaved(); onClose(); }
    catch (err) { setErrors(err.errors || {}); toast.error(err.message); } finally { setBusy(false); }
  };

  return (
    <Modal open={open} onClose={onClose} title="Add personal record">
      <div className="stack">
        <FormField label="Exercise / activity" htmlFor="pr-name" error={errors.name}>
          <Input id="pr-name" list="pr-names" placeholder="e.g. Bench Press" value={f.name} onChange={set('name')} invalid={errors.name} />
          <datalist id="pr-names">{PR_NAMES.map((n) => <option key={n} value={n} />)}</datalist>
        </FormField>
        <div className="form-grid">
          <FormField label="Type" htmlFor="pr-kind" error={errors.kind}><Select id="pr-kind" value={f.kind} onChange={set('kind')}>{PR_KINDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></FormField>
          <FormField label={f.kind === 'time' ? 'Time (mm:ss)' : 'Value'} htmlFor="pr-val" error={errors.value}><Input id="pr-val" placeholder={f.kind === 'time' ? '24:35' : '82.5'} value={f.value} onChange={set('value')} invalid={errors.value} /></FormField>
        </div>
        <FormField label="Date" htmlFor="pr-date" error={errors.date}><Input id="pr-date" type="date" max={todayKey()} value={f.date} onChange={set('date')} invalid={errors.date} /></FormField>
        <div className="row" style={{ justifyContent: 'flex-end' }}><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={save}>Save record</Button></div>
      </div>
    </Modal>
  );
}