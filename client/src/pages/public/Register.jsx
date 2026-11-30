import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Camera, Check, Mail, User, X } from 'lucide-react';
import AuthShell from '../../components/layout/AuthShell';
import Button from '../../components/ui/Button';
import FormField from '../../components/ui/FormField';
import Input from '../../components/ui/Input';
import PasswordInput from '../../components/ui/PasswordInput';
import Spinner from '../../components/ui/Spinner';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../context/ToastContext';
import useDebounce from '../../hooks/useDebounce';
import { usernameAvailable } from '../../services/authService';
import { isEmail, passwordIssue, usernameIssue } from '../../utils/validators';

function Left() {
  return (
    <>
      <h1 style={{ fontSize: 'clamp(34px,4vw,52px)', lineHeight: 1.1 }}>
        Start your <span className="grad-text">fitness journey.</span>
      </h1>
      <p className="muted" style={{ lineHeight: 1.7, maxWidth: 420 }}>Create your free account in a minute and start tracking workouts, meals and progress.</p>
      {[['1', 'Create your account', 'Username, name and email'], ['2', 'Log your fitness', 'Workouts, nutrition and progress'], ['3', 'Review your results', 'Dashboard, charts and reports']].map(([n, t, d]) => (
        <div className="feature-line" key={n}>
          <span className="feature-ic" style={{ fontStyle: 'italic', fontWeight: 800 }}>{n}</span>
          <div><b style={{ color: 'var(--text)' }}>{t}</b><div style={{ fontSize: 12.5 }}>{d}</div></div>
        </div>
      ))}
    </>
  );
}

export default function Register() {
  const { register } = useAuth();
  const toast = useToast();
  const nav = useNavigate();
  const fileRef = useRef(null);
  const [f, setF] = useState({ name: '', username: '', email: '', password: '', confirmPassword: '' });
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [uname, setUname] = useState({ state: 'idle', message: '' }); // idle | checking | ok | bad
  const debounced = useDebounce(f.username.toLowerCase(), 450);
  document.title = 'Create Account | FitTrack';

  const set = (k) => (e) => {
    const v = k === 'username' ? e.target.value.toLowerCase().replace(/\s/g, '') : e.target.value;
    setF({ ...f, [k]: v });
    setErrors((er) => ({ ...er, [k]: '' }));
  };

  // Username availability: typing rukne ke 450ms baad server se check
  useEffect(() => {
    if (!debounced) { setUname({ state: 'idle', message: '' }); return undefined; }
    const issue = usernameIssue(debounced);
    if (issue) { setUname({ state: 'bad', message: issue }); return undefined; }
    let alive = true;
    setUname({ state: 'checking', message: '' });
    usernameAvailable(debounced)
      .then((r) => alive && setUname({ state: r.available ? 'ok' : 'bad', message: r.message }))
      .catch(() => alive && setUname({ state: 'idle', message: '' }));
    return () => { alive = false; };
  }, [debounced]);

  const pick = (e) => {
    const picked = e.target.files?.[0];
    if (!picked) return;
    if (!['image/png', 'image/jpeg'].includes(picked.type)) return setErrors((er) => ({ ...er, avatar: 'Only PNG or JPG images are allowed' }));
    if (picked.size > 2 * 1024 * 1024) return setErrors((er) => ({ ...er, avatar: 'Image must be under 2 MB' }));
    setErrors((er) => ({ ...er, avatar: '' }));
    setFile(picked);
    setPreview(URL.createObjectURL(picked));
  };

  const submit = async (e) => {
    e.preventDefault();
    const er = {};
    if (f.name.trim().length < 2) er.name = 'Full name must be at least 2 characters';
    const ui = usernameIssue(f.username);
    if (ui) er.username = ui;
    else if (uname.state === 'bad') er.username = uname.message;
    if (!isEmail(f.email)) er.email = 'Enter a valid email address';
    const pi = passwordIssue(f.password);
    if (pi) er.password = pi;
    else if (f.password !== f.confirmPassword) er.confirmPassword = 'Passwords do not match';
    setErrors(er);
    setError('');
    if (Object.keys(er).length) return;

    // Photo ke saath bhejna hai isliye JSON nahi, FormData
    const fd = new FormData();
    Object.entries(f).forEach(([k, v]) => fd.append(k, v));
    if (file) fd.append('avatar', file);
    setBusy(true);
    try {
      const u = await register(fd);
      toast.success(`Account created. Welcome, ${u.name.split(' ')[0]}!`);
      nav('/dashboard', { replace: true });
    } catch (err) {
      setErrors(err.errors || {});
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell left={<Left />} wide>
      <form className="stack" onSubmit={submit} noValidate style={{ gap: 14 }}>
        <div>
          <h2 style={{ fontSize: 28, fontWeight: 800 }}>Create Account</h2>
          <p className="muted" style={{ marginTop: 4 }}>Fill in your details to get started.</p>
        </div>
        {error && !Object.keys(errors).length && <div className="alert-error" role="alert">{error}</div>}

        <FormField label="Username" htmlFor="username" error={errors.username || (uname.state === 'bad' ? uname.message : '')} ok={uname.state === 'ok' ? uname.message : ''}>
          <Input id="username" icon={User} placeholder="alex_morgan" autoComplete="username" value={f.username} onChange={set('username')} invalid={errors.username || uname.state === 'bad'}
            suffix={uname.state === 'checking' ? <Spinner size={15} /> : uname.state === 'ok' ? <Check size={17} style={{ color: 'var(--success)' }} /> : uname.state === 'bad' ? <X size={17} style={{ color: 'var(--danger)' }} /> : null} />
        </FormField>

        <div className="form-grid">
          <FormField label="Full Name" htmlFor="name" error={errors.name}>
            <Input id="name" icon={User} placeholder="Alex Morgan" autoComplete="name" value={f.name} onChange={set('name')} invalid={errors.name} />
          </FormField>
          <FormField label="Email" htmlFor="email" error={errors.email}>
            <Input id="email" type="email" icon={Mail} placeholder="alex@email.com" autoComplete="email" value={f.email} onChange={set('email')} invalid={errors.email} />
          </FormField>
          <FormField label="Password" htmlFor="password" error={errors.password}>
            <PasswordInput id="password" showStrength placeholder="Create a password" autoComplete="new-password" value={f.password} onChange={set('password')} invalid={errors.password} />
          </FormField>
          <FormField label="Confirm Password" htmlFor="confirm" error={errors.confirmPassword}>
            <PasswordInput id="confirm" placeholder="Repeat password" autoComplete="new-password" value={f.confirmPassword} onChange={set('confirmPassword')} invalid={errors.confirmPassword} />
          </FormField>
        </div>

        <FormField label="Profile Picture" optional error={errors.avatar}>
          <div className="avatar-upload">
            <span className="avatar" style={{ '--s': '52px' }}>{preview ? <img src={preview} alt="Preview" /> : <Camera size={20} />}</span>
            <div className="grow"><b>Upload a photo</b><div className="dim" style={{ fontSize: 12 }}>PNG or JPG, up to 2 MB</div></div>
            <input ref={fileRef} type="file" accept="image/png,image/jpeg" hidden onChange={pick} />
            <Button type="button" variant="secondary" size="sm" onClick={() => fileRef.current.click()}>{preview ? 'Change' : 'Choose File'}</Button>
          </div>
        </FormField>

        <Button type="submit" loading={busy} block>Create Account <ArrowRight size={17} /></Button>
        <p className="muted" style={{ textAlign: 'center' }}>Already have an account? <Link to="/login"><b>Log in</b></Link></p>
      </form>
    </AuthShell>
  );
}