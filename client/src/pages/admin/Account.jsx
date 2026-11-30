import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Camera, Check, CircleCheck, CircleX, KeyRound, LogOut, ShieldCheck, Trash2, UserRound } from 'lucide-react';
import { usePageMeta } from '../../context/LayoutContext';
import { useAdminAuth } from '../../hooks/useAuth';
import useFetch from '../../hooks/useFetch';
import { useToast } from '../../context/ToastContext';
import { getAccount, updateProfile, uploadAvatar, removeAvatar, changePassword, signOutEverywhere } from '../../services/adminAccountService';
import Card from '../../components/ui/Card';
import Avatar from '../../components/ui/Avatar';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import FormField from '../../components/ui/FormField';
import PasswordInput from '../../components/ui/PasswordInput';
import Skeleton from '../../components/ui/Skeleton';
import ErrorState from '../../components/ui/ErrorState';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import RoleBadge from '../../components/admin/RoleBadge';
import { fmtDateTime } from '../../utils/settingsUi';

const MODULES = { dashboard: 'Dashboard', users: 'Users', accountStatus: 'Account status', workouts: 'Workouts', nutrition: 'Nutrition', support: 'Support', notifications: 'Notifications', activityLogs: 'Activity logs' };
const blankPw = { currentPassword: '', newPassword: '', confirmPassword: '' };

export default function Account() {
  usePageMeta('My Account', 'Your profile and sign-in security.', [{ label: 'My Account' }]);
  const toast = useToast();
  const { setUser } = useAdminAuth();
  const { data, error, reload } = useFetch(getAccount, []);
  const [tab, setTab] = useState('profile');
  const [name, setName] = useState('');
  const [pw, setPw] = useState(blankPw);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState('');
  const [confirm, setConfirm] = useState(false);
  const file = useRef(null);
  const u = data?.user;

  useEffect(() => { if (u) setName(u.name); }, [u?.name]); // eslint-disable-line react-hooks/exhaustive-deps

  if (error && !data) return <Card><ErrorState message={error} onRetry={reload} /></Card>;
  if (!u) return <div className="stack"><Skeleton height={120} /><Skeleton height={300} /></div>;

  const run = async (key, fn, ok) => {
    setBusy(key); setErrors({});
    try { const r = await fn(); if (ok) toast.success(ok); return r; }
    catch (e) { setErrors(e.errors || {}); toast.error(e.message); return null; }
    finally { setBusy(''); }
  };
  const sync = (r) => { if (r?.user) setUser(r.user); reload(); };

  const saveName = async () => {
    if (name.trim().length < 2) { setErrors({ name: 'Full name must be at least 2 characters' }); return; }
    sync(await run('name', () => updateProfile({ name }), 'Profile updated'));
  };
  const pickPhoto = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (!['image/png', 'image/jpeg'].includes(f.type)) { toast.error('Only PNG or JPG images are allowed.'); return; }
    if (f.size > 2 * 1024 * 1024) { toast.error('Image must be under 2 MB.'); return; }
    sync(await run('photo', () => uploadAvatar(f), 'Photo updated'));
  };
  const savePassword = async (e) => {
    e.preventDefault();
    const r = await run('pw', () => changePassword(pw), 'Password changed. Other devices were signed out.');
    if (r) { setPw(blankPw); reload(); }
  };
  const signOutOthers = async () => {
    setBusy('out');
    try { await signOutEverywhere(); toast.success('Signed out of all other devices'); setConfirm(false); reload(); }
    catch (e) { toast.error(e.message); } finally { setBusy(''); }
  };
  const perms = Object.entries(u.permissions || {}).filter(([, p]) => p.view || p.edit);

  return (
    <div className="stack" style={{ gap: 16 }}>
      <motion.div className="acc-hero" initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
        <div className="acc-avatar">
          <Avatar name={u.name} src={u.avatarUrl} size={84} />
          <button type="button" className="cam" onClick={() => file.current?.click()} aria-label="Change photo" disabled={busy === 'photo'}><Camera size={15} /></button>
          <input ref={file} type="file" accept="image/png,image/jpeg" hidden onChange={pickPhoto} />
        </div>
        <div className="grow" style={{ minWidth: 0 }}>
          <h2 style={{ fontSize: 22 }}>{u.name}</h2>
          <p className="muted">{u.email}</p>
          <div className="row" style={{ gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
            <RoleBadge role={u.role} />
            <span className="dim" style={{ fontSize: 12.5 }}>Last sign-in {fmtDateTime(data.security.lastLoginAt)}</span>
          </div>
        </div>
        {u.avatarUrl && <Button variant="ghost" size="sm" icon={Trash2} loading={busy === 'rm'} onClick={async () => sync(await run('rm', removeAvatar, 'Photo removed'))}>Remove photo</Button>}
      </motion.div>

      <div className="ss-tabs" role="tablist">
        {[['profile', 'Profile', UserRound], ['security', 'Security', ShieldCheck]].map(([key, label, Icon]) => (
          <button key={key} type="button" role="tab" aria-selected={tab === key} className={`ss-tab ${tab === key ? 'on' : ''}`} onClick={() => { setTab(key); setErrors({}); }}>
            {tab === key && <motion.span layoutId="acc-tab-bg" className="bg" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
            <Icon size={16} />{label}
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={tab} className="stack" style={{ gap: 16 }} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.2 }}>
          {tab === 'profile' ? (
            <>
              <Card title="Profile">
                <div className="stack" style={{ gap: 14 }}>
                  <div className="form-grid">
                    <FormField label="Full name" htmlFor="ac-name" error={errors.name}><Input id="ac-name" maxLength={60} value={name} onChange={(e) => { setName(e.target.value); setErrors({}); }} invalid={errors.name} /></FormField>
                    <FormField label="Email" htmlFor="ac-mail" hint="Used for sign-in codes. Contact the Owner to change it."><Input id="ac-mail" value={u.email} disabled /></FormField>
                    <FormField label="Username" htmlFor="ac-user"><Input id="ac-user" value={`@${u.username}`} disabled /></FormField>
                  </div>
                  <div className="row" style={{ justifyContent: 'flex-end' }}>
                    <Button variant="ghost" disabled={name === u.name} onClick={() => setName(u.name)}>Reset</Button>
                    <Button icon={Check} loading={busy === 'name'} disabled={name.trim() === u.name} onClick={saveName}>Save changes</Button>
                  </div>
                </div>
              </Card>
              <Card title="Your access">
                {u.role === 'owner' ? <p className="muted">You are the Owner with full access to every module.</p> : !perms.length ? <p className="dim">No module access has been assigned yet.</p> : (
                  <div className="ss-chip-row">{perms.map(([k, p]) => <span key={k} className="ss-chip on">{MODULES[k] || k} · {p.edit ? 'Edit' : 'View'}</span>)}</div>
                )}
              </Card>
            </>
          ) : (
            <>
              <Card title="Change password" action={<span className="dim" style={{ fontSize: 12.5 }}>{data.security.passwordChangedAt ? `Last changed ${fmtDateTime(data.security.passwordChangedAt)}` : 'Never changed'}</span>}>
                <form className="stack" style={{ gap: 14 }} onSubmit={savePassword} noValidate>
                  <FormField label="Current password" htmlFor="pw-cur" error={errors.currentPassword}><PasswordInput id="pw-cur" autoComplete="current-password" value={pw.currentPassword} onChange={(e) => { setPw({ ...pw, currentPassword: e.target.value }); setErrors({}); }} invalid={errors.currentPassword} /></FormField>
                  <div className="form-grid">
                    <FormField label="New password" htmlFor="pw-new" error={errors.newPassword}><PasswordInput id="pw-new" showStrength autoComplete="new-password" value={pw.newPassword} onChange={(e) => { setPw({ ...pw, newPassword: e.target.value }); setErrors({}); }} invalid={errors.newPassword} /></FormField>
                    <FormField label="Confirm new password" htmlFor="pw-conf" error={errors.confirmPassword}><PasswordInput id="pw-conf" autoComplete="new-password" value={pw.confirmPassword} onChange={(e) => { setPw({ ...pw, confirmPassword: e.target.value }); setErrors({}); }} invalid={errors.confirmPassword} /></FormField>
                  </div>
                  <p className="dim" style={{ fontSize: 12.5 }}>After changing your password, every other browser and device is signed out. You stay signed in here.</p>
                  <div className="row" style={{ justifyContent: 'flex-end' }}><Button type="submit" icon={KeyRound} loading={busy === 'pw'}>Update password</Button></div>
                </form>
              </Card>

              <Card title="Sessions">
                <div className="row between wrap" style={{ gap: 12 }}>
                  <p className="muted" style={{ maxWidth: 520, lineHeight: 1.6 }}>Lost a device or signed in on a shared computer? Sign out everywhere else. You will stay signed in on this device.</p>
                  <Button variant="danger" icon={LogOut} onClick={() => setConfirm(true)}>Sign out other devices</Button>
                </div>
              </Card>

              <Card title="Recent sign-in activity">
                {!data.security.recent.length ? <p className="dim">No activity yet.</p> : data.security.recent.map((r, i) => (
                  <motion.div key={r.id} className="acc-list-row" initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }}>
                    {r.result === 'success' ? <CircleCheck size={18} color="#22c55e" /> : <CircleX size={18} color="#f43f5e" />}
                    <div className="grow"><b>{r.label}</b>{r.detail && <small className="dim" style={{ display: 'block' }}>{r.detail}</small>}</div>
                    <span className="dim" style={{ fontSize: 12.5, textAlign: 'right' }}>{fmtDateTime(r.at)}{r.ip ? <><br />{r.ip}</> : null}</span>
                  </motion.div>
                ))}
              </Card>
            </>
          )}
        </motion.div>
      </AnimatePresence>

      <ConfirmDialog open={confirm} title="Sign out other devices" message="Every other browser and device signed in to your account will be signed out right away. This device stays signed in." confirmLabel="Sign out others" danger loading={busy === 'out'} onConfirm={signOutOthers} onClose={() => setConfirm(false)} />
    </div>
  );
}