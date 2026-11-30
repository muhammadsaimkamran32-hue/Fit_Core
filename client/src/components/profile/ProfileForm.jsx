import { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import Card from '../ui/Card';
import Badge from '../ui/Badge';
import Button from '../ui/Button';
import FormField from '../ui/FormField';
import Input from '../ui/Input';
import Textarea from '../ui/Textarea';
import { updateProfile } from '../../services/profileService';
import { useToast } from '../../context/ToastContext';
import useUnits from '../../hooks/useUnits';
import { isEmail } from '../../utils/validators';

// Form mein height/weight user ki unit mein dikhte hain (database mein cm/kg hi rehta hai)
const toForm = (u, x) => ({
  name: u.name || '',
  email: u.email || '',
  location: u.location || '',
  dateOfBirth: u.dateOfBirth ? u.dateOfBirth.slice(0, 10) : '',
  heightCm: x.len(u.heightCm) ?? '',
  currentWeightKg: x.w(u.currentWeightKg) ?? '',
  bio: u.bio || '',
});

export default function ProfileForm({ user, onSaved }) {
  const toast = useToast();
  const units = useUnits();
  const [f, setF] = useState(toForm(user, units));
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  useEffect(() => setF(toForm(user, units)), [user, units]);
  const dirty = JSON.stringify(f) !== JSON.stringify(toForm(user, units)); // kuch badla hai to hi Save active
  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); setErrors({ ...errors, [k]: '' }); };

  const submit = async (e) => {
    e.preventDefault();
    const er = {};
    const cm = f.heightCm === '' ? null : units.toCm(f.heightCm);
    const kg = f.currentWeightKg === '' ? null : units.toKg(f.currentWeightKg);
    if (f.name.trim().length < 2) er.name = 'Full name must be at least 2 characters';
    if (!isEmail(f.email)) er.email = 'Enter a valid email address';
    if (f.heightCm !== '' && (cm === null || cm < 50 || cm > 260)) er.heightCm = `Height must be ${units.len(50)} to ${units.len(260)} ${units.lenUnit}`;
    if (f.currentWeightKg !== '' && (kg === null || kg < 20 || kg > 400)) er.currentWeightKg = `Weight must be ${units.w(20)} to ${units.w(400)} ${units.wUnit}`;
    setErrors(er);
    if (Object.keys(er).length) return;
    setBusy(true);
    try {
      const d = await updateProfile({ ...f, heightCm: cm ?? '', currentWeightKg: kg ?? '' });
      onSaved(d.user);
      toast.success('Profile updated');
    } catch (err) {
      setErrors(err.errors || {});
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const heightHint = units.isImperial && f.heightCm !== '' && units.toCm(f.heightCm) !== null ? units.ftIn(units.toCm(f.heightCm)) : undefined;

  return (
    <Card title="Personal Information" action={dirty ? <Badge variant="info">Editing</Badge> : null}>
      <form className="stack" onSubmit={submit} noValidate style={{ gap: 14 }}>
        <div className="form-grid">
          <FormField label="Full Name" htmlFor="pf-name" error={errors.name}><Input id="pf-name" value={f.name} onChange={set('name')} invalid={errors.name} /></FormField>
          <FormField label="Username" htmlFor="pf-user" hint="Username cannot be changed"><Input id="pf-user" value={user.username} disabled /></FormField>
          <FormField label="Email" htmlFor="pf-email" error={errors.email}><Input id="pf-email" type="email" value={f.email} onChange={set('email')} invalid={errors.email} /></FormField>
          <FormField label="Location" htmlFor="pf-loc" error={errors.location}><Input id="pf-loc" placeholder="City, Country" value={f.location} onChange={set('location')} invalid={errors.location} /></FormField>
          <FormField label="Date of Birth" htmlFor="pf-dob" error={errors.dateOfBirth}><Input id="pf-dob" type="date" max={new Date().toISOString().slice(0, 10)} value={f.dateOfBirth} onChange={set('dateOfBirth')} invalid={errors.dateOfBirth} /></FormField>
          <FormField label={`Height (${units.lenUnit})`} htmlFor="pf-h" error={errors.heightCm} hint={heightHint}><Input id="pf-h" type="number" inputMode="decimal" step="0.1" placeholder={units.isImperial ? '70' : '178'} value={f.heightCm} onChange={set('heightCm')} invalid={errors.heightCm} /></FormField>
          <FormField label={`Current Weight (${units.wUnit})`} htmlFor="pf-w" error={errors.currentWeightKg}><Input id="pf-w" type="number" inputMode="decimal" step="0.1" placeholder={units.isImperial ? '159.6' : '72.4'} value={f.currentWeightKg} onChange={set('currentWeightKg')} invalid={errors.currentWeightKg} /></FormField>
        </div>
        <FormField label="About Me" htmlFor="pf-bio" error={errors.bio} hint={`${f.bio.length}/300`}>
          <Textarea id="pf-bio" maxLength={300} placeholder="Tell us about your fitness goals" value={f.bio} onChange={set('bio')} invalid={errors.bio} />
        </FormField>
        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <Button type="button" variant="ghost" disabled={!dirty} onClick={() => { setF(toForm(user, units)); setErrors({}); }}>Cancel</Button>
          <Button type="submit" icon={Check} loading={busy} disabled={!dirty}>Save Changes</Button>
        </div>
      </form>
    </Card>
  );
}