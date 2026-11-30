import { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, CalendarDays, Check, Droplet, Dumbbell, Lightbulb, Loader2 } from 'lucide-react';
import { logMeals } from '../../services/foodService';
import { undoSave } from '../../services/coachService';
import { CountUp, itemV, listV, MEALS, rid, SavedBanner } from './CardKit';

const pct = (v, t) => (t > 0 ? Math.min(100, Math.round((v / t) * 100)) : 0);

function Progress({ label, value, target, sub, tone = '' }) {
  return (
    <div className="ck-prog">
      <small>{label}</small>
      <b><CountUp value={value} /> <em>kcal</em></b>
      <div className="fc-bar"><motion.i className={tone} initial={{ width: 0 }} animate={{ width: `${pct(value, target)}%` }} transition={{ duration: 0.9, ease: [0.2, 0.8, 0.2, 1] }} /></div>
      <small>{sub}</small>
    </div>
  );
}

// Suggested meals ka review: select/edit karo, phir confirm
function MealReview({ card, messageId, date, items, onChanged, notify, cta }) {
  const [rows, setRows] = useState(() => items.map((x, i) => ({ ...x, key: i, on: true, kcal: String(x.kcal), protein: String(x.protein || 0), carbs: String(x.carbs || 0), fat: String(x.fat || 0) })));
  const [saved, setSaved] = useState(card.saved || null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const reqId = useRef(rid());
  const set = (k, patch) => setRows((r) => r.map((x) => (x.key === k ? { ...x, ...patch } : x)));
  const on = rows.filter((r) => r.on);
  const total = on.reduce((a, r) => a + (Number(r.kcal) || 0), 0);

  const confirm = async () => {
    setErr('');
    if (!on.length) return setErr('Select at least one item.');
    for (const r of on) {
      if (!r.name.trim()) return setErr('Every selected item needs a name.');
      if (r.kcal === '' || !(Number(r.kcal) >= 0)) return setErr(`Enter calories for "${r.name}".`);
    }
    setBusy(true);
    try {
      const out = await logMeals({
        requestId: reqId.current, date, messageId, cardId: card.id,
        items: on.map((r) => ({ meal: r.meal, name: r.name.trim(), serving: r.serving, kcal: Number(r.kcal), protein: Number(r.protein) || 0, carbs: Number(r.carbs) || 0, fat: Number(r.fat) || 0 })),
      });
      setSaved({ label: out.label, ids: out.ids, kind: out.kind });
      onChanged?.(); notify?.(out.label);
    } catch (e) { setErr(e.message || 'Could not save. Please try again.'); }
    setBusy(false);
  };

  const undo = async () => {
    setBusy(true);
    try {
      await undoSave({ kind: saved.kind, ids: saved.ids, messageId, cardId: card.id });
      setSaved(null); reqId.current = rid();
      onChanged?.(); notify?.('Undone');
    } catch (e) { setErr(e.message || 'Could not undo.'); }
    setBusy(false);
  };

  if (saved) return <SavedBanner label={saved.label} onUndo={undo} busy={busy} err={err} inner />;

  return (
    <>
      <motion.div className="fc-rev" variants={listV} initial="hidden" animate="show">
        {rows.map((r) => (
          <motion.div key={r.key} variants={itemV} className={`fc-rev-row${r.on ? ' on' : ''}`}>
            <button type="button" className="fc-check-btn" onClick={() => set(r.key, { on: !r.on })} aria-pressed={r.on} aria-label={`Select ${r.name}`}>
              <motion.span className="fc-check" animate={{ scale: r.on ? [1, 1.25, 1] : 1 }} transition={{ duration: 0.25 }}>{r.on && <Check size={12} strokeWidth={3} />}</motion.span>
            </button>
            <div className="fc-rev-main">
              <input className="fc-rev-name" value={r.name} maxLength={80} onChange={(e) => set(r.key, { name: e.target.value })} disabled={!r.on} aria-label="Food name" />
              <div className="fc-rev-sub">
                <select value={r.meal} onChange={(e) => set(r.key, { meal: e.target.value })} disabled={!r.on} aria-label="Meal">{MEALS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
                <small className="fc-sub">{r.serving}</small>
                <input className="fc-rev-kcal" inputMode="numeric" value={r.kcal} onChange={(e) => set(r.key, { kcal: e.target.value })} disabled={!r.on} aria-label="Calories" /><small className="fc-sub">kcal</small>
              </div>
            </div>
          </motion.div>
        ))}
      </motion.div>
      <div className="fc-sum"><span>{on.length} of {rows.length} selected</span><b><CountUp value={total} /> kcal</b></div>
      <AnimatePresence>{err && <motion.div className="fc-err" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}><AlertCircle size={14} /> {err}</motion.div>}</AnimatePresence>
      <button type="button" className="fc-confirm" disabled={busy || !on.length} onClick={confirm}>{busy ? <Loader2 size={15} className="spin" /> : null}<span>{cta}</span></button>
    </>
  );
}

export default function PlanCard(props) {
  const { card } = props;
  const d = card.data || {};

  if (card.type === 'meal_review') {
    return (
      <div className="fc-card">
        <div className="fc-title">{d.title || 'Review meals'}</div>
        <small className="fc-sub">Review, edit or untick items. Nothing is added until you confirm.</small>
        <MealReview {...props} date={d.date} items={d.items || []} cta="Confirm and add selected" />
      </div>
    );
  }

  const t = d.targets || {};
  return (
    <div className="fc-card">
      <div className="fc-title"><CalendarDays size={15} /> Plan for {d.label}</div>
      <small className="fc-note">Suggestion only. Calories are estimates and nothing is added automatically.</small>
      <div className="fc-plan-stats">
        <Progress label="Planned" value={d.planned?.kcal || 0} target={t.calories} sub={`target ${t.calories} kcal`} />
        <Progress label="Eaten so far" value={d.actual?.kcal || 0} target={t.calories} tone="alt" sub={`protein ${Math.round(d.actual?.protein || 0)} / ${t.protein} g`} />
      </div>
      {d.workout && (
        <div className="fc-block">
          <div className="fc-sec-h"><Dumbbell size={13} /> Workout idea</div>
          <b>{d.workout.name}</b>{d.workout.durationMin ? <small className="fc-sub"> · {d.workout.durationMin} min</small> : null}
          {d.workout.exercises?.length ? <small className="fc-sub block">{d.workout.exercises.map((x) => `${x.name}${x.sets && x.reps ? ` ${x.sets}x${x.reps}` : ''}`).join(' · ')}</small> : null}
        </div>
      )}
      <div className="fc-sec-h"><span className="fc-dot" /> Meals</div>
      <MealReview {...props} date={d.date} items={d.meals || []} cta="Add selected meals to my log" />
      {d.water ? <small className="fc-sub block"><Droplet size={12} /> Water goal: {d.water} glasses</small> : null}
      {d.tips?.length ? <div className="fc-block">{d.tips.map((x, i) => <small key={i} className="fc-sub block"><Lightbulb size={12} /> {x}</small>)}</div> : null}
    </div>
  );
}