import { Component, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useDragControls, useMotionValue, useReducedMotion, useSpring } from 'framer-motion';
import { ArrowDown, ArrowUp, CalendarDays, Check, CheckCheck, ChevronDown, CircleCheck, CircleX, Copy, Droplet, Dumbbell, Flame, History, Maximize2, Mic, Minimize2, RefreshCw, Smile, Sparkles, Square, Trash2, Undo2, Utensils, Volume2, VolumeX, X } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { clearHistory, getDay, getHistory, sendMessage, undoAction } from '../../services/coachService';
import useVoice, { VOICE_LANGS, voiceErrorText } from '../../hooks/useVoice';
import CoachOrb from './CoachOrb';
import DayReportCard from './DayReportCard';
import FoodOptionsCard from './FoodOptionsCard';
import WorkoutOptionsCard from './WorkoutOptionsCard';
import PlanCard from './PlanCard';
import VoiceOverlay from './VoiceOverlay';
import { CountUp } from './CardKit';
import '../../styles/coach.css';
import '../../styles/coach-cards.css';
import '../../styles/coach-premium.css';
import '../../styles/coach-ultra.css';
import '../../styles/coach-extra.css';
import '../../styles/coach-real.css';

const localDay = () => new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD (browser ke timezone mein)
const PLAN_PROMPT = 'Aaj ka plan batao: nutrition aur workout';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SPRING = { type: 'spring', stiffness: 420, damping: 30 };
const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } };

/* ---------- haptics + halki awaazein ---------- */
const haptic = (p = 10) => { try { navigator.vibrate?.(p); } catch { /* ignore */ } };

let audioCtx = null;
function tone(freqs, { dur = 0.12, type = 'sine', gain = 0.04, gap = 0.07 } = {}) {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const t0 = audioCtx.currentTime;
    freqs.forEach((f, i) => {
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      const t = t0 + i * gap;
      o.type = type;
      o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(gain, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(audioCtx.destination);
      o.start(t); o.stop(t + dur + 0.03);
    });
  } catch { /* audio nahi chala to koi baat nahi */ }
}
const SFX = {
  send: () => tone([520, 780], { dur: 0.09, gap: 0.05, gain: 0.03 }),
  recv: () => tone([660, 990], { dur: 0.14, gap: 0.08, gain: 0.035 }),
  ok: () => tone([523, 659, 784], { dur: 0.16, gap: 0.07, gain: 0.04 }),
  err: () => tone([300, 220], { type: 'triangle', dur: 0.16, gap: 0.09, gain: 0.045 }),
  mic: () => tone([440, 660], { dur: 0.08, gap: 0.05, gain: 0.03 }),
};

const CHIPS = [
  { label: "Today's plan", send: PLAN_PROMPT },
  { label: 'Add a meal', fill: 'Aaj lunch mein ' },
  { label: 'Add a workout', fill: 'Aaj maine workout kiya: ' },
  { label: 'Past day', pick: true },
];

// Khali chat par seedha shuru karne ke liye
const TILES = [
  { icon: Utensils, title: 'Log a meal', sub: 'Say what you ate', fill: 'Aaj lunch mein ' },
  { icon: Dumbbell, title: 'Log a workout', sub: 'Pick exercises, set reps', fill: 'Aaj maine workout kiya: ' },
  { icon: CalendarDays, title: "Today's plan", sub: 'Meals and training ideas', send: PLAN_PROMPT },
  { icon: History, title: 'Past day', sub: 'Open any date', pick: true },
];

// "/" likhne par khulne wala menu
const COMMANDS = [
  { cmd: '/meal', icon: Utensils, label: 'Log a meal', hint: 'Say what you ate', fill: 'Aaj lunch mein ' },
  { cmd: '/workout', icon: Dumbbell, label: 'Log a workout', hint: 'Pick exercises, set reps', fill: 'Aaj maine workout kiya: ' },
  { cmd: '/plan', icon: CalendarDays, label: "Today's plan", hint: 'Meals and training ideas', send: PLAN_PROMPT },
  { cmd: '/day', icon: History, label: 'Past day', hint: 'Open any date', pick: true },
  { cmd: '/clear', icon: Trash2, label: 'Clear chat', hint: 'Delete this conversation', clear: true },
];

const THINK = ['Reading your day…', 'Checking your logs…', 'Putting it together…', 'Almost there…'];
const REACTIONS = ['👍', '🔥', '💪', '😍'];
const RIPPLE_SEL = '.coach-go, .coach-chips button, .coach-tile, .cx-suggest button, .fc-confirm, .coach-lang, .cx-menu-in button';

/* ---------- chhote helpers ---------- */
const timeOf = (iso) => new Date(iso || Date.now()).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const sameDay = (a, b) => a.toDateString() === b.toDateString();
const plain = (t) => String(t || '').replace(/\*\*/g, '').replace(/^#{1,4}\s+/gm, '');
function dayLabel(iso) {
  const d = new Date(iso || Date.now());
  const now = new Date();
  if (sameDay(d, now)) return 'Today';
  if (sameDay(d, new Date(Date.now() - 86400000))) return 'Yesterday';
  return d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
}
// Lamba jawab alag alag bubbles mein (max 4)
function splitParts(text) {
  const raw = String(text || '').split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean);
  if (raw.length <= 1) return raw;
  return raw.length > 4 ? [...raw.slice(0, 3), raw.slice(3).join('\n\n')] : raw;
}

// **bold**, "- " bullets aur new lines (bina dangerouslySetInnerHTML)
const inline = (s) => s.split(/(\*\*[^*]+\*\*)/g).map((p, i) => (p.length > 4 && p.startsWith('**') && p.endsWith('**') ? <b key={i}>{p.slice(2, -2)}</b> : p));
function Rich({ text }) {
  const out = [];
  let list = [];
  const flush = () => { if (list.length) { out.push(<ul key={`u${out.length}`}>{list}</ul>); list = []; } };
  String(text || '').split('\n').forEach((raw, i) => {
    const ln = raw.replace(/^#{1,4}\s+/, '');
    const b = ln.match(/^\s*(?:[-*•]|\d+[.)])\s+(.*)$/);
    if (b) list.push(<li key={i}>{inline(b[1])}</li>);
    else { flush(); if (ln.trim()) out.push(<p key={i}>{inline(ln)}</p>); }
  });
  flush();
  return <>{out}</>;
}

// Naya jawab shabd ba shabd khulta hai (~1 second mein khatam), phir agla bubble / card
function Reveal({ text, rm, onDone, onGrow }) {
  const tokens = useMemo(() => String(text || '').split(/(\s+)/), [text]);
  const [n, setN] = useState(rm ? tokens.length : 0);
  const done = useRef(false);
  const cb = useRef({});
  cb.current = { onDone, onGrow };

  useEffect(() => {
    if (rm) return undefined;
    const step = Math.max(2, Math.ceil(tokens.length / 45));
    const id = setInterval(() => setN((v) => Math.min(tokens.length, v + step)), 28);
    return () => clearInterval(id);
  }, [tokens, rm]);

  useEffect(() => {
    cb.current.onGrow?.();
    if (n >= tokens.length && !done.current) { done.current = true; cb.current.onDone?.(); }
  }, [n, tokens.length]);

  let shown = tokens.slice(0, n).join('');
  if ((shown.match(/\*\*/g) || []).length % 2) shown += '**'; // adhoora bold na toote
  return <Rich text={shown} />;
}

// sent = ek grey tick, delivered = do grey, read = do neele
function Ticks({ status }) {
  const Icon = status === 'sent' ? Check : CheckCheck;
  return <Icon size={14} className={`ticks ${status}`} aria-label={status} />;
}

// Coach ke bubble par: copy, sunao, emoji reaction
function Tools({ text }) {
  const [copied, setCopied] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [react, setReact] = useState(null);
  const [pick, setPick] = useState(false);
  const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window;
  useEffect(() => () => { if (speaking) window.speechSynthesis?.cancel(); }, [speaking]);
  // bahar tap karo to reaction bar band
  useEffect(() => {
    if (!pick) return undefined;
    const off = (e) => { if (!e.target.closest?.('.cr-reacts, .cr-react-btn')) setPick(false); };
    document.addEventListener('pointerdown', off);
    return () => document.removeEventListener('pointerdown', off);
  }, [pick]);

  const copy = async () => {
    try { await navigator.clipboard.writeText(plain(text)); setCopied(true); setTimeout(() => setCopied(false), 1400); } catch { /* ignore */ }
  };
  const speak = () => {
    const s = window.speechSynthesis;
    if (speaking) { s.cancel(); setSpeaking(false); return; }
    s.cancel();
    const u = new SpeechSynthesisUtterance(plain(text));
    u.lang = /[؀-ۿ]/.test(text) ? 'ur-PK' : 'en-US';
    u.onend = () => setSpeaking(false);
    u.onerror = () => setSpeaking(false);
    setSpeaking(true);
    s.speak(u);
  };
  const choose = (e) => { setReact((r) => (r === e ? null : e)); setPick(false); haptic(10); };

  return (
    <>
      <span className={`ctools${pick ? ' pick' : ''}`}>
        <button type="button" onClick={copy} aria-label="Copy reply" title="Copy">
          <motion.span key={copied ? 'ok' : 'cp'} initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.15 }}>{copied ? <Check size={12} strokeWidth={3} /> : <Copy size={12} />}</motion.span>
        </button>
        {canSpeak && (
          <button type="button" className={speaking ? 'on' : ''} onClick={speak} aria-label={speaking ? 'Stop reading' : 'Read aloud'} title={speaking ? 'Stop' : 'Read aloud'}>
            <motion.span key={speaking ? 'v' : 'x'} initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.15 }}>{speaking ? <VolumeX size={12} /> : <Volume2 size={12} />}</motion.span>
          </button>
        )}
        <button type="button" className={`cr-react-btn${pick ? ' on' : ''}`} onClick={() => setPick((v) => !v)} aria-label="React" title="React"><Smile size={12} /></button>
        <AnimatePresence>
          {pick && (
            <motion.span className="cr-reacts" initial={{ opacity: 0, y: 6, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 6, scale: 0.9 }} transition={{ type: 'spring', stiffness: 500, damping: 26 }}>
              {REACTIONS.map((e, i) => (
                <motion.button key={e} type="button" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: i * 0.04, type: 'spring', stiffness: 600, damping: 20 }} whileHover={{ scale: 1.35, y: -4 }} whileTap={{ scale: 0.9 }} onClick={() => choose(e)} aria-label={`React ${e}`}>{e}</motion.button>
              ))}
            </motion.span>
          )}
        </AnimatePresence>
      </span>
      <AnimatePresence>
        {react && (
          <motion.span key={react} className="cr-react-badge" initial={{ scale: 0, rotate: -25 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0 }} transition={{ type: 'spring', stiffness: 500, damping: 16 }}>
            {react}
            {[0, 1, 2, 3, 4].map((i) => (
              <motion.i key={i} className="cr-float" initial={{ opacity: 1, y: 0, x: 0, scale: 0.6 }} animate={{ opacity: 0, y: -34 - i * 6, x: (i - 2) * 9, scale: 1 }} transition={{ duration: 0.9, delay: i * 0.05 }}>{react}</motion.i>
            ))}
          </motion.span>
        )}
      </AnimatePresence>
    </>
  );
}

// Tumhara message right se, coach ka left se spring ke saath aata hai
function Bubble({ mine, time, status, error, fresh, tools, rm, children }) {
  return (
    <motion.div
      className={`cbw ${mine ? 'me' : 'bot'}`}
      initial={rm ? false : { opacity: 0, x: mine ? 18 : -18, y: 8, scale: 0.96 }}
      animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
      transition={SPRING}
    >
      <div className={`cbub${error ? ' err' : ''}${fresh ? ' fresh' : ''}`}>
        {children}
        <span className="cmeta">{time}{tools}{mine && <Ticks status={status} />}</span>
      </div>
    </motion.div>
  );
}

// Coach soch raha hai: dots + badalta hua text
function Thinking() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setI((v) => Math.min(v + 1, THINK.length - 1)), 1700);
    return () => clearInterval(id);
  }, []);
  return (
    <div className="cbub typing cr-think" aria-label="Coach is typing">
      <span className="dots"><i /><i /><i /></span>
      <AnimatePresence mode="wait" initial={false}>
        <motion.em key={i} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.2 }}>{THINK[i]}</motion.em>
      </AnimatePresence>
    </div>
  );
}

// Bolte waqt waveform
function Wave() {
  return <span className="wave" aria-hidden="true"><i /><i /><i /><i /><i /></span>;
}

// Ek card mein masla aaye to poora app na toote
class CardBoundary extends Component {
  constructor(p) { super(p); this.state = { bad: false }; }
  static getDerivedStateFromError() { return { bad: true }; }
  render() { return this.state.bad ? <div className="fc-card fc-err">This card could not be displayed.</div> : this.props.children; }
}

function Cards({ m, onChanged, notify }) {
  return (
    <>
      {(m.cards || []).map((c, i) => {
        const p = { card: c, messageId: m.id, onChanged, notify };
        let el = null;
        if (c.type === 'day_report') el = <DayReportCard report={c.data} />;
        else if (c.type === 'food_options') el = <FoodOptionsCard {...p} />;
        else if (c.type === 'workout_options') el = <WorkoutOptionsCard {...p} />;
        else if (c.type === 'daily_plan' || c.type === 'meal_review') el = <PlanCard {...p} />;
        return el ? <div key={c.id || i} className="ccard-in" style={{ '--i': i }}><CardBoundary>{el}</CardBoundary></div> : null;
      })}
    </>
  );
}

/* ---------- UI tukde ---------- */
// "Aaj ek nazar mein": calories / paani / burned
function GStat({ icon: Icon, label, value, suffix, pct, tone = '' }) {
  return (
    <div className="cx-gs">
      <span className="cx-gs-l"><Icon size={12} /> {label}</span>
      <b><CountUp value={value} /> <em>{suffix}</em></b>
      {pct !== undefined && <span className="cx-gs-bar"><motion.i className={tone} initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.9, ease: [0.2, 0.8, 0.2, 1] }} /></span>}
    </div>
  );
}
function Glance({ r, open, onToggle }) {
  const n = r?.nutrition;
  if (!n) return null;
  const kcal = Math.round(n.totals?.kcal || 0);
  const target = n.targets?.calories || 0;
  const pctK = target > 0 ? Math.min(100, Math.round((kcal / target) * 100)) : 0;
  const gl = r.water?.glasses || 0;
  const gt = r.water?.target || 0;
  const pctW = gt > 0 ? Math.min(100, Math.round((gl / gt) * 100)) : 0;
  return (
    <div className={`cx-glance${open ? ' open' : ''}`}>
      <button type="button" className="cx-glance-h" onClick={onToggle} aria-expanded={open}>
        <span className="cx-g-t"><Flame size={13} /> Today</span>
        <span className="cx-g-s"><b><CountUp value={kcal} /></b>{target ? ` / ${target}` : ''} kcal</span>
        <ChevronDown size={14} className="cx-g-chev" />
      </button>
      <span className="cx-g-bar"><motion.i initial={false} animate={{ width: `${pctK}%` }} transition={{ duration: 0.8, ease: 'easeOut' }} /></span>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div className="cx-g-body" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.24, ease: 'easeOut' }} style={{ overflow: 'hidden' }}>
            <div className="cx-g-grid">
              <GStat icon={Flame} label="Calories" value={kcal} suffix={target ? `/ ${target}` : 'kcal'} pct={pctK} />
              <GStat icon={Droplet} label="Water" value={gl} suffix={gt ? `/ ${gt} gl` : 'gl'} pct={pctW} tone="b" />
              <GStat icon={Dumbbell} label="Burned" value={Math.round(r.workouts?.burned || 0)} suffix="kcal" />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// Composer ke andar characters ki ring (400 ke baad)
function CharRing({ n, max }) {
  const r = 9;
  const c = 2 * Math.PI * r;
  const p = Math.min(1, n / max);
  return (
    <span className={`cx-ring${p > 0.9 ? ' hot' : ''}`} title={`${n} / ${max}`} aria-label={`${n} of ${max} characters`}>
      <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r={r} className="bg" /><circle cx="12" cy="12" r={r} className="fg" strokeDasharray={c} strokeDashoffset={c * (1 - p)} transform="rotate(-90 12 12)" /></svg>
    </span>
  );
}

// Kuch save hone par rangeen burst (sirf CSS)
const BURST_COLORS = ['#19e68c', '#38bdf8', '#fbbf24', '#f472b6'];
function Burst() {
  return (
    <div className="cx-burst" aria-hidden="true">
      {Array.from({ length: 18 }).map((_, i) => {
        const a = (i / 18) * Math.PI * 2;
        const d = 62 + (i % 3) * 26;
        return <i key={i} style={{ '--x': `${Math.cos(a) * d}px`, '--y': `${Math.sin(a) * d}px`, '--c': BURST_COLORS[i % 4], '--d': `${(i % 5) * 30}ms` }} />;
      })}
    </div>
  );
}

// History load hote waqt
function HistorySkeleton() {
  return (
    <div className="cx-skel" aria-label="Loading chat">
      <i className="l" style={{ '--w': '62%' }} /><i className="r" style={{ '--w': '44%' }} /><i className="l" style={{ '--w': '74%' }} />
    </div>
  );
}

export default function CoachWidget() {
  const { user } = useAuth();
  const rm = useReducedMotion();
  const first = (user?.name || user?.username || 'there').split(' ')[0];
  const handle = user?.username ? `@${user.username}` : '';

  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [typing, setTyping] = useState(false);
  const [flash, setFlash] = useState(false); // kuch save/undo hua => orb khushi se chamakta hai
  const [hint, setHint] = useState(false);
  const [popups, setPopups] = useState([]);
  const [confirmClear, setConfirmClear] = useState(false);
  const [dayPick, setDayPick] = useState(false);
  const [lang, setLang] = useState(() => lsGet('coach:voiceLang', 'ur-PK'));
  const [wide, setWide] = useState(() => lsGet('coach:wide', '0') === '1');
  const [glance, setGlance] = useState(null);
  const [glanceOpen, setGlanceOpen] = useState(() => lsGet('coach:glance', '1') === '1');
  const [atBottom, setAtBottom] = useState(true);
  const [unread, setUnread] = useState(0);
  const [cmdIdx, setCmdIdx] = useState(0);
  const [burst, setBurst] = useState(0);
  const [sound, setSound] = useState(() => lsGet('coach:sound', '1') === '1');
  const [shake, setShake] = useState(false);
  const [mobile, setMobile] = useState(() => typeof window !== 'undefined' && window.matchMedia('(max-width: 640px)').matches);
  const endRef = useRef(null);
  const bodyRef = useRef(null);
  const inputRef = useRef(null);
  const busyRef = useRef(false);
  const stickRef = useRef(true);
  const prevLen = useRef(0);
  const soundRef = useRef(sound);
  soundRef.current = sound;
  const fabRef = useRef(null);
  const dragControls = useDragControls();

  /* ---------- awaaz + magnetic launcher + mobile ---------- */
  const play = useCallback((k) => { if (soundRef.current) SFX[k]?.(); }, []);
  const bump = useCallback(() => { setShake(true); setTimeout(() => setShake(false), 520); }, []);

  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const sx = useSpring(mx, { stiffness: 260, damping: 18, mass: 0.6 });
  const sy = useSpring(my, { stiffness: 260, damping: 18, mass: 0.6 });
  useEffect(() => {
    if (open || rm) return undefined;
    const move = (e) => {
      const el = fabRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2 - sx.get(); // transform hata kar asli markaz
      const cy = r.top + r.height / 2 - sy.get();
      const dx = e.clientX - cx;
      const dy = e.clientY - cy;
      if (Math.hypot(dx, dy) < 120) { mx.set(dx * 0.32); my.set(dy * 0.32); } else { mx.set(0); my.set(0); }
    };
    window.addEventListener('pointermove', move);
    return () => { window.removeEventListener('pointermove', move); mx.set(0); my.set(0); };
  }, [open, rm, mx, my, sx, sy]);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 640px)');
    const h = () => setMobile(mq.matches);
    mq.addEventListener?.('change', h);
    return () => mq.removeEventListener?.('change', h);
  }, []);

  /* ---------- popup (upar) ---------- */
  const dismiss = useCallback((id) => setPopups((l) => l.filter((p) => p.id !== id)), []);
  const popup = useCallback((p, ms = 6000) => {
    setPopups((l) => [...l.slice(-2), { ...p, ms }]);
    setTimeout(() => dismiss(p.id), ms);
  }, [dismiss]);
  const celebrate = useCallback(() => {
    const id = Date.now();
    setBurst(id);
    setTimeout(() => setBurst((b) => (b === id ? 0 : b)), 1300);
    play('ok');
    haptic([10, 40, 18]);
  }, [play]);
  const notify = useCallback((text, kind = 'ok') => {
    if (kind === 'ok' && text !== 'Undone') celebrate();
    if (kind === 'err') { play('err'); haptic([30, 40, 30]); }
    popup({ id: `n-${Date.now()}-${Math.random()}`, kind, text }, 4000);
  }, [popup, celebrate, play]);

  // "Today" strip ka data
  const loadGlance = useCallback(async () => {
    try { const d = await getDay(localDay()); setGlance(d.report); } catch { /* strip chhupi rahegi */ }
  }, []);

  // Nutrition / Workouts / Dashboard... ko batao ke data badla (bina refresh ke update ho)
  const changed = useCallback(() => {
    window.dispatchEvent(new Event('coach:changed'));
    setFlash(true);
    setTimeout(() => setFlash(false), 1200);
    loadGlance();
  }, [loadGlance]);

  const undo = useCallback(async (messageId, actionId) => {
    dismiss(actionId);
    try {
      await undoAction(messageId, actionId);
      setMessages((m) => m.map((x) => (x.id === messageId ? { ...x, actions: x.actions.map((a) => (a.id === actionId ? { ...a, undone: true } : a)) } : x)));
      changed();
      notify('Undone');
    } catch (e) { notify(e.message, 'err'); }
  }, [dismiss, notify, changed]);

  /* ---------- ek baar: FAB ke paas chhota hint ---------- */
  useEffect(() => {
    const t1 = setTimeout(() => {
      try { if (sessionStorage.getItem('coach:hint')) return; sessionStorage.setItem('coach:hint', '1'); } catch { /* ignore */ }
      setHint(true);
    }, 2500);
    const t2 = setTimeout(() => setHint(false), 9500);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, []);
  useEffect(() => { if (open) setHint(false); }, [open]);

  /* ---------- history (pehli baar kholne par) ---------- */
  useEffect(() => {
    if (!open || loaded) return;
    getHistory().then((d) => setMessages(d.messages)).catch(() => {}).finally(() => setLoaded(true));
  }, [open, loaded]);
  useEffect(() => { if (open) loadGlance(); }, [open, loadGlance]);

  /* ---------- scroll: neeche chipka rehna, upar ho to "neeche jao" button ---------- */
  const onScroll = useCallback(() => {
    const el = bodyRef.current;
    if (!el) return;
    const near = el.scrollHeight - el.scrollTop - el.clientHeight < 90;
    stickRef.current = near;
    setAtBottom(near);
    if (near) setUnread(0);
  }, []);
  useEffect(() => { if (open) { stickRef.current = true; setAtBottom(true); setUnread(0); } }, [open]);
  useEffect(() => {
    const last = messages[messages.length - 1];
    const grew = messages.length > prevLen.current;
    prevLen.current = messages.length;
    if (stickRef.current || last?.role === 'user' || !open) endRef.current?.scrollIntoView({ behavior: rm ? 'auto' : 'smooth', block: 'end' });
    else if (grew) setUnread((u) => u + 1);
  }, [messages, typing, open, rm]);
  const scrollDown = () => { endRef.current?.scrollIntoView({ behavior: rm ? 'auto' : 'smooth', block: 'end' }); setUnread(0); };

  useEffect(() => { if (open) setTimeout(() => inputRef.current?.focus(), 200); }, [open]);
  // Composer apne aap bada hota hai
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }, [input, open]);

  const grow = useCallback(() => { if (stickRef.current) endRef.current?.scrollIntoView({ block: 'end' }); }, []);
  // ek bubble ka reveal khatam => agla bubble (ya cards)
  const advance = useCallback((id, i) => {
    setTimeout(() => setMessages((m) => m.map((x) => (x.id === id ? { ...x, _shown: Math.max(x._shown || 0, i + 2) } : x))), 180);
  }, []);

  /* ---------- send ---------- */
  // retryId: pehle fail hua message dobara bhejna (naya bubble nahi banta)
  const send = useCallback(async (raw, retryId) => {
    const text = String(raw ?? '').trim();
    if (!text || busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setDayPick(false);
    play('send');
    haptic(8);
    const tmpId = retryId || `tmp-${Date.now()}`;
    const setStatus = (status) => setMessages((m) => m.map((x) => (x.id === tmpId ? { ...x, status } : x)));
    if (retryId) setMessages((m) => m.filter((x) => x.retryFor !== retryId).map((x) => (x.id === tmpId ? { ...x, status: 'sent' } : x)));
    else {
      setInput('');
      setMessages((m) => [...m, { id: tmpId, role: 'user', text, createdAt: new Date().toISOString(), status: 'sent', actions: [], cards: [] }]);
    }
    const started = Date.now();
    const t1 = setTimeout(() => setStatus('delivered'), 250);
    const t2 = setTimeout(() => { setStatus('read'); setTyping(true); }, 600);
    try {
      const d = await sendMessage(text);
      clearTimeout(t1); clearTimeout(t2);
      setStatus('read');
      setTyping(true);
      if (d.changed) {
        changed();
        if (d.message.actions.some((a) => a.kind !== 'deleted')) celebrate();
        d.message.actions.forEach((a) => popup({ id: a.id, kind: 'ok', text: a.label, undo: a.kind !== 'deleted' ? () => undo(d.message.id, a.id) : null }));
      }
      await sleep(Math.max(0, 600 - (Date.now() - started))); // bas itna ke "typing" nazar aaye
      const parts = splitParts(d.message.text);
      play('recv');
      setMessages((m) => [...m, { ...d.message, _parts: parts, _shown: 1, _fresh: true }]);
    } catch (e) {
      clearTimeout(t1); clearTimeout(t2);
      setStatus('read');
      play('err');
      haptic([30, 40, 30]);
      bump();
      setMessages((m) => [...m, { id: `err-${Date.now()}`, role: 'assistant', error: true, text: e.message || 'Something went wrong.', retryFor: tmpId, retryText: text, createdAt: new Date().toISOString(), actions: [], cards: [] }]);
    } finally {
      setTyping(false);
      busyRef.current = false;
      setBusy(false);
    }
  }, [popup, undo, changed, celebrate, play, bump]);

  /* ---------- past day: AI ke baghair seedha database se ---------- */
  const loadDay = async (date) => {
    if (!date) return;
    setDayPick(false);
    try {
      const d = await getDay(date);
      const id = `day-${Date.now()}`;
      setMessages((m) => [...m, { id, role: 'assistant', text: '', createdAt: new Date().toISOString(), actions: [], cards: [{ id: `c-${id}`, type: 'day_report', data: d.report }] }]);
    } catch (e) { notify(e.message, 'err'); }
  };

  /* ---------- voice (poori screen overlay) ---------- */
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [heard, setHeard] = useState('');
  const heardRef = useRef('');
  const doneRef = useRef(true); // true = is session ka natija use ho chuka ya cancel hua
  const startedRef = useRef(false);

  // Bolna khatam: jo suna wo chat mein message ban kar jata hai
  const finishVoice = useCallback((text) => {
    if (doneRef.current) return;
    doneRef.current = true;
    setVoiceOpen(false);
    const t = String(text || '').trim();
    if (t) send(t);
    else notify("Didn't catch that. Please try again.", 'err');
  }, [send, notify]);

  const voice = useVoice({
    lang,
    onInterim: (t) => { heardRef.current = t; setHeard(t); },
    onFinal: (t) => { if (t) { heardRef.current = t; setHeard(t); } finishVoice(t); },
    onError: (code) => { doneRef.current = true; setVoiceOpen(false); notify(voiceErrorText(code), 'err'); },
  });
  const voiceRef = useRef(voice);
  voiceRef.current = voice;

  const toggleLang = () => {
    const next = VOICE_LANGS[(VOICE_LANGS.findIndex((l) => l.code === lang) + 1) % VOICE_LANGS.length].code;
    setLang(next);
    lsSet('coach:voiceLang', next);
  };
  const openVoice = () => {
    if (!voice.supported || busyRef.current) return;
    heardRef.current = ''; setHeard('');
    doneRef.current = false; startedRef.current = false;
    setDayPick(false);
    setVoiceOpen(true);
    play('mic');
    haptic(14);
    voice.start();
  };
  const doneVoice = () => { voice.stop(); setTimeout(() => finishVoice(heardRef.current), 700); };
  const cancelVoice = useCallback(() => { doneRef.current = true; setVoiceOpen(false); voiceRef.current.stop(); }, []);
  const mic = openVoice;

  useEffect(() => { if (voice.listening) startedRef.current = true; }, [voice.listening]);
  // browser khud sunna band kare (user chup ho jaye) => overlay band, text chat mein
  useEffect(() => {
    if (!voiceOpen || voice.listening || !startedRef.current) return undefined;
    const id = setTimeout(() => finishVoice(heardRef.current), 500);
    return () => clearTimeout(id);
  }, [voiceOpen, voice.listening, finishVoice]);
  useEffect(() => { if (!open && voice.listening) voice.stop(); }, [open, voice]);
  // panel band ho jaye to overlay bhi
  useEffect(() => { if (!open && voiceOpen) { doneRef.current = true; setVoiceOpen(false); } }, [open, voiceOpen]);

  // Esc: pehle voice overlay, phir panel
  useEffect(() => {
    if (!open) return undefined;
    const esc = (e) => { if (e.key !== 'Escape') return; if (voiceOpen) cancelVoice(); else setOpen(false); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [open, voiceOpen, cancelVoice]);

  const clear = async () => {
    if (!confirmClear) { setConfirmClear(true); setTimeout(() => setConfirmClear(false), 3000); return; }
    setConfirmClear(false);
    try { await clearHistory(); setMessages([]); } catch (e) { notify(e.message, 'err'); }
  };

  /* ---------- slash commands ---------- */
  const slash = useMemo(() => (/^\/\S*$/.test(input) ? COMMANDS.filter((c) => c.cmd.startsWith(input.toLowerCase())) : []), [input]);
  const pickAction = (c) => {
    if (c.pick) return setDayPick((v) => !v);
    return c.send ? send(c.send) : (setInput(c.fill), inputRef.current?.focus());
  };
  const runCommand = (c) => {
    setCmdIdx(0);
    if (c.clear) { setInput(''); if (!confirmClear) notify('Tap the bin icon again to confirm', 'err'); clear(); return; }
    if (c.pick) { setInput(''); setDayPick(true); return; }
    if (c.send) { setInput(''); send(c.send); return; }
    setInput(c.fill);
    inputRef.current?.focus();
  };
  const onKey = (e) => {
    if (slash.length) {
      const i = Math.min(cmdIdx, slash.length - 1);
      if (e.key === 'ArrowDown') { e.preventDefault(); setCmdIdx((i + 1) % slash.length); return; }
      if (e.key === 'ArrowUp') { e.preventDefault(); setCmdIdx((i - 1 + slash.length) % slash.length); return; }
      if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); runCommand(slash[i]); return; }
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setInput(''); return; }
    }
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(input); }
  };

  const toggleWide = () => setWide((w) => { lsSet('coach:wide', w ? '0' : '1'); return !w; });
  const toggleGlance = () => setGlanceOpen((g) => { lsSet('coach:glance', g ? '0' : '1'); return !g; });
  const toggleSound = () => { const n = !sound; setSound(n); lsSet('coach:sound', n ? '1' : '0'); if (n) SFX.ok(); };

  // Mouse ke saath halki hari roshni (state nahi, sirf CSS variables)
  const onMove = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`);
    e.currentTarget.style.setProperty('--my', `${e.clientY - r.top}px`);
  };
  // Touch ripple: dabne wali jagah se lehar
  const ripple = (e) => {
    const b = e.target.closest?.(RIPPLE_SEL);
    if (!b || b.disabled) return;
    if (getComputedStyle(b).position === 'static') b.style.position = 'relative';
    const r = b.getBoundingClientRect();
    const size = Math.max(r.width, r.height) * 2;
    const wrap = document.createElement('span');
    wrap.className = 'cr-rw';
    const s = document.createElement('span');
    s.className = 'cr-ripple';
    s.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX - r.left - size / 2}px;top:${e.clientY - r.top - size / 2}px`;
    wrap.appendChild(s);
    b.appendChild(wrap);
    setTimeout(() => wrap.remove(), 700);
  };

  // "Today / Yesterday" wale date pills
  const items = useMemo(() => {
    const out = [];
    let prev = null;
    messages.forEach((m) => {
      const d = new Date(m.createdAt || Date.now());
      if (!prev || !sameDay(prev, d)) out.push({ sep: true, key: `s-${d.toDateString()}`, label: dayLabel(m.createdAt) });
      prev = d;
      out.push({ sep: false, key: m.id, m });
    });
    return out;
  }, [messages]);

  // Aakhri jawab ke baad aage kya poochna hai (card ke hisaab se)
  const lastMsg = messages[messages.length - 1];
  const suggestions = useMemo(() => {
    const m = lastMsg;
    if (!m || m.role !== 'assistant' || m.error) return [];
    if (m._parts && (m._shown || 0) <= m._parts.length) return []; // jawab abhi likha ja raha hai
    const types = (m.cards || []).map((c) => c.type);
    const REC = { label: "Today's record", send: 'Show my record for today' };
    const WATER = { label: 'Log a glass of water', send: 'Maine ek glass pani piya' };
    if (types.includes('day_report')) return [{ label: "Yesterday's record", send: 'Show my record for yesterday' }, WATER];
    if (types.some((t) => ['food_options', 'workout_options', 'meal_review'].includes(t))) return [REC];
    return [REC, WATER];
  }, [lastMsg]);

  const working = typing || busy;
  const orbState = voice.listening ? 'listening' : working ? 'thinking' : flash ? 'happy' : 'idle';
  const mood = voiceOpen ? 'listening' : working ? 'thinking' : flash ? 'happy' : 'idle'; // panel ki roshni ka rang
  const status = working ? 'typing…' : voice.listening ? 'listening…' : 'online';
  const langLabel = VOICE_LANGS.find((l) => l.code === lang)?.label;
  const empty = loaded && !messages.length && !busy;
  const hasText = Boolean(input.trim());

  return (
    <>
      {/* upar popup messages */}
      <div className="coach-pops" aria-live="polite">
        <AnimatePresence>
          {popups.map((p) => (
            <motion.div key={p.id} className={`coach-pop ${p.kind}`} initial={{ opacity: 0, y: -22, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -12, scale: 0.96 }} transition={SPRING} layout>
              <span className="cp-ic">{p.kind === 'ok' ? <CircleCheck size={18} /> : <CircleX size={18} />}</span>
              <span className="grow">{p.text}</span>
              {p.undo && <button className="cp-undo" onClick={p.undo}><Undo2 size={13} /> Undo</button>}
              <button className="btn-icon cp-x" onClick={() => dismiss(p.id)} aria-label="Dismiss"><X size={14} /></button>
              <i className="cp-bar" style={{ '--ms': `${p.ms}ms` }} />
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* launcher */}
      <AnimatePresence>
        {!open && hint && (
          <motion.div key="hint" className="coach-hint" initial={{ opacity: 0, x: 16, scale: 0.94 }} animate={{ opacity: 1, x: 0, scale: 1 }} exit={{ opacity: 0, x: 10 }} transition={SPRING}>
            Need a plan for today?
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {!open && (
          <motion.button ref={fabRef} key="fab" className="coach-fab" style={{ x: sx, y: sy }} onClick={() => setOpen(true)} aria-label="Open FitTrack Coach" initial={rm ? false : { scale: 0.4, opacity: 0, rotate: -20 }} animate={{ scale: 1, opacity: 1, rotate: 0 }} exit={{ scale: 0.5, opacity: 0, rotate: 20 }} whileHover={{ scale: 1.09 }} whileTap={{ scale: 0.92 }} transition={{ type: 'spring', stiffness: 380, damping: 22 }}>
            <i className="coach-fab-ring" aria-hidden="true" />
            <CoachOrb size={52} state={flash ? 'happy' : 'idle'} />
          </motion.button>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {open && (
          <motion.section
            key="panel"
            className={`coach-panel${working ? ' is-busy' : ''}${wide ? ' wide' : ''}`}
            data-mood={mood}
            role="dialog"
            aria-label="FitTrack Coach"
            onPointerMove={onMove}
            onPointerDown={ripple}
            drag={mobile ? 'y' : false}
            dragControls={dragControls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.6 }}
            onDragEnd={(_, info) => { if (info.offset.y > 120 || info.velocity.y > 700) setOpen(false); }}
            initial={rm ? false : { opacity: 0, y: 36, scale: 0.92, filter: 'blur(6px)' }}
            animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
            exit={{ opacity: 0, y: 22, scale: 0.95, filter: 'blur(4px)' }}
            transition={{ type: 'spring', stiffness: 300, damping: 28 }}
            style={{ transformOrigin: '100% 100%' }}
          >
            <span className="coach-spot" aria-hidden="true" />
            <span className="cr-grain" aria-hidden="true" />
            <span className="coach-rim" aria-hidden="true" />
            {burst > 0 && <Burst key={burst} />}

            <header className="coach-head" onPointerDown={(e) => { if (mobile && !e.target.closest('button')) dragControls.start(e); }}>
              <span className="cr-grab" aria-hidden="true" />
              <CoachOrb size={42} state={orbState} />
              <div className="grow">
                <b>FitTrack Coach</b>
                <div className="coach-status">
                  <small className={working ? 'on' : ''}><i className="coach-live" />{status}{handle ? ` · ${handle}` : ''}</small>
                </div>
              </div>
              <motion.button className="btn-icon" whileTap={{ scale: 0.88 }} onClick={toggleSound} aria-label={sound ? 'Mute sounds' : 'Turn sounds on'} title={sound ? 'Sounds on' : 'Sounds off'}>{sound ? <Volume2 size={16} /> : <VolumeX size={16} />}</motion.button>
              <motion.button className="btn-icon cx-wide-btn" whileTap={{ scale: 0.88 }} onClick={toggleWide} aria-label={wide ? 'Compact size' : 'Expand'} title={wide ? 'Compact' : 'Expand'}>{wide ? <Minimize2 size={16} /> : <Maximize2 size={16} />}</motion.button>
              <motion.button className="btn-icon" whileTap={{ scale: 0.88 }} onClick={clear} aria-label="Clear chat" title={confirmClear ? 'Click again to clear' : 'Clear chat'} style={confirmClear ? { color: 'var(--danger)', borderColor: 'var(--danger)' } : undefined}><Trash2 size={16} /></motion.button>
              <motion.button className="btn-icon" whileTap={{ scale: 0.88 }} whileHover={{ rotate: 90 }} onClick={() => setOpen(false)} aria-label="Close"><X size={18} /></motion.button>
              <AnimatePresence>{working && <motion.i key="line" className="coach-busy-line" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />}</AnimatePresence>
            </header>

            <Glance r={glance} open={glanceOpen} onToggle={toggleGlance} />

            <div className="cx-bodywrap">
              <div className="coach-body" ref={bodyRef} onScroll={onScroll}>
                {open && !loaded && <HistorySkeleton />}

                {empty && (
                  <div className="coach-hello">
                    <motion.div initial={rm ? false : { scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 18 }}>
                      <CoachOrb size={76} state={orbState} />
                    </motion.div>
                    <motion.h3 initial={rm ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.12, duration: 0.3 }}>Hi {first}</motion.h3>
                    <motion.p initial={rm ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2, duration: 0.3 }}>What are we working on today? Type, type “/” for commands, or tap the mic and speak in Urdu or English.</motion.p>
                    <div className="coach-tiles">
                      {TILES.map((t, i) => (
                        <motion.button key={t.title} type="button" className="coach-tile" initial={rm ? false : { opacity: 0, y: 18, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ delay: 0.28 + i * 0.07, ...SPRING }} whileHover={{ y: -4, scale: 1.02 }} whileTap={{ scale: 0.96 }} onClick={() => pickAction(t)}>
                          <span className="coach-tile-ic"><t.icon size={16} /></span>
                          <b>{t.title}</b>
                          <small>{t.sub}</small>
                        </motion.button>
                      ))}
                    </div>
                  </div>
                )}

                {items.map((it) => {
                  if (it.sep) return <motion.div key={it.key} className="csep" initial={rm ? false : { opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.25 }}><span>{it.label}</span></motion.div>;
                  const m = it.m;
                  const mine = m.role === 'user';
                  const t = timeOf(m.createdAt);
                  if (mine) {
                    return <div key={it.key} className="cmsg me"><Bubble mine time={t} status={m.status || 'read'} rm={rm}><Rich text={m.text} /></Bubble></div>;
                  }
                  const parts = m._parts || (m.text ? [m.text] : []);
                  const shown = m._parts ? m._shown : parts.length;
                  const extras = !m._parts || m._shown > parts.length;
                  return (
                    <div key={it.key} className="cmsg bot">
                      <div className="crow">
                        <CoachOrb size={28} state="still" className="cav" />
                        <div className="cstack">
                          {parts.slice(0, shown).map((p, i) => p && (
                            <Bubble key={i} time={t} error={m.error} fresh={m._fresh} tools={!m.error ? <Tools text={p} /> : null} rm={rm}>
                              {m._fresh && i === shown - 1 && shown <= parts.length
                                ? <Reveal text={p} rm={rm} onGrow={grow} onDone={() => advance(m.id, i)} />
                                : <Rich text={p} />}
                              {m.error && m.retryText && !busy && <button className="fc-retry" onClick={() => send(m.retryText, m.retryFor)}><RefreshCw size={12} /> Retry</button>}
                            </Bubble>
                          ))}
                          {extras && <Cards m={m} onChanged={changed} notify={notify} />}
                          {extras && (m.actions || []).map((a, i) => (
                            <motion.div key={a.id} className={`cact${a.undone ? ' undone' : ''}`} initial={rm ? false : { opacity: 0, x: -14, scale: 0.97 }} animate={{ opacity: 1, x: 0, scale: 1 }} transition={{ delay: i * 0.07, ...SPRING }}>
                              <span className="cact-ic"><CircleCheck size={16} /></span>
                              <span className="grow">{a.label}</span>
                              {a.undone ? <small>Undone</small> : a.kind !== 'deleted' && <button onClick={() => undo(m.id, a.id)}><Undo2 size={12} /> Undo</button>}
                            </motion.div>
                          ))}
                        </div>
                      </div>
                    </div>
                  );
                })}

                <AnimatePresence>
                  {typing && (
                    <motion.div key="typing" className="cmsg bot" initial={{ opacity: 0, y: 8, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, scale: 0.94, transition: { duration: 0.12 } }} transition={SPRING}>
                      <div className="crow">
                        <CoachOrb size={28} state="thinking" className="cav" />
                        <Thinking />
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* aage kya poochein */}
                <AnimatePresence>
                  {!working && !voiceOpen && !empty && suggestions.length > 0 && (
                    <motion.div key={lastMsg?.id} className="cx-suggest" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ delay: 0.35, duration: 0.25 }}>
                      {suggestions.map((s, i) => (
                        <motion.button key={s.label} type="button" onClick={() => send(s.send)} initial={rm ? false : { opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.4 + i * 0.07 }} whileHover={{ y: -2 }} whileTap={{ scale: 0.95 }}><Sparkles size={12} /> {s.label}</motion.button>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
                <div ref={endRef} />
              </div>

              {/* neeche jao */}
              <AnimatePresence>
                {!atBottom && (
                  <motion.button key="down" type="button" className="cx-down" onClick={scrollDown} aria-label="Scroll to latest" initial={{ opacity: 0, y: 10, scale: 0.8 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 10, scale: 0.8 }} whileTap={{ scale: 0.9 }} transition={SPRING}>
                    <ArrowDown size={16} />
                    {unread > 0 && <span className="cx-badge">{unread}</span>}
                  </motion.button>
                )}
              </AnimatePresence>
            </div>

            <AnimatePresence initial={false}>
              {dayPick && (
                <motion.div key="daypick" className="coach-daypick" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.22, ease: 'easeOut' }} style={{ overflow: 'hidden' }}>
                  <label>Show record of <input type="date" max={localDay()} onChange={(e) => loadDay(e.target.value)} autoFocus /></label>
                </motion.div>
              )}
            </AnimatePresence>
            {!empty && (
              <div className="coach-chips">
                {CHIPS.map((c, i) => (
                  <motion.button key={c.label} type="button" disabled={busy} onClick={() => pickAction(c)} initial={rm ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05, duration: 0.22 }} whileHover={{ y: -2 }} whileTap={{ scale: 0.93 }}>{c.label}</motion.button>
                ))}
              </div>
            )}

            {/* "/" menu */}
            <AnimatePresence initial={false}>
              {slash.length > 0 && (
                <motion.div key="menu" className="cx-menu" role="listbox" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.18, ease: 'easeOut' }} style={{ overflow: 'hidden' }}>
                  <div className="cx-menu-in">
                    {slash.map((c, i) => (
                      <button key={c.cmd} type="button" role="option" aria-selected={i === Math.min(cmdIdx, slash.length - 1)} className={i === Math.min(cmdIdx, slash.length - 1) ? 'on' : ''} onMouseEnter={() => setCmdIdx(i)} onMouseDown={(e) => e.preventDefault()} onClick={() => runCommand(c)}>
                        <span className="cx-menu-ic"><c.icon size={15} /></span>
                        <span className="grow"><b>{c.label}</b><small>{c.hint}</small></span>
                        <code>{c.cmd}</code>
                      </button>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div className={`coach-composer${voice.listening ? ' live' : ''}${shake ? ' cr-shake' : ''}`}>
              {voice.listening && <Wave />}
              <textarea ref={inputRef} rows={1} maxLength={800} value={input} onChange={(e) => { setInput(e.target.value); setCmdIdx(0); }} onKeyDown={onKey} placeholder={voice.listening ? 'Listening, speak now' : 'Message your coach, or type “/”'} aria-label="Message" />
              {input.length >= 400 && <CharRing n={input.length} max={800} />}
              {voice.supported && !voice.listening && !hasText && (
                <button type="button" className="coach-lang" onClick={toggleLang} title="Voice language" aria-label="Voice language">{langLabel}</button>
              )}
              <AnimatePresence mode="wait" initial={false}>
                {voice.listening ? (
                  <motion.button key="stop" type="button" className="coach-go rec" onClick={mic} aria-label="Stop listening" initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.5, opacity: 0 }} transition={{ duration: 0.14 }}><Square size={14} fill="currentColor" /></motion.button>
                ) : hasText || !voice.supported ? (
                  <motion.button key="send" type="button" className="coach-go" onClick={() => send(input)} disabled={busy || !hasText} aria-label="Send" initial={{ scale: 0.5, opacity: 0, rotate: -50 }} animate={{ scale: 1, opacity: 1, rotate: 0 }} exit={{ y: -30, opacity: 0, scale: 0.7, transition: { duration: 0.22, ease: 'easeIn' } }} whileTap={{ scale: 0.88 }} transition={{ type: 'spring', stiffness: 500, damping: 26 }}><ArrowUp size={18} /></motion.button>
                ) : (
                  <motion.button key="mic" type="button" className="coach-go mic" onClick={mic} disabled={busy} aria-label="Speak" title="Speak" initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.5, opacity: 0 }} whileTap={{ scale: 0.88 }} transition={{ duration: 0.14 }}><Mic size={18} /></motion.button>
                )}
              </AnimatePresence>
            </div>

            <VoiceOverlay open={voiceOpen} heard={heard} langLabel={langLabel} onDone={doneVoice} onCancel={cancelVoice} rm={rm} />
          </motion.section>
        )}
      </AnimatePresence>
    </>
  );
}