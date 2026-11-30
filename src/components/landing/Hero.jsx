import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronLeft, ChevronRight, Zap } from 'lucide-react';
import { motion } from 'framer-motion';
import { HERO_SLIDES } from '../../config/landingImages';
import LandImg from './LandImg';

const INTERVAL = 6000;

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
    <section
      className="hx"
      aria-roledescription="carousel"
      aria-label="FitTrack highlights"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      <div className="hx-bg" aria-hidden>
        {HERO_SLIDES.map((s, idx) => (
          <div key={s.id} className={`hx-slide ${idx === i ? 'on' : ''}`}>
            <LandImg src={s.src} eager={idx === 0} />
          </div>
        ))}
        <div className="hx-shade" />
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
      </div>

      <div className="hx-ctrl">
        <div className="hx-cap" aria-live="polite">
          <span>{HERO_SLIDES[i].tag}</span>
          <b>{HERO_SLIDES[i].title}</b>
        </div>
        <div className="hx-dots" role="tablist" aria-label="Choose slide">
          {HERO_SLIDES.map((s, idx) => (
            <button key={s.id} role="tab" aria-selected={idx === i} aria-label={`Slide ${idx + 1}: ${s.tag}`} className={`hx-dot ${idx === i ? 'on' : ''}`} onClick={() => go(idx)}>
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
  );
}