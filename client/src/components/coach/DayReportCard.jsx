import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis } from 'recharts';
import { motion, useReducedMotion } from 'framer-motion';
import { CalendarDays, Droplet, Dumbbell, Flame, Utensils } from 'lucide-react';
import useThemeColors from '../../hooks/useThemeColors';
import { CountUp, itemV, listV } from './CardKit';

const MEAL_LABEL = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snack: 'Snack' };
const time = (iso) => new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const pct = (v, t) => (t > 0 ? Math.min(100, Math.round((v / t) * 100)) : 0);

function Macro({ label, value, target, color, delay, rm }) {
  return (
    <div className="cd-macro">
      <div className="row between"><span>{label}</span><b>{Math.round(value)} / {target} g</b></div>
      <div className="cd-bar"><motion.i initial={rm ? false : { width: 0 }} animate={{ width: `${pct(value, target)}%` }} transition={{ duration: 0.8, delay, ease: 'easeOut' }} style={{ background: color }} /></div>
    </div>
  );
}

// Calories ka ring: target ke mukable kitna khaya (target se upar jaye to amber)
function Ring({ value, target, rm }) {
  const r = 34;
  const C = 2 * Math.PI * r;
  const p = target > 0 ? Math.min(1, value / target) : 0;
  const over = target > 0 && value > target;
  return (
    <div className="ck-ring" role="img" aria-label={`${Math.round(value)} of ${target} calories`}>
      <svg viewBox="0 0 80 80">
        <circle cx="40" cy="40" r={r} className="ck-ring-bg" />
        <motion.circle cx="40" cy="40" r={r} className={`ck-ring-fg${over ? ' over' : ''}`} strokeDasharray={C} initial={rm ? false : { strokeDashoffset: C }} animate={{ strokeDashoffset: C * (1 - p) }} transition={{ duration: 1.1, ease: [0.2, 0.8, 0.2, 1] }} transform="rotate(-90 40 40)" />
      </svg>
      <div className="ck-ring-t"><b><CountUp value={value} ms={900} /></b><small>of {target} kcal</small></div>
    </div>
  );
}

// Chatbot ke andar kisi bhi din ka record: calories ring, meals chart, macros, workouts + exercises, water
export default function DayReportCard({ report }) {
  const c = useThemeColors();
  const rm = useReducedMotion();
  const { nutrition: n, workouts: w, water, progress } = report;
  const meals = n.byMeal.map((m) => ({ name: MEAL_LABEL[m.meal], kcal: m.kcal }));
  const over = n.totals.kcal > n.targets.calories;

  return (
    <motion.div className="cd-card" initial={rm ? false : { opacity: 0, y: 18, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 26 }}>
      <div className="cd-head">
        <CalendarDays size={16} />
        <b>{report.label}</b>
        {report.isToday && <span className="cd-tag">Today</span>}
      </div>

      {report.empty ? (
        <p className="muted cd-empty">Nothing logged on this day yet.</p>
      ) : (
        <>
          <div className="cd-top">
            <Ring value={n.totals.kcal} target={n.targets.calories} rm={rm} />
            <div className="cd-side">
              <div><Dumbbell size={14} /><span><b><CountUp value={w.burned} /></b> kcal burned</span><small>{w.totalMin} min trained</small></div>
              <div><Droplet size={14} /><span><b><CountUp value={water.glasses} /></b> / {water.target} glasses</span><small>water</small></div>
              <div><Flame size={14} /><span><b>{w.count}</b> workout{w.count === 1 ? '' : 's'} done</span><small>{n.entries.length} food entr{n.entries.length === 1 ? 'y' : 'ies'}</small></div>
            </div>
          </div>

          {n.totals.kcal > 0 && (
            <>
              <div className="cd-sub">Calories by meal</div>
              <div style={{ height: 118 }}>
                <ResponsiveContainer>
                  <BarChart data={meals} margin={{ top: 6, right: 4, left: 4, bottom: 0 }}>
                    <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fill: c.muted, fontSize: 11 }} />
                    <Tooltip cursor={{ fill: 'rgba(255,255,255,.04)' }} contentStyle={{ background: '#061418', border: `1px solid ${c.border}`, borderRadius: 10, fontSize: 12 }} formatter={(v) => [`${v} kcal`, 'Calories']} />
                    <Bar dataKey="kcal" radius={[7, 7, 0, 0]} isAnimationActive={!rm} animationDuration={900}>
                      {meals.map((m, i) => <Cell key={i} fill={over ? c.amber : c.primary} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <Macro label="Protein" value={n.totals.protein} target={n.targets.protein} color={c.primary} delay={0.2} rm={rm} />
              <Macro label="Carbs" value={n.totals.carbs} target={n.targets.carbs} color={c.accent} delay={0.35} rm={rm} />
              <Macro label="Fat" value={n.totals.fat} target={n.targets.fat} color={c.amber} delay={0.5} rm={rm} />
            </>
          )}

          {n.entries.length > 0 && (
            <>
              <div className="cd-sub"><Utensils size={13} /> Food log</div>
              <motion.ul className="cd-list" variants={listV} initial="hidden" animate="show">
                {n.entries.map((e) => (
                  <motion.li key={e.id} variants={itemV}>
                    <span className="grow"><b>{e.name}</b><small>{MEAL_LABEL[e.meal]} · {time(e.at)}{e.servingLabel ? ` · ${e.servingLabel}` : ''}</small></span>
                    <span>{Math.round(e.kcal)} kcal</span>
                  </motion.li>
                ))}
              </motion.ul>
            </>
          )}

          {w.items.length > 0 && (
            <>
              <div className="cd-sub"><Dumbbell size={13} /> Workouts and exercises</div>
              <motion.ul className="cd-list" variants={listV} initial="hidden" animate="show">
                {w.items.map((x) => (
                  <motion.li key={x.id} variants={itemV}>
                    <span className="grow">
                      <b>{x.name}{x.status === 'planned' ? ' (planned)' : ''}</b>
                      <small>{[x.category, `${x.durationMin} min`, x.calories ? `${x.calories} kcal` : ''].filter(Boolean).join(' · ')}</small>
                      {x.notes && <small className="cd-notes">{x.notes}</small>}
                    </span>
                  </motion.li>
                ))}
              </motion.ul>
            </>
          )}

          {progress.length > 0 && (
            <div className="cd-chips">
              {progress.map((p, i) => <span key={i} className="tag">{p.label}: {p.value} {p.unit}</span>)}
            </div>
          )}
        </>
      )}
    </motion.div>
  );
}