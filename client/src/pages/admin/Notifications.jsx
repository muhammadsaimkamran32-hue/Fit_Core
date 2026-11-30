import { useEffect, useState } from 'react';
import { Megaphone, Send } from 'lucide-react';
import { usePageMeta } from '../../context/LayoutContext';
import useFetch from '../../hooks/useFetch';
import useMediaQuery from '../../hooks/useMediaQuery';
import { useAdminAuth } from '../../hooks/useAuth';
import { useToast } from '../../context/ToastContext';
import { getSummary, getAudience, listAnnouncements, sendAnnouncement } from '../../services/adminNotificationService';
import StatCard from '../../components/ui/StatCard';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import FormField from '../../components/ui/FormField';
import Input from '../../components/ui/Input';
import Textarea from '../../components/ui/Textarea';
import Select from '../../components/ui/Select';
import Badge from '../../components/ui/Badge';
import DataTable from '../../components/ui/DataTable';
import Pagination from '../../components/ui/Pagination';
import EmptyState from '../../components/ui/EmptyState';
import ErrorState from '../../components/ui/ErrorState';
import Skeleton from '../../components/ui/Skeleton';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import { formatShort, number } from '../../utils/format';

const AUDIENCES = [['all', 'All active users'], ['inactive', 'Inactive for 7+ days'], ['new', 'New users (last 7 days)'], ['no_workout', 'No workout logged yet']];
const LINKS = [['', 'No link'], ['/dashboard', 'Dashboard'], ['/workouts', 'Workouts'], ['/nutrition', 'Nutrition'], ['/progress', 'Progress'], ['/analytics', 'Analytics'], ['/reminders', 'Reminders']];
const blank = { title: '', body: '', audience: 'all', priority: 'normal', link: '' };

export default function AdminNotifications() {
  usePageMeta('Notifications', '', [{ label: 'Notifications' }]);
  const toast = useToast();
  const { can } = useAdminAuth();
  const mobile = useMediaQuery('(max-width: 767px)');
  const canEdit = can('notifications', 'edit');
  const [f, setF] = useState(blank);
  const [errors, setErrors] = useState({});
  const [count, setCount] = useState(null);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [page, setPage] = useState(1);
  const sum = useFetch(getSummary, []);
  const { data, loading, error, reload } = useFetch(() => listAnnouncements({ page, limit: 8 }), [page]);
  const items = data?.items || [];
  const pg = data?.pagination;
  const s = sum.data;

  // Audience badalne par kitne users tak pahunchega, live
  useEffect(() => { setCount(null); getAudience(f.audience).then((d) => setCount(d.count)).catch(() => setCount(0)); }, [f.audience]);
  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); setErrors({ ...errors, [k]: '' }); };

  const validate = () => {
    const er = {};
    if (f.title.trim().length < 2) er.title = 'Enter a title';
    if (f.body.trim().length < 2) er.body = 'Enter a message';
    setErrors(er);
    return !Object.keys(er).length;
  };
  const send = async () => {
    setBusy(true);
    try { const d = await sendAnnouncement(f); toast.success(`Sent to ${d.recipients} user${d.recipients === 1 ? '' : 's'}`); setF(blank); setConfirm(false); setPage(1); reload(); sum.reload(); }
    catch (err) { setErrors(err.errors || {}); toast.error(err.message); setConfirm(false); } finally { setBusy(false); }
  };

  const columns = [
    { key: 'title', header: 'ANNOUNCEMENT', render: (a) => <span><b className="strong">{a.title}</b>{a.priority === 'high' && <Badge variant="warning" style={{ marginLeft: 8 }}>Important</Badge>}<small className="dim" style={{ display: 'block' }}>{a.audienceLabel}</small></span> },
    { key: 'recipients', header: 'SENT TO', render: (a) => number(a.recipients) },
    { key: 'readRate', header: 'READ', render: (a) => <span><b>{a.readRate}%</b><div className="progress" style={{ width: 70, marginTop: 4 }}><i style={{ width: `${a.readRate}%` }} /></div></span> },
    { key: 'sentBy', header: 'SENT BY' },
    { key: 'createdAt', header: 'DATE', render: (a) => formatShort(a.createdAt) },
  ];
  const from = pg && pg.total ? (pg.page - 1) * pg.limit + 1 : 0;

  return (
    <>
      <div className="grid grid-4">
        <StatCard loading={sum.loading && !s} label="Announcements (30d)" value={s?.announcements} />
        <StatCard loading={sum.loading && !s} label="Users Reached (30d)" value={s ? number(s.reached) : ''} />
        <StatCard loading={sum.loading && !s} label="Average Read Rate" value={s ? (s.readRate === null ? '-' : `${s.readRate}%`) : ''} />
        <StatCard loading={sum.loading && !s} label="Online Right Now" value={s?.online} sub="Get it instantly, with sound" />
      </div>

      <div className="split">
        <Card title="Announcement History">
          {error && !data ? <ErrorState message={error} onRetry={reload} /> : !loading && data && !items.length ? <EmptyState icon={Megaphone} title="No announcements yet" text="Compose one on the right. Users see it in Account & System, with a popup and sound if they are online." />
            : mobile ? (
              <div className="stack" style={{ gap: 10 }}>
                {loading && !data ? [1, 2, 3].map((i) => <Skeleton key={i} height={64} />) : items.map((a) => (
                  <div className="row-card" key={a.id}><div className="grow"><b>{a.title}</b><div className="dim" style={{ fontSize: 12 }}>{a.audienceLabel} · {number(a.recipients)} sent · {a.readRate}% read</div></div><small className="dim">{formatShort(a.createdAt)}</small></div>
                ))}
              </div>
            ) : <DataTable columns={columns} rows={items} loading={loading && !data} skeletonRows={6} />}
          {pg && pg.total > 0 && <div className="table-foot"><span>Showing {from} to {Math.min(pg.page * pg.limit, pg.total)} of {pg.total}</span>{pg.pages > 1 && <Pagination page={pg.page} pages={pg.pages} onChange={setPage} />}</div>}
        </Card>

        <Card title="New Announcement">
          <form className="stack" onSubmit={(e) => { e.preventDefault(); if (validate()) setConfirm(true); }} noValidate style={{ gap: 12 }}>
            <FormField label="Title" htmlFor="an-title" error={errors.title}><Input id="an-title" maxLength={80} placeholder="e.g. New workout plans are live" value={f.title} onChange={set('title')} invalid={errors.title} disabled={!canEdit} /></FormField>
            <FormField label="Message" htmlFor="an-body" error={errors.body} hint={`${f.body.length}/300`}><Textarea id="an-body" rows={4} maxLength={300} placeholder="What do you want users to know?" value={f.body} onChange={set('body')} invalid={errors.body} disabled={!canEdit} /></FormField>
            <FormField label="Audience" htmlFor="an-aud" error={errors.audience} hint={count === null ? 'Counting users...' : `This will reach ${number(count)} user${count === 1 ? '' : 's'}`}>
              <Select id="an-aud" value={f.audience} onChange={set('audience')} disabled={!canEdit}>{AUDIENCES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select>
            </FormField>
            <div className="form-grid">
              <FormField label="Priority" htmlFor="an-pri"><Select id="an-pri" value={f.priority} onChange={set('priority')} disabled={!canEdit}><option value="normal">Normal</option><option value="high">Important</option></Select></FormField>
              <FormField label="Opens page" htmlFor="an-link"><Select id="an-link" value={f.link} onChange={set('link')} disabled={!canEdit}>{LINKS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select></FormField>
            </div>
            <Button type="submit" icon={Send} block disabled={!canEdit || !count}>Send announcement</Button>
            {!canEdit && <p className="dim" style={{ fontSize: 12 }}>You have view-only access to this module.</p>}
          </form>
        </Card>
      </div>

      <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} onConfirm={send} loading={busy} title="Send announcement?" message={`"${f.title}" will be sent to ${number(count || 0)} user${count === 1 ? '' : 's'} now. This cannot be undone.`} confirmLabel="Send now" />
    </>
  );
}