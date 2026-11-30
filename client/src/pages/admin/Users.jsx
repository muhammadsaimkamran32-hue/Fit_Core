import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Eye, Users as UsersIcon } from 'lucide-react';
import { usePageMeta } from '../../context/LayoutContext';
import useFetch from '../../hooks/useFetch';
import useDebounce from '../../hooks/useDebounce';
import useMediaQuery from '../../hooks/useMediaQuery';
import { listUsers, exportUrl } from '../../services/adminUsersService';
import Card from '../../components/ui/Card';
import Input from '../../components/ui/Input';
import Select from '../../components/ui/Select';
import Avatar from '../../components/ui/Avatar';
import StatusBadge from '../../components/ui/StatusBadge';
import DataTable from '../../components/ui/DataTable';
import Pagination from '../../components/ui/Pagination';
import EmptyState from '../../components/ui/EmptyState';
import ErrorState from '../../components/ui/ErrorState';
import Drawer from '../../components/ui/Drawer';
import Skeleton from '../../components/ui/Skeleton';
import UserDetailPanel from '../../components/admin/UserDetailPanel';
import { formatDate, number } from '../../utils/format';

const LIMIT = 8;

export default function Users() {
  usePageMeta('User Management', '', [{ label: 'Users' }]);
  const [params] = useSearchParams();
  const [search, setSearch] = useState(params.get('search') || '');
  const [status, setStatus] = useState('');
  const [registered, setRegistered] = useState('');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState(null);
  const [sheet, setSheet] = useState(false);
  const narrow = useMediaQuery('(max-width: 1199px)'); // detail panel bottom sheet ban jata hai
  const mobile = useMediaQuery('(max-width: 767px)'); // table cards ban jati hai
  const debounced = useDebounce(search, 400);

  // Topbar search se aaye (?search=...) to filter mein daal do
  useEffect(() => { setSearch(params.get('search') || ''); setPage(1); }, [params]);

  const { data, loading, error, reload } = useFetch(
    () => listUsers({ search: debounced, status, registered, sort, page, limit: LIMIT }),
    [debounced, status, registered, sort, page]
  );
  const items = data?.items || [];
  const pg = data?.pagination;

  // Desktop par pehla user khud select (detail panel khali na rahe)
  useEffect(() => {
    if (!narrow && items.length && !items.some((u) => u.id === selectedId)) setSelectedId(items[0].id);
  }, [items, narrow]); // eslint-disable-line react-hooks/exhaustive-deps

  const filter = (setter) => (e) => { setter(e.target.value); setPage(1); };
  const select = (u) => { setSelectedId(u.id); if (narrow) setSheet(true); };
  const csv = exportUrl({ search: debounced, status, registered, sort });
  const from = pg ? (pg.total ? (pg.page - 1) * pg.limit + 1 : 0) : 0;
  const to = pg ? Math.min(pg.page * pg.limit, pg.total) : 0;

  const columns = [
    { key: 'name', header: 'NAME', render: (u) => <span className="row"><Avatar name={u.name} src={u.avatarUrl} size={30} className="muted-avatar" /><b className="strong">{u.name}</b></span> },
    { key: 'email', header: 'EMAIL' },
    { key: 'username', header: 'USERNAME', render: (u) => `@${u.username}` },
    { key: 'createdAt', header: 'REGISTERED', render: (u) => formatDate(u.createdAt) },
    { key: 'status', header: 'STATUS', render: (u) => <StatusBadge status={u.status} /> },
    { key: 'a', header: 'ACTIONS', render: (u) => <button className="btn-icon" aria-label={`View ${u.name}`} onClick={(e) => { e.stopPropagation(); select(u); }}><Eye size={16} /></button> },
  ];

  const panel = selectedId
    ? <UserDetailPanel key={selectedId} userId={selectedId} onUserUpdated={reload} />
    : <EmptyState icon={UsersIcon} title="Select a user" text="Pick a user from the list to see details." />;

  return (
    <>
      <div className="filters-bar">
        <div className="grow-input"><Input placeholder="Search name, email or username" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} aria-label="Search users" /></div>
        <Select value={status} onChange={filter(setStatus)} aria-label="Status filter">
          <option value="">All statuses</option><option value="active">Active</option><option value="pending">Pending</option><option value="suspended">Suspended</option><option value="deactivated">Deactivated</option>
        </Select>
        <Select value={registered} onChange={filter(setRegistered)} aria-label="Registration date">
          <option value="">Any registration date</option><option value="today">Today</option><option value="7d">Last 7 days</option><option value="30d">Last 30 days</option><option value="90d">Last 90 days</option><option value="year">This year</option>
        </Select>
        <Select value={sort} onChange={filter(setSort)} aria-label="Sort">
          <option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="name">Name A-Z</option>
        </Select>
        <span className="muted" style={{ whiteSpace: 'nowrap' }}>{pg ? `${number(pg.total)} users` : ''}</span>
        <a className="btn btn-secondary" href={csv}>Export CSV</a>
      </div>

      <div className="split">
        <Card>
          {error && !data ? <ErrorState message={error} onRetry={reload} /> : mobile ? (
            <div className="stack" style={{ gap: 10 }}>
              {loading && !data ? [1, 2, 3, 4].map((i) => <Skeleton key={i} height={64} />) : items.map((u) => (
                <button key={u.id} className={`row-card ${selectedId === u.id ? 'selected' : ''}`} onClick={() => select(u)}>
                  <Avatar name={u.name} src={u.avatarUrl} size={40} className="muted-avatar" />
                  <span className="grow"><b className="truncate" style={{ display: 'block' }}>{u.name}</b><span className="dim" style={{ fontSize: 12 }}>@{u.username} · {formatDate(u.createdAt)}</span></span>
                  <StatusBadge status={u.status} />
                </button>
              ))}
            </div>
          ) : (
            <DataTable columns={columns} rows={items} loading={loading && !data} onRowClick={select} selectedId={selectedId} skeletonRows={LIMIT} />
          )}
          {!loading && data && !items.length && <EmptyState icon={UsersIcon} title="No users found" text="Try a different search or filter." />}
          {pg && (
            <div className="table-foot">
              <span>Showing {from} to {to} of {number(pg.total)}</span>
              {pg.pages > 1 && <Pagination page={pg.page} pages={pg.pages} onChange={setPage} />}
            </div>
          )}
        </Card>
        {!narrow && <Card>{panel}</Card>}
      </div>
      {narrow && <Drawer open={sheet && !!selectedId} onClose={() => setSheet(false)} side="bottom">{panel}</Drawer>}
    </>
  );
}