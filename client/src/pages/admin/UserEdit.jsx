import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import { usePageMeta } from '../../context/LayoutContext';
import { useAdminAuth } from '../../hooks/useAuth';
import { useToast } from '../../context/ToastContext';
import { getUser, updateUser, changeStatus, removeUserPhoto } from '../../services/adminUsersService';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import FormField from '../../components/ui/FormField';
import Input from '../../components/ui/Input';
import Select from '../../components/ui/Select';
import Textarea from '../../components/ui/Textarea';
import Avatar from '../../components/ui/Avatar';
import StatusBadge from '../../components/ui/StatusBadge';
import Modal from '../../components/ui/Modal';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import LoadingState from '../../components/ui/LoadingState';
import ErrorState from '../../components/ui/ErrorState';
import { formatDate, lastLogin } from '../../utils/format';
import { isEmail, usernameIssue } from '../../utils/validators';

export default function UserEdit() {
  const { id } = useParams();
  usePageMeta('Edit User', '', [{ label: 'Users', to: '/admin/users' }, { label: 'Edit' }]);
  const nav = useNavigate();
  const toast = useToast();
  const { can } = useAdminAuth();
  const [state, setState] = useState({ loading: true, error: '', user: null, stats: null });
  const [f, setF] = useState({ name: '', username: '', email: '', status: 'active', reason: '' });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [photoConfirm, setPhotoConfirm] = useState(false);
  const [deact, setDeact] = useState({ open: false, reason: '', error: '', busy: false });

  const load = () => {
    setState((s) => ({ ...s, loading: true, error: '' }));
    getUser(id)
      .then((d) => {
        setState({ loading: false, error: '', ...d });
        setF({ name: d.user.name, username: d.user.username, email: d.user.email, status: d.user.status, reason: '' });
      })
      .catch((e) => setState((s) => ({ ...s, loading: false, error: e.message })));
  };
  useEffect(load, [id]);

  if (state.loading && !state.user) return <LoadingState />;
  if (state.error && !state.user) return <Card><ErrorState message={state.error} onRetry={load} /></Card>;
  const u = state.user;
  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); setErrors({ ...errors, [k]: '' }); };

  const save = async (e) => {
    e.preventDefault();
    const er = {};
    if (f.name.trim().length < 2) er.name = 'Full name must be at least 2 characters';
    const ui = usernameIssue(f.username.toLowerCase());
    if (ui && !/reserved/.test(ui)) er.username = ui;
    if (!isEmail(f.email)) er.email = 'Enter a valid email address';
    if (f.reason.trim().length < 5) er.reason = 'Reason is required (at least 5 characters)';
    setErrors(er);
    if (Object.keys(er).length) return;
    setBusy(true);
    try {
      await updateUser(id, f);
      toast.success('User updated');
      nav('/admin/users');
    } catch (err) {
      setErrors(err.errors && Object.keys(err.errors).length ? err.errors : { reason: err.message });
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const removePhoto = async () => {
    setBusy(true);
    try { await removeUserPhoto(id); toast.success('Photo removed'); setPhotoConfirm(false); load(); }
    catch (err) { toast.error(err.message); } finally { setBusy(false); }
  };

  const deactivate = async () => {
    if (deact.reason.trim().length < 5) return setDeact({ ...deact, error: 'Reason is required (at least 5 characters)' });
    setDeact({ ...deact, busy: true, error: '' });
    try {
      await changeStatus(id, { status: 'deactivated', reason: deact.reason });
      toast.success('Account deactivated');
      setDeact({ open: false, reason: '', error: '', busy: false });
      load();
    } catch (err) {
      setDeact({ ...deact, busy: false, error: err.message });
    }
  };

  return (
    <div className="split">
      <Card title="Edit User Account" action={<StatusBadge status={u.status} />}>
        <form className="stack" onSubmit={save} noValidate style={{ gap: 16 }}>
          <div className="row between wrap">
            <div className="row">
              <Avatar name={u.name} src={u.avatarUrl} size={60} />
              <div><b>Profile photo</b><div className="dim" style={{ fontSize: 12 }}>Owned by the user. Admins can only remove an inappropriate photo.</div></div>
            </div>
            {u.avatarUrl && can('users', 'edit') && <Button type="button" variant="secondary" size="sm" icon={Trash2} onClick={() => setPhotoConfirm(true)}>Remove Photo</Button>}
          </div>
          <div className="form-grid">
            <FormField label="Full name" htmlFor="e-name" error={errors.name}><Input id="e-name" value={f.name} onChange={set('name')} invalid={errors.name} /></FormField>
            <FormField label="Username" htmlFor="e-user" error={errors.username}><Input id="e-user" value={f.username} onChange={(e) => { setF({ ...f, username: e.target.value.toLowerCase() }); setErrors({ ...errors, username: '' }); }} invalid={errors.username} /></FormField>
            <FormField label="Email" htmlFor="e-mail" error={errors.email}><Input id="e-mail" type="email" value={f.email} onChange={set('email')} invalid={errors.email} /></FormField>
            <FormField label="Role" htmlFor="e-role" hint="Admin roles are managed in Admin Management"><Select id="e-role" value="user" disabled><option value="user">User</option></Select></FormField>
            <FormField label="Account status" htmlFor="e-status" error={errors.status}>
              <Select id="e-status" value={f.status} onChange={set('status')} disabled={!can('accountStatus', 'edit')}>
                <option value="active">Active</option><option value="pending">Pending</option><option value="suspended">Suspended</option><option value="deactivated">Deactivated</option>
              </Select>
            </FormField>
            <FormField label="Registered" htmlFor="e-reg"><Input id="e-reg" value={formatDate(u.createdAt)} disabled /></FormField>
          </div>
          <FormField label="Reason for change (required for audit log)" htmlFor="e-reason" error={errors.reason}>
            <Textarea id="e-reason" rows={4} placeholder="Describe why this account is being edited" value={f.reason} onChange={set('reason')} invalid={errors.reason} />
          </FormField>
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <Button type="button" variant="ghost" onClick={() => nav('/admin/users')}>Cancel</Button>
            <Button type="submit" loading={busy}>Save Changes</Button>
          </div>
        </form>
      </Card>

      <div className="stack">
        <Card title="Account Summary">
          <div className="kv"><span>Last login</span><span>{lastLogin(u.lastLoginAt)}</span></div>
          <div className="kv"><span>Workouts logged</span><span>{state.stats?.workoutsLogged ?? 0}</span></div>
          <div className="kv"><span>Last edited by</span><span>{u.lastEditedBy?.name || '-'}</span></div>
        </Card>
        <div className="notice"><span><b style={{ color: 'var(--text)' }}>Not editable here:</b> passwords, tokens, and the user's private workout, nutrition and measurement records. Every save is written to the audit log.</span></div>
        {can('accountStatus', 'edit') && u.status !== 'deactivated' && (
          <Card>
            <h3 style={{ color: 'var(--danger)' }}>Danger Zone</h3>
            <p className="muted" style={{ margin: '8px 0 14px', lineHeight: 1.5 }}>Deactivation blocks sign-in and keeps the data. Permanent deletion is not available.</p>
            <Button variant="danger" block onClick={() => setDeact({ open: true, reason: '', error: '', busy: false })}>Deactivate Account</Button>
          </Card>
        )}
      </div>

      <ConfirmDialog open={photoConfirm} onClose={() => setPhotoConfirm(false)} onConfirm={removePhoto} loading={busy} danger title="Remove profile photo?" message="Use this only for inappropriate photos. The user will see their initials instead." confirmLabel="Remove" />
      <Modal open={deact.open} onClose={() => setDeact({ ...deact, open: false })} title="Deactivate account">
        <div className="stack">
          <FormField label="Reason (required)" error={deact.error}>
            <Textarea rows={3} placeholder="Why is this action needed?" value={deact.reason} onChange={(e) => setDeact({ ...deact, reason: e.target.value, error: '' })} invalid={deact.error} />
          </FormField>
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <Button variant="ghost" onClick={() => setDeact({ ...deact, open: false })}>Cancel</Button>
            <Button variant="danger" loading={deact.busy} onClick={deactivate}>Deactivate</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}