import { useEffect, useState } from 'react';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import FormField from '../ui/FormField';
import Input from '../ui/Input';
import { updateTargets } from '../../services/nutritionService';
import { useToast } from '../../context/ToastContext';

const FIELDS = [['calories', 'Calories (kcal)'], ['protein', 'Protein (g)'], ['carbs', 'Carbs (g)'], ['fat', 'Fat (g)'], ['water', 'Water (glasses)']];

export default function TargetsModal({ open, onClose, targets, onSaved }) {
  const toast = useToast();
  const [f, setF] = useState(targets);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setF(targets); setErrors({}); } }, [open, targets]);

  const save = async () => {
    setBusy(true);
    try { await updateTargets(f); toast.success('Targets updated'); onSaved(); onClose(); }
    catch (err) { setErrors(err.errors || {}); toast.error(err.message); } finally { setBusy(false); }
  };
  return (
    <Modal open={open} onClose={onClose} title="Daily targets">
      <div className="stack">
        <div className="form-grid">
          {FIELDS.map(([k, label]) => <FormField key={k} label={label} htmlFor={`t-${k}`} error={errors[k]}><Input id={`t-${k}`} type="number" inputMode="decimal" value={f[k]} onChange={(e) => { setF({ ...f, [k]: e.target.value }); setErrors({ ...errors, [k]: '' }); }} invalid={errors[k]} /></FormField>)}
        </div>
        <div className="row" style={{ justifyContent: 'flex-end' }}><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={save}>Save targets</Button></div>
      </div>
    </Modal>
  );
}