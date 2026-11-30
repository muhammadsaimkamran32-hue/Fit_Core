import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import AuthShell from '../../components/layout/AuthShell';
import Button from '../../components/ui/Button';
import FormField from '../../components/ui/FormField';
import PasswordInput from '../../components/ui/PasswordInput';
import { resetPassword } from '../../services/authService';
import { useToast } from '../../context/ToastContext';
import { passwordIssue } from '../../utils/validators';
import { LoginMarketing } from './Login';

export default function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const nav = useNavigate();
  const toast = useToast();
  const [f, setF] = useState({ password: '', confirmPassword: '' });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  document.title = 'Reset Password | FitTrack';

  const submit = async (e) => {
    e.preventDefault();
    const er = {};
    const pi = passwordIssue(f.password);
    if (pi) er.password = pi;
    else if (f.password !== f.confirmPassword) er.confirmPassword = 'Passwords do not match';
    setErrors(er);
    setError('');
    if (Object.keys(er).length) return;
    setBusy(true);
    try {
      await resetPassword({ token, ...f });
      toast.success('Password updated. Please log in.');
      nav('/login', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell left={<LoginMarketing />}>
      {!token ? (
        <div className="stack" style={{ textAlign: 'center', alignItems: 'center' }}>
          <h2>Invalid reset link</h2>
          <p className="muted">Please request a new password reset link.</p>
          <Link className="btn btn-primary" to="/forgot-password">Request new link</Link>
        </div>
      ) : (
        <form className="stack" onSubmit={submit} noValidate style={{ gap: 16 }}>
          <div>
            <h2 style={{ fontSize: 26, fontWeight: 800 }}>Choose a new password</h2>
            <p className="muted" style={{ marginTop: 4 }}>Use at least 8 characters with upper case, lower case and a number.</p>
          </div>
          {error && <div className="alert-error" role="alert">{error}</div>}
          <FormField label="New password" htmlFor="p1" error={errors.password}>
            <PasswordInput id="p1" showStrength value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} invalid={errors.password} autoComplete="new-password" />
          </FormField>
          <FormField label="Confirm password" htmlFor="p2" error={errors.confirmPassword}>
            <PasswordInput id="p2" value={f.confirmPassword} onChange={(e) => setF({ ...f, confirmPassword: e.target.value })} invalid={errors.confirmPassword} autoComplete="new-password" />
          </FormField>
          <Button type="submit" loading={busy} block>Update password</Button>
        </form>
      )}
    </AuthShell>
  );
}