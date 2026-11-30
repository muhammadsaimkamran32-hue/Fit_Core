import { useEffect, useState } from 'react';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import FormField from '../ui/FormField';
import Textarea from '../ui/Textarea';

// Reusable: "reason / note" maangne wala dialog (settings, ticket resolution, website message)
// onConfirm(text) throw kare to error dialog mein dikhta hai; success par parent khud band kare.
export default function ReasonDialog({ open, title, message, items, label = 'Reason', placeholder = 'Why is this needed?', confirmLabel = 'Confirm', danger, maxLength = 300, min = 5, onConfirm, onClose }) {
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setText(''); setError(''); setBusy(false); } }, [open]);

  const submit = async () => {
    if (text.trim().length < min) { setError(`${label} is required (at least ${min} characters)`); return; }
    setBusy(true);
    try { await onConfirm(text.trim()); } catch (e) { setError(e.message); } finally { setBusy(false); }
  };

  return (
    <Modal open={open} onClose={onClose} title={title}>
      <div className="stack" style={{ gap: 12 }}>
        {message && <p className="muted" style={{ lineHeight: 1.6 }}>{message}</p>}
        {items?.length > 0 && <ul className="ss-risk-list">{items.map((i) => <li key={i}>{i}</li>)}</ul>}
        <FormField label={label} htmlFor="rd-text" error={error} hint={`${text.length}/${maxLength}`}>
          <Textarea id="rd-text" rows={3} maxLength={maxLength} placeholder={placeholder} value={text} onChange={(e) => { setText(e.target.value); setError(''); }} invalid={error} />
        </FormField>
        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant={danger ? 'danger' : 'primary'} loading={busy} onClick={submit}>{confirmLabel}</Button>
        </div>
      </div>
    </Modal>
  );
}