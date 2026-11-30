import { useState } from 'react';
import { Send } from 'lucide-react';
import Button from '../ui/Button';
import FormField from '../ui/FormField';
import Input from '../ui/Input';
import Select from '../ui/Select';
import PermissionMatrix from './PermissionMatrix';
import { inviteAdmin } from '../../services/adminAdminsService';
import { useToast } from '../../context/ToastContext';
import { isEmail } from '../../utils/validators';

// meta = { modules, roles: { admin: {...defaults}, support_agent: {...defaults} } }
export default function InviteAdminForm({ meta, onDone, onCancel }) {
  const toast = useToast();
  const [f, setF] = useState({ name: '', email: '', role: 'admin' });
  const [perms, setPerms] = useState(meta.roles.admin);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); setErrors({ ...errors, [k]: '' }); };
  const changeRole = (e) => { const role = e.target.value; setF({ ...f, role }); setPerms(meta.roles[role]); }; // role badalne par us role ke defaults

  const submit = async (e) => {
    e.preventDefault();
    const er = {};
    if (f.name.trim().length < 2) er.name = 'Full name must be at least 2 characters';
    if (!isEmail(f.email)) er.email = 'Enter a valid email address';
    setErrors(er);
    if (Object.keys(er).length) return;
    setBusy(true);
    try {
      onDone(await inviteAdmin({ ...f, permissions: perms }));
    } catch (err) {
      setErrors(err.errors || {});
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="stack" onSubmit={submit} noValidate style={{ gap: 14 }}>
      <div className="form-grid">
        <FormField label="Full name" htmlFor="iv-name" error={errors.name}><Input id="iv-name" value={f.name} onChange={set('name')} invalid={errors.name} /></FormField>
        <FormField label="Email" htmlFor="iv-email" error={errors.email}><Input id="iv-email" type="email" value={f.email} onChange={set('email')} invalid={errors.email} /></FormField>
        <FormField label="Role" htmlFor="iv-role" error={errors.role} hint="Permissions below start from this role's defaults">
          <Select id="iv-role" value={f.role} onChange={changeRole}>
            <option value="admin">Admin</option>
            <option value="support_agent">Support Agent</option>
          </Select>
        </FormField>
      </div>
      <div>
        <b>Module permissions</b>
        <PermissionMatrix modules={meta.modules} value={perms} onChange={setPerms} />
      </div>
      <p className="dim" style={{ fontSize: 12.5 }}>We email an invite link (valid 48 hours). They set their password, then sign in with an email code like everyone else.</p>
      <div className="row" style={{ justifyContent: 'flex-end' }}>
        <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>
        <Button type="submit" icon={Send} loading={busy}>Send invite</Button>
      </div>
    </form>
  );
}