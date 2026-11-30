import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Dumbbell, Apple, TrendingUp, User } from 'lucide-react';
import AuthShell from '../../components/layout/AuthShell';
import Button from '../../components/ui/Button';
import FormField from '../../components/ui/FormField';
import Input from '../../components/ui/Input';
import PasswordInput from '../../components/ui/PasswordInput';
import Checkbox from '../../components/ui/Checkbox';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../context/ToastContext';

export function LoginMarketing() {
  return (
    <>
      <h1 style={{ fontSize: 'clamp(34px,4vw,52px)', lineHeight: 1.1 }}>
        Welcome back. <span className="grad-text">Let's keep moving.</span>
      </h1>
      <p className="muted" style={{ lineHeight: 1.7, maxWidth: 440 }}>
        Log in to see your dashboard, recent workouts, nutrition logs and progress in one place.
      </p>
      {[[Dumbbell, 'Create and manage your workout routines'], [Apple, 'Log meals, calories and macros every day'], [TrendingUp, 'Watch your progress improve over time']].map(([I, t]) => (
        <div className="feature-line" key={t}><span className="feature-ic"><I size={18} /></span>{t}</div>
      ))}
      <div className="mini-grid">
        <div className="mini-card"><b style={{ color: 'var(--primary)' }}>Workouts</b><span>Routines and history</span></div>
        <div className="mini-card"><b style={{ color: 'var(--accent)' }}>Nutrition</b><span>Daily meal logs</span></div>
        <div className="mini-card"><b style={{ color: 'var(--primary)' }}>Progress</b><span>Charts and reports</span></div>
      </div>
    </>
  );
}

export default function Login() {
  const { login } = useAuth();
  const toast = useToast();
  const nav = useNavigate();
  const loc = useLocation();
  const [f, setF] = useState({ identifier: '', password: '', remember: true });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  document.title = 'Log In | FitTrack';

  const submit = async (e) => {
    e.preventDefault();
    const er = {};
    if (!f.identifier.trim()) er.identifier = 'Username or email is required';
    if (!f.password) er.password = 'Password is required';
    setErrors(er);
    setError('');
    if (Object.keys(er).length) return;
    setBusy(true);
    try {
      const u = await login(f);
      toast.success(`Welcome back, ${u.name.split(' ')[0]}!`);
      nav(loc.state?.from || '/dashboard', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell left={<LoginMarketing />}>
      <form className="stack" onSubmit={submit} noValidate style={{ gap: 16 }}>
        <div>
          <h2 style={{ fontSize: 28, fontWeight: 800 }}>Log In</h2>
          <p className="muted" style={{ marginTop: 4 }}>Enter your username and password to continue.</p>
        </div>
        {error && <div className="alert-error" role="alert">{error}</div>}
        <FormField label="Username or email" htmlFor="identifier" error={errors.identifier}>
          <Input id="identifier" icon={User} placeholder="alex_morgan" autoComplete="username" value={f.identifier} onChange={(e) => setF({ ...f, identifier: e.target.value })} invalid={errors.identifier} />
        </FormField>
        <FormField label="Password" htmlFor="password" error={errors.password}>
          <PasswordInput id="password" placeholder="Enter your password" autoComplete="current-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} invalid={errors.password} />
        </FormField>
        <div className="row between wrap">
          <Checkbox label="Keep me signed in" checked={f.remember} onChange={(e) => setF({ ...f, remember: e.target.checked })} />
          <Link to="/forgot-password" style={{ fontSize: 12.5 }}>Forgot password?</Link>
        </div>
        <Button type="submit" loading={busy} block>Log In <ArrowRight size={17} /></Button>
        <p className="muted" style={{ textAlign: 'center' }}>New to FitTrack? <Link to="/register"><b>Create an account</b></Link></p>
      </form>
    </AuthShell>
  );
} 