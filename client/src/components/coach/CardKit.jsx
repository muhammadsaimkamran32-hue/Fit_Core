// Coach cards ke shared animated tukde: CountUp, MacroBar, Macros, Stepper, MealSeg, SavedBanner, Skeleton
import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Loader2, Undo2 } from 'lucide-react';
import '../../styles/coach-cards-premium.css';

export const rid = () => (window.crypto?.randomUUID ? window.crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);
export const MEALS = [['breakfast', 'Breakfast'], ['lunch', 'Lunch'], ['dinner', 'Dinner'], ['snack', 'Snack']];

// Framer variants: list ke items ek ek karke aate hain
export const listV = { hidden: {}, show: { transition: { staggerChildren: 0.06, delayChildren: 0.04 } } };
export const itemV = { hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0, transition: { duration: 0.26, ease: 'easeOut' } } };

// Number 0 se (ya pichli value se) nayi value tak ginta hai
export function CountUp({ value, decimals = 0, ms = 650 }) {
  const rm = useReducedMotion();
  const target = Number(value);
  const ok = value !== null && value !== undefined && Number.isFinite(target);
  const cur = useRef(rm && ok ? target : 0);
  const [v, setV] = useState(cur.current);

  useEffect(() => {
    if (!ok) return undefined;
    if (rm) { cur.current = target; setV(target); return undefined; }
    const from = cur.current;
    const t0 = performance.now();
    let raf;
    const tick = (t) => {
      const p = Math.min(1, (t - t0) / ms);
      cur.current = from + (target - from) * (1 - (1 - p) ** 3);
      setV(cur.current);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ok, ms, rm]);

  return <>{ok ? v.toFixed(decimals) : '—'}</>;
}

// Protein / carbs / fat ka calorie-share ek line mein
export function MacroBar({ p, c, f }) {
  const P = (Number(p) || 0) * 4;
  const C = (Number(c) || 0) * 4;
  const F = (Number(f) || 0) * 9;
  const t = P + C + F;
  if (!t) return null;
  return (
    <div className="ck-mbar" role="img" aria-label="Share of calories from protein, carbs and fat">
      {[['p', P], ['c', C], ['f', F]].map(([k, v]) => (
        <motion.i key={k} className={`m-${k}`} initial={{ width: 0 }} animate={{ width: `${(v / t) * 100}%` }} transition={{ duration: 0.6, ease: 'easeOut' }} />
      ))}
    </div>
  );
}

// kcal + P/C/F (n = { kcal, protein, carbs, fat }, null = data nahi)
export function Macros({ n, big = false }) {
  return (
    <div className={`ck-macros${big ? ' big' : ''}`}>
      <div className="ck-kcal"><b><CountUp value={n.kcal} /></b><small>kcal</small></div>
      <div className="ck-pcf">
        <span className="p"><i />Protein <b><CountUp value={n.protein} decimals={1} /></b> g</span>
        <span className="c"><i />Carbs <b><CountUp value={n.carbs} decimals={1} /></b> g</span>
        <span className="f"><i />Fat <b><CountUp value={n.fat} decimals={1} /></b> g</span>
      </div>
    </div>
  );
}

export function Stepper({ label, value, onChange, step = 1, min = 0, max = 9999, suffix = '' }) {
  const num = Number(value) || 0;
  const set = (n) => onChange(String(Math.round(Math.min(max, Math.max(min, n)) * 100) / 100));
  return (
    <div className="ck-step">
      <span>{label}</span>
      <div>
        <button type="button" onClick={() => set(num - step)} aria-label={`Decrease ${label}`}>−</button>
        <input inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} />
        {suffix && <em>{suffix}</em>}
        <button type="button" onClick={() => set(num + step)} aria-label={`Increase ${label}`}>+</button>
      </div>
    </div>
  );
}

// Breakfast / Lunch / Dinner / Snack ek segmented control (active pill slide karta hai)
export function MealSeg({ id, value, onChange }) {
  return (
    <div className="ck-seg" role="radiogroup" aria-label="Meal">
      {MEALS.map(([v, l]) => (
        <button key={v} type="button" role="radio" aria-checked={value === v} className={value === v ? 'on' : ''} onClick={() => onChange(v)}>
          {value === v && <motion.span layoutId={`seg-${id}`} className="ck-seg-pill" transition={{ type: 'spring', stiffness: 520, damping: 34 }} />}
          <span>{l}</span>
        </button>
      ))}
    </div>
  );
}

// Save hone par: tick khud draw hota hai
export function SavedBanner({ label, onUndo, busy, err, inner = false }) {
  return (
    <motion.div className={`ck-saved${inner ? ' inner' : ''}`} initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: 'spring', stiffness: 380, damping: 26 }}>
      <span className="ck-tick" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10" className="ck-c" /><path d="M7.2 12.6l3.2 3.2L16.9 9.2" className="ck-p" /></svg>
      </span>
      <span className="grow ck-saved-t">{label}</span>
      <button type="button" className="fc-link" disabled={busy} onClick={onUndo}>{busy ? <Loader2 size={13} className="spin" /> : <Undo2 size={13} />} Undo</button>
      {err && <small className="fc-err ck-saved-err">{err}</small>}
    </motion.div>
  );
}

export function Skeleton({ rows = 2 }) {
  return (
    <div className="ck-skel" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => <i key={i} style={{ '--i': i }} />)}
    </div>
  );
}