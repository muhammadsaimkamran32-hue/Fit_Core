import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Pencil } from 'lucide-react';
import { usePageMeta } from '../../context/LayoutContext';
import useFetch from '../../hooks/useFetch';
import useDebounce from '../../hooks/useDebounce';
import useMediaQuery from '../../hooks/useMediaQuery';
import { useAdminAuth } from '../../hooks/useAuth';
import { useToast } from '../../context/ToastContext';
import { getSummary, listFoods, listCategories, createFood } from '../../services/adminNutritionService';
import SectionTabs from '../../components/admin/SectionTabs';
import { NUTRITION_TABS } from '../../components/admin/nutritionTabs';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import Select from '../../components/ui/Select';
import Badge from '../../components/ui/Badge';
import FormField from '../../components/ui/FormField';
import DataTable from '../../components/ui/DataTable';
import Pagination from '../../components/ui/Pagination';
import EmptyState from '../../components/ui/EmptyState';
import ErrorState from '../../components/ui/ErrorState';
import Skeleton from '../../components/ui/Skeleton';
import { FOOD_UNITS } from '../../utils/constants';
import { number } from '../../utils/format';

const blank = { name: '', category: '', servingAmount: '100', servingUnit: 'g', kcal: '', protein: '', carbs: '', fat: '' };

export default function FoodItems() {
  usePageMeta('Nutrition Management', '', [{ label: 'Nutrition' }]);
  const toast = useToast();
  const { can } = useAdminAuth();
  const mobile = useMediaQuery('(max-width: 767px)');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [page, setPage] = useState(1);
  const [form, setForm] = useState(blank);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const debounced = useDebounce(search, 400);
  const sum = useFetch(getSummary, []);
  const cats = useFetch(listCategories, []);
  const { data, loading, error, reload } = useFetch(() => listFoods({ search: debounced, category, page, limit: 9 }), [debounced, category, page]);
  const items = data?.items || [];
  const pg = data?.pagination;
  const categories = cats.data?.items || [];
  const canEdit = can('nutrition', 'edit');
  const s = sum.data;
  const cards = [
    { label: 'Food Items', value: s?.foods.total }, { label: 'Food Categories', value: s?.categories.total },
    { label: 'Most Logged Category', value: s?.categories.mostLogged }, { label: 'Disabled Items', value: s?.foods.disabled, tone: s?.foods.disabled ? 'down' : '' },
  ];

  const set = (k) => (e) => { setForm({ ...form, [k]: e.target.value }); setErrors({ ...errors, [k]: '' }); };
  const save = async (e) => {
    e.preventDefault();
    const er = {};
    if (form.name.trim().length < 2) er.name = 'Enter a food name';
    if (!form.category) er.category = 'Choose a category';
    ['kcal', 'protein', 'carbs', 'fat'].forEach((k) => { if (form[k] === '' || Number(form[k]) < 0) er[k] = 'Required'; });
    setErrors(er);
    if (Object.keys(er).length) return;
    setBusy(true);
    try { await createFood(form); toast.success('Food item added'); setForm(blank); reload(); sum.reload(); cats.reload(); }
    catch (err) { setErrors(err.errors || {}); toast.error(err.message); } finally { setBusy(false); }
  };

  const status = (x) => <Badge variant={x.active ? 'success' : 'neutral'}>{x.active ? 'Enabled' : 'Disabled'}</Badge>;
  const columns = [
    { key: 'name', header: 'FOOD', render: (x) => <b className="strong">{x.name}</b> },
    { key: 'categoryName', header: 'CATEGORY' }, { key: 'serving', header: 'SERVING' },
    { key: 'kcal', header: 'KCAL', render: (x) => <b className="strong">{x.kcal}</b> },
    { key: 'protein', header: 'PROTEIN', render: (x) => `${x.protein} g` }, { key: 'carbs', header: 'CARBS', render: (x) => `${x.carbs} g` },
    { key: 'active', header: 'STATUS', render: status },
    { key: 'a', header: '', render: (x) => canEdit ? <Link className="btn-icon" to={`/admin/nutrition/foods/${x.id}/edit`} aria-label={`Edit ${x.name}`}><Pencil size={15} /></Link> : null },
  ];
  const from = pg && pg.total ? (pg.page - 1) * pg.limit + 1 : 0;

  return (
    <>
      <SectionTabs tabs={NUTRITION_TABS} cards={cards} loading={sum.loading && !s} right={
        <div className="filters-bar">
          <Input placeholder="Search food items" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} aria-label="Search food items" />
          <Select value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }} aria-label="Category filter">
            <option value="">All categories</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </div>
      } />
      <div className="split">
        <Card>
          {error && !data ? <ErrorState message={error} onRetry={reload} /> : mobile ? (
            <div className="stack" style={{ gap: 10 }}>
              {loading && !data ? [1, 2, 3].map((i) => <Skeleton key={i} height={64} />) : items.map((x) => (
                <div className="row-card" key={x.id}>
                  <div className="grow"><b style={{ display: 'block' }}>{x.name}</b><span className="dim" style={{ fontSize: 12 }}>{x.categoryName} · {x.serving} · {x.kcal} kcal · P {x.protein}g</span></div>
                  {status(x)}{canEdit && <Link className="btn-icon" to={`/admin/nutrition/foods/${x.id}/edit`} aria-label="Edit"><Pencil size={15} /></Link>}
                </div>
              ))}
            </div>
          ) : <DataTable columns={columns} rows={items} loading={loading && !data} skeletonRows={9} />}
          {!loading && data && !items.length && <EmptyState title="No food items found" text="Add one using the form, or try a different search." />}
          {pg && <div className="table-foot"><span>Showing {from} to {Math.min(pg.page * pg.limit, pg.total)} of {number(pg.total)}</span>{pg.pages > 1 && <Pagination page={pg.page} pages={pg.pages} onChange={setPage} />}</div>}
        </Card>

        <div className="stack">
          {canEdit && (
            <Card title="Add Food Item">
              <form className="stack" onSubmit={save} noValidate style={{ gap: 12 }}>
                <FormField label="Food name" htmlFor="f-name" error={errors.name}><Input id="f-name" placeholder="e.g. Grilled chicken breast" value={form.name} onChange={set('name')} invalid={errors.name} /></FormField>
                <FormField label="Category" htmlFor="f-cat" error={errors.category}><Select id="f-cat" value={form.category} onChange={set('category')} invalid={errors.category}><option value="">Select</option>{categories.filter((c) => c.active).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></FormField>
                <div className="form-grid">
                  <FormField label="Serving size" htmlFor="f-amt" error={errors.servingAmount}><Input id="f-amt" type="number" step="any" value={form.servingAmount} onChange={set('servingAmount')} invalid={errors.servingAmount} /></FormField>
                  <FormField label="Unit" htmlFor="f-unit"><Select id="f-unit" value={form.servingUnit} onChange={set('servingUnit')}>{FOOD_UNITS.map((u) => <option key={u}>{u}</option>)}</Select></FormField>
                  <FormField label="Kcal" htmlFor="f-kcal" error={errors.kcal}><Input id="f-kcal" type="number" step="any" placeholder="165" value={form.kcal} onChange={set('kcal')} invalid={errors.kcal} /></FormField>
                  <FormField label="Protein g" htmlFor="f-p" error={errors.protein}><Input id="f-p" type="number" step="any" placeholder="31" value={form.protein} onChange={set('protein')} invalid={errors.protein} /></FormField>
                  <FormField label="Carbs g" htmlFor="f-c" error={errors.carbs}><Input id="f-c" type="number" step="any" placeholder="0" value={form.carbs} onChange={set('carbs')} invalid={errors.carbs} /></FormField>
                  <FormField label="Fat g" htmlFor="f-f" error={errors.fat}><Input id="f-f" type="number" step="any" placeholder="4" value={form.fat} onChange={set('fat')} invalid={errors.fat} /></FormField>
                </div>
                <Button type="submit" loading={busy} block>Save Food Item</Button>
              </form>
            </Card>
          )}
          <Card title="Food Categories">
            {cats.loading && !cats.data ? <Skeleton height={120} /> : categories.slice(0, 6).map((c) => <div className="kv" key={c.id}><span style={{ color: 'var(--text)' }}>{c.name}</span><span className="dim">{number(c.items)} items</span></div>)}
          </Card>
        </div>
      </div>
    </>
  );
}