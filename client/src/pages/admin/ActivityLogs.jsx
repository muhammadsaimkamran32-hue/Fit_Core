import { useState } from 'react';
import { usePageMeta } from '../../context/LayoutContext';
import useFetch from '../../hooks/useFetch';
import useDebounce from '../../hooks/useDebounce';
import { listLogs, getFilters, exportUrl } from '../../services/adminLogsService';
import Card from '../../components/ui/Card';
import Input from '../../components/ui/Input';
import Select from '../../components/ui/Select';
import Pagination from '../../components/ui/Pagination';
import ErrorState from '../../components/ui/ErrorState';
import AuditTable from '../../components/admin/AuditTable';
import { number } from '../../utils/format';

export default function ActivityLogs() {
  usePageMeta('Activity Logs', '', [{ label: 'Activity Logs' }]);
  const [search, setSearch] = useState('');
  const [action, setAction] = useState('');
  const [admin, setAdmin] = useState('');
  const [date, setDate] = useState('');
  const [page, setPage] = useState(1);
  const debounced = useDebounce(search, 400);
  const opts = useFetch(getFilters, []);
  const { data, loading, error, reload } = useFetch(
    () => listLogs({ search: debounced, action, admin, date, page, limit: 10 }),
    [debounced, action, admin, date, page]
  );
  const items = data?.items || [];
  const pg = data?.pagination;
  const f = (setter) => (e) => { setter(e.target.value); setPage(1); };
  const from = pg && pg.total ? (pg.page - 1) * pg.limit + 1 : 0;
  const to = pg ? Math.min(pg.page * pg.limit, pg.total) : 0;

  return (
    <>
      <div className="filters-bar">
        <div className="grow-input"><Input placeholder="Search by admin, user or action" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} aria-label="Search logs" /></div>
        <Select value={action} onChange={f(setAction)} aria-label="Action filter">
          <option value="">All actions</option>
          {(opts.data?.actions || []).map((a) => <option key={a.key} value={a.key}>{a.label}</option>)}
        </Select>
        <Select value={admin} onChange={f(setAdmin)} aria-label="Admin filter">
          <option value="">All admins</option>
          {(opts.data?.admins || []).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </Select>
        <Input type="date" value={date} onChange={f(setDate)} aria-label="Date filter" />
        <a className="btn btn-secondary" href={exportUrl({ search: debounced, action, admin, date })}>Export CSV</a>
      </div>
      <Card>
        {error && !data ? <ErrorState message={error} onRetry={reload} /> : <AuditTable rows={items} loading={loading && !data} />}
        {pg && (
          <div className="table-foot">
            <span>Showing {from} to {to} of {number(pg.total)} · Read-only, cannot be edited or deleted</span>
            {pg.pages > 1 && <Pagination page={pg.page} pages={pg.pages} onChange={setPage} />}
          </div>
        )}
      </Card>
    </>
  );
}