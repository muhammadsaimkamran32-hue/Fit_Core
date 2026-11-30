import { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import Modal from '../ui/Modal';
import Input from '../ui/Input';
import Select from '../ui/Select';
import Button from '../ui/Button';
import FormField from '../ui/FormField';
import LoadingState from '../ui/LoadingState';
import useDebounce from '../../hooks/useDebounce';
import { searchFoods, addEntry } from '../../services/nutritionService';
import { useToast } from '../../context/ToastContext';
import { MEALS } from '../../utils/constants';
import { defaultMeal, nowTime, toIso } from '../../utils/dates';

// Step 1: food chuno. Step 2: servings + meal + time, phir Add
export default function FoodSearchPicker({ open, onClose, day, onAdded }) {
  const toast = useToast();
  const [q, setQ] = useState('');
  const [state, setState] = useState({ items: [], loading: false });
  const [food, setFood] = useState(null);
  const [f, setF] = useState({ quantity: '1', meal: defaultMeal(), time: nowTime() });
  const [busy, setBusy] = useState(false);
  const dq = useDebounce(q, 300);

  useEffect(() => {
    if (!open) return;
    setState((s) => ({ ...s, loading: true }));
    searchFoods(dq).then((d) => setState({ items: d.items, loading: false })).catch(() => setState({ items: [], loading: false }));
  }, [open, dq]);
  useEffect(() => { if (open) { setFood(null); setF({ quantity: '1', meal: defaultMeal(), time: nowTime() }); } }, [open]);

  const qty = Number(f.quantity) || 0;
  const add = async () => {
    if (!(qty >= 0.25 && qty <= 20)) return toast.error('Servings must be 0.25 to 20');
    setBusy(true);
    try { await addEntry({ foodItem: food.id, quantity: qty, meal: f.meal, eatenAt: toIso(day, f.time) }); toast.success(`${food.name} added`); onAdded(); onClose(); }
    catch (err) { toast.error(err.message); } finally { setBusy(false); }
  };

  return (
    <Modal open={open} onClose={onClose} title={food ? 'Add food' : 'Search food database'}>
      {!food ? (
        <div className="stack">
          <Input autoFocus placeholder="Search e.g. chicken, rice, banana" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search foods" />
          <div className="stack" style={{ gap: 6, maxHeight: 320, overflowY: 'auto' }}>
            {state.loading ? <LoadingState /> : state.items.map((x) => (
              <button type="button" key={x.id} className="row-card" onClick={() => setFood(x)}>
                <span className="grow"><b style={{ display: 'block' }}>{x.name}</b><span className="dim" style={{ fontSize: 12 }}>{x.serving} · {x.categoryName}</span></span>
                <span style={{ textAlign: 'right' }}><b>{x.kcal}</b><small className="dim" style={{ display: 'block' }}>kcal</small></span>
              </button>
            ))}
            {!state.loading && !state.items.length && <div className="dim" style={{ textAlign: 'center', padding: 16 }}>No foods found. Use Quick Add for custom foods.</div>}
          </div>
        </div>
      ) : (
        <div className="stack">
          <button type="button" className="link-btn" onClick={() => setFood(null)} style={{ alignSelf: 'flex-start' }}><ArrowLeft size={13} /> Back to results</button>
          <div className="card" style={{ padding: 14 }}>
            <b>{food.name}</b><div className="dim" style={{ fontSize: 12 }}>per {food.serving}</div>
            <div className="row" style={{ gap: 18, marginTop: 8 }}>
              <span><b>{Math.round(food.kcal * qty)}</b> <small className="dim">kcal</small></span>
              <span><b>{Math.round(food.protein * qty * 10) / 10}</b> <small className="dim">P g</small></span>
              <span><b>{Math.round(food.carbs * qty * 10) / 10}</b> <small className="dim">C g</small></span>
              <span><b>{Math.round(food.fat * qty * 10) / 10}</b> <small className="dim">F g</small></span>
            </div>
          </div>
          <div className="form-grid">
            <FormField label={`Servings (1 = ${food.serving})`} htmlFor="s-qty"><Input id="s-qty" type="number" step="0.25" min="0.25" max="20" value={f.quantity} onChange={(e) => setF({ ...f, quantity: e.target.value })} /></FormField>
            <FormField label="Meal" htmlFor="s-meal"><Select id="s-meal" value={f.meal} onChange={(e) => setF({ ...f, meal: e.target.value })}>{MEALS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select></FormField>
            <FormField label="Time" htmlFor="s-time"><Input id="s-time" type="time" value={f.time} onChange={(e) => setF({ ...f, time: e.target.value })} /></FormField>
          </div>
          <div className="row" style={{ justifyContent: 'flex-end' }}><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={add}>Add to Log</Button></div>
        </div>
      )}
    </Modal>
  );
}