import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, KeyRound, Mail, ShieldCheck, User } from 'lucide-react';
import { motion } from 'framer-motion';
import Brand from '../../components/layout/Brand';
import Button from '../../components/ui/Button';
import FormField from '../../components/ui/FormField';
import Input from '../../components/ui/Input';
import PasswordInput from '../../components/ui/PasswordInput';
import OtpInput from '../../components/ui/OtpInput';
import LoadingState from '../../components/ui/LoadingState';
import { useAdminAuth } from '../../hooks/useAuth';
import { useToast } from '../../context/ToastContext';

const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export default function AdminLogin() {
  const { user, loading, startLogin, verifyOtp, resendOtp } = useAdminAuth();
  const toast = useToast();
  const nav = useNavigate();
  const loc = useLocation();
  const [step, setStep] = useState('creds'); // creds | otp
  const [f, setF] = useState({ identifier: '', password: '' });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [ch, setCh] = useState(null); // { challengeId, maskedEmail, delivered, devHint }
  const [code, setCode] = useState('');
  const [expiresAt, setExpiresAt] = useState(0);
  const [resendAt, setResendAt] = useState(0);
  const [now, setNow] = useState(Date.now());
  document.title = 'Admin Sign In | FITCORE';

  // OTP screen par har second timer update
  useEffect(() => {
    if (step !== 'otp') return undefined;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [step]);

  if (loading) return <LoadingState full />;
  if (user) return <Navigate to={loc.state?.from || '/admin'} replace />;

  const remaining = Math.max(0, Math.ceil((expiresAt - now) / 1000));
  const cooldown = Math.max(0, Math.ceil((resendAt - now) / 1000));
  const applyChallenge = (d) => { setCh(d); setExpiresAt(Date.now() + d.expiresInSeconds * 1000); setResendAt(Date.now() + d.resendInSeconds * 1000); setNow(Date.now()); };
  const backToLogin = (msg = '') => { setStep('creds'); setCode(''); setCh(null); setError(msg); };

  const submitCreds = async (e) => {
    e.preventDefault();
    const er = {};
    if (!f.identifier.trim()) er.identifier = 'Email or username is required';
    if (!f.password) er.password = 'Password is required';
    setErrors(er);
    setError('');
    if (Object.keys(er).length) return;
    setBusy(true);
    try { applyChallenge(await startLogin(f)); setCode(''); setStep('otp'); } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  const verify = async (value) => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await verifyOtp({ challengeId: ch.challengeId, code: value });
      nav(loc.state?.from || '/admin', { replace: true });
    } catch (err) {
      setCode('');
      if (['OTP_EXPIRED', 'OTP_LOCKED'].includes(err.code)) backToLogin(err.message); // challenge khatam: dobara password se
      else setError(err.message);
    } finally { setBusy(false); }
  };

  const resend = async () => {
    setBusy(true);
    setError('');
    try { applyChallenge(await resendOtp({ challengeId: ch.challengeId })); setCode(''); toast.success('A new code has been sent'); }
    catch (err) { if (['OTP_EXPIRED', 'OTP_LOCKED'].includes(err.code)) backToLogin(err.message); else setError(err.message); }
    finally { setBusy(false); }
  };

  return (
    <div className="auth-page">
      <div className="auth-left">
        <Brand variant="admin" to="/admin/login" />
        <div className="stack" style={{ gap: 14, marginTop: 'auto', marginBottom: 'auto' }}>
          <span className="eyebrow">Owner Console</span>
          <h1 style={{ fontSize: 'clamp(38px,4.6vw,60px)', lineHeight: 1.08 }}>Run the platform with confidence.</h1>
          <p className="muted" style={{ fontSize: 16, lineHeight: 1.7, maxWidth: 440 }}>Manage users, support and platform activity from one secure, audited console.</p>
        </div>
        <p className="dim" style={{ fontSize: 12.5 }}>Authorised personnel only. All actions are recorded.</p>
      </div>
      <div className="auth-right">
        <motion.div className="auth-card" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
          <div className="show-mobile" style={{ marginBottom: 18 }}><Brand variant="admin" to="/admin/login" /></div>

          {step === 'creds' ? (
            <form className="card stack" onSubmit={submitCreds} noValidate style={{ gap: 16, padding: 28, borderRadius: 22 }}>
              <div><h2 style={{ fontSize: 24 }}>Admin sign in</h2><p className="muted" style={{ marginTop: 4 }}>Use your Owner or Admin account.</p></div>
              {error && <div className="alert-error" role="alert">{error}</div>}
              <FormField label="Email or username" htmlFor="a-id" error={errors.identifier}>
                <Input id="a-id" icon={User} placeholder="owner@fitcore.app" autoComplete="username" value={f.identifier} onChange={(e) => setF({ ...f, identifier: e.target.value })} invalid={errors.identifier} />
              </FormField>
              <FormField label="Password" htmlFor="a-pw" error={errors.password}>
                <PasswordInput id="a-pw" placeholder="Enter password" autoComplete="current-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} invalid={errors.password} />
              </FormField>
              <Button type="submit" loading={busy} icon={ShieldCheck} block>Continue</Button>
              <p className="dim" style={{ textAlign: 'center', fontSize: 12 }}>Next, we email you a 6-digit code to confirm it is you.</p>
            </form>
          ) : (
            <div className="card stack" style={{ gap: 16, padding: 28, borderRadius: 22 }}>
              <button type="button" className="link-btn" onClick={() => backToLogin()} style={{ alignSelf: 'flex-start' }}><ArrowLeft size={14} /> Back</button>
              <div style={{ textAlign: 'center' }}>
                <span className="otp-icon"><Mail size={22} /></span>
                <h2 style={{ fontSize: 24, marginTop: 10 }}>Check your email</h2>
                <p className="muted" style={{ marginTop: 6, lineHeight: 1.6 }}>
                  {ch.delivered ? <>We sent a 6-digit code to <b style={{ color: 'var(--text)' }}>{ch.maskedEmail}</b>.</> : 'A code was generated for your account.'}
                </p>
              </div>
              {ch.devHint && <div className="notice"><KeyRound size={16} /><span>{ch.devHint}</span></div>}
              {error && <div className="alert-error" role="alert">{error}</div>}
              <OtpInput value={code} onChange={setCode} onComplete={verify} disabled={busy || remaining === 0} invalid={!!error} autoFocus />
              <p className="dim" style={{ textAlign: 'center', fontSize: 12.5 }}>
                {remaining > 0 ? <>Code expires in <b style={{ color: 'var(--text)' }}>{mmss(remaining)}</b></> : <span style={{ color: 'var(--danger)' }}>This code has expired. Request a new one.</span>}
              </p>
              <Button loading={busy} icon={ShieldCheck} block disabled={code.length !== 6 || remaining === 0} onClick={() => verify(code)}>Verify and sign in</Button>
              <div className="row" style={{ justifyContent: 'center', gap: 6, fontSize: 13 }}>
                <span className="muted">Did not get it?</span>
                <button type="button" className="link-btn" onClick={resend} disabled={busy || cooldown > 0} style={{ opacity: cooldown > 0 ? 0.55 : 1 }}>{cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}</button>
              </div>
            </div>
          )}
          <p className="dim" style={{ textAlign: 'center', marginTop: 16, fontSize: 12 }}><Link to="/" style={{ color: 'inherit' }}>← FitTrack website</Link></p>
        </motion.div>
      </div>
    </div>
  );
}