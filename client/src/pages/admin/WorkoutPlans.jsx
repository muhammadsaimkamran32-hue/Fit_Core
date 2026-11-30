import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Pencil, Plus } from 'lucide-react';
import { usePageMeta } from '../../context/LayoutContext';
import useFetch from '../../hooks/useFetch';
import useDebounce from '../../hooks/useDebounce';
import useMediaQuery from '../../hooks/useMediaQuery';
import { useAdminAuth } from '../../hooks/useAuth';
import { getSummary, listPlans, listCategories } from '../../services/adminWorkoutsService';
import WorkoutTabs from '../../components/admin/WorkoutTabs';
import Card from '../../components/ui/Card';
import Input from '../../components/ui/Input';
import Select from '../../components/ui/Select';
import Badge from '../../components/ui/Badge';
import DataTable from '../../components/ui/DataTable';
import Pagination from '../../components/ui/Pagination';
import EmptyState from '../../components/ui/EmptyState';
import ErrorState from '../../components/ui/ErrorState';
import Skeleton from '../../components/ui/Skeleton';
import { number } from '../../utils/format';

export default function WorkoutPlans() {
  usePageMeta('Workout Management', '', [{ label: 'Workouts' }, { label: 'Plans' }]);
  const { can } = useAdminAuth();
  const mobile = useMediaQuery('(max-width: 767px)');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const debounced = useDebounce(search, 400);
  const sum = useFetch(getSummary, []);
  const cats = useFetch(listCategories, []);
  const { data, loading, error, reload } = useFetch(() => listPlans({ search: debounced, category, status, page, limit: 8 }), [debounced, category, status, page]);
  const items = data?.items || [];
  const pg = data?.pagination;
  const s = sum.data?.plans;
  const canEdit = can('workouts', 'edit');
  const cards = [{ label: 'Workout Plans', value: s?.total }, { label: 'Enabled', value: s?.enabled }, { label: 'Disabled', value: s?.disabled }, { label: 'Most Used', value: s?.mostUsed }];
  const badge = (p) => <Badge variant={p.active ? 'success' : 'neutral'}>{p.active ? 'Enabled' : 'Disabled'}</Badge>;
  const f = (setter) => (e) => { setter(e.target.value); setPage(1); };
  const columns = [
    { key: 'name', header: 'PLAN', render: (p) => <b className="strong">{p.name}</b> },
    { key: 'categoryName', header: 'CATEGORY' }, { key: 'level', header: 'LEVEL' },
    { key: 'exercisesCount', header: 'EXERCISES' }, { key: 'usersCount', header: 'USERS', render: (p) => number(p.usersCount) },
    { key: 'active', header: 'STATUS', render: badge },
    { key: 'a', header: '', render: (p) => canEdit ? <Link className="btn-icon" to={`/admin/workouts/plans/${p.id}/edit`} aria-label={`Edit ${p.name}`}><Pencil size={15} /></Link> : null },
  ];
  const from = pg && pg.total ? (pg.page - 1) * pg.limit + 1 : 0;

  return (
    <>
      <WorkoutTabs cards={cards} loading={sum.loading && !sum.data} right={canEdit && <Link className="btn btn-primary" to="/admin/workouts/plans/new"><Plus size={17} />New Plan</Link>} />
      <div className="filters-bar">
        <div className="grow-input"><Input placeholder="Search plans" value={search} onChange={f(setSearch)} aria-label="Search plans" /></div>
        <Select value={category} onChange={f(setCategory)} aria-label="Category filter"><option value="">All categories</option>{(cats.data?.items || []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
        <Select value={status} onChange={f(setStatus)} aria-label="Status filter"><option value="">All statuses</option><option value="enabled">Enabled</option><option value="disabled">Disabled</option></Select>
      </div>
      <Card>
        {error && !data ? <ErrorState message={error} onRetry={reload} /> : mobile ? (
          <div className="stack" style={{ gap: 10 }}>
            {loading && !data ? [1, 2, 3].map((i) => <Skeleton key={i} height={64} />) : items.map((p) => (
              <div className="row-card" key={p.id}>
                <div className="grow"><b style={{ display: 'block' }}>{p.name}</b><span className="dim" style={{ fontSize: 12 }}>{p.categoryName} · {p.level} · {p.exercisesCount} exercises</span></div>
                {badge(p)}{canEdit && <Link className="btn-icon" to={`/admin/workouts/plans/${p.id}/edit`} aria-label="Edit"><Pencil size={15} /></Link>}
              </div>
            ))}
          </div>
        ) : <DataTable columns={columns} rows={items} loading={loading && !data} skeletonRows={8} />}
        {!loading && data && !items.length && <EmptyState title="No plans found" text="Create a plan or change the filters." />}
        {pg && <div className="table-foot"><span>Showing {from} to {Math.min(pg.page * pg.limit, pg.total)} of {number(pg.total)}</span>{pg.pages > 1 && <Pagination page={pg.page} pages={pg.pages} onChange={setPage} />}</div>}
      </Card>
    </>
  );
}