import { useState } from 'react';
import { Pencil, Plus } from 'lucide-react';
import { usePageMeta } from '../../context/LayoutContext';
import useFetch from '../../hooks/useFetch';
import { useAdminAuth } from '../../hooks/useAuth';
import { useToast } from '../../context/ToastContext';
import { getSummary, listCategories, createCategory, updateCategory } from '../../services/adminNutritionService';
import SectionTabs from '../../components/admin/SectionTabs';
import { NUTRITION_TABS } from '../../components/admin/nutritionTabs';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import FormField from '../../components/ui/FormField';
import Modal from '../../components/ui/Modal';
import Toggle from '../../components/ui/Toggle';
import DataTable from '../../components/ui/DataTable';
import ErrorState from '../../components/ui/ErrorState';
import { number } from '../../utils/format';

export default function FoodCategories() {
  usePageMeta('Nutrition Management', '', [{ label: 'Nutrition' }, { label: 'Categories' }]);
  const toast = useToast();
  const { can } = useAdminAuth();
  const sum = useFetch(getSummary, []);
  const { data, loading, error, reload } = useFetch(listCategories, []);
  const [modal, setModal] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const canEdit = can('nutrition', 'edit');
  const c = sum.data?.categories;
  const cards = [{ label: 'Categories', value: c?.total }, { label: 'Enabled', value: c?.enabled }, { label: 'Largest', value: c?.largest }, { label: 'Disabled', value: c?.disabled }];

  const submit = async () => {
    if (modal.name.trim().length < 2) return setErr('Category name must be at least 2 characters');
    setBusy(true); setErr('');
    try {
      if (modal.id) await updateCategory(modal.id, { name: modal.name }); else await createCategory({ name: modal.name });
      toast.success(modal.id ? 'Category updated' : 'Category created');
      setModal(null); reload(); sum.reload();
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  const toggle = async (x) => { try { await updateCategory(x.id, { active: !x.active }); reload(); sum.reload(); } catch (e) { toast.error(e.message); } };

  const columns = [
    { key: 'name', header: 'CATEGORY', render: (x) => <b className="strong">{x.name}</b> },
    { key: 'items', header: 'ITEMS', render: (x) => number(x.items) },
    { key: 'timesLogged', header: 'TIMES LOGGED', render: (x) => number(x.timesLogged) },
    { key: 'active', header: 'ACTIVE', render: (x) => <Toggle checked={x.active} disabled={!canEdit} onChange={() => toggle(x)} label={`${x.name} active`} /> },
    { key: 'a', header: '', render: (x) => canEdit ? <button className="btn-icon" aria-label={`Rename ${x.name}`} onClick={() => { setErr(''); setModal({ id: x.id, name: x.name }); }}><Pencil size={15} /></button> : null },
  ];

  return (
    <>
      <SectionTabs tabs={NUTRITION_TABS} cards={cards} loading={sum.loading && !sum.data} right={canEdit && <Button icon={Plus} onClick={() => { setErr(''); setModal({ name: '' }); }}>New Category</Button>} />
      <Card>
        {error && !data ? <ErrorState message={error} onRetry={reload} /> : <DataTable columns={columns} rows={data?.items || []} loading={loading && !data} skeletonRows={5} />}
        {data && <div className="table-foot"><span>{data.items.length} categories</span></div>}
      </Card>
      <Modal open={!!modal} onClose={() => setModal(null)} title={modal?.id ? 'Rename category' : 'New category'}>
        <div className="stack">
          <FormField label="Category name" error={err}><Input autoFocus placeholder="e.g. Seafood" value={modal?.name || ''} onChange={(e) => { setModal({ ...modal, name: e.target.value }); setErr(''); }} invalid={err} /></FormField>
          <div className="row" style={{ justifyContent: 'flex-end' }}><Button variant="ghost" onClick={() => setModal(null)}>Cancel</Button><Button loading={busy} onClick={submit}>Save</Button></div>
        </div>
      </Modal>
    </>
  );
}