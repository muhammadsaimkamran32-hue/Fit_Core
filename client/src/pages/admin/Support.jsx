import { useEffect, useState } from 'react';
import { usePageMeta } from '../../context/LayoutContext';
import useFetch from '../../hooks/useFetch';
import useDebounce from '../../hooks/useDebounce';
import useMediaQuery from '../../hooks/useMediaQuery';
import { useAdminAuth } from '../../hooks/useAuth';
import { getSummary, listTickets, getTicket } from '../../services/adminSupportService';
import StatCard from '../../components/ui/StatCard';
import Card from '../../components/ui/Card';
import Input from '../../components/ui/Input';
import Select from '../../components/ui/Select';
import Badge from '../../components/ui/Badge';
import Pagination from '../../components/ui/Pagination';
import EmptyState from '../../components/ui/EmptyState';
import ErrorState from '../../components/ui/ErrorState';
import Skeleton from '../../components/ui/Skeleton';
import AdminTicketPanel from '../../components/admin/AdminTicketPanel';
import WebsiteMessages from '../../components/admin/WebsiteMessages';
import { ADMIN_STATUS_LABEL, CATEGORIES, PRIORITY, STATUS } from '../../utils/support';
import { timeAgo } from '../../utils/format';

export default function AdminSupport() {
  usePageMeta('Support', '', [{ label: 'Support' }]);
  const { can } = useAdminAuth();
  const canEdit = can('support', 'edit');
  const narrow = useMediaQuery('(max-width: 1199px)');
  const [tab, setTab] = useState('tickets');
  const [f, setF] = useState({ status: 'active', category: '', priority: '', assigned: '', needs: '', search: '' });
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState('');
  const [detail, setDetail] = useState({ loading: false, ticket: null, error: '' });
  const q = useDebounce(f.search, 400);
  const sum = useFetch(getSummary, []);
  const list = useFetch(() => listTickets({ ...f, search: q, page, limit: 10 }), [f.status, f.category, f.priority, f.assigned, f.needs, q, page]);
  const items = list.data?.items || [];
  const pg = list.data?.pagination;
  const s = sum.data;

  const loadDetail = (id) => {
    if (!id) return setDetail({ loading: false, ticket: null, error: '' });
    setDetail((d) => ({ ...d, loading: !d.ticket || d.ticket.id !== id, error: '' }));
    getTicket(id).then((r) => setDetail({ loading: false, ticket: r.ticket, error: '' })).catch((e) => setDetail({ loading: false, ticket: null, error: e.message }));
  };
  useEffect(() => { loadDetail(selected); }, [selected]);
  const changed = () => { loadDetail(selected); list.reload(); sum.reload(); };
  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); setPage(1); };

  const row = (t) => (
    <button key={t.id} className={`tk ${selected === t.id ? 'on' : ''}`} onClick={() => setSelected(t.id)}>
      <div className="row between" style={{ gap: 8 }}><b className="truncate">{t.subject}</b>{t.needsStaff && <Badge variant="danger">Needs reply</Badge>}</div>
      <small className="dim truncate" style={{ display: 'block', margin: '2px 0 6px' }}>{t.userName} · @{t.username} · {t.categoryLabel}</small>
      <div className="row between wrap" style={{ gap: 6 }}>
        <span className="row" style={{ gap: 6 }}><Badge variant={STATUS[t.status].variant}>{ADMIN_STATUS_LABEL[t.status]}</Badge><Badge variant={PRIORITY[t.priority].variant}>{PRIORITY[t.priority].label}</Badge><small className="dim">{t.code}</small></span>
        <small className="dim">{t.assignedTo ? `${t.assignedToMe ? 'You' : t.assignedTo} · ` : ''}{timeAgo(t.lastMessageAt)}</small>
      </div>
    </button>
  );

  const listCard = (
    <Card title="Tickets" action={<span className="muted">{pg ? `${pg.total} found` : ''}</span>}>
      <div className="stack" style={{ gap: 10, marginBottom: 12 }}>
        <Input placeholder="Search ticket, subject or user" value={f.search} onChange={set('search')} aria-label="Search tickets" />
        <div className="form-grid">
          <Select value={f.status} onChange={set('status')} aria-label="Status"><option value="active">Active</option><option value="all">All statuses</option>{Object.entries(ADMIN_STATUS_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select>
          <Select value={f.priority} onChange={set('priority')} aria-label="Priority"><option value="">Any priority</option><option value="high">High</option><option value="normal">Normal</option><option value="low">Low</option></Select>
          <Select value={f.category} onChange={set('category')} aria-label="Category"><option value="">All categories</option>{CATEGORIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select>
          <Select value={f.assigned} onChange={set('assigned')} aria-label="Assignment"><option value="">Anyone</option><option value="me">Assigned to me</option><option value="none">Unassigned</option></Select>
        </div>
        <label className="row" style={{ gap: 8, cursor: 'pointer' }}><input type="checkbox" checked={f.needs === 'staff'} onChange={(e) => { setF({ ...f, needs: e.target.checked ? 'staff' : '' }); setPage(1); }} /><span>Only tickets waiting for our reply</span></label>
      </div>
      {list.error && !list.data ? <ErrorState message={list.error} onRetry={list.reload} /> : list.loading && !list.data ? <div className="stack"><Skeleton height={70} /><Skeleton height={70} /><Skeleton height={70} /></div>
        : !items.length ? <EmptyState title="No tickets" text="Nothing matches these filters." /> : <div className="stack" style={{ gap: 8 }}>{items.map(row)}</div>}
      {pg && pg.pages > 1 && <div className="table-foot"><span>Page {pg.page} of {pg.pages}</span><Pagination page={pg.page} pages={pg.pages} onChange={setPage} /></div>}
    </Card>
  );
  const panel = detail.error ? <Card><ErrorState message={detail.error} onRetry={() => loadDetail(selected)} /></Card>
    : selected ? <AdminTicketPanel ticket={detail.ticket} loading={detail.loading} canEdit={canEdit} onChanged={changed} onBack={narrow ? () => setSelected('') : undefined} />
    : <Card><EmptyState title="Select a ticket" text="Pick a ticket on the left to read the conversation and reply." /></Card>;

  return (
    <>
      <div className="grid grid-4">
        <StatCard loading={sum.loading && !s} label="Awaiting Our Reply" value={s?.awaitingStaff} tone={s?.awaitingStaff ? 'down' : ''} sub="Customer replied last" />
        <StatCard loading={sum.loading && !s} label="In Progress" value={s?.inProgress} sub={s ? `${s.open} new · ${s.waiting} waiting on customer` : ''} />
        <StatCard loading={sum.loading && !s} label="Resolved (7d)" value={s?.resolved7} />
        <StatCard loading={sum.loading && !s} label="Avg First Response" value={s ? (s.avgFirstResponseHours === null ? '-' : `${s.avgFirstResponseHours} h`) : ''} sub="Last 30 days" />
      </div>

      <nav className="tabs" aria-label="Support sections">
        <button className={tab === 'tickets' ? 'on' : ''} onClick={() => setTab('tickets')}>Tickets</button>
        <button className={tab === 'messages' ? 'on' : ''} onClick={() => setTab('messages')}>Website messages{s?.websiteNew ? ` · ${s.websiteNew} new` : ''}</button>
      </nav>

      {tab === 'messages' ? <WebsiteMessages canEdit={canEdit} onChanged={sum.reload} />
        : narrow ? (selected ? panel : listCard)
        : <div className="split split-left" style={{ alignItems: 'start' }}>{listCard}{panel}</div>}
    </>
  );
}