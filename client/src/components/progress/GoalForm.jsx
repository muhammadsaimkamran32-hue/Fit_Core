import { useState } from 'react';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import FormField from '../ui/FormField';
import Input from '../ui/Input';
import Select from '../ui/Select';
import { createGoal } from '../../services/goalService';
import { useToast } from '../../context/ToastContext';
import { MEASURE_KEYS, METRICS, PR_KINDS, PR_NAMES, parseTime } from '../../utils/progress';

const TYPES = [['weight', 'Weight goal'], ['measurement', 'Measurement goal'], ['performance', 'Performance goal'], ['workout_frequency', 'Workout frequency']];
const blank = { type: 'weight', metric: 'waist', prName: '', prKind: 'weight', target: '', deadline: '', title: '' };

export default function GoalForm({ open, onClose, onSaved }) {
  const toast = useToast();
  const [f, setF] = useState(blank);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); setErrors({ ...errors, [k]: '' }); };
  const isTime = f.type === 'performance' && f.prKind === 'time';
  const targetLabel = { weight: 'Target weight (kg)', measurement: `Target ${METRICS[f.metric].label.toLowerCase()} (cm)`, performance: isTime ? 'Target time (mm:ss)' : 'Target value', workout_frequency: 'Workouts per week' }[f.type];

  const save = async () => {
    const er = {};
    const t = isTime ? parseTime(f.target) : Number(f.target);
    if (!(t > 0)) er.targetValue = isTime ? 'Use mm:ss, e.g. 24:00' : 'Enter a target';
    if (f.type === 'performance' && f.prName.trim().length < 2) er.prName = 'Enter the exercise or activity';
    setErrors(er);
    if (Object.keys(er).length) return;
    setBusy(true);
    try {
      await createGoal({ type: f.type, metric: f.metric, prName: f.prName, prKind: f.prKind, targetValue: t, deadline: f.deadline || undefined, title: f.title });
      toast.success('Goal created'); setF(blank); onSaved(); onClose();
    } catch (err) { setErrors(err.errors && Object.keys(err.errors).length ? err.errors : { targetValue: err.message }); toast.error(err.message); } finally { setBusy(false); }
  };

  return (
    <Modal open={open} onClose={onClose} title="New goal">
      <div className="stack">
        <FormField label="Goal type" htmlFor="g-type"><Select id="g-type" value={f.type} onChange={set('type')}>{TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select></FormField>
        {f.type === 'measurement' && <FormField label="Measurement" htmlFor="g-metric" error={errors.metric}><Select id="g-metric" value={f.metric} onChange={set('metric')}>{MEASURE_KEYS.map((k) => <option key={k} value={k}>{METRICS[k].label}</option>)}</Select></FormField>}
        {f.type === 'performance' && (
          <div className="form-grid">
            <FormField label="Exercise / activity" htmlFor="g-pr" error={errors.prName}>
              <Input id="g-pr" list="g-pr-names" placeholder="e.g. Bench Press" value={f.prName} onChange={set('prName')} invalid={errors.prName} />
              <datalist id="g-pr-names">{PR_NAMES.map((n) => <option key={n} value={n} />)}</datalist>
            </FormField>
            <FormField label="Type" htmlFor="g-kind"><Select id="g-kind" value={f.prKind} onChange={set('prKind')}>{PR_KINDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></FormField>
          </div>
        )}
        <FormField label={targetLabel} htmlFor="g-target" error={errors.targetValue} hint={f.type === 'weight' || f.type === 'measurement' ? 'Progress is measured from your latest logged value' : undefined}>
          <Input id="g-target" placeholder={isTime ? '24:00' : '70'} inputMode="decimal" value={f.target} onChange={set('target')} invalid={errors.targetValue} />
        </FormField>
        <div className="form-grid">
          <FormField label="Deadline" optional htmlFor="g-dl" error={errors.deadline}><Input id="g-dl" type="date" min={new Date().toISOString().slice(0, 10)} value={f.deadline} onChange={set('deadline')} invalid={errors.deadline} /></FormField>
          <FormField label="Title" optional htmlFor="g-title"><Input id="g-title" maxLength={80} placeholder="Auto" value={f.title} onChange={set('title')} /></FormField>
        </div>
        <div className="row" style={{ justifyContent: 'flex-end' }}><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={save}>Create goal</Button></div>
      </div>
    </Modal>
  );
}