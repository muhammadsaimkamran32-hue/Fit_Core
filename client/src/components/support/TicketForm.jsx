import { useEffect, useState } from 'react';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import FormField from '../ui/FormField';
import Input from '../ui/Input';
import Select from '../ui/Select';
import Textarea from '../ui/Textarea';
import { createTicket } from '../../services/ticketService';
import { useToast } from '../../context/ToastContext';
import { CATEGORIES } from '../../utils/support';

const blank = { subject: '', category: 'technical', priority: 'normal', body: '' };

export default function TicketForm({ open, onClose, onCreated }) {
  const toast = useToast();
  const [f, setF] = useState(blank);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setF(blank); setErrors({}); } }, [open]);
  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); setErrors({ ...errors, [k]: '' }); };

  const save = async () => {
    const er = {};
    if (f.subject.trim().length < 3) er.subject = 'Enter a short subject';
    if (f.body.trim().length < 10) er.body = 'Please describe the issue (at least 10 characters)';
    setErrors(er);
    if (Object.keys(er).length) return;
    setBusy(true);
    try { const d = await createTicket(f); toast.success(`Ticket ${d.ticket.code} created`); onCreated(d.ticket.id); onClose(); }
    catch (err) { setErrors(err.errors || {}); toast.error(err.message); } finally { setBusy(false); }
  };

  return (
    <Modal open={open} onClose={onClose} title="New support ticket">
      <div className="stack">
        <FormField label="Subject" htmlFor="t-sub" error={errors.subject}><Input id="t-sub" maxLength={100} placeholder="e.g. Cannot save my workout" value={f.subject} onChange={set('subject')} invalid={errors.subject} /></FormField>
        <div className="form-grid">
          <FormField label="Category" htmlFor="t-cat"><Select id="t-cat" value={f.category} onChange={set('category')}>{CATEGORIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select></FormField>
          <FormField label="Priority" htmlFor="t-pri"><Select id="t-pri" value={f.priority} onChange={set('priority')}><option value="low">Low</option><option value="normal">Normal</option><option value="high">High</option></Select></FormField>
        </div>
        <FormField label="Describe the issue" htmlFor="t-body" error={errors.body} hint={`${f.body.length}/2000`}><Textarea id="t-body" rows={6} maxLength={2000} placeholder="What happened? What did you expect? Steps to reproduce help us a lot." value={f.body} onChange={set('body')} invalid={errors.body} /></FormField>
        <div className="row" style={{ justifyContent: 'flex-end' }}><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={save}>Submit ticket</Button></div>
      </div>
    </Modal>
  );
}