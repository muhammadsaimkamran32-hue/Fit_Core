// AI Food Scanner (Nutrition page se poori screen mein khulta hai). Flow:
// camera / upload -> temporary AI result -> editable form -> Confirm -> existing meal log (page bina refresh ke update).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Camera, Check, Focus, ImageUp, RefreshCw, Search, ScanLine, Sun, Utensils } from 'lucide-react';
import Button from '../../components/ui/Button';
import ScanShell, { Stage, group, item } from '../../components/aiscan/ScanShell';
import { Num } from '../../hooks/useCountUp';
import ScanCameraView from '../../components/aiscan/ScanCameraView';
import DetectionError from '../../components/aiscan/DetectionError';
import FoodResultCard from '../../components/aiscan/FoodResultCard';
import FoodConfirmForm from '../../components/aiscan/FoodConfirmForm';
import FoodNutritionPanel from '../../components/aiscan/FoodNutritionPanel';
import useScanCamera from '../../hooks/useScanCamera';
import { useToast } from '../../context/ToastContext';
import { analyzeFood, confirmFood } from '../../services/aiScanService';
import { fileToJpeg, frameStats, videoToJpeg } from '../../utils/imageCompress';
import { defaultMeal, nowTime, toIso } from '../../utils/dates';
import { MEALS } from '../../utils/constants';

// Auto-detect tuning: frame tab bheji jati hai jab roshni theek ho, tasveer saaf ho, camera sthir ho
// aur manzar pichhli bheji hui tasveer se alag ho. Is se har frame AI API ko nahi jata.
const MIN_BRIGHT = 45, MIN_SHARP = 6, MAX_MOTION = 5, STABLE_TICKS = 3, NEW_SCENE = 12, TICK_MS = 700, COOLDOWN_MS = 4000, MAX_AUTO_FAILS = 3;
const grayDiff = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]); return s / a.length; };
const STEPS = ['Scanning image', 'Identifying food', 'Matching nutrition data'];
const MSGS = ['Looking at your photo…', 'Recognising the food…', 'Looking up nutrition data…'];
const SHELL_STEPS = ['Scan', 'Analyze', 'Review', 'Saved'];
const STEP_OF = { camera: 0, analyzing: 1, failed: 1, result: 2, saved: 4 };

// Analyze ke dauran animated view. Steps aur messages sirf dikhane ke liye hain (koi nakli result nahi), asli result AI se aata hai.
function AnalyzingView({ shot }) {
  const [i, setI] = useState(0);
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const a = setInterval(() => setI((n) => Math.min(n + 1, STEPS.length - 1)), 2600);
    const b = setTimeout(() => setSlow(true), 18000);
    return () => { clearInterval(a); clearTimeout(b); };
  }, []);
  return (
    <>
      <motion.div className="scan-shot-wrap fx-shot" variants={item}>
        {shot && <img className="scan-shot an-zoom" src={shot} alt="Scanned food" />}
        <div className="scan-grid" /><div className="an-reticle" /><div className="scan-line" /><i className="corner tl" /><i className="corner tr" /><i className="corner bl" /><i className="corner br" />
        <span className="scan-label">ANALYZING // FOOD</span>
      </motion.div>
      <motion.div className="fx-progress" variants={item}>
        <div className="an-orb-wrap"><span className="an-ring" /><span className="an-ring" /><span className="an-ring" /><div className="fx-orb"><ScanLine size={26} /></div></div>
        <h3>Analyzing your meal</h3>
        <AnimatePresence mode="wait">
          <motion.p key={i} className="an-msg" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.25 }}>{MSGS[i]}</motion.p>
        </AnimatePresence>
        <div className="fx-bar"><i /></div>
        <ul className="an-steps">
          {STEPS.map((s, k) => (
            <li key={s} className={k < i ? 'done' : k === i ? 'now' : ''}>
              <span className="an-sico">
                {k < i ? <svg viewBox="0 0 20 20" aria-hidden="true"><motion.path d="M5 10.5l3.2 3.2L15 6.8" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.4 }} /></svg> : k === i ? <i className="an-spin" /> : null}
              </span>
              {s}
            </li>
          ))}
        </ul>
        <AnimatePresence>
          {slow
            ? <motion.small key="slow" className="steps-hint" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>Taking a little longer than usual. The AI service may be busy. Please keep this screen open.</motion.small>
            : <small key="fast" className="steps-hint">This usually takes 5 to 15 seconds. Please keep this screen open.</small>}
        </AnimatePresence>
      </motion.div>
    </>
  );
}

const HOW = [
  [Utensils, 'Place the food in the frame', 'One plate or bowl, fully visible, from above or at a slight angle.'],
  [Sun, 'Use good light', 'Avoid shadows and glare so the food looks clear.'],
  [Focus, 'Hold steady', 'Auto-detect scans once the picture is sharp. You can also tap Capture.'],
];

// Camera ke saath "How to scan" guide: items ek ek karke aate hain, highlight khud ghoomta hai
function CameraGuide({ auto, setAuto, paused, ready, onCapture, onUpload, onManual }) {
  const [hi, setHi] = useState(0);
  useEffect(() => { const id = setInterval(() => setHi((n) => (n + 1) % HOW.length), 2400); return () => clearInterval(id); }, []);
  return (
    <motion.aside className="fx-how" variants={group} initial="hidden" animate="show">
      <motion.h4 variants={item}>How to scan</motion.h4>
      <ol>
        {HOW.map(([Icon, t, d], k) => (
          <motion.li key={t} variants={item} whileHover={{ x: 5 }} className={hi === k ? 'hi' : ''}>
            <span className="fx-how-n"><Icon size={17} /></span>
            <div><b>{k + 1}. {t}</b><small>{d}</small></div>
          </motion.li>
        ))}
      </ol>
      <motion.label variants={item} className="scan-toggle"><input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} style={{ accentColor: 'var(--primary)' }} /> Auto-detect when the food is steady and clear</motion.label>
      {paused && <span className="muted" style={{ fontSize: 12 }}>Auto-detect paused after 3 unclear scans. Use Capture instead.</span>}
      <motion.div variants={item} className="fx-how-actions">
        <motion.div className={`an-pulse ${ready ? 'on' : ''}`} whileTap={{ scale: 0.97 }}><Button icon={Camera} onClick={onCapture} disabled={!ready} style={{ width: '100%' }}>Capture</Button></motion.div>
        <motion.div whileTap={{ scale: 0.97 }}><Button variant="secondary" icon={ImageUp} onClick={onUpload} style={{ width: '100%' }}>Upload Image</Button></motion.div>
        <motion.div whileTap={{ scale: 0.97 }}><Button variant="secondary" icon={Search} onClick={onManual} style={{ width: '100%' }}>Search Food Manually</Button></motion.div>
      </motion.div>
    </motion.aside>
  );
}

// Save ke baad confetti
function Confetti() {
  const bits = useMemo(() => Array.from({ length: 30 }, (_, i) => {
    const a = (i / 30) * Math.PI * 2 + (i % 3) * 0.2;
    const r = 90 + ((i * 37) % 90);
    return { x: Math.cos(a) * r, y: Math.sin(a) * r - 40, rot: (i * 53) % 360, c: ['#19e68c', '#38bdf8', '#fbbf24', '#ffffff'][i % 4], s: 5 + (i % 4) * 2, d: (i % 6) * 0.03 };
  }), []);
  return (
    <div className="an-confetti" aria-hidden="true">
      {bits.map((b, i) => (
        <motion.i key={i} style={{ background: b.c, width: b.s, height: b.s * (i % 2 ? 1 : 2.2) }} initial={{ x: 0, y: 0, opacity: 1, scale: 0 }}
          animate={{ x: b.x, y: [0, b.y, b.y + 110], opacity: [1, 1, 0], scale: 1, rotate: b.rot }} transition={{ duration: 1.5, delay: 0.45 + b.d, ease: 'easeOut' }} />
      ))}
    </div>
  );
}

function SavedView({ saved, onAgain, onDone }) {
  return (
    <>
      <Confetti />
      <svg className="ok-check" viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="24" /><path d="M14 27l8 8 16-17" /></svg>
      <motion.h3 variants={item}>{saved.duplicate ? 'Already in your log' : 'Meal saved!'}</motion.h3>
      <motion.p variants={item}>{saved.name}</motion.p>
      <motion.div className="macros" variants={group}>
        <motion.div className="macro kcal" variants={item}><span className="m-lab">Calories</span><span className="m-val"><b><Num value={Number(saved.kcal) || 0} delay={500} /></b><small>kcal</small></span></motion.div>
        <motion.div className="macro protein" variants={item}><span className="m-lab">Protein</span><span className="m-val"><b><Num value={Number(saved.protein) || 0} decimals={Number(saved.protein) % 1 ? 1 : 0} delay={600} /></b><small>g</small></span></motion.div>
      </motion.div>
      <motion.span className="ss-chip" variants={item}>{MEALS.find(([v]) => v === saved.meal)?.[1] || saved.meal} · {saved.time}</motion.span>
      <motion.div className="scan-actions" variants={item} style={{ width: '100%' }}>
        <Button icon={ScanLine} onClick={onAgain}>Scan Another Meal</Button>
        <Button variant="secondary" icon={Check} onClick={onDone}>Done</Button>
      </motion.div>
    </>
  );
}

const blank = () => ({ name: '', kcal: '', protein: '', meal: defaultMeal(), time: nowTime() });

function Body({ day, onClose, onSaved, onManual, onStep }) {
  const toast = useToast();
  const cam = useScanCamera('environment');
  const fileRef = useRef(null);
  const [stage, setStage] = useState('camera'); // camera | analyzing | result | failed | saved
  const [auto, setAuto] = useState(true);
  const [shot, setShot] = useState(null);
  const [result, setResult] = useState(null);
  const [failure, setFailure] = useState(null);
  const [selected, setSelected] = useState(new Set());
  const [form, setForm] = useState(blank());
  const [editing, setEditing] = useState(false);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [paused, setPaused] = useState(false);
  const [saved, setSaved] = useState(null);
  const [scale, setScale] = useState(1);
  const [flash, setFlash] = useState(false);
  useEffect(() => { onStep?.(STEP_OF[stage]); }, [stage]); // eslint-disable-line
  const live = useRef({ prev: null, lastSent: null, stable: 0, cooldown: 0, fails: 0, locked: false });

  // Selected items + portion (0.5x..2x) se total. Form ki values yahin se aati hain (user baad mein edit kar sakta hai)
  const picked = useMemo(() => (result?.items || []).filter((_, i) => selected.has(i)), [result, selected]);
  const totals = useMemo(() => ({
    kcal: Math.round(picked.reduce((a, p) => a + p.kcal, 0) * scale),
    protein: Math.round(picked.reduce((a, p) => a + p.protein, 0) * scale * 10) / 10,
  }), [picked, scale]);
  const lead = useMemo(() => [...picked].sort((a, b) => b.confidence - a.confidence)[0] || result?.items?.[0], [picked, result]);
  useEffect(() => {
    if (!result?.items) return;
    setForm((f) => ({ ...f, name: picked.map((p) => p.name).join(', ').slice(0, 80), kcal: String(totals.kcal), protein: String(totals.protein) }));
  }, [result, picked, totals]);

  const fail = useCallback((title, message, hint) => { setFailure({ title, message, hint }); setStage('failed'); }, []);

  const analyze = useCallback(async (img, fromAuto) => {
    live.current.locked = true;
    setShot(img); setStage('analyzing'); setErrors({}); setEditing(false);
    cam.stop();
    try {
      const res = await analyzeFood(img);
      if (res.status === 'not_detected') {
        if (fromAuto) live.current.fails += 1;
        fail('Food Not Detected', res.message, res.reason === 'not_food' ? 'Point the camera at food and try again.' : 'Tip: good light, one plate in the frame, hold steady.');
      } else {
        live.current.fails = 0;
        setResult(res);
        setSelected(new Set(res.items.map((_, i) => i)));
        setStage('result');
      }
    } catch (e) {
      fail('Scan failed', e.message);
    } finally {
      live.current.locked = false;
    }
  }, [cam, fail]);

  const capture = () => {
    const img = videoToJpeg(cam.videoRef.current);
    if (!img) return;
    setFlash(true); setTimeout(() => setFlash(false), 320); // shutter flash
    analyze(img, false);
  };
  const onFile = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    try { analyze(await fileToJpeg(f), false); } catch (err) { fail('Image not usable', err.message); }
  };

  // Live auto-detect: sirf frame sampling, har frame AI ko nahi jata
  useEffect(() => {
    if (cam.state.status !== 'ready' || !auto || stage !== 'camera') return undefined;
    const L = live.current;
    L.prev = null; L.stable = 0;
    const id = setInterval(() => {
      if (L.locked || Date.now() < L.cooldown) return;
      const s = frameStats(cam.videoRef.current, L.prev);
      if (!s) return;
      L.prev = s;
      const calm = s.diff != null && s.diff < MAX_MOTION && s.brightness > MIN_BRIGHT && s.sharpness > MIN_SHARP;
      L.stable = calm ? L.stable + 1 : 0;
      const isNew = !L.lastSent || grayDiff(s.gray, L.lastSent) > NEW_SCENE;
      if (L.stable >= STABLE_TICKS && isNew) {
        const img = videoToJpeg(cam.videoRef.current);
        if (!img) return;
        L.lastSent = s.gray; L.stable = 0; L.cooldown = Date.now() + COOLDOWN_MS;
        analyze(img, true);
      }
    }, TICK_MS);
    return () => clearInterval(id);
  }, [cam.state.status, auto, stage, analyze, cam.videoRef]);

  // 3 baar nakam hone par auto-detect ruk jata hai (AI ka kharcha / bar bar galat scan se bachao)
  useEffect(() => { if (live.current.fails >= MAX_AUTO_FAILS) { setAuto(false); setPaused(true); } }, [stage]);

  const backToCamera = (withAuto) => { setAuto(withAuto); setPaused(false); live.current = { prev: null, lastSent: null, stable: 0, cooldown: Date.now() + 1500, fails: 0, locked: false }; setSaved(null); setResult(null); setScale(1); setStage('camera'); cam.start(); };
  const toggle = (i) => setSelected((s) => { const n = new Set(s); if (n.has(i)) n.delete(i); else n.add(i); return n; });

  const confirm = async () => {
    const er = {};
    if (form.name.trim().length < 2) er.name = 'Enter a food name';
    if (form.kcal === '' || !(Number(form.kcal) >= 0 && Number(form.kcal) <= 5000)) er.kcal = '0 to 5000';
    if (form.protein !== '' && !(Number(form.protein) >= 0 && Number(form.protein) <= 500)) er.protein = '0 to 500';
    if (!form.time) er.time = 'Choose a time';
    setErrors(er);
    if (Object.keys(er).length) { setEditing(true); return; }
    setBusy(true);
    try {
      const r = await confirmFood({ name: form.name, meal: form.meal, eatenAt: toIso(day, form.time), kcal: form.kcal, protein: form.protein });
      toast.success(r.duplicate ? 'Already in your log' : 'Added to your log');
      onSaved?.(); // page bina refresh ke update
      setSaved({ name: form.name, kcal: form.kcal, protein: form.protein, meal: form.meal, time: form.time, duplicate: !!r.duplicate });
      setStage('saved');
    } catch (e) {
      setErrors(e.errors || {});
      toast.error(e.message);
    } finally { setBusy(false); }
  };

  const manual = () => { onClose(); onManual?.(); };

  return (
    <div className="aiscan ss-body">
      <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={onFile} />

      {/* Camera hamesha mounted rehta hai (stream na toote), sirf dikhta / chhupta hai */}
      <div className={stage === 'camera' ? 'fx-cam an-cam' : 'fx-cam-hidden'}>
        <div className="fx-cam-main">
          <ScanCameraView hidden={stage !== 'camera'} videoRef={cam.videoRef} status={cam.state.status} error={cam.state.error} onStart={() => cam.start()} frame scanning label={auto ? 'FOOD SCAN // AUTO' : 'FOOD SCAN // MANUAL'}>
            {auto && <span className="scan-chip"><ScanLine size={12} style={{ verticalAlign: -2 }} /> Auto-detecting… hold the food steady</span>}
          </ScanCameraView>
          <AnimatePresence>{flash && <motion.div className="an-flash" initial={{ opacity: 0.85 }} animate={{ opacity: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.32 }} />}</AnimatePresence>
        </div>
        {stage === 'camera' && <CameraGuide auto={auto} setAuto={setAuto} paused={paused} ready={cam.state.status === 'ready'} onCapture={capture} onUpload={() => fileRef.current?.click()} onManual={manual} />}
      </div>

      <AnimatePresence mode="wait">
        {stage === 'analyzing' && <Stage key="analyzing" className="fx-analyzing"><AnalyzingView shot={shot} /></Stage>}

        {stage === 'failed' && failure && (
          <Stage key="failed" className="ss-narrow ss-card">
            <DetectionError title={failure.title} message={failure.message} hint={failure.hint} actions={[
              { label: 'Retry Camera Scanning', icon: RefreshCw, variant: 'primary', onClick: () => backToCamera(true) },
              { label: 'Capture Another Image', icon: Camera, onClick: () => backToCamera(false) },
              { label: 'Upload Image', icon: ImageUp, onClick: () => fileRef.current?.click() },
              { label: 'Search Food Manually', icon: Search, onClick: manual },
            ]} />
          </Stage>
        )}

        {stage === 'result' && result && (
          <Stage key="result" className="fx-result">
            <FoodResultCard shot={shot} result={result} selected={selected} onToggle={toggle} scale={scale} onScale={setScale} totals={totals} lead={lead} />
            <motion.div className="fx-right" variants={group}>
              <FoodNutritionPanel totals={totals} items={picked} />
              <motion.div className="fx-save" variants={item}>
                <div className="fx-save-head"><h4>Save to log</h4><small>Review the details, then add this meal to your nutrition log.</small></div>
                <FoodConfirmForm values={form} onChange={(v) => { setForm(v); setErrors({}); }} errors={errors} editing={editing} onEdit={() => setEditing(true)}
                  onConfirm={confirm} onRetry={() => backToCamera(true)} onCancel={onClose} busy={busy} />
              </motion.div>
            </motion.div>
          </Stage>
        )}

        {stage === 'saved' && saved && (
          <Stage key="saved" className="ss-narrow ss-saved"><SavedView saved={saved} onAgain={() => backToCamera(true)} onDone={onClose} /></Stage>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function FoodScanner({ open, onClose, day, onSaved, onManual }) {
  const [step, setStep] = useState(0);
  return (
    <ScanShell open={open} onClose={onClose} title="AI Food Scanner" subtitle="Scan your meal · review · save" steps={SHELL_STEPS} step={step}>
      <Body day={day} onClose={onClose} onSaved={onSaved} onManual={onManual} onStep={setStep} />
    </ScanShell>
  );
}