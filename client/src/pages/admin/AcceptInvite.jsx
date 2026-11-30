import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CircleCheck, ShieldCheck } from 'lucide-react';
import { motion } from 'framer-motion';
import Brand from '../../components/layout/Brand';
import Button from '../../components/ui/Button';
import FormField from '../../components/ui/FormField';
import PasswordInput from '../../components/ui/PasswordInput';
import LoadingState from '../../components/ui/LoadingState';
import { getInvite, acceptInvite } from '../../services/adminAdminsService';

// PUBLIC page: /admin/accept-invite?token=...   (loading | invalid | form | done)
export default function AcceptInvite() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [state, setState] = useState('loading');
  const [info, setInfo] = useState(null);
  const [message, setMessage] = useState('');
  const [f, setF] = useState({ password: '', confirmPassword: '' });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  document.title = 'Accept invite | FITCORE';

  useEffect(() => {
    if (!token) { setMessage('This invite link is incomplete.'); setState('invalid'); return; }
    getInvite(token)
      .then((d) => { setInfo(d); setState('form'); })
      .catch((e) => { setMessage(e.message); setState('invalid'); });
  }, [token]);

  const submit = async (e) => {
    e.preventDefault();
    const er = {};
    if (!f.password) er.password = 'Choose a password';
    else if (f.password !== f.confirmPassword) er.confirmPassword = 'Passwords do not match';
    setErrors(er);
    if (Object.keys(er).length) return;
    setBusy(true);
    try {
      await acceptInvite({ token, ...f });
      setState('done');
    } catch (err) {
      if (err.code === 'INVITE_INVALID') { setMessage(err.message); setState('invalid'); }
      else setErrors(err.errors || { password: err.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-left">
        <Brand variant="admin" to="/admin/login" />
        <div className="stack" style={{ gap: 14, marginTop: 'auto', marginBottom: 'auto' }}>
          <span className="eyebrow">Owner Console</span>
          <h1 style={{ fontSize: 'clamp(38px,4.6vw,60px)', lineHeight: 1.08 }}>Join the team.</h1>
          <p className="muted" style={{ fontSize: 16, lineHeight: 1.7, maxWidth: 440 }}>Set your password to activate your account. You will confirm each sign-in with a code sent to your email.</p>
        </div>
        <p className="dim" style={{ fontSize: 12.5 }}>Authorised personnel only. All actions are recorded.</p>
      </div>
      <div className="auth-right">
        <motion.div className="auth-card" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
          <div className="show-mobile" style={{ marginBottom: 18 }}><Brand variant="admin" to="/admin/login" /></div>

          {state === 'loading' && <LoadingState />}

          {state === 'invalid' && (
            <div className="card stack" style={{ gap: 14, padding: 28, borderRadius: 22 }}>
              <h2 style={{ fontSize: 24 }}>Invite not valid</h2>
              <div className="alert-error" role="alert">{message}</div>
              <Link className="btn btn-secondary" to="/admin/login">Go to sign in</Link>
            </div>
          )}

          {state === 'form' && info && (
            <form className="card stack" onSubmit={submit} noValidate style={{ gap: 16, padding: 28, borderRadius: 22 }}>
              <div>
                <h2 style={{ fontSize: 24 }}>Welcome, {info.name.split(' ')[0]}</h2>
                <p className="muted" style={{ marginTop: 4, lineHeight: 1.6 }}>{info.invitedBy || 'The Owner'} invited you as <b style={{ color: 'var(--text)' }}>{info.roleLabel}</b>. Account email: <b style={{ color: 'var(--text)' }}>{info.email}</b></p>
              </div>
              <FormField label="Password" htmlFor="ai-pw" error={errors.password}>
                <PasswordInput id="ai-pw" showStrength autoComplete="new-password" placeholder="Choose a strong password" value={f.password} onChange={(e) => { setF({ ...f, password: e.target.value }); setErrors({ ...errors, password: '' }); }} invalid={errors.password} />
              </FormField>
              <FormField label="Confirm password" htmlFor="ai-pw2" error={errors.confirmPassword}>
                <PasswordInput id="ai-pw2" autoComplete="new-password" placeholder="Repeat password" value={f.confirmPassword} onChange={(e) => { setF({ ...f, confirmPassword: e.target.value }); setErrors({ ...errors, confirmPassword: '' }); }} invalid={errors.confirmPassword} />
              </FormField>
              <Button type="submit" loading={busy} icon={ShieldCheck} block>Activate my account</Button>
            </form>
          )}

          {state === 'done' && (
            <div className="card stack" style={{ gap: 14, padding: 28, borderRadius: 22, textAlign: 'center' }}>
              <span className="otp-icon"><CircleCheck size={22} /></span>
              <h2 style={{ fontSize: 24 }}>Your account is ready</h2>
              <p className="muted" style={{ lineHeight: 1.6 }}>Sign in with your email and the new password. We will email you a 6-digit code to finish.</p>
              <Link className="btn btn-primary" to="/admin/login">Go to sign in</Link>
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
}