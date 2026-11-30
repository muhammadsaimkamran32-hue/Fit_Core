import { useEffect, useState } from 'react';
import { Check, RotateCcw, Send, ShieldOff, Ban } from 'lucide-react';
import { useParams } from 'react-router-dom';
import { usePageMeta } from '../../context/LayoutContext';
import { useAdminAuth } from '../../hooks/useAuth';
import useFetch from '../../hooks/useFetch';
import { useToast } from '../../context/ToastContext';
import { getAdmin, getAdminMeta, updateAdmin, setAdminStatus } from '../../services/adminAdminsService';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import FormField from '../../components/ui/FormField';
import Select from '../../components/ui/Select';
import Textarea from '../../components/ui/Textarea';
import Modal from '../../components/ui/Modal';
import Skeleton from '../../components/ui/Skeleton';
import ErrorState from '../../components/ui/ErrorState';
import EmptyState from '../../components/ui/EmptyState';
import StatusBadge from '../../components/ui/StatusBadge';
import RoleBadge from '../../components/admin/RoleBadge';
import PermissionMatrix from '../../components/admin/PermissionMatrix';
import { formatDateTime } from '../../utils/format';

const ACTIONS = {
  suspended: { title: 'Suspend access', confirm: 'Suspend', hint: 'They are signed out immediately and cannot sign in until you reactivate them.' },
  deactivated: { title: 'Revoke access', confirm: 'Revoke access', hint: 'Their access is removed. Their past actions stay in the audit log.', danger: true },
  active: { title: 'Reactivate access', confirm: 'Reactivate', hint: 'They can sign in again with their current role and permissions.' },
};

export default function AdminEdit() {
  const { id } = useParams();
  const toast = useToast();
  const { user: me } = useAdminAuth();
  usePageMeta('Edit Admin', '', [{ label: 'Admins', to: '/admin/admins' }, { label: 'Edit' }]);
  const { data, loading, error, reload } = useFetch(() => getAdmin(id), [id]);
  const { data: meta } = useFetch(getAdminMeta, []);
  const [role, setRole] = useState('admin');
  const [perms, setPerms] = useState({});
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [act, setAct] = useState(null); // { status, reason, error }
  const a = data?.admin;

  useEffect(() => { if (a) { setRole(a.role); setPerms(a.permissions); setReason(''); setErrors({}); } }, [a]);

  if (error && !data) return <Card><ErrorState message={error} onRetry={reload} /></Card>;
  if (!a || !meta) return <Card><Skeleton height={320} /></Card>;

  const locked = a.role === 'owner' || a.id === me?.id;
  const same = meta.modules.every((m) => !!perms[m.key]?.view === !!a.permissions[m.key]?.view && !!perms[m.key]?.edit === !!a.permissions[m.key]?.edit);
  const dirty = role !== a.role || !same;

  const changeRole = (e) => { setRole(e.target.value); setPerms(meta.roles[e.target.value]); setErrors({}); };

  const save = async () => {
    if (reason.trim().length < 5) { setErrors({ reason: 'Reason is required (at least 5 characters)' }); return; }
    setBusy(true);
    try { await updateAdmin(id, { role, permissions: perms, reason }); toast.success('Access updated'); await reload(); }
    catch (e) { setErrors(e.errors || {}); toast.error(e.message); } finally { setBusy(false); }
  };

  const submitStatus = async () => {
    if ((act.reason || '').trim().length < 5) { setAct({ ...act, error: 'Reason is required (at least 5 characters)' }); return; }
    setBusy(true);
    try { await setAdminStatus(id, { status: act.status, reason: act.reason }); toast.success(ACTIONS[act.status].confirm === 'Reactivate' ? 'Access restored' : 'Access updated'); setAct(null); await reload(); }
    catch (e) { setAct({ ...act, error: e.message }); } finally { setBusy(false); }
  };

  const statusButtons = a.status === 'active'
    ? [['suspended', 'Suspend', ShieldOff, 'secondary'], ['deactivated', 'Revoke access', Ban, 'danger']]
    : a.status === 'suspended'
      ? [['active', 'Reactivate', RotateCcw, 'primary'], ['deactivated', 'Revoke access', Ban, 'danger']]
      : a.status === 'deactivated' ? [['active', 'Reactivate', RotateCcw, 'primary']] : [];

  return (
    <div className="stack">
      <Card title="Account" action={<span className="row" style={{ gap: 8 }}><RoleBadge role={a.role} /><StatusBadge status={a.status} /></span>}>
        <div className="kv"><span>Name</span><span>{a.name}</span></div>
        <div className="kv"><span>Email</span><span>{a.email}</span></div>
        <div className="kv"><span>Username</span><span>@{a.username}</span></div>
        <div className="kv"><span>Last sign-in</span><span>{formatDateTime(a.lastLoginAt)}</span></div>
        <div className="kv"><span>Added</span><span>{formatDateTime(a.createdAt)}</span></div>
      </Card>

      {locked ? (
        <Card><EmptyState icon={ShieldOff} title="Protected account" text={a.role === 'owner' ? 'The Owner account cannot be changed from Admin Management.' : 'You cannot change your own access.'} /></Card>
      ) : (
        <>
          <Card title="Role & permissions">
            <div className="stack" style={{ gap: 14 }}>
              <FormField label="Role" htmlFor="ae-role" error={errors.role} hint="Changing the role resets permissions to that role's defaults">
                <Select id="ae-role" value={role} onChange={changeRole}>
                  <option value="admin">Admin</option>
                  <option value="support_agent">Support Agent</option>
                </Select>
              </FormField>
              <PermissionMatrix modules={meta.modules} value={perms} onChange={(v) => { setPerms(v); setErrors({}); }} />
              <FormField label="Reason for change" htmlFor="ae-reason" error={errors.reason} hint="Saved in the audit log">
                <Textarea id="ae-reason" rows={3} placeholder="Why is this access being changed?" value={reason} onChange={(e) => { setReason(e.target.value); setErrors({ ...errors, reason: '' }); }} invalid={errors.reason} />
              </FormField>
              <div className="row" style={{ justifyContent: 'flex-end' }}>
                <Button variant="ghost" disabled={!dirty && !reason} onClick={() => { setRole(a.role); setPerms(a.permissions); setReason(''); setErrors({}); }}>Reset</Button>
                <Button icon={Check} loading={busy} disabled={!dirty} onClick={save}>Save changes</Button>
              </div>
            </div>
          </Card>

          {statusButtons.length > 0 && (
            <Card title="Access">
              <p className="muted" style={{ marginBottom: 12 }}>Suspending or revoking takes effect on their very next request. Every action needs a reason and is logged.</p>
              <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
                {statusButtons.map(([status, text, Icon, variant]) => (
                  <Button key={status} variant={variant} icon={Icon} onClick={() => setAct({ status, reason: '', error: '' })}>{text}</Button>
                ))}
              </div>
            </Card>
          )}
          {a.status === 'pending' && (
            <Card title="Invite"><p className="muted"><Send size={14} style={{ verticalAlign: -2 }} /> This person has not accepted the invite yet. Manage it from the Admin Management list (Resend or Cancel).</p></Card>
          )}
        </>
      )}

      <Card title="Status history">
        {!a.statusHistory.length ? <p className="dim">No changes yet.</p> : a.statusHistory.map((h, i) => (
          <div className="kv" key={i}>
            <span><StatusBadge status={h.status} />{h.reason && <small className="dim" style={{ marginLeft: 8 }}>{h.reason}</small>}</span>
            <span className="dim">{h.changedByName || '-'} · {formatDateTime(h.at)}</span>
          </div>
        ))}
      </Card>

      <Card title="Recent activity">
        {!data.recent.length ? <p className="dim">No activity yet.</p> : data.recent.map((r) => (
          <div className="kv" key={r.id}>
            <span>{r.label}{r.target ? <small className="dim"> · {r.target}</small> : null}</span>
            <span className="row" style={{ gap: 8 }}><StatusBadge status={r.result} /><span className="dim">{formatDateTime(r.at)}</span></span>
          </div>
        ))}
      </Card>

      <Modal open={!!act} onClose={() => setAct(null)} title={act ? ACTIONS[act.status].title : ''}>
        {act && (
          <div className="stack" style={{ gap: 12 }}>
            <p className="muted" style={{ lineHeight: 1.6 }}>{ACTIONS[act.status].hint}</p>
            <FormField label="Reason" htmlFor="ae-act-reason" error={act.error}>
              <Textarea id="ae-act-reason" rows={3} placeholder="Why is this action needed?" value={act.reason} onChange={(e) => setAct({ ...act, reason: e.target.value, error: '' })} invalid={act.error} />
            </FormField>
            <div className="row" style={{ justifyContent: 'flex-end' }}>
              <Button variant="ghost" onClick={() => setAct(null)}>Cancel</Button>
              <Button variant={ACTIONS[act.status].danger ? 'danger' : 'primary'} loading={busy} onClick={submitStatus}>{ACTIONS[act.status].confirm}</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}