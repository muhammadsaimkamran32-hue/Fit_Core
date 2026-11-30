import { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, Check, Dumbbell, Loader2 } from 'lucide-react';
import { saveWorkout, undoSave } from '../../services/coachService';
import { itemV, listV, rid, SavedBanner, Stepper } from './CardKit';

export default function WorkoutOptionsCard({ card, messageId, onChanged, notify }) {
  const d = card.data || {};
  const exercises = d.exercises || [];
  const cats = d.categories || [];
  const [saved, setSaved] = useState(card.saved || null);
  const [sel, setSel] = useState({}); // exerciseId -> { sets, reps, weightKg }
  const [name, setName] = useState(d.title || 'Workout');
  const [catId, setCatId] = useState(exercises[0]?.categoryId || cats[0]?.id || '');
  const [dur, setDur] = useState('30');
  const [kcal, setKcal] = useState('');
  const [date, setDate] = useState(d.date);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const reqId = useRef(rid());

  const chosen = exercises.filter((e) => sel[e.id]);
  const toggle = (e) => setSel((s) => {
    const n = { ...s };
    if (n[e.id]) delete n[e.id]; else n[e.id] = { sets: String(e.sets || 3), reps: String(e.reps || 10), weightKg: e.weightKg ? String(e.weightKg) : '' };
    return n;
  });
  const edit = (id, k, v) => setSel((s) => ({ ...s, [id]: { ...s[id], [k]: v } }));

  const confirm = async () => {
    setErr('');
    if (!chosen.length) return setErr('Select at least one exercise.');
    if (!name.trim()) return setErr('Workout name is required.');
    if (!catId) return setErr('Choose a workout type.');
    if (!(Number(dur) >= 1 && Number(dur) <= 600)) return setErr('Duration must be 1 to 600 minutes.');
    for (const e of chosen) {
      const s = sel[e.id];
      if (!(Number(s.sets) >= 1 && Number(s.sets) <= 20) || !(Number(s.reps) >= 1 && Number(s.reps) <= 100)) return setErr(`Check sets and reps for ${e.name}.`);
    }
    setBusy(true);
    try {
      const out = await saveWorkout({
        requestId: reqId.current, name: name.trim(), categoryId: catId, durationMin: Number(dur), calories: kcal === '' ? 0 : Number(kcal), date, messageId, cardId: card.id,
        exercises: chosen.map((e) => ({ exerciseId: e.id, sets: Number(sel[e.id].sets), reps: Number(sel[e.id].reps), weightKg: sel[e.id].weightKg === '' ? 0 : Number(sel[e.id].weightKg) })),
      });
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
      setSaved(null); reqId.current = rid();
      onChanged?.(); notify?.('Undone');
    } catch (e) { setErr(e.message || 'Could not undo.'); }
    setBusy(false);
  };

  if (saved) return <SavedBanner label={saved.label} onUndo={undo} busy={busy} err={err} />;

  return (
    <div className="fc-card">
      <div className="fc-title"><Dumbbell size={15} /> {d.title}</div>
      <small className="fc-sub">Tap the exercises you did or plan to do, then adjust sets, reps and weight. Nothing is saved until you confirm.</small>

      <motion.div className="fc-ex-list" variants={listV} initial="hidden" animate="show">
        {exercises.map((e) => {
          const on = Boolean(sel[e.id]);
          return (
            <motion.div key={e.id} variants={itemV} className={`fc-ex${on ? ' on' : ''}`}>
              <button type="button" className="fc-ex-head" onClick={() => toggle(e)} aria-pressed={on}>
                <motion.span className="fc-check" animate={{ scale: on ? [1, 1.25, 1] : 1 }} transition={{ duration: 0.25 }}>{on && <Check size={12} strokeWidth={3} />}</motion.span>
                <span className="grow"><b>{e.name}</b><small className="fc-sub">{[e.muscleGroup, e.equipment].filter(Boolean).join(' · ')}</small></span>
                {on && <em className="ck-count">{sel[e.id].sets}×{sel[e.id].reps}</em>}
              </button>
              <AnimatePresence initial={false}>
                {on && (
                  <motion.div className="fc-ex-edit" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2, ease: 'easeOut' }}>
                    <Stepper label="Sets" value={sel[e.id].sets} onChange={(v) => edit(e.id, 'sets', v)} min={1} max={20} />
                    <Stepper label="Reps" value={sel[e.id].reps} onChange={(v) => edit(e.id, 'reps', v)} min={1} max={100} />
                    <Stepper label="Kg" value={sel[e.id].weightKg} onChange={(v) => edit(e.id, 'weightKg', v)} step={2.5} min={0} max={1000} />
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          );
        })}
      </motion.div>

      <div className="fc-grid">
        <label className="fc-f span2"><span>Workout name</span><input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} /></label>
        <label className="fc-f"><span>Type</span>
          <select value={catId} onChange={(e) => setCatId(e.target.value)}>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        </label>
        <label className="fc-f"><span>Date</span><input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
        <label className="fc-f"><span>Duration (min)</span><input inputMode="numeric" value={dur} onChange={(e) => setDur(e.target.value)} /></label>
        <label className="fc-f"><span>Calories (optional)</span><input inputMode="numeric" value={kcal} onChange={(e) => setKcal(e.target.value)} /></label>
      </div>
      <AnimatePresence>{err && <motion.div className="fc-err" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}><AlertCircle size={14} /> {err}</motion.div>}</AnimatePresence>
      <button type="button" className="fc-confirm" disabled={busy || !chosen.length} onClick={confirm}>
        {busy ? <Loader2 size={15} className="spin" /> : null}
        <span>{chosen.length ? `Add ${chosen.length} exercise${chosen.length > 1 ? 's' : ''}` : 'Select exercises'}</span>
      </button>
    </div>
  );
}