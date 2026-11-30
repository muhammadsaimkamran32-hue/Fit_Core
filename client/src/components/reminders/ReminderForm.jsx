import { useEffect, useState } from 'react';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import FormField from '../ui/FormField';
import Input from '../ui/Input';
import Select from '../ui/Select';
import { createReminder, updateReminder } from '../../services/reminderService';
import { useToast } from '../../context/ToastContext';
import { TIMEZONE } from '../../config/env';
import { ALL_DAYS, DAY_LABELS, DAY_NAMES, TYPES, WEEKDAYS, WEEKENDS } from '../../utils/reminders';

const blank = { type: 'workout', title: TYPES.workout.title, message: '', time: '18:00', days: WEEKDAYS, emailToo: false };

// Naya ya edit reminder (template se prefilled bhi aa sakta hai)
export default function ReminderForm({ open, initial, onClose, onSaved }) {
  const toast = useToast();
  const [f, setF] = useState(blank);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const editing = !!initial?.id;
  useEffect(() => { if (open) { setF({ ...blank, ...(initial || {}) }); setErrors({}); } }, [open, initial]);

  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); setErrors({ ...errors, [k]: '' }); };
  const changeType = (e) => { const t = e.target.value; setF({ ...f, type: t, title: !f.title || Object.values(TYPES).some((x) => x.title === f.title) ? TYPES[t].title : f.title }); };
  const toggleDay = (d) => setF({ ...f, days: f.days.includes(d) ? f.days.filter((x) => x !== d) : [...f.days, d].sort() });
  const preset = (days) => setF({ ...f, days });

  const save = async () => {
    const er = {};
    if (f.title.trim().length < 2) er.title = 'Enter a title';
    if (!f.time) er.time = 'Choose a time';
    if (!f.days.length) er.days = 'Choose at least one day';
    setErrors(er);
    if (Object.keys(er).length) return;
    setBusy(true);
    try {
      const body = { type: f.type, title: f.title, message: f.message, time: f.time, days: f.days, emailToo: f.emailToo, tz: TIMEZONE };
      if (editing) await updateReminder(initial.id, body); else await createReminder(body);
      toast.success(editing ? 'Reminder updated' : 'Reminder created');
      onSaved(); onClose();
    } catch (err) { setErrors(err.errors || {}); toast.error(err.message); } finally { setBusy(false); }
  };

  return (
    <Modal open={open} onClose={onClose} title={editing ? 'Edit reminder' : 'New reminder'}>
      <div className="stack">
        <div className="form-grid">
          <FormField label="Type" htmlFor="r-type"><Select id="r-type" value={f.type} onChange={changeType}>{Object.entries(TYPES).map(([k, t]) => <option key={k} value={k}>{t.label}</option>)}</Select></FormField>
          <FormField label="Time" htmlFor="r-time" error={errors.time}><Input id="r-time" type="time" value={f.time} onChange={set('time')} invalid={errors.time} /></FormField>
        </div>
        <FormField label="Title" htmlFor="r-title" error={errors.title}><Input id="r-title" maxLength={60} placeholder="e.g. Evening workout" value={f.title} onChange={set('title')} invalid={errors.title} /></FormField>
        <FormField label="Message" optional htmlFor="r-msg" error={errors.message}><Input id="r-msg" maxLength={120} placeholder="Shown in the notification" value={f.message} onChange={set('message')} /></FormField>
        <div>
          <div className="row between" style={{ marginBottom: 8 }}>
            <span className="label">Repeat on</span>
            <span className="row" style={{ gap: 10 }}>
              <button type="button" className="link-btn" onClick={() => preset(ALL_DAYS)}>Every day</button>
              <button type="button" className="link-btn" onClick={() => preset(WEEKDAYS)}>Weekdays</button>
              <button type="button" className="link-btn" onClick={() => preset(WEEKENDS)}>Weekends</button>
            </span>
          </div>
          <div className="daychips">{ALL_DAYS.map((d) => <button key={d} type="button" className={f.days.includes(d) ? 'on' : ''} onClick={() => toggleDay(d)} aria-pressed={f.days.includes(d)} aria-label={DAY_NAMES[d]}>{DAY_LABELS[d]}</button>)}</div>
          {errors.days && <div className="field-error" style={{ marginTop: 6 }}>{errors.days}</div>}
        </div>
        <label className="row" style={{ gap: 10, cursor: 'pointer' }}><input type="checkbox" checked={f.emailToo} onChange={(e) => setF({ ...f, emailToo: e.target.checked })} /> <span>Also email me this reminder</span></label>
        <div className="row" style={{ justifyContent: 'flex-end' }}><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={save}>{editing ? 'Save changes' : 'Create reminder'}</Button></div>
      </div>
    </Modal>
  );
}