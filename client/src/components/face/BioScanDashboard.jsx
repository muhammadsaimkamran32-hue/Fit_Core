// client/src/components/face/BioScanDashboard.jsx
// Verified user ka personalized fitness dashboard (data /api/bioscan/today se aata hai).
import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Braces, Clock, Download, Droplet, Dumbbell, FileSpreadsheet, FileText, FileType, Flame, Lock, ShieldCheck, Table, Target, TrendingUp } from 'lucide-react';
import Badge from '../ui/Badge';
import Button from '../ui/Button';
import Card from '../ui/Card';
import StatCard from '../ui/StatCard';
import { ExportDrawer } from '../export/ExportPanel';
import { formatDate, number } from '../../utils/format';

const SESSION_MS = 10 * 60 * 1000;
const EASE = [0.22, 1, 0.36, 1];

const container = { hidden: {}, show: { transition: { staggerChildren: 0.07, delayChildren: 0.08 } } };
const item = { hidden: { opacity: 0, y: 18 }, show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: EASE } } };
const Item = ({ children }) => <motion.div variants={item} className="bs-item">{children}</motion.div>;

const QUICK = [
  { key: 'pdf', label: 'PDF', Icon: FileText },
  { key: 'docx', label: 'Word', Icon: FileType },
  { key: 'xlsx', label: 'Excel', Icon: FileSpreadsheet },
  { key: 'csv', label: 'CSV', Icon: Table },
  { key: 'json', label: 'JSON', Icon: Braces },
];

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const dash = (v, unit = '') => (v === null || v === undefined ? 'Not set' : `${v}${unit}`);
const dayName = (key) => new Date(`${key}T12:00:00`).toLocaleDateString('en-US', { weekday: 'short' });
const initials = (name) => (name || '?').split(' ').filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
const clock = (ms) => `${String(Math.floor(ms / 60000)).padStart(2, '0')}:${String(Math.floor((ms % 60000) / 1000)).padStart(2, '0')}`;

// Session khatam hone tak ulti ginti; 0 par onExpire (auto-lock)
function useCountdown(expiresAt, onExpire) {
  const target = expiresAt ? new Date(expiresAt).getTime() : Date.now() + SESSION_MS;
  const [left, setLeft] = useState(() => Math.max(0, target - Date.now()));
  useEffect(() => {
    const id = setInterval(() => {
      const l = Math.max(0, target - Date.now());
      setLeft(l);
      if (l === 0) { clearInterval(id); onExpire(); }
    }, 1000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);
  return left;
}

// gradient ek hi baar define (sab rings use karti hain)
const Defs = () => (
  <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
    <defs>
      <linearGradient id="bs-grad" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#22d3ee" />
        <stop offset="100%" stopColor="#3b82f6" />
      </linearGradient>
    </defs>
  </svg>
);

function Ring({ value, size = 124, stroke = 11, center, sub, delay = 0.3 }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.min(Math.max(value, 0), 100) / 100;
  return (
    <div className="bs-ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(155,189,186,0.16)" strokeWidth={stroke} />
        <motion.circle
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke="url(#bs-grad)" strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - pct) }}
          transition={{ duration: 1.1, ease: 'easeOut', delay }} transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ filter: 'drop-shadow(0 0 6px rgba(34,211,238,0.55))' }}
        />
      </svg>
      <div className="bs-ring-c"><b>{center}</b>{sub ? <span>{sub}</span> : null}</div>
    </div>
  );
}

const Row = ({ label, children }) => (
  <div className="bs-row"><span className="muted">{label}</span><b>{children}</b></div>
);

const Meter = ({ label, value, target, unit = '', delay = 0 }) => {
  const pct = target ? (value / target) * 100 : 0;
  return (
    <div className="bs-meter-row">
      <div className="bs-row"><span>{label}</span><b>{number(value)}{unit} <span className="muted">/ {number(target)}{unit}</span></b></div>
      <div className="bs-meter">
        <motion.i className={pct > 100 ? 'over' : ''} initial={{ width: 0 }} animate={{ width: `${Math.min(pct, 100)}%` }} transition={{ duration: 0.8, delay, ease: EASE }} />
      </div>
    </div>
  );
};

export default function BioScanDashboard({ data, expiresAt, onLock }) {
  const { profile: p, workouts: w, nutrition: n, mealPlan: m, progress: pr } = data;
  const left = useCountdown(expiresAt, onLock);
  const [exportOpen, setExportOpen] = useState(false);
  const [exportFmt, setExportFmt] = useState('pdf');
  const openExport = (fmt) => { setExportFmt(fmt); setExportOpen(true); };
  const maxMin = Math.max(1, ...pr.week.days.map((d) => d.minutes));
  const calPct = n.targets.calories ? Math.round((n.kcal / n.targets.calories) * 100) : 0;
  const waterSlots = Math.max(n.water.target, n.water.glasses);

  return (
    <motion.div className="stack" style={{ gap: 18 }} variants={container} initial="hidden" animate="show">
      <Defs />

      <Item>
        <div className="bs-hero">
          <div className="bs-hero-main">
            <div className="bs-shield"><span className="bs-shield-ping" /><ShieldCheck size={26} /></div>
            <div>
              <div className="fs-title">Identity Verified</div>
              <div className="bs-welcome">Welcome to Your Fitness Dashboard, {p.name.split(' ')[0]}</div>
              <div className="bs-timer"><Clock size={13} /> Auto-locks in <b>{clock(left)}</b></div>
            </div>
          </div>
          <div className="bs-hero-actions">
            <Button icon={Download} onClick={() => openExport('pdf')}>Export Data</Button>
            <Button variant="secondary" icon={Lock} onClick={onLock}>Lock BioScan</Button>
          </div>
          <div className="bs-session"><motion.i initial={{ width: '100%' }} animate={{ width: `${(left / SESSION_MS) * 100}%` }} transition={{ duration: 1, ease: 'linear' }} /></div>
        </div>
      </Item>

      <div className="grid grid-4">
        <Item><StatCard label="Workouts Today" icon={Dumbbell} value={w.completed} sub={w.planned ? `${w.planned} planned` : 'completed'} /></Item>
        <Item><StatCard label="Calories Today" icon={Flame} value={n.kcal} unit="kcal" sub={`of ${number(n.targets.calories)} kcal target`} tone={n.kcal > n.targets.calories ? 'down' : ''} /></Item>
        <Item><StatCard label="Daily Goal" icon={Target} value={pr.dailyGoal.completion} unit="%" sub="calories, protein, water, workout" /></Item>
        <Item><StatCard label="Active Days (7d)" icon={TrendingUp} value={pr.week.activeDays} sub={`${pr.week.minutes} min this week`} /></Item>
      </div>

      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))' }}>
        <Item>
          <Card title="Profile">
            <div className="bs-profile">
              <div className="bs-avatar">{initials(p.name)}</div>
              <div style={{ minWidth: 0 }}><b>{p.name}</b><div className="muted" style={{ fontSize: 12.5 }}>{p.age !== null ? `${p.age} years` : 'Age not set'}</div></div>
            </div>
            <div className="stack" style={{ gap: 2, marginTop: 8 }}>
              <Row label="Weight">{dash(p.weightKg, ' kg')}</Row>
              <Row label="Height">{dash(p.heightCm, ' cm')}</Row>
              <Row label="BMI">{dash(p.bmi)}</Row>
              <Row label="Fitness goal">{dash(p.fitnessGoal)}</Row>
            </div>
          </Card>
        </Item>

        <Item>
          <Card title="Today's Workouts" action={<Badge variant={w.completed ? 'success' : 'neutral'}>{w.completed} completed</Badge>}>
            {w.items.length === 0 ? (
              <p className="muted">No workouts logged or planned for today.</p>
            ) : (
              <div className="stack" style={{ gap: 2 }}>
                {w.items.map((s) => (
                  <div key={s.id} className="bs-row">
                    <span>{s.name}{s.categoryName ? <span className="muted"> · {s.categoryName}</span> : null}</span>
                    <span><Badge variant={s.status === 'completed' ? 'success' : 'warning'}>{cap(s.status)}</Badge> <b>{s.durationMin} min</b></span>
                  </div>
                ))}
                <div className="bs-total">Total: {w.totalMinutes} min · {number(w.totalCalories)} kcal burned</div>
              </div>
            )}
          </Card>
        </Item>

        <Item>
          <Card title="Nutrition Today">
            <div className="bs-nut">
              <Ring value={calPct} center={number(n.kcal)} sub={`of ${number(n.targets.calories)} kcal`} />
              <div className="bs-nut-meters">
                <Meter label="Protein" value={n.protein} target={n.targets.protein} unit=" g" delay={0.35} />
                <Meter label="Carbs" value={n.carbs} target={n.targets.carbs} unit=" g" delay={0.45} />
                <Meter label="Fat" value={n.fat} target={n.targets.fat} unit=" g" delay={0.55} />
              </div>
            </div>
            <div className="bs-water">
              <span className="muted">Water</span>
              <div className="bs-drops" aria-label={`${n.water.glasses} of ${n.water.target} glasses`}>
                {Array.from({ length: waterSlots }).map((_, i) => (
                  <motion.span key={i} initial={{ opacity: 0, scale: 0.5 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.5 + i * 0.05 }} className={i < n.water.glasses ? 'on' : ''}><Droplet size={16} /></motion.span>
                ))}
              </div>
              <b>{n.water.glasses} / {n.water.target}</b>
            </div>
          </Card>
        </Item>

        <Item>
          <Card title="Meals Today">
            <div className="stack" style={{ gap: 2 }}>
              {m.items.map((it) => (
                <div key={it.meal} className="bs-row">
                  <span>{cap(it.meal)}{it.foods.length ? <span className="muted"> · {it.foods.join(', ')}</span> : null}</span>
                  <span><Badge variant={it.status === 'completed' ? 'success' : 'neutral'}>{it.status === 'completed' ? 'Completed' : 'Pending'}</Badge> {it.kcal ? <b>{it.kcal} kcal</b> : null}</span>
                </div>
              ))}
              {m.snacks.count > 0 && <div className="bs-total">Snacks: {m.snacks.count} · {m.snacks.kcal} kcal</div>}
              <div className="field-hint" style={{ marginTop: 6 }}>Based on the meals you logged today (completed = logged).</div>
            </div>
          </Card>
        </Item>

        <Item>
          <Card title="Daily Goal Progress">
            <div className="bs-goal">
              <Ring value={pr.dailyGoal.completion} size={132} stroke={12} center={`${pr.dailyGoal.completion}%`} sub="today" delay={0.4} />
              <div className="bs-nut-meters">
                <Meter label="Calories" value={pr.dailyGoal.parts.calories} target={100} unit="%" delay={0.45} />
                <Meter label="Protein" value={pr.dailyGoal.parts.protein} target={100} unit="%" delay={0.55} />
                <Meter label="Water" value={pr.dailyGoal.parts.water} target={100} unit="%" delay={0.65} />
                <Meter label="Workout" value={pr.dailyGoal.parts.workout} target={100} unit="%" delay={0.75} />
              </div>
            </div>
          </Card>
        </Item>

        <Item>
          <Card title="This Week" action={<span className="muted" style={{ fontSize: 12.5 }}>{pr.week.workouts} workouts · {pr.week.minutes} min</span>}>
            <div className="bs-bars" role="img" aria-label="Workout minutes for the last 7 days">
              {pr.week.days.map((d, i) => (
                <div key={d.date} className={`bs-col ${i === pr.week.days.length - 1 ? 'today' : ''}`} title={`${d.minutes} min`}>
                  <b>{d.minutes || ''}</b>
                  <div className="bs-colbar">
                    <motion.i initial={{ height: 0 }} animate={{ height: `${(d.minutes / maxMin) * 100}%` }} transition={{ duration: 0.6, delay: 0.3 + i * 0.06, ease: EASE }} />
                  </div>
                  <span>{dayName(d.date)}</span>
                </div>
              ))}
            </div>
          </Card>
        </Item>

        <Item>
          <Card title="Overall History">
            <div className="stack" style={{ gap: 2 }}>
              <Row label="Total workouts">{number(pr.overall.totalWorkouts)}</Row>
              <Row label="Total minutes">{number(pr.overall.totalMinutes)}</Row>
              <Row label="Calories burned">{number(pr.overall.totalCalories)} kcal</Row>
              <Row label="First workout">{formatDate(pr.overall.firstWorkoutAt)}</Row>
              <Row label="Days with meals logged">{number(pr.overall.nutritionDaysLogged)}</Row>
              <Row label="Member since">{formatDate(pr.overall.memberSince)}</Row>
            </div>
          </Card>
        </Item>

        <Item>
          <Card title="Export Your Data" action={<Badge variant="neutral">PDF · Word · Excel · CSV · JSON</Badge>}>
            <p className="muted" style={{ fontSize: 13, lineHeight: 1.6, marginBottom: 12 }}>Download everything shown here, with your choice of sections and dates.</p>
            <div className="bs-export">
              {QUICK.map((f) => (
                <button key={f.key} type="button" className="bs-exbtn" onClick={() => openExport(f.key)}>
                  <f.Icon size={18} /><b>{f.label}</b><Download size={14} />
                </button>
              ))}
            </div>
          </Card>
        </Item>
      </div>
      <ExportDrawer open={exportOpen} onClose={() => setExportOpen(false)} initialFormat={exportFmt} />
    </motion.div>
  );
}