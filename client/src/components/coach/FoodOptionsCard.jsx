import { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, ArrowLeft, Database, Globe, Loader2, PencilLine, RefreshCw } from 'lucide-react';
import { logFood, searchFoods } from '../../services/foodService';
import { undoSave } from '../../services/coachService';
import { CountUp, itemV, listV, MacroBar, Macros, MealSeg, rid, SavedBanner, Skeleton, Stepper } from './CardKit';

const r1 = (n) => Math.round((Number(n) || 0) * 10) / 10;
const MEAL_NAME = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snack: 'Snack' };

// Live calculation (server save par dobara calculate karta hai)
function calc(opt, qty, grams) {
  const k = opt.source === 'online' ? (grams * qty) / 100 : qty;
  const f = (v) => (v === null || v === undefined ? null : r1(v * k));
  return { kcal: f(opt.per.kcal), protein: f(opt.per.protein), carbs: f(opt.per.carbs), fat: f(opt.per.fat) };
}

function OptionRow({ o, onPick }) {
  return (
    <motion.button type="button" variants={itemV} whileHover={{ y: -2 }} whileTap={{ scale: 0.985 }} className="fc-opt" onClick={() => onPick(o)}>
      <span className="fc-opt-main">
        <b>{o.name}</b>
        <small className="fc-sub">{[o.brand, o.category, o.valueType].filter(Boolean).join(' · ')}</small>
      </span>
      <span className="fc-opt-kcal"><b>{Math.round(o.per.kcal)}</b><small>kcal / {o.basis.label}</small></span>
      <span className="fc-opt-foot">
        {o.match === 'related' && <em className="fc-tag warn">Similar</em>}
        <span className="ck-pcf sm"><span className="p"><i />{o.per.protein === null ? '—' : r1(o.per.protein)}</span><span className="c"><i />{o.per.carbs === null ? '—' : r1(o.per.carbs)}</span><span className="f"><i />{o.per.fat === null ? '—' : r1(o.per.fat)}</span></span>
      </span>
      <MacroBar p={o.per.protein} c={o.per.carbs} f={o.per.fat} />
    </motion.button>
  );
}

function Section({ icon: Icon, title, count, children }) {
  return (
    <div className="fc-sec">
      <div className="fc-sec-h"><Icon size={13} /> {title}{count ? <em className="ck-count">{count}</em> : null}</div>
      {children}
    </div>
  );
}

const Step = ({ k, children }) => (
  <motion.div key={k} className="fc-card" initial={{ opacity: 0, x: 18 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -18 }} transition={{ duration: 0.2, ease: 'easeOut' }}>{children}</motion.div>
);

const blankCustom = (name) => ({ name, serving: '1 serving', kcal: '', protein: '', carbs: '', fat: '', notes: '' });

export default function FoodOptionsCard({ card, messageId, onChanged, notify }) {
  const d = card.data || {};
  const [saved, setSaved] = useState(card.saved || null);
  const [online, setOnline] = useState(d.online || { status: 'empty', items: [] });
  const [loadingOnline, setLoadingOnline] = useState(false);
  const [step, setStep] = useState('list'); // list | portion | custom
  const [sel, setSel] = useState(null);
  const [meal, setMeal] = useState(d.meal || 'lunch');
  const [qty, setQty] = useState('1');
  const [grams, setGrams] = useState('100');
  const [cust, setCust] = useState(blankCustom(d.query || ''));
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const reqId = useRef(rid()); // retry par wahi id => duplicate save nahi

  const retryOnline = async () => {
    setLoadingOnline(true);
    try { const r = await searchFoods(d.query, 'online'); setOnline(r.online); } catch (e) { setOnline({ status: 'unavailable', message: e.message, items: [] }); }
    setLoadingOnline(false);
  };

  const pick = (o) => {
    setSel(o); setErr(''); setQty('1');
    setGrams(String(o.source === 'online' ? o.defaultServing?.amount || 100 : 0));
    setStep('portion');
  };
  const back = () => { setStep('list'); setSel(null); setErr(''); };

  const q = Number(qty);
  const g = Number(grams);
  const custOpt = { source: 'custom', per: { kcal: Number(cust.kcal), protein: Number(cust.protein) || 0, carbs: Number(cust.carbs) || 0, fat: Number(cust.fat) || 0 } };
  const opt = step === 'custom' ? custOpt : sel;
  const preview = opt && q > 0 && (opt.source !== 'online' || g > 0) && Number.isFinite(opt.per.kcal) ? calc(opt, q, g) : null;

  const confirm = async () => {
    setErr('');
    if (!(q >= 0.25 && q <= 20)) return setErr('Quantity must be between 0.25 and 20.');
    let body;
    if (step === 'custom') {
      if (!cust.name.trim()) return setErr('Food name is required.');
      if (!cust.serving.trim()) return setErr('Serving size is required.');
      if (cust.kcal === '' || !(Number(cust.kcal) >= 0)) return setErr('Enter calories (0 or more).');
      body = { source: 'custom', name: cust.name.trim(), servingSize: cust.serving.trim(), per: custOpt.per, notes: cust.notes };
    } else if (sel.source === 'database') {
      body = { source: 'database', foodId: sel.foodId };
    } else {
      if (!(g >= 1 && g <= 2000)) return setErr('Serving size must be between 1 and 2000.');
      body = { source: 'online', name: sel.name, sourceRef: sel.sourceRef, servingGrams: g, servingUnit: sel.basis.unit, per: sel.per };
    }
    setBusy(true);
    try {
      const out = await logFood({ ...body, requestId: reqId.current, meal, date: d.date, quantity: q, messageId, cardId: card.id });
      setSaved({ label: out.label, ids: out.ids, kind: out.kind });
      onChanged?.();
      notify?.(out.label);
    } catch (e) { setErr(e.message || 'Could not save. Please try again.'); }
    setBusy(false);
  };

  const undo = async () => {
    setBusy(true);
    try {
      await undoSave({ kind: saved.kind, ids: saved.ids, messageId, cardId: card.id });
      setSaved(null); setStep('list'); setSel(null); reqId.current = rid();
      onChanged?.();
      notify?.('Undone');
    } catch (e) { setErr(e.message || 'Could not undo.'); }
    setBusy(false);
  };

  if (saved) return <SavedBanner label={saved.label} onUndo={undo} busy={busy} err={err} />;

  const db = d.database || { status: 'empty', items: [] };
  const isCustom = step === 'custom';

  return (
    <AnimatePresence mode="wait" initial={false}>
      {step === 'list' ? (
        <Step key="list" k="list">
          <div className="fc-title">Add “{d.query}”</div>
          <small className="fc-sub">Pick where the nutrition values come from. Nothing is saved until you confirm.</small>

          <Section icon={Database} title="FitTrack Database" count={db.status === 'ok' ? db.items.length : 0}>
            {db.status === 'ok' ? (
              <motion.div className="fc-opts" variants={listV} initial="hidden" animate="show">{db.items.slice(0, 4).map((o) => <OptionRow key={o.sourceRef} o={o} onPick={pick} />)}</motion.div>
            ) : db.status === 'error' ? <div className="fc-empty err">{db.message || 'Could not search the database.'}</div>
              : <div className="fc-empty">Not found in the FitTrack database.</div>}
          </Section>

          <Section icon={Globe} title="Online (USDA FoodData Central)" count={!loadingOnline && online.status === 'ok' ? online.items.length : 0}>
            {loadingOnline ? <Skeleton rows={2} />
              : online.status === 'ok' ? (
                <motion.div className="fc-opts" variants={listV} initial="hidden" animate="show">{online.items.slice(0, 4).map((o) => <OptionRow key={o.sourceRef} o={o} onPick={pick} />)}</motion.div>
              ) : online.status === 'empty' ? <div className="fc-empty">No online results. Try the custom option.</div>
                : (
                  <div className="fc-empty err">
                    <span>{online.message || 'Online search is unavailable right now.'}</span>
                    {!['not_configured', 'bad_key'].includes(online.status) && <button type="button" className="fc-link" onClick={retryOnline}><RefreshCw size={12} /> Retry</button>}
                  </div>
                )}
          </Section>

          <button type="button" className="fc-custom" onClick={() => { setStep('custom'); setErr(''); setQty('1'); }}><PencilLine size={14} /> Enter nutrition manually</button>
        </Step>
      ) : (
        <Step key={step} k={step}>
          <button type="button" className="fc-back" onClick={back}><ArrowLeft size={14} /> All options</button>
          {isCustom ? (
            <>
              <div className="fc-title">Custom food</div>
              <div className="fc-grid">
                <label className="fc-f span2"><span>Food name</span><input value={cust.name} maxLength={80} onChange={(e) => setCust({ ...cust, name: e.target.value })} /></label>
                <label className="fc-f span2"><span>Serving size</span><input value={cust.serving} maxLength={40} placeholder="e.g. 1 burger, 1 bowl" onChange={(e) => setCust({ ...cust, serving: e.target.value })} /></label>
                {[['kcal', 'Calories'], ['protein', 'Protein (g)'], ['carbs', 'Carbs (g)'], ['fat', 'Fat (g)']].map(([k, l]) => (
                  <label key={k} className="fc-f"><span>{l}</span><input inputMode="decimal" value={cust[k]} onChange={(e) => setCust({ ...cust, [k]: e.target.value })} /></label>
                ))}
                <label className="fc-f span2"><span>Notes (optional)</span><input value={cust.notes} maxLength={200} onChange={(e) => setCust({ ...cust, notes: e.target.value })} /></label>
              </div>
              <small className="fc-sub">Values are for ONE serving. Saved as a custom entry.</small>
            </>
          ) : (
            <>
              <div className="fc-title">{sel.name}</div>
              <small className="fc-sub">{[sel.sourceLabel, sel.brand, sel.valueType].filter(Boolean).join(' · ')}</small>
              {sel.match === 'related' && <small className="fc-note">Similar item, not an exact match. Check the numbers before adding.</small>}
              <div className="ck-base"><small className="fc-sub">Per {sel.basis.label}</small><Macros n={sel.per} /></div>
            </>
          )}

          {!isCustom && sel.source === 'online' && (
            <div className="ck-chipsrow">
              {[50, 100, 150, 200, 250].map((x) => <button key={x} type="button" className={Number(grams) === x ? 'on' : ''} onClick={() => setGrams(String(x))}>{x} {sel.basis.unit}</button>)}
            </div>
          )}
          <div className="fc-grid">
            {!isCustom && sel.source === 'online' && <Stepper label={`Serving (${sel.basis.unit})`} value={grams} onChange={setGrams} step={10} min={1} max={2000} />}
            <Stepper label="Quantity" value={qty} onChange={setQty} step={0.5} min={0.25} max={20} />
          </div>
          <MealSeg id={card.id} value={meal} onChange={setMeal} />

          <div className="ck-total">
            <small className="fc-sub">You will add</small>
            {preview ? <><Macros n={preview} big /><MacroBar p={preview.protein} c={preview.carbs} f={preview.fat} /></> : <small className="fc-sub">Enter valid numbers to see the total.</small>}
            {!isCustom && sel.source === 'online' && (sel.per.protein === null || sel.per.carbs === null || sel.per.fat === null) && <small className="fc-note">Some values are not available from the source (shown as —).</small>}
          </div>
          <AnimatePresence>{err && <motion.div className="fc-err" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}><AlertCircle size={14} /> {err}</motion.div>}</AnimatePresence>
          <button type="button" className="fc-confirm" disabled={busy || !preview} onClick={confirm}>
            {busy ? <Loader2 size={15} className="spin" /> : null}
            <span>Add to {MEAL_NAME[meal]}{preview ? <> · <CountUp value={preview.kcal} /> kcal</> : null}</span>
          </button>
        </Step>
      )}
    </AnimatePresence>
  );
}