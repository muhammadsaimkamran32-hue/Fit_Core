import { useState } from 'react';
import Button from '../ui/Button';
import FormField from '../ui/FormField';
import Textarea from '../ui/Textarea';
import { changeStatus } from '../../services/adminUsersService';
import { useToast } from '../../context/ToastContext';

const OPTIONS = [['active', 'Activate', 'Confirm Activation'], ['suspended', 'Suspend', 'Confirm Suspension'], ['deactivated', 'Deactivate', 'Confirm Deactivation']];

export default function StatusChangePanel({ user, onChanged }) {
  const toast = useToast();
  const [status, setStatus] = useState(user.status === 'active' ? 'suspended' : 'active');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const current = OPTIONS.find((o) => o[0] === status);

  const submit = async () => {
    if (reason.trim().length < 5) return setError('Reason is required (at least 5 characters)');
    if (status === user.status) return setError(`Account is already ${status}`);
    setBusy(true);
    setError('');
    try {
      const d = await changeStatus(user.id, { status, reason });
      toast.success(`Account ${status}`);
      setReason('');
      onChanged(d.user);
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="notice" style={{ flexDirection: 'column', gap: 12 }}>
      <b style={{ color: 'var(--text)' }}>Change account status</b>
      <div className="seg" role="radiogroup" aria-label="New status" style={{ width: '100%' }}>
        {OPTIONS.map(([v, l]) => (
          <button key={v} type="button" role="radio" aria-checked={status === v} className={status === v ? 'on' : ''} onClick={() => { setStatus(v); setError(''); }} disabled={v === user.status}>{l}</button>
        ))}
      </div>
      <FormField label="Reason (required)" error={error}>
        <Textarea rows={3} placeholder="Why is this action needed?" value={reason} onChange={(e) => { setReason(e.target.value); setError(''); }} invalid={error} />
      </FormField>
      <Button loading={busy} block onClick={submit}>{current[2]}</Button>
      <span className="dim" style={{ fontSize: 12, textAlign: 'center', width: '100%' }}>Logged to the audit trail with your name and time.</span>
    </div>
  );
}