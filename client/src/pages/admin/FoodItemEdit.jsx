import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { usePageMeta } from '../../context/LayoutContext';
import { useToast } from '../../context/ToastContext';
import { getFood, updateFood, setFoodStatus, listCategories } from '../../services/adminNutritionService';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import FormField from '../../components/ui/FormField';
import Input from '../../components/ui/Input';
import Select from '../../components/ui/Select';
import Textarea from '../../components/ui/Textarea';
import Badge from '../../components/ui/Badge';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import LoadingState from '../../components/ui/LoadingState';
import ErrorState from '../../components/ui/ErrorState';
import { FOOD_UNITS } from '../../utils/constants';
import { formatShort, number } from '../../utils/format';

export default function FoodItemEdit() {
  const { id } = useParams();
  usePageMeta('Edit Food Item', '', [{ label: 'Nutrition', to: '/admin/nutrition' }, { label: 'Food Items', to: '/admin/nutrition' }, { label: 'Edit' }]);
  const nav = useNavigate();
  const toast = useToast();
  const [state, setState] = useState({ loading: true, error: '', food: null, stats: null });
  const [cats, setCats] = useState([]);
  const [f, setF] = useState(null);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);

  const load = () => {
    getFood(id).then((d) => {
      setState({ loading: false, error: '', food: d.food, stats: d.stats });
      const x = d.food;
      setF({ name: x.name, category: x.categoryId, servingAmount: x.servingAmount, servingUnit: x.servingUnit, kcal: x.kcal, protein: x.protein, carbs: x.carbs, fat: x.fat, fibre: x.fibre ?? '', notes: x.notes });
    }).catch((e) => setState({ loading: false, error: e.message, food: null, stats: null }));
  };
  useEffect(() => { load(); listCategories().then((d) => setCats(d.items)); }, [id]); // eslint-disable-line

  if (state.loading) return <LoadingState />;
  if (state.error) return <Card><ErrorState message={state.error} onRetry={load} /></Card>;
  const { food, stats } = state;
  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); setErrors({ ...errors, [k]: '' }); };

  const save = async (e) => {
    e.preventDefault();
    const er = {};
    if (f.name.trim().length < 2) er.name = 'Food name must be at least 2 characters';
    ['kcal', 'protein', 'carbs', 'fat', 'servingAmount'].forEach((k) => { if (f[k] === '' || Number(f[k]) < 0) er[k] = 'Required'; });
    setErrors(er);
    if (Object.keys(er).length) return;
    setBusy(true);
    try { await updateFood(id, f); toast.success('Food item updated'); nav('/admin/nutrition'); }
    catch (err) { setErrors(err.errors || {}); toast.error(err.message); } finally { setBusy(false); }
  };
  const toggle = async () => {
    setBusy(true);
    try { await setFoodStatus(id, !food.active); toast.success(food.active ? 'Food item disabled' : 'Food item enabled'); setConfirm(false); load(); } catch (err) { toast.error(err.message); } finally { setBusy(false); }
  };
  const field = (k, label, props = {}) => <FormField label={label} htmlFor={`fe-${k}`} error={errors[k]}><Input id={`fe-${k}`} value={f[k]} onChange={set(k)} invalid={errors[k]} {...props} /></FormField>;

  return (
    <div className="split">
      <Card title="Food Item" action={<span className="dim">ID {food.code}</span>}>
        <form className="stack" onSubmit={save} noValidate style={{ gap: 14 }}>
          <div className="form-grid">
            {field('name', 'Food name')}
            <FormField label="Category" htmlFor="fe-cat" error={errors.category}><Select id="fe-cat" value={f.category} onChange={set('category')}>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></FormField>
            {field('servingAmount', 'Serving size', { type: 'number', step: 'any' })}
            <FormField label="Unit" htmlFor="fe-unit"><Select id="fe-unit" value={f.servingUnit} onChange={set('servingUnit')}>{FOOD_UNITS.map((u) => <option key={u}>{u}</option>)}</Select></FormField>
            {field('kcal', 'Calories (kcal)', { type: 'number', step: 'any' })}
            {field('protein', 'Protein (g)', { type: 'number', step: 'any' })}
            {field('carbs', 'Carbs (g)', { type: 'number', step: 'any' })}
            {field('fat', 'Fat (g)', { type: 'number', step: 'any' })}
            {field('fibre', 'Fibre (g)', { type: 'number', step: 'any', placeholder: 'Optional' })}
          </div>
          <FormField label="Notes" htmlFor="fe-notes" error={errors.notes} hint={`${f.notes.length}/200`}><Textarea id="fe-notes" rows={3} maxLength={200} placeholder="Optional preparation or source note" value={f.notes} onChange={set('notes')} invalid={errors.notes} /></FormField>
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <Button type="button" variant="ghost" onClick={() => nav('/admin/nutrition')}>Cancel</Button>
            <Button type="submit" loading={busy}>Save Food Item</Button>
          </div>
        </form>
      </Card>
      <div className="stack">
        <Card title="Summary">
          <div className="kv"><span>Status</span><Badge variant={food.active ? 'success' : 'neutral'}>{food.active ? 'Enabled' : 'Disabled'}</Badge></div>
          <div className="kv"><span>Data check</span><Badge variant={food.dataCheck === 'verified' ? 'success' : 'warning'}>{food.dataCheck === 'verified' ? 'Verified' : 'Needs review'}</Badge></div>
          <div className="kv"><span>Times logged</span><span>{number(stats.timesLogged)}</span></div>
          <div className="kv"><span>Last edited</span><span>{food.lastEditedBy?.name ? `${formatShort(food.lastEditedBy.at)} by ${food.lastEditedBy.name}` : '-'}</span></div>
        </Card>
        <div className="notice"><span>Nutrition values are shown to users when they log this food. Check them before saving.</span></div>
        <Card>
          <h3 style={{ color: food.active ? 'var(--danger)' : 'var(--success)' }}>{food.active ? 'Disable Food Item' : 'Enable Food Item'}</h3>
          <p className="muted" style={{ margin: '8px 0 14px', lineHeight: 1.5 }}>{food.active ? 'Hides it from search. Existing meal logs are kept.' : 'Shows it in food search again.'}</p>
          <Button variant={food.active ? 'danger' : 'secondary'} block onClick={() => setConfirm(true)}>{food.active ? 'Disable Food Item' : 'Enable Food Item'}</Button>
        </Card>
      </div>
      <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} onConfirm={toggle} loading={busy} danger={food.active} title={food.active ? 'Disable food item?' : 'Enable food item?'} message={food.active ? 'Users will no longer find this food in search. Existing meal logs are kept.' : 'This food will be searchable again.'} confirmLabel={food.active ? 'Disable' : 'Enable'} />
    </div>
  );
}