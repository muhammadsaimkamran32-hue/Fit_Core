import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { KeyRound, Pencil, Send, ShieldCheck, UserPlus, X } from 'lucide-react';
import { usePageMeta } from '../../context/LayoutContext';
import { useAdminAuth } from '../../hooks/useAuth';
import useFetch from '../../hooks/useFetch';
import useDebounce from '../../hooks/useDebounce';
import { useToast } from '../../context/ToastContext';
import { listAdmins, getAdminMeta, resendInvite, cancelInvite } from '../../services/adminAdminsService';
import Card from '../../components/ui/Card';
import Input from '../../components/ui/Input';
import Select from '../../components/ui/Select';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import Avatar from '../../components/ui/Avatar';
import StatusBadge from '../../components/ui/StatusBadge';
import DataTable from '../../components/ui/DataTable';
import Pagination from '../../components/ui/Pagination';
import EmptyState from '../../components/ui/EmptyState';
import ErrorState from '../../components/ui/ErrorState';
import Modal from '../../components/ui/Modal';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import RoleBadge from '../../components/admin/RoleBadge';
import InviteAdminForm from '../../components/admin/InviteAdminForm';
import { formatDateTime, number } from '../../utils/format';

const LIMIT = 8;

export default function Admins() {
  usePageMeta('Admin Management', 'Invite team members and control what each role can access.', [{ label: 'Admins' }]);
  const { user: me } = useAdminAuth();
  const toast = useToast();
  const nav = useNavigate();
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [busy, setBusy] = useState(false);
  const [devLink, setDevLink] = useState('');
  const debounced = useDebounce(search, 400);

  const { data, loading, error, reload } = useFetch(() => listAdmins({ search: debounced, role, status, page, limit: LIMIT }), [debounced, role, status, page]);
  const { data: meta } = useFetch(getAdminMeta, []);
  const items = data?.items || [];
  const pg = data?.pagination;
  const filter = (setter) => (e) => { setter(e.target.value); setPage(1); };
  const editable = (a) => a.role !== 'owner' && a.id !== me?.id;

  // invite / resend ke baad ka natija
  const report = (r) => {
    setDevLink(r.devLink || '');
    if (r.emailSent) toast.success('Invite sent');
    else if (r.devLink) toast.success('Invite created. Email is not configured, so use the link shown on this page.');
    else toast.error('Account created, but the invite email could not be sent. Use Resend.');
    reload();
  };
  const onInvited = (r) => { setInviteOpen(false); report(r); };

  const resend = async (a) => {
    try { report(await resendInvite(a.id)); } catch (e) { toast.error(e.message); }
  };
  const confirmCancel = async () => {
    setBusy(true);
    try { await cancelInvite(cancelTarget.id); toast.success('Invite cancelled'); setCancelTarget(null); reload(); }
    catch (e) { toast.error(e.message); } finally { setBusy(false); }
  };

  const columns = [
    { key: 'name', header: 'NAME', render: (a) => (
      <span className="row">
        <Avatar name={a.name} src={a.avatarUrl} size={30} className="muted-avatar" />
        <span><b className="strong">{a.name}</b>{a.id === me?.id && <small className="dim"> (you)</small>}<small className="dim" style={{ display: 'block' }}>@{a.username}</small></span>
      </span>
    ) },
    { key: 'email', header: 'EMAIL' },
    { key: 'role', header: 'ROLE', render: (a) => <RoleBadge role={a.role} /> },
    { key: 'status', header: 'STATUS', render: (a) => (a.invite?.expired ? <Badge variant="warning">Invite expired</Badge> : <StatusBadge status={a.status} />) },
    { key: 'lastLoginAt', header: 'LAST SIGN-IN', render: (a) => (a.status === 'pending' ? 'Invite sent' : formatDateTime(a.lastLoginAt)) },
    { key: 'a', header: 'ACTIONS', render: (a) => {
      if (!editable(a)) return <span className="dim">-</span>;
      if (a.status === 'pending') {
        return (
          <span className="row" style={{ gap: 4 }}>
            <button className="btn-icon" aria-label={`Resend invite to ${a.name}`} onClick={(e) => { e.stopPropagation(); resend(a); }}><Send size={16} /></button>
            <button className="btn-icon" aria-label={`Cancel invite for ${a.name}`} onClick={(e) => { e.stopPropagation(); setCancelTarget(a); }}><X size={16} /></button>
          </span>
        );
      }
      return <Link className="btn-icon" aria-label={`Edit ${a.name}`} to={`/admin/admins/${a.id}/edit`} onClick={(e) => e.stopPropagation()}><Pencil size={16} /></Link>;
    } },
  ];

  const from = pg ? (pg.total ? (pg.page - 1) * pg.limit + 1 : 0) : 0;
  const to = pg ? Math.min(pg.page * pg.limit, pg.total) : 0;

  return (
    <>
      <div className="filters-bar">
        <div className="grow-input"><Input placeholder="Search name, email or username" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} aria-label="Search team" /></div>
        <Select value={role} onChange={filter(setRole)} aria-label="Role filter">
          <option value="">All roles</option><option value="owner">Owner</option><option value="admin">Admin</option><option value="support_agent">Support Agent</option>
        </Select>
        <Select value={status} onChange={filter(setStatus)} aria-label="Status filter">
          <option value="">All statuses</option><option value="active">Active</option><option value="pending">Pending invite</option><option value="suspended">Suspended</option><option value="deactivated">Revoked</option>
        </Select>
        <span className="muted" style={{ whiteSpace: 'nowrap' }}>{pg ? `${number(pg.total)} team members` : ''}</span>
        <Button icon={UserPlus} disabled={!meta} onClick={() => setInviteOpen(true)}>Invite admin</Button>
      </div>

      {devLink && (
        <div className="notice" style={{ marginBottom: 14 }}>
          <KeyRound size={16} />
          <span>Email is not configured, so nothing was sent. Development invite link: <code style={{ wordBreak: 'break-all' }}>{devLink}</code></span>
        </div>
      )}

      <Card>
        {error && !data ? <ErrorState message={error} onRetry={reload} /> : (
          <DataTable columns={columns} rows={items} loading={loading && !data} onRowClick={(a) => editable(a) && a.status !== 'pending' && nav(`/admin/admins/${a.id}/edit`)} skeletonRows={LIMIT} />
        )}
        {!loading && data && !items.length && <EmptyState icon={ShieldCheck} title="No team members found" text="Try a different search or filter." />}
        {pg && (
          <div className="table-foot">
            <span>Showing {from} to {to} of {number(pg.total)}</span>
            {pg.pages > 1 && <Pagination page={pg.page} pages={pg.pages} onChange={setPage} />}
          </div>
        )}
      </Card>

      <Modal open={inviteOpen} onClose={() => setInviteOpen(false)} title="Invite a team member">
        {meta && <InviteAdminForm meta={meta} onDone={onInvited} onCancel={() => setInviteOpen(false)} />}
      </Modal>

      <ConfirmDialog
        open={!!cancelTarget}
        title="Cancel invite"
        message={cancelTarget ? `${cancelTarget.name} has not set up their account yet. Cancelling removes the pending account and the invite link stops working.` : ''}
        confirmLabel="Cancel invite"
        danger
        loading={busy}
        onConfirm={confirmCancel}
        onClose={() => setCancelTarget(null)}
      />
    </>
  );
}