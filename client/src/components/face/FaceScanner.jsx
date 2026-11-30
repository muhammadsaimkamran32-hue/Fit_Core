// client/src/components/face/FaceScanner.jsx
// Full-screen FaceScan: intro -> camera scan -> processing screen -> result screen.
// Camera frames record karta hai aur onSubmit({ nonce, frames }) se server ko bhejta hai.
// Final faisla (match/liveness) hamesha server karta hai, yahan sirf guide aur capture hai.
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft, ArrowRight, ArrowUp, Camera, Eye, ScanFace, ShieldCheck, X } from 'lucide-react';
import useFaceCamera from '../../hooks/useFaceCamera';
import { createChallenge } from '../../services/faceService';
import { Brackets, Gauge, Pulse, WireHead } from './FaceArt';
import ScanResult, { toneOf } from './ScanResult';

const FPS = 8;
const BASELINE_MS = 1200; // shuru mein seedha dekho
const STEP_MS = 2800; //     har step ke liye waqt
const MAX_FRAMES = 78; //    server ki limit 80 hai
const COUNTDOWN = 3;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const nextPaint = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

const STEP_INFO = {
  blink: { text: 'Blink your eyes naturally', short: 'Blink', Icon: Eye, motion: { scaleY: [1, 0.12, 1] } },
  turn_left: { text: 'Turn your head to your left', short: 'Turn left', Icon: ArrowLeft, motion: { x: [0, -10, 0] } },
  turn_right: { text: 'Turn your head to your right', short: 'Turn right', Icon: ArrowRight, motion: { x: [0, 10, 0] } },
  look_up: { text: 'Tilt your head up slightly', short: 'Look up', Icon: ArrowUp, motion: { y: [0, -9, 0] } },
};

const COPY = {
  enroll: { eyebrow: 'BIOMETRIC ENROLLMENT', title: 'REGISTER YOUR FACE', lead: 'Create your encrypted face template once. Next time, a quick scan unlocks your BioScan dashboard.' },
  verify: { eyebrow: 'BIOMETRIC SECURITY', title: 'VERIFY YOUR IDENTITY', lead: 'A quick live face scan confirms it is really you before your personal fitness dashboard opens.' },
};

// Camera ke upar: oval guide, progress arc, scan beam, dotted mesh
const OVAL = 'M150 46 A108 144 0 1 1 150 334 A108 144 0 1 1 150 46';
const MASK = 'M0 0 H300 V380 H0 Z M150 46 A108 144 0 1 1 150 334 A108 144 0 1 1 150 46 Z';

function StepIcon({ step, reduce, size = 26 }) {
  const info = STEP_INFO[step];
  if (!info) return <Camera size={size} />;
  const { Icon } = info;
  return (
    <motion.span className="fx-stepicon" animate={reduce ? undefined : info.motion} transition={{ duration: 1.1, repeat: Infinity, repeatDelay: 0.25 }}>
      <Icon size={size} />
    </motion.span>
  );
}

function StageOverlay({ phase, progress, reduce }) {
  const scanning = phase === 'capturing' || phase === 'countdown';
  return (
    <svg className="fx-overlay" viewBox="0 0 300 380" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="fx-beam" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#19e68c" stopOpacity="0" />
          <stop offset="0.5" stopColor="#9bffd6" stopOpacity="1" />
          <stop offset="1" stopColor="#38bdf8" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="fx-ring" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#19e68c" />
          <stop offset="1" stopColor="#38bdf8" />
        </linearGradient>
        <pattern id="fx-dots" width="12" height="12" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="#19e68c" /></pattern>
        <clipPath id="fx-oval-clip"><path d={OVAL} /></clipPath>
      </defs>
      <path d={MASK} fill="rgba(2,8,10,0.7)" fillRule="evenodd" />
      {scanning && (
        <motion.rect x="40" y="46" width="220" height="288" fill="url(#fx-dots)" clipPath="url(#fx-oval-clip)" initial={{ opacity: 0 }} animate={reduce ? { opacity: 0.16 } : { opacity: [0.08, 0.3, 0.08] }} transition={{ duration: 2.2, repeat: Infinity }} />
      )}
      <ellipse cx="150" cy="190" rx="118" ry="154" fill="none" stroke="rgba(25,230,140,0.35)" strokeWidth="1.2" strokeDasharray="3 10" className={scanning ? 'fx-dashring' : ''} />
      <path d={OVAL} fill="none" stroke="rgba(25,230,140,0.6)" strokeWidth="2" className={scanning ? 'fx-oval live' : 'fx-oval'} />
      {phase === 'capturing' && (
        <path d={OVAL} fill="none" stroke="url(#fx-ring)" strokeWidth="5" strokeLinecap="round" pathLength="1" strokeDasharray={`${Math.max(0.002, progress)} 1`} style={{ filter: 'drop-shadow(0 0 7px #19e68c)' }} />
      )}
      <line x1="150" y1="20" x2="150" y2="360" stroke="rgba(25,230,140,0.22)" strokeWidth="0.8" />
      <line x1="30" y1="190" x2="270" y2="190" stroke="rgba(25,230,140,0.16)" strokeWidth="0.8" />
      {scanning && !reduce && (
        <g clipPath="url(#fx-oval-clip)">
          <motion.rect x="40" width="220" height="5" fill="url(#fx-beam)" animate={{ y: [46, 330] }} transition={{ duration: 2.1, repeat: Infinity, repeatType: 'reverse', ease: 'linear' }} />
        </g>
      )}
    </svg>
  );
}

const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

export default function FaceScanner({ purpose, onSubmit, onClose }) {
  const cam = useFaceCamera();
  const reduce = useReducedMotion();
  const copy = COPY[purpose] || COPY.verify;
  const [phase, setPhase] = useState('intro'); // intro | starting | ready | countdown | capturing | analyzing | result | error
  const [steps, setSteps] = useState([]);
  const [stepIdx, setStepIdx] = useState(-1);
  const [progress, setProgress] = useState(0);
  const [frameCount, setFrameCount] = useState(0);
  const [count, setCount] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const cancelled = useRef(false);

  useEffect(() => { cancelled.current = false; return () => { cancelled.current = true; }; }, []);

  // Full-screen: page scroll band, Esc se band (processing ke dauran nahi)
  const busy = phase === 'analyzing';
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const esc = (e) => { if (e.key === 'Escape' && !busy) { cam.stop(); closeRef.current(); } };
    document.addEventListener('keydown', esc);
    return () => { document.body.style.overflow = prev; document.removeEventListener('keydown', esc); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busy]);

  // Processing ka timer
  useEffect(() => {
    if (phase !== 'analyzing') return undefined;
    setElapsed(0);
    const id = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [phase]);

  const startCamera = async () => {
    setError('');
    setPhase('starting');
    await nextPaint(); // pehle <video> render ho, phir camera attach
    const ok = await cam.start();
    setPhase(ok ? 'ready' : 'error');
  };

  const runScan = async () => {
    setError('');
    setProgress(0);
    setStepIdx(-1);
    setFrameCount(0);
    try {
      setPhase('countdown');
      const ch = await createChallenge(purpose); // server ka random challenge
      setSteps(ch.steps);
      for (let n = COUNTDOWN; n > 0; n -= 1) {
        setCount(n);
        await sleep(700);
        if (cancelled.current) return;
      }
      setPhase('capturing');
      const frames = [];
      const total = BASELINE_MS + ch.steps.length * STEP_MS;
      const t0 = performance.now();
      await new Promise((resolve) => {
        const id = setInterval(() => {
          const t = performance.now() - t0;
          if (cancelled.current || t >= total || frames.length >= MAX_FRAMES) { clearInterval(id); resolve(); return; }
          setStepIdx(t < BASELINE_MS ? -1 : Math.min(ch.steps.length - 1, Math.floor((t - BASELINE_MS) / STEP_MS)));
          setProgress(t / total);
          const f = cam.captureFrame();
          if (f) { frames.push(f); setFrameCount(frames.length); }
        }, 1000 / FPS);
      });
      if (cancelled.current) return;
      setProgress(1);
      cam.stop(); // camera light band, ab sirf server ka intezar
      setPhase('analyzing');
      const res = await onSubmit({ nonce: ch.nonce, frames });
      if (cancelled.current) return;
      setData(res);
      setPhase('result');
    } catch (e) {
      if (cancelled.current) return;
      cam.stop();
      setError(e.message || 'Something went wrong. Please try again.');
      setPhase('error');
    }
  };

  const retry = () => { setData(null); setError(''); startCamera(); };
  const exit = () => { cam.stop(); onClose(); };
  const currentStep = stepIdx >= 0 ? steps[stepIdx] : null;
  const camPhase = ['starting', 'ready', 'countdown', 'capturing'].includes(phase);
  const live = phase === 'capturing' || phase === 'countdown';
  const tone = phase === 'error' ? 'bad' : phase === 'result' && data ? toneOf(data.result) : '';
  const statusText = busy ? 'PROCESSING' : live ? 'LIVE SCAN' : phase === 'result' ? (tone === 'bad' ? 'ACCESS DENIED' : tone === 'warn' ? 'TRY AGAIN' : 'ACCESS GRANTED') : camPhase ? 'CAMERA READY' : 'SECURE';
  const stageText = currentStep ? STEP_INFO[currentStep].text : phase === 'capturing' ? 'Look straight at the camera' : 'Position your face inside the frame';

  const screen = (
    <div className={`fx-screen ${tone ? `fx-${tone}` : ''} ${phase === 'result' ? 'fx-result-bg' : ''}`} role="dialog" aria-modal="true" aria-label="FaceScan">
      <div className="fx-bg" aria-hidden="true" />

      <header className="fx-top">
        <div className="fx-brand"><ScanFace size={18} /><b>FITTRACK</b><span>BIOSCAN</span></div>
        <div className={`fx-status ${live || busy || phase === 'result' ? 'on' : ''}`}><i />{statusText}</div>
        <button type="button" className="fx-close" onClick={exit} disabled={busy} aria-label="Close FaceScan"><X size={20} /></button>
      </header>

      <AnimatePresence mode="wait">
        {/* ---------------- INTRO ---------------- */}
        {phase === 'intro' && (
          <motion.main key="intro" className="fx-intro" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }}>
            <div className="fx-copy">
              <div className="fx-eyebrow">{copy.eyebrow}</div>
              <h1 className="fx-h1">{copy.title}</h1>
              <p className="fx-lead">{copy.lead}</p>
              <ul className="fx-points">
                <li><i>1</i>Position your face inside the frame.</li>
                <li><i>2</i>Look directly at the camera.</li>
                <li><i>3</i>Follow the on-screen instructions.</li>
                <li><i>4</i>Keep your face visible.</li>
              </ul>
              <div className="fx-feats">
                <span><ShieldCheck size={14} /> Encrypted template</span>
                <span><Eye size={14} /> Liveness check</span>
                <span><Camera size={14} /> No photos stored</span>
              </div>
              <div className="fx-actions">
                <button type="button" className="fx-btn primary" onClick={startCamera}><Camera size={18} /> Start camera</button>
                <button type="button" className="fx-btn ghost" onClick={exit}>Cancel</button>
              </div>
            </div>
            <div className="fx-art">
              <div className="fx-artframe">
                <Brackets size={34} />
                <WireHead />
                <span className="fx-tag t1">FACE MESH</span>
                <span className="fx-tag t2">LIVENESS</span>
                <span className="fx-tag t3">AES-256</span>
              </div>
              <div className="fx-gauges"><Gauge value={100} label="256" sub="BIT AES" /><Pulse /><Gauge value={100} label="LIVE" sub="CHECK" /></div>
            </div>
          </motion.main>
        )}

        {/* ---------------- CAMERA ---------------- */}
        {camPhase && (
          <motion.main key="cam" className="fx-cam" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }}>
            <aside className="fx-side left">
              <div className="fx-panel">
                <div className="fx-panel-t">SCAN SEQUENCE</div>
                <ol className="fx-seq">
                  <li className={phase === 'capturing' && stepIdx < 0 ? 'active' : phase === 'capturing' ? 'done' : ''}><i>{phase === 'capturing' && stepIdx >= 0 ? '✓' : '1'}</i><Camera size={16} /> Look straight</li>
                  {steps.map((s, k) => {
                    const Icon = STEP_INFO[s].Icon;
                    const cls = k < stepIdx ? 'done' : k === stepIdx ? 'active' : '';
                    return <li key={s + k} className={cls}><i>{k < stepIdx ? '✓' : k + 2}</i><Icon size={16} /> {STEP_INFO[s].short}</li>;
                  })}
                  {!steps.length && <li><i>2</i><Eye size={16} /> Random steps</li>}
                </ol>
              </div>
              <div className="fx-panel mini"><Pulse /><span>BIOMETRIC SIGNAL</span></div>
            </aside>

            <section className="fx-center">
              <div className={`fx-stagewrap ${live ? 'live' : ''}`}>
                <Brackets size={32} />
                <div className="fx-stage">
                  <video ref={cam.videoRef} className="fx-video" playsInline muted />
                  <StageOverlay phase={phase} progress={progress} reduce={reduce} />
                  <AnimatePresence mode="wait">
                    {phase === 'countdown' && (
                      <motion.div key={count} className="fx-count" initial={{ scale: 1.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.7, opacity: 0 }} transition={{ duration: 0.3 }}>{count}</motion.div>
                    )}
                  </AnimatePresence>
                  {phase === 'starting' && <div className="fx-startmsg"><span className="fx-spin" /> Starting camera…</div>}
                </div>
              </div>

              <AnimatePresence mode="wait">
                <motion.div key={phase + (currentStep || '')} className="fx-caption" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.22 }}>
                  {phase === 'capturing' ? <div className="fx-capicon"><StepIcon step={currentStep} reduce={reduce} /></div> : null}
                  <div>
                    <div className="fx-captext">{phase === 'countdown' ? 'Get ready' : stageText}</div>
                    {phase === 'capturing' && <div className="fx-capsub">{currentStep ? `Step ${stepIdx + 1} of ${steps.length}` : 'Keep your face visible'}</div>}
                    {phase === 'ready' && <div className="fx-capsub">Good light in front of you, camera at eye level.</div>}
                  </div>
                </motion.div>
              </AnimatePresence>

              {phase === 'ready' && (
                <div className="fx-actions center">
                  <button type="button" className="fx-btn ghost" onClick={exit}>Cancel</button>
                  <button type="button" className="fx-btn primary" onClick={runScan}>Start scan</button>
                </div>
              )}
            </section>

            <aside className="fx-side right">
              <div className="fx-panel gauges">
                <Gauge value={progress * 100} label={`${Math.round(progress * 100)}%`} sub="PROGRESS" />
                <Gauge value={(frameCount / MAX_FRAMES) * 100} label={String(frameCount)} sub="FRAMES" />
              </div>
              <div className="fx-panel mini"><span>ENCRYPTED CHANNEL</span><ShieldCheck size={16} /></div>
            </aside>
          </motion.main>
        )}

        {/* ---------------- PROCESSING (full screen) ---------------- */}
        {phase === 'analyzing' && (
          <motion.main key="proc" className="fx-proc" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.35 }}>
            <div className="fx-procart">
              <span className="fx-ring r1" /><span className="fx-ring r2" /><span className="fx-ring r3" />
              <div className="fx-procframe"><Brackets size={36} /><WireHead /></div>
            </div>
            <div className="fx-eyebrow">PLEASE WAIT</div>
            <h2 className="fx-h2">ANALYZING BIOMETRIC DATA</h2>
            <p className="fx-lead center">Verifying your identity securely on the server. This can take up to 15 seconds.</p>
            <div className="fx-bar"><i /></div>
            <div className="fx-elapsed">{fmt(elapsed)}</div>
            <div className="fx-note">Do not close this window</div>
          </motion.main>
        )}

        {/* ---------------- RESULT ---------------- */}
        {phase === 'result' && data && (
          <motion.main key="res" className="fx-resultwrap" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }}>
            <ScanResult result={data.result} message={data.message} debug={data.debug} onRetry={retry} onDone={() => { cam.stop(); onClose(data); }} />
          </motion.main>
        )}

        {/* ---------------- ERROR ---------------- */}
        {phase === 'error' && (
          <motion.main key="err" className="fx-errwrap" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }}>
            <div className="fx-errcard">
              <div className="fx-erricon"><X size={34} /></div>
              <h2 className="fx-h2 small">SOMETHING WENT WRONG</h2>
              <p className="fx-lead center">{error || cam.state.error}</p>
              <div className="fx-actions center">
                <button type="button" className="fx-btn ghost" onClick={exit}>Close</button>
                <button type="button" className="fx-btn primary" onClick={retry}>Try again</button>
              </div>
            </div>
          </motion.main>
        )}
      </AnimatePresence>
    </div>
  );

  return createPortal(screen, document.body);
}