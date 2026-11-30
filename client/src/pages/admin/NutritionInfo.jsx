import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Pencil, Plus } from 'lucide-react';
import { usePageMeta } from '../../context/LayoutContext';
import useFetch from '../../hooks/useFetch';
import useDebounce from '../../hooks/useDebounce';
import useMediaQuery from '../../hooks/useMediaQuery';
import { useAdminAuth } from '../../hooks/useAuth';
import { getSummary, listFoods } from '../../services/adminNutritionService';
import SectionTabs from '../../components/admin/SectionTabs';
import { NUTRITION_TABS } from '../../components/admin/nutritionTabs';
import Card from '../../components/ui/Card';
import Input from '../../components/ui/Input';
import Select from '../../components/ui/Select';
import Badge from '../../components/ui/Badge';
import DataTable from '../../components/ui/DataTable';
import Pagination from '../../components/ui/Pagination';
import EmptyState from '../../components/ui/EmptyState';
import ErrorState from '../../components/ui/ErrorState';
import Skeleton from '../../components/ui/Skeleton';
import { formatShort, number } from '../../utils/format';

const g = (v) => (v === null || v === undefined ? '-' : `${v} g`);

export default function NutritionInfo() {
  usePageMeta('Nutrition Management', '', [{ label: 'Nutrition' }, { label: 'Information' }]);
  const { can } = useAdminAuth();
  const mobile = useMediaQuery('(max-width: 767px)');
  const [search, setSearch] = useState('');
  const [check, setCheck] = useState('');
  const [page, setPage] = useState(1);
  const debounced = useDebounce(search, 400);
  const sum = useFetch(getSummary, []);
  const { data, loading, error, reload } = useFetch(() => listFoods({ search: debounced, check, page, limit: 9 }), [debounced, check, page]);
  const items = data?.items || [];
  const pg = data?.pagination;
  const canEdit = can('nutrition', 'edit');
  const i = sum.data?.info;
  const cards = [{ label: 'Items With Full Data', value: i?.fullData }, { label: 'Missing Fibre', value: i?.missingFibre }, { label: 'Needs Review', value: i?.needsReview, tone: i?.needsReview ? 'down' : '' }, { label: 'Last Update', value: i?.lastUpdate ? formatShort(i.lastUpdate) : '-' }];
  const badge = (x) => <Badge variant={x.dataCheck === 'verified' ? 'success' : 'warning'}>{x.dataCheck === 'verified' ? 'Verified' : 'Needs review'}</Badge>;
  const columns = [
    { key: 'name', header: 'FOOD', render: (x) => <b className="strong">{x.name}</b> }, { key: 'kcal', header: 'KCAL', render: (x) => <b className="strong">{x.kcal}</b> },
    { key: 'protein', header: 'PROTEIN', render: (x) => g(x.protein) }, { key: 'carbs', header: 'CARBS', render: (x) => g(x.carbs) },
    { key: 'fat', header: 'FAT', render: (x) => g(x.fat) }, { key: 'fibre', header: 'FIBRE', render: (x) => g(x.fibre) },
    { key: 'dataCheck', header: 'DATA CHECK', render: badge },
    { key: 'a', header: '', render: (x) => canEdit ? <Link className="btn-icon" to={`/admin/nutrition/foods/${x.id}/edit`} aria-label={`Edit ${x.name}`}><Pencil size={15} /></Link> : null },
  ];
  const from = pg && pg.total ? (pg.page - 1) * pg.limit + 1 : 0;

  return (
    <>
      <SectionTabs tabs={NUTRITION_TABS} cards={cards} loading={sum.loading && !sum.data} right={canEdit && <Link className="btn btn-primary" to="/admin/nutrition"><Plus size={17} />Add Food Item</Link>} />
      <div className="filters-bar">
        <div className="grow-input"><Input placeholder="Search food" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} aria-label="Search food" /></div>
        <Select value={check} onChange={(e) => { setCheck(e.target.value); setPage(1); }} aria-label="Data check filter">
          <option value="">All data</option><option value="verified">Verified</option><option value="needs-review">Needs review</option><option value="missing-fibre">Missing fibre</option>
        </Select>
      </div>
      <Card>
        {error && !data ? <ErrorState message={error} onRetry={reload} /> : mobile ? (
          <div className="stack" style={{ gap: 10 }}>
            {loading && !data ? [1, 2, 3].map((k) => <Skeleton key={k} height={64} />) : items.map((x) => (
              <div className="row-card" key={x.id}>
                <div className="grow"><b style={{ display: 'block' }}>{x.name}</b><span className="dim" style={{ fontSize: 12 }}>{x.kcal} kcal · P {g(x.protein)} · C {g(x.carbs)} · F {g(x.fat)} · Fibre {g(x.fibre)}</span></div>
                {badge(x)}
              </div>
            ))}
          </div>
        ) : <DataTable columns={columns} rows={items} loading={loading && !data} skeletonRows={9} />}
        {!loading && data && !items.length && <EmptyState title="No items match" text="Try a different filter." />}
        {pg && <div className="table-foot"><span>Per listed serving · Showing {from} to {Math.min(pg.page * pg.limit, pg.total)} of {number(pg.total)}</span>{pg.pages > 1 && <Pagination page={pg.page} pages={pg.pages} onChange={setPage} />}</div>}
      </Card>
    </>
  );
}