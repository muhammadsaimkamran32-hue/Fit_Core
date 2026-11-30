import { useState } from 'react';
import { KeyRound } from 'lucide-react';
import Card from '../ui/Card';
import Button from '../ui/Button';
import FormField from '../ui/FormField';
import PasswordInput from '../ui/PasswordInput';
import { changePassword } from '../../services/preferenceService';
import { useToast } from '../../context/ToastContext';

const issue = (v) => (!v ? 'Enter a new password' : v.length < 8 ? 'Password must be at least 8 characters' : !/[a-z]/.test(v) || !/[A-Z]/.test(v) || !/\d/.test(v) ? 'Use upper case, lower case and a number' : '');
const blank = { currentPassword: '', newPassword: '', confirm: '' };

export default function ChangePasswordForm() {
  const toast = useToast();
  const [f, setF] = useState(blank);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); setErrors({ ...errors, [k]: '' }); };

  const submit = async (e) => {
    e.preventDefault();
    const er = {};
    if (!f.currentPassword) er.currentPassword = 'Enter your current password';
    const i = issue(f.newPassword);
    if (i) er.newPassword = i;
    if (f.confirm !== f.newPassword) er.confirm = 'Passwords do not match';
    setErrors(er);
    if (Object.keys(er).length) return;
    setBusy(true);
    try { await changePassword({ currentPassword: f.currentPassword, newPassword: f.newPassword }); toast.success('Password updated'); setF(blank); }
    catch (err) { setErrors(err.errors || {}); toast.error(err.message); } finally { setBusy(false); }
  };

  return (
    <Card title="Security">
      <form className="stack" onSubmit={submit} noValidate style={{ gap: 12 }}>
        <FormField label="Current password" htmlFor="cp-cur" error={errors.currentPassword}><PasswordInput id="cp-cur" autoComplete="current-password" value={f.currentPassword} onChange={set('currentPassword')} invalid={errors.currentPassword} /></FormField>
        <FormField label="New password" htmlFor="cp-new" error={errors.newPassword} hint="At least 8 characters with upper case, lower case and a number"><PasswordInput id="cp-new" autoComplete="new-password" value={f.newPassword} onChange={set('newPassword')} invalid={errors.newPassword} /></FormField>
        <FormField label="Confirm new password" htmlFor="cp-conf" error={errors.confirm}><PasswordInput id="cp-conf" autoComplete="new-password" value={f.confirm} onChange={set('confirm')} invalid={errors.confirm} /></FormField>
        <Button type="submit" loading={busy} icon={KeyRound}>Update password</Button>
      </form>
    </Card>
  );
}