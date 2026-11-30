import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, MailCheck } from 'lucide-react';
import AuthShell from '../../components/layout/AuthShell';
import Button from '../../components/ui/Button';
import FormField from '../../components/ui/FormField';
import Input from '../../components/ui/Input';
import { forgotPassword } from '../../services/authService';
import { isEmail } from '../../utils/validators';
import { LoginMarketing } from './Login';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  document.title = 'Forgot Password | FitTrack';

  const submit = async (e) => {
    e.preventDefault();
    if (!isEmail(email)) return setError('Enter a valid email address');
    setError('');
    setBusy(true);
    try {
      await forgotPassword(email);
      setSent(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell left={<LoginMarketing />}>
      {sent ? (
        <div className="stack" style={{ alignItems: 'center', textAlign: 'center', gap: 14 }}>
          <div style={{ width: 60, height: 60, borderRadius: 18, display: 'grid', placeItems: 'center', background: 'rgba(25,230,140,.1)', border: '1px solid var(--border)', color: 'var(--primary)' }}>
            <MailCheck size={28} />
          </div>
          <h2>Check your email</h2>
          <p className="muted" style={{ lineHeight: 1.6 }}>
            If an account exists for <b style={{ color: 'var(--text)' }}>{email}</b>, a password reset link has been sent. It is valid for 30 minutes.
          </p>
          <Link className="btn btn-secondary" to="/login">Back to log in</Link>
        </div>
      ) : (
        <form className="stack" onSubmit={submit} noValidate style={{ gap: 16 }}>
          <div>
            <h2 style={{ fontSize: 26, fontWeight: 800 }}>Forgot password?</h2>
            <p className="muted" style={{ marginTop: 4 }}>Enter your email and we will send you a reset link.</p>
          </div>
          <FormField label="Email" htmlFor="email" error={error}>
            <Input id="email" type="email" icon={Mail} placeholder="alex@email.com" value={email} onChange={(e) => { setEmail(e.target.value); setError(''); }} invalid={error} />
          </FormField>
          <Button type="submit" loading={busy} block>Send reset link</Button>
          <p className="muted" style={{ textAlign: 'center' }}><Link to="/login">← Back to log in</Link></p>
        </form>
      )}
    </AuthShell>
  );
}