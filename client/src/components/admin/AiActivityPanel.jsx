import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Apple, Beef, Dumbbell, Flame, RefreshCw, Repeat, Search, Timer, Trophy, Zap } from 'lucide-react';
import '../../styles/aiactivity.css';
import useFetch from '../../hooks/useFetch';
import { getAiActivity } from '../../services/adminAiActivityService';
import Avatar from '../ui/Avatar';
import ErrorState from '../ui/ErrorState';
import EmptyState from '../ui/EmptyState';
import UserHoverCard from './UserHoverCard';
import { formatDateTime, number, timeAgo } from '../../utils/format';

const fade = (i = 0) => ({ initial: { opacity: 0, y: 16 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.4, delay: Math.min(i * 0.06, 0.5), ease: 'easeOut' } });
const MEAL_LABEL = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snack: 'Snack' };
const dayShort = (k) => new Date(`${k}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

// number ko 0 se target tak chalata hai
function Count({ value }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    const t0 = performance.now();
    let raf;
    const tick = (t) => { const p = Math.min((t - t0) / 800, 1); setV(Math.round(value * (1 - (1 - p) ** 3))); if (p < 1) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <>{number(v)}</>;
}

function Spark({ values }) {
  const max = Math.max(1, ...values);
  const pts = values.map((v, i) => `${(i / Math.max(1, values.length - 1)) * 100},${28 - (v / max) * 24}`).join(' ');
  return (
    <svg className="aia-spark" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden>
      <polyline points={`0,30 ${pts} 100,30`} className="fill" />
      <motion.polyline points={pts} className="line" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.1 }} />
    </svg>
  );
}

function Stat({ i, icon: Icon, tone, label, value, unit, week, weekLabel, spark, hint }) {
  const share = value ? Math.min(100, Math.round((week / value) * 100)) : 0;
  return (
    <motion.div className={`aia-stat ${tone}`} {...fade(i)} whileHover={{ y: -4 }}>
      <div className="aia-stat-top">
        <span className="aia-ico"><Icon size={18} /></span>
        <span className={`aia-chip ${week ? 'up' : ''}`}>{week ? `+${number(week)} ${weekLabel}` : 'No activity this week'}</span>
      </div>
      <div className="aia-val"><Count value={value || 0} />{unit && <small>{unit}</small>}</div>
      <div className="aia-lab">{label}</div>
      {spark ? <Spark values={spark} /> : <div className="aia-share"><i style={{ width: `${share}%` }} /></div>}
      <div className="aia-hint">{hint}</div>
    </motion.div>
  );
}

const Skeleton = () => <div className="aia-skel">{Array.from({ length: 6 }, (_, i) => <div key={i} className="skeleton" style={{ height: 160, borderRadius: 18 }} />)}</div>;

export default function AiActivityPanel() {
  const { data, loading, error, reload } = useFetch(getAiActivity, []);
  const [filter, setFilter] = useState('all');
  const [q, setQ] = useState('');
  const [updated, setUpdated] = useState(null);
  useEffect(() => { const id = setInterval(reload, 30000); return () => clearInterval(id); }, [reload]);
  useEffect(() => { if (data) setUpdated(new Date()); }, [data]);

  const feed = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (data?.recent || []).filter((r) => (filter === 'all' || r.type === filter) && (!s || `${r.user.name} ${r.user.username} ${r.title}`.toLowerCase().includes(s)));
  }, [data, filter, q]);

  if (error && !data) return <ErrorState message={error} onRetry={reload} />;
  if (!data) return <Skeleton />;

  const w = data.workouts, m = data.meals;
  const daily = data.daily || [];
  const empty = !w.total && !m.total;
  const maxDay = Math.max(1, ...daily.map((d) => Math.max(d.workouts, d.meals)));
  const maxEx = Math.max(1, ...w.byExercise.map((e) => e.count));

  // Top users: workouts aur meals dono milakar
  const board = Object.values([...w.byUser.map((u) => ({ ...u, w: u.count, r: u.reps })), ...m.byUser.map((u) => ({ ...u, mealCount: u.count }))].reduce((a, u) => {
    const x = (a[u.userId] ||= { userId: u.userId, name: u.name, username: u.username, avatarUrl: u.avatarUrl, w: 0, r: 0, meals: 0 });
    x.w += u.w || 0; x.r += u.r || 0; x.meals += u.mealCount || 0;
    return a;
  }, {})).sort((a, b) => (b.w + b.meals) - (a.w + a.meals)).slice(0, 6);
  const maxB = Math.max(1, ...board.map((b) => b.w + b.meals));

  return (
    <div className="aia">
      <motion.div className="aia-hero" {...fade(0)}>
        <div>
          <h2><Zap size={20} /> AI Activity</h2>
          <p>Workouts and meals your users saved after confirming an AI scan. Unconfirmed scans are never counted.</p>
        </div>
        <div className="aia-live">
          <span className="aia-dot" /> Live · refreshes every 30s
          {updated && <small>Updated {updated.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', second: '2-digit' })}</small>}
          <button className="btn btn-secondary btn-sm" onClick={reload} disabled={loading}><RefreshCw size={14} className={loading ? 'spin' : ''} />Refresh</button>
        </div>
      </motion.div>

      <div className="aia-stats">
        <Stat i={0} tone="t-red" icon={Dumbbell} label="AI workouts saved" value={w.total} week={w.last7.count} weekLabel="this week" spark={daily.map((d) => d.workouts)} hint="Last 14 days" />
        <Stat i={1} tone="t-amber" icon={Repeat} label="Total reps counted" value={w.reps} week={w.last7.reps} weekLabel="this week" spark={daily.map((d) => d.reps)} hint="Counted by pose detection" />
        <Stat i={2} tone="t-blue" icon={Timer} label="Workout time" value={w.minutes} unit="min" week={w.last7.minutes} weekLabel="min this week" hint="Share of total done this week" />
        <Stat i={3} tone="t-green" icon={Apple} label="AI meals saved" value={m.total} week={m.last7.count} weekLabel="this week" spark={daily.map((d) => d.meals)} hint="Last 14 days" />
        <Stat i={4} tone="t-orange" icon={Flame} label="Calories logged" value={m.kcal} unit="kcal" week={m.last7.kcal} weekLabel="kcal this week" hint="Share of total logged this week" />
        <Stat i={5} tone="t-purple" icon={Beef} label="Protein logged" value={m.protein} unit="g" week={m.last7.protein} weekLabel="g this week" hint="Share of total logged this week" />
      </div>

      {empty ? (
        <div className="card"><EmptyState title="No confirmed AI entries yet" text="When a user scans a meal or a workout and taps Confirm & Save, it shows up here." /></div>
      ) : (
        <>
          <div className="aia-grid">
            <motion.div className="card aia-card" {...fade(2)}>
              <div className="aia-ct"><h3>Daily activity</h3><span className="aia-legend"><i className="w" />Workouts<i className="m" />Meals</span></div>
              <div className="aia-bars">
                {daily.map((d, k) => (
                  <div key={d.date} className="aia-bar-col" title={`${dayShort(d.date)}: ${d.workouts} workouts, ${d.meals} meals`}>
                    <div className="aia-bar-pair">
                      <motion.i className="w" initial={{ height: 0 }} animate={{ height: `${(d.workouts / maxDay) * 100}%` }} transition={{ duration: 0.6, delay: k * 0.03 }} />
                      <motion.i className="m" initial={{ height: 0 }} animate={{ height: `${(d.meals / maxDay) * 100}%` }} transition={{ duration: 0.6, delay: k * 0.03 + 0.05 }} />
                    </div>
                    <small>{dayShort(d.date).replace(' ', '\u00a0')}</small>
                  </div>
                ))}
              </div>
            </motion.div>

            <motion.div className="card aia-card" {...fade(3)}>
              <div className="aia-ct"><h3><Trophy size={16} /> Most active users</h3></div>
              <ul className="aia-board">
                {board.map((b, k) => (
                  <li key={b.userId}>
                    <span className="aia-rank">{k + 1}</span>
                    <UserHoverCard user={{ id: b.userId, name: b.name, username: b.username, avatarUrl: b.avatarUrl, totals: { workouts: b.w, reps: b.r, meals: b.meals } }}>
                      <Avatar name={b.name} src={b.avatarUrl} size={34} />
                    </UserHoverCard>
                    <div className="aia-board-body">
                      <b>{b.name}</b>
                      <span className="aia-track"><motion.i initial={{ width: 0 }} animate={{ width: `${((b.w + b.meals) / maxB) * 100}%` }} transition={{ duration: 0.7, delay: 0.2 + k * 0.06 }} /></span>
                      <small>{b.w} workouts · {number(b.r)} reps · {b.meals} meals</small>
                    </div>
                  </li>
                ))}
              </ul>
            </motion.div>
          </div>

          {w.byExercise.length > 0 && (
            <motion.div className="card aia-card" {...fade(4)}>
              <div className="aia-ct"><h3>Exercises people do</h3><small className="muted">sessions · reps</small></div>
              <ul className="aia-ex">
                {w.byExercise.slice(0, 8).map((e, k) => (
                  <li key={e.name}>
                    <span className="aia-ex-name">{e.name}</span>
                    <span className="aia-track"><motion.i initial={{ width: 0 }} animate={{ width: `${(e.count / maxEx) * 100}%` }} transition={{ duration: 0.7, delay: 0.15 + k * 0.05 }} /></span>
                    <span className="aia-ex-num"><b>{e.count}</b> · {number(e.reps)}</span>
                  </li>
                ))}
              </ul>
            </motion.div>
          )}

          <motion.div className="card aia-card" {...fade(5)}>
            <div className="aia-ct wrap">
              <h3>Recent activity <small className="muted">(who did what)</small></h3>
              <div className="aia-tools">
                <div className="aia-pills">
                  {[['all', 'All'], ['workout', 'Workouts'], ['meal', 'Meals']].map(([k, l]) => <button key={k} className={filter === k ? 'on' : ''} onClick={() => setFilter(k)}>{l}</button>)}
                </div>
                <label className="aia-search"><Search size={14} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search user or activity" aria-label="Search activity" /></label>
              </div>
            </div>
            {feed.length === 0 ? <EmptyState title="Nothing matches" text="Try another filter or search." /> : (
              <ul className="aia-feed">
                {feed.map((r, k) => (
                  <motion.li key={r.id} initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.3, delay: Math.min(k * 0.03, 0.4) }}>
                    <UserHoverCard user={r.user}>
                      <span className="aia-user"><Avatar name={r.user.name} src={r.user.avatarUrl} size={40} /><span><b>{r.user.name}</b>{r.user.username && <small>@{r.user.username}</small>}</span></span>
                    </UserHoverCard>
                    <span className={`aia-act ${r.type}`}>
                      <span className="aia-act-ico">{r.type === 'workout' ? <Dumbbell size={16} /> : <Apple size={16} />}</span>
                      <span><b>{r.title}</b><small>{r.type === 'workout' ? `Workout${r.category ? ` · ${r.category}` : ''}` : `Meal · ${MEAL_LABEL[r.meal] || r.meal}`}</small></span>
                    </span>
                    <span className="aia-tags">
                      {r.type === 'workout' ? (<>{r.reps > 0 && <em>{r.reps} reps</em>}<em>{r.durationMin} min</em>{r.calories > 0 && <em>{r.calories} kcal</em>}</>) : (<><em>{r.kcal} kcal</em><em>{r.protein} g protein</em></>)}
                    </span>
                    <span className="aia-when" title={formatDateTime(r.at)}>{timeAgo(r.at)}<small>{formatDateTime(r.at)}</small></span>
                  </motion.li>
                ))}
              </ul>
            )}
          </motion.div>
        </>
      )}
    </div>
  );
}