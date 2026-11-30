import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Pencil } from 'lucide-react';
import { usePageMeta } from '../../context/LayoutContext';
import useFetch from '../../hooks/useFetch';
import useDebounce from '../../hooks/useDebounce';
import useMediaQuery from '../../hooks/useMediaQuery';
import { useAdminAuth } from '../../hooks/useAuth';
import { useToast } from '../../context/ToastContext';
import { getSummary, listExercises, listCategories, createExercise, updateCategory } from '../../services/adminWorkoutsService';
import WorkoutTabs from '../../components/admin/WorkoutTabs';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import Select from '../../components/ui/Select';
import Badge from '../../components/ui/Badge';
import Toggle from '../../components/ui/Toggle';
import FormField from '../../components/ui/FormField';
import DataTable from '../../components/ui/DataTable';
import Pagination from '../../components/ui/Pagination';
import EmptyState from '../../components/ui/EmptyState';
import ErrorState from '../../components/ui/ErrorState';
import Skeleton from '../../components/ui/Skeleton';
import { MUSCLE_GROUPS } from '../../utils/constants';
import { number } from '../../utils/format';

const blank = { name: '', category: '', muscleGroup: 'Legs', equipment: '' };

export default function ExerciseCatalogue() {
  usePageMeta('Workout Management', '', [{ label: 'Workouts' }, { label: 'Catalogue' }]);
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
  const { data, loading, error, reload } = useFetch(() => listExercises({ search: debounced, category, page, limit: 9 }), [debounced, category, page]);
  const items = data?.items || [];
  const pg = data?.pagination;
  const categories = cats.data?.items || [];
  const s = sum.data;
  const canEdit = can('workouts', 'edit');

  const save = async (e) => {
    e.preventDefault();
    const er = {};
    if (form.name.trim().length < 2) er.name = 'Exercise name must be at least 2 characters';
    if (!form.category) er.category = 'Choose a category';
    setErrors(er);
    if (Object.keys(er).length) return;
    setBusy(true);
    try { await createExercise(form); toast.success('Exercise added'); setForm(blank); reload(); sum.reload(); cats.reload(); }
    catch (err) { setErrors(err.errors || {}); toast.error(err.message); } finally { setBusy(false); }
  };

  const toggleCat = async (c) => {
    try { await updateCategory(c.id, { active: !c.active }); cats.reload(); sum.reload(); } catch (err) { toast.error(err.message); }
  };

  const cards = [
    { label: 'Workout Plans', value: s?.plans.total }, { label: 'Exercises in Catalogue', value: s?.exercises.total },
    { label: 'Categories', value: s?.categories.total }, { label: 'Disabled Items', value: s?.disabledItems, tone: s?.disabledItems ? 'down' : '' },
  ];
  const status = (x) => <Badge variant={x.active ? 'success' : 'neutral'}>{x.active ? 'Enabled' : 'Disabled'}</Badge>;
  const columns = [
    { key: 'name', header: 'EXERCISE', render: (x) => <b className="strong">{x.name}</b> },
    { key: 'categoryName', header: 'CATEGORY' }, { key: 'muscleGroup', header: 'MUSCLE GROUP' }, { key: 'equipment', header: 'EQUIPMENT' },
    { key: 'active', header: 'STATUS', render: status },
    { key: 'a', header: 'ACTIONS', render: (x) => canEdit ? <Link className="btn-icon" to={`/admin/workouts/exercises/${x.id}/edit`} aria-label={`Edit ${x.name}`}><Pencil size={15} /></Link> : null },
  ];
  const from = pg && pg.total ? (pg.page - 1) * pg.limit + 1 : 0;

  return (
    <>
      <WorkoutTabs cards={cards} loading={sum.loading && !s} right={
        <div className="filters-bar">
          <Input placeholder="Search exercises" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} aria-label="Search exercises" />
          <Select value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }} aria-label="Category filter">
            <option value="">All categories</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </div>
      } />
      <div className="split">
        <Card>
          {error && !data ? <ErrorState message={error} onRetry={reload} /> : mobile ? (
            <div className="stack" style={{ gap: 10 }}>
              {loading && !data ? [1, 2, 3].map((i) => <Skeleton key={i} height={64} />) : items.map((x) => (
                <div className="row-card" key={x.id}>
                  <div className="grow"><b style={{ display: 'block' }}>{x.name}</b><span className="dim" style={{ fontSize: 12 }}>{x.categoryName} · {x.muscleGroup} · {x.equipment}</span></div>
                  {status(x)}{canEdit && <Link className="btn-icon" to={`/admin/workouts/exercises/${x.id}/edit`} aria-label="Edit"><Pencil size={15} /></Link>}
                </div>
              ))}
            </div>
          ) : <DataTable columns={columns} rows={items} loading={loading && !data} skeletonRows={9} />}
          {!loading && data && !items.length && <EmptyState title="No exercises found" text="Add one using the form, or try a different search." />}
          {pg && <div className="table-foot"><span>Showing {from} to {Math.min(pg.page * pg.limit, pg.total)} of {number(pg.total)}</span>{pg.pages > 1 && <Pagination page={pg.page} pages={pg.pages} onChange={setPage} />}</div>}
        </Card>

        <div className="stack">
          {canEdit && (
            <Card title="Add Exercise">
              <form className="stack" onSubmit={save} noValidate style={{ gap: 12 }}>
                <FormField label="Exercise name" htmlFor="x-name" error={errors.name}><Input id="x-name" placeholder="e.g. Romanian Deadlift" value={form.name} onChange={(e) => { setForm({ ...form, name: e.target.value }); setErrors({ ...errors, name: '' }); }} invalid={errors.name} /></FormField>
                <div className="form-grid">
                  <FormField label="Category" htmlFor="x-cat" error={errors.category}>
                    <Select id="x-cat" value={form.category} onChange={(e) => { setForm({ ...form, category: e.target.value }); setErrors({ ...errors, category: '' }); }} invalid={errors.category}>
                      <option value="">Select</option>{categories.filter((c) => c.active).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </Select>
                  </FormField>
                  <FormField label="Muscle group" htmlFor="x-mg"><Select id="x-mg" value={form.muscleGroup} onChange={(e) => setForm({ ...form, muscleGroup: e.target.value })}>{MUSCLE_GROUPS.map((m) => <option key={m}>{m}</option>)}</Select></FormField>
                </div>
                <FormField label="Equipment" htmlFor="x-eq" error={errors.equipment}><Input id="x-eq" placeholder="Barbell" value={form.equipment} onChange={(e) => setForm({ ...form, equipment: e.target.value })} /></FormField>
                <Button type="submit" loading={busy} block>Save Exercise</Button>
              </form>
            </Card>
          )}
          <Card title="Workout Categories">
            {cats.loading && !cats.data ? <Skeleton height={120} /> : categories.map((c) => (
              <div className="kv" key={c.id}><span style={{ color: 'var(--text)' }}>{c.name}</span>{canEdit ? <Toggle checked={c.active} onChange={() => toggleCat(c)} label={`${c.name} enabled`} /> : <span>{c.active ? 'On' : 'Off'}</span>}</div>
            ))}
          </Card>
        </div>
      </div>
    </>
  );
}