import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronLeft, ChevronRight, Zap, Flame, Dumbbell } from 'lucide-react';
import { motion } from 'framer-motion';

// ===== Images: link badalni ho to sirf yahan badlo (Unsplash ID) =====
const u = (id, w = 1920) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=80`;
const HERO_SLIDES = [
  { id: 'photo-1534438327276-14e5300c3a48', tag: 'Strength', title: 'Lift heavier, log every rep' },
  { id: 'photo-1552674605-db6ffd4facb5', tag: 'Cardio', title: 'Every mile, tracked' },
  { id: 'photo-1517836357463-d25dfeac3438', tag: 'Training', title: 'Build the habit, see the progress' },
  { id: 'photo-1490645935967-10de6ba17061', tag: 'Nutrition', title: 'Fuel it right, count the macros' },
].map((s) => ({ ...s, src: u(s.id, 1920), thumb: u(s.id, 240) }));

export const BENTO = [
  { id: 'photo-1534438327276-14e5300c3a48', tag: 'Strength', title: 'Strength Training', text: 'Log sets, reps and weights, then watch every lift climb over time.' },
  { id: 'photo-1552674605-db6ffd4facb5', tag: 'Cardio', title: 'Cardio & Running', text: 'Distance, pace and time in one log.' },
  { id: 'photo-1490645935967-10de6ba17061', tag: 'Nutrition', title: 'Smart Nutrition', text: 'Calories and macros for every meal.' },
  { id: 'photo-1544367567-0f2fcb009e0b', tag: 'Recovery', title: 'Mobility & Recovery', text: 'Stretch, rest and stay consistent without burning out.' },
  { id: 'photo-1517963879433-6ad2b056d712', tag: 'Training', title: 'Group & HIIT Sessions', text: 'Record every session and keep your streak alive.' },
  { id: 'photo-1512621776951-a57141f2eefd', tag: 'Meals', title: 'Healthy Meal Tracking', text: 'Breakfast to snacks, all in one daily food diary.' },
].map((s) => ({ ...s, src: u(s.id, 1100) }));
export const ABOUT_IMG = u('photo-1571019613454-1cb2f99b2d8b', 1100);
export const CTA_IMG = u('photo-1540497077202-7c8a3999166f', 1920);

// Image load na ho to hide ho jati hai (gradient dikhta rahta hai)
export function LandImg({ src, alt = '', eager = false, className = '' }) {
  const [bad, setBad] = useState(false);
  if (bad) return null;
  return <img src={src} alt={alt} className={className} loading={eager ? 'eager' : 'lazy'} decoding="async" referrerPolicy="no-referrer" onError={() => setBad(true)} />;
}

const TICKER = ['Workout Routines', 'Nutrition Logging', 'Progress Tracking', 'Smart Dashboard', 'Charts & Analytics', 'Reminders & Alerts', 'PDF & CSV Reports', 'Secure & Private'];
const INTERVAL = 6500;

function useCount(to, ms = 1500, delay = 700) {
  const [v, setV] = useState(0);
  useEffect(() => {
    let raf; let t0;
    const t = setTimeout(() => {
      const step = (t1) => {
        t0 = t0 ?? t1;
        const p = Math.min((t1 - t0) / ms, 1);
        setV(Math.round(to * (1 - Math.pow(1 - p, 3))));
        if (p < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    }, delay);
    return () => { clearTimeout(t); cancelAnimationFrame(raf); };
  }, [to, ms, delay]);
  return v;
}

function Ring({ pct, size = 86, stroke = 8 }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <defs><linearGradient id="hxring" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#19e68c" /><stop offset="1" stopColor="#38bdf8" /></linearGradient></defs>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,.12)" strokeWidth={stroke} />
      <motion.circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="url(#hxring)" strokeWidth={stroke} strokeLinecap="round"
        strokeDasharray={c} initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - pct) }} transition={{ duration: 1.6, delay: 0.8, ease: 'easeOut' }}
        transform={`rotate(-90 ${size / 2} ${size / 2})`} />
    </svg>
  );
}

function Cluster() {
  const kcal = useCount(1840);
  const bars = [38, 62, 48, 80, 56, 92, 66];
  return (
    <div className="hx-cluster" aria-hidden>
      <motion.div className="gl gl-a" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.3 }}>
        <div className="gl-float">
          <div className="gl-h"><span className="gl-ic"><Dumbbell size={16} /></span><div><small>Today</small><b>Push Day</b></div><em>5 / 6</em></div>
          <div className="gl-bar"><motion.i initial={{ width: 0 }} animate={{ width: '83%' }} transition={{ duration: 1.4, delay: 0.8 }} /></div>
          {[['Bench Press', '4 × 8', '80 kg'], ['Incline DB Press', '3 × 10', '28 kg'], ['Cable Fly', '3 × 12', '18 kg']].map(([n, s, w]) => (
            <div className="gl-row" key={n}><span>{n}</span><span>{s}</span><b>{w}</b></div>
          ))}
        </div>
      </motion.div>

      <motion.div className="gl gl-b" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.5 }}>
        <div className="gl-float">
          <div className="gl-h"><span className="gl-ic o"><Flame size={16} /></span><div><small>Calories</small><b>{kcal.toLocaleString()} kcal</b></div></div>
          <div className="gl-ringrow">
            <div className="gl-ring"><Ring pct={0.8} /><span>80%</span></div>
            <div className="gl-macros">
              {[['Protein', 72], ['Carbs', 58], ['Fat', 44]].map(([n, p]) => (
                <div key={n}><span>{n}</span><div className="gl-bar sm"><motion.i initial={{ width: 0 }} animate={{ width: `${p}%` }} transition={{ duration: 1.3, delay: 1 }} /></div></div>
              ))}
            </div>
          </div>
        </div>
      </motion.div>

      <motion.div className="gl gl-c" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.7 }}>
        <div className="gl-float">
          <div className="gl-h"><span className="gl-ic b"><Zap size={16} /></span><div><small>This week</small><b>12-day streak</b></div></div>
          <div className="gl-bars">
            {bars.map((h, k) => <motion.i key={k} initial={{ height: 0 }} animate={{ height: `${h}%` }} transition={{ duration: 0.9, delay: 1 + k * 0.07 }} />)}
          </div>
        </div>
      </motion.div>
      <small className="gl-note">Sample preview</small>
    </div>
  );
}

export default function Hero() {
  const n = HERO_SLIDES.length;
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchX = useRef(null);
  const go = useCallback((k) => setI(((k % n) + n) % n), [n]);

  useEffect(() => {
    if (paused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const t = setTimeout(() => setI((x) => (x + 1) % n), INTERVAL);
    return () => clearTimeout(t);
  }, [i, paused, n]);

  const onTouchStart = (e) => { touchX.current = e.touches[0].clientX; };
  const onTouchEnd = (e) => {
    if (touchX.current == null) return;
    const dx = e.changedTouches[0].clientX - touchX.current;
    if (Math.abs(dx) > 50) go(i + (dx < 0 ? 1 : -1));
    touchX.current = null;
  };

  return (
    <>
      <section className="hx" aria-roledescription="carousel" aria-label="FitTrack highlights"
        onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        <div className="hx-bg" aria-hidden>
          {HERO_SLIDES.map((s, idx) => (
            <div key={s.id} className={`hx-slide ${idx === i ? 'on' : ''}`}><LandImg src={s.src} eager={idx === 0} /></div>
          ))}
          <div className="hx-shade" />
          <div className="hx-grain" />
        </div>

        <div className="hx-in">
          <motion.div className="stack hx-copy" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7 }}>
            <span className="hero-chip" style={{ alignSelf: 'flex-start' }}><Zap size={14} />Workouts · Nutrition · Progress</span>
            <h1>Train Smarter.<br /><span className="grad-text">Track Everything.</span></h1>
            <p className="hx-lead">
              FitTrack brings your workout routines, daily nutrition and body progress into one clean dashboard, with charts, reminders and reports that show how far you have come.
            </p>
            <div className="row wrap">
              <Link className="btn btn-primary hx-btn" to="/register">Start Free Today <ArrowRight size={17} /></Link>
              <a className="btn btn-secondary hx-btn hx-ghost" href="#features">Explore Features</a>
            </div>
            <div className="hx-stats">
              <div><b>13</b><span>Powerful modules</span></div>
              <div><b>3</b><span>Core trackers</span></div>
              <div><b>PDF + CSV</b><span>Report export</span></div>
            </div>
          </motion.div>
          <Cluster />
        </div>

        <div className="hx-ctrl">
          <div className="hx-cap" aria-live="polite"><span>{HERO_SLIDES[i].tag}</span><b>{HERO_SLIDES[i].title}</b></div>
          <div className="hx-thumbs" role="tablist" aria-label="Choose slide">
            {HERO_SLIDES.map((s, idx) => (
              <button key={s.id} role="tab" aria-selected={idx === i} aria-label={`Slide ${idx + 1}: ${s.tag}`} className={`hx-th ${idx === i ? 'on' : ''}`} onClick={() => go(idx)}>
                <LandImg src={s.thumb} />
                {idx === i && <i key={i} style={{ animationDuration: `${INTERVAL}ms`, animationPlayState: paused ? 'paused' : 'running' }} />}
              </button>
            ))}
          </div>
          <div className="hx-arrows">
            <button className="hx-arrow" onClick={() => go(i - 1)} aria-label="Previous slide"><ChevronLeft size={20} /></button>
            <button className="hx-arrow" onClick={() => go(i + 1)} aria-label="Next slide"><ChevronRight size={20} /></button>
          </div>
        </div>
      </section>

      <div className="mq" aria-hidden>
        <div className="mq-track">
          {[...TICKER, ...TICKER].map((t, k) => <span key={k}>{t}</span>)}
        </div>
      </div>
    </>
  );
}