// AI Workout Scanner (Workouts page se poori screen mein khulta hai). Pose detection browser mein hoti hai.
// Flow: camera -> Start -> reps count -> Finish -> editable form -> Confirm -> existing workout history (bina refresh ke update).
import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, Settings2, RefreshCw, ListChecks, Ruler, Eye, Sun, ShieldCheck } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import ScanShell, { Stage, group, item } from '../../components/aiscan/ScanShell';
import Button from '../../components/ui/Button';
import FormField from '../../components/ui/FormField';
import Select from '../../components/ui/Select';
import Spinner from '../../components/ui/Spinner';
import ScanCameraView from '../../components/aiscan/ScanCameraView';
import DetectionError from '../../components/aiscan/DetectionError';
import WorkoutHud from '../../components/aiscan/WorkoutHud';
import WorkoutConfirmForm from '../../components/aiscan/WorkoutConfirmForm';
import useScanCamera from '../../hooks/useScanCamera';
import usePoseDetector from '../../hooks/usePoseDetector';
import useWorkoutSession from '../../hooks/useWorkoutSession';
import { useToast } from '../../context/ToastContext';
import { confirmWorkout } from '../../services/aiScanService';
import { frameStats } from '../../utils/imageCompress';
import { EXERCISES, EXERCISE_LIST, SUPPORTED_TEXT } from '../../utils/pose/exercises';
import { createDetector } from '../../utils/pose/repCounter';

const FRAME_MS = 50; //      ~20 pose checks / second
const NO_BODY_MS = 1500, UNCLEAR_MS = 8000, DARK = 40;
const MSG = {
  no_body: ['Human body not visible', 'No person was found. Step back so your whole body is in the frame.'],
  partial: ['Body landmarks cannot be detected', 'Your body is only partly visible. Place the camera 2 to 3 metres away so shoulders, hips and knees are in the frame.'],
  dark: ['Lighting is insufficient', 'The room is too dark. Turn on a light and face it.'],
  unclear: ['Exercise movement is unclear', 'The movement was not recognised. Try a side view for push-ups, squats and curls, or choose the exercise manually.'],
};
const toLocalInput = (ms) => { const d = new Date(ms); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };
const guessCategory = (cats, kind) => (cats.find((c) => (kind === 'cardio' ? /cardio|hiit/i : /strength|weight|resist/i).test(c.name)) || {}).id || '';

const SHELL_STEPS = ['Setup', 'Track', 'Review'];
const STEP_OF = { setup: 0, live: 1, failed: 1, review: 2 };

function Body({ categories, onClose, onSaved, onStep }) {
  const toast = useToast();
  const cam = useScanCamera('user');
  const pose = usePoseDetector();
  const sess = useWorkoutSession();
  const canvasRef = useRef(null);
  const det = useRef(null);
  const issues = useRef({ no_body: 0, partial: 0, dark: 0, unclear: 0 });
  const [stage, setStage] = useState('setup'); // setup | live | review | failed
  const [mode, setMode] = useState('auto');
  const [hud, setHud] = useState({ reps: 0, label: 'Auto-detect', locked: false, warn: '' });
  const [failure, setFailure] = useState(null);
  const [detected, setDetected] = useState(null);
  const [form, setForm] = useState({});
  const [editing, setEditing] = useState(false);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  useEffect(() => { onStep?.(STEP_OF[stage]); }, [stage]); // eslint-disable-line

  const newDetector = useCallback(() => { det.current = createDetector(mode); issues.current = { no_body: 0, partial: 0, dark: 0, unclear: 0 }; setHud({ reps: 0, label: mode === 'auto' ? 'Auto-detect' : EXERCISES[mode].label, locked: mode !== 'auto', warn: '' }); }, [mode]);
  useEffect(() => { newDetector(); }, [newDetector]);

  // ---- live pose loop ----
  useEffect(() => {
    if (stage !== 'live' || cam.state.status !== 'ready' || pose.state.status !== 'ready') return undefined;
    let raf, stopped = false;
    let lastFrame = 0, lastVideoTime = -1, lastHud = 0, lastLight = 0, noBodySince = null, runningSince = null, lastRepAt = null, dark = false;
    (async () => {
      const { DrawingUtils, PoseLandmarker } = await import('@mediapipe/tasks-vision');
      if (stopped) return;
      const color = '#19e68c'; // official theme green
      const loop = (now) => {
        raf = requestAnimationFrame(loop);
        const v = cam.videoRef.current, cv = canvasRef.current;
        if (!v || !cv || v.readyState < 2 || v.currentTime === lastVideoTime || now - lastFrame < FRAME_MS) return;
        lastFrame = now; lastVideoTime = v.currentTime;
        if (cv.width !== v.videoWidth) { cv.width = v.videoWidth; cv.height = v.videoHeight; }
        const ctx = cv.getContext('2d');
        ctx.clearRect(0, 0, cv.width, cv.height);

        if (now - lastLight > 1000) { lastLight = now; const s = frameStats(v); dark = !!s && s.brightness < DARK; }
        const lm = pose.detect(v, now);
        let warn = '';
        if (!lm) {
          noBodySince = noBodySince ?? now;
          if (now - noBodySince > NO_BODY_MS) warn = 'no_body';
        } else {
          noBodySince = null;
          const du = new DrawingUtils(ctx);
          du.drawConnectors(lm, PoseLandmarker.POSE_CONNECTIONS, { color, lineWidth: 3 });
          du.drawLandmarks(lm, { color: '#fff', fillColor: color, radius: 3 });
          const vis = [11, 12, 23, 24, 25, 26].reduce((a, i) => a + (lm[i]?.visibility ?? 0), 0) / 6;
          if (vis < 0.5) warn = 'partial';
          else if (sess.isRunning()) {
            const aspect = v.videoWidth / v.videoHeight;
            const pts = lm.map((p) => ({ x: p.x * aspect, y: p.y, v: p.visibility ?? 0 }));
            runningSince = runningSince ?? now;
            const r = det.current.feed(pts, now);
            if (r.rep) lastRepAt = now;
            if (!det.current.locked && !det.current.count && now - runningSince > UNCLEAR_MS && (lastRepAt == null)) warn = 'unclear';
          }
        }
        if (!warn && dark) warn = 'dark';
        if (warn && sess.isRunning()) issues.current[warn] += 1;
        if (now - lastHud > 200) {
          lastHud = now;
          const d = det.current;
          setHud({ reps: d.count, label: d.locked ? EXERCISES[d.locked].label : mode === 'auto' ? 'Detecting…' : EXERCISES[mode].label, locked: !!d.locked, warn });
        }
      };
      raf = requestAnimationFrame(loop);
    })();
    return () => { stopped = true; cancelAnimationFrame(raf); };
  }, [stage, cam.state.status, pose.state.status, mode]); // eslint-disable-line

  const startCamera = async () => { setStage('live'); await cam.start(); };
  const startWorkout = () => { newDetector(); sess.start(); };
  const finish = () => {
    const t = sess.finish();
    const d = det.current;
    const reps = d.count;
    const ok = d.locked && reps >= 1;
    if (!ok) {
      const top = Object.entries(issues.current).sort((a, b) => b[1] - a[1])[0];
      const key = top && top[1] > 15 ? top[0] : 'unclear';
      const [title, message] = MSG[key];
      setFailure({ title: key === 'unclear' ? 'Exercise Not Detected' : title, message: `This exercise is not detectable. ${message}`, hint: `Supported: ${SUPPORTED_TEXT}. Auto-detect needs at least 2 clean reps.` });
      setStage('failed');
      return;
    }
    const def = EXERCISES[d.locked];
    setDetected({ label: def.label, reps, activeMs: t.activeMs, totalMs: t.totalMs, startedAt: t.startedAt, endedAt: t.endedAt });
    setForm({ name: def.label.replace(/\s*\(.*\)/, ''), category: guessCategory(categories, def.kind), durationMin: String(Math.max(1, Math.round(t.activeMs / 60000))), reps: String(reps), calories: '', date: toLocalInput(t.startedAt), notes: '' });
    setEditing(false); setErrors({});
    cam.stop();
    setStage('review');
  };

  const retry = () => { sess.reset(); newDetector(); setStage('live'); if (cam.state.status !== 'ready') cam.start(); };
  const adjust = () => { sess.reset(); newDetector(); setStage('setup'); };

  const confirm = async () => {
    const er = {};
    if (form.name.trim().length < 2) er.name = 'Enter the exercise name';
    if (!form.category) er.category = 'Choose a type';
    if (!(Number(form.durationMin) >= 1 && Number(form.durationMin) <= 600)) er.durationMin = '1 to 600 minutes';
    if (!(Number(form.reps) >= 1 && Number(form.reps) <= 2000)) er.reps = '1 to 2000';
    if (form.calories !== '' && !(Number(form.calories) >= 0 && Number(form.calories) <= 5000)) er.calories = '0 to 5000';
    if (!form.date) er.date = 'Choose a date';
    setErrors(er);
    if (Object.keys(er).length) { setEditing(true); return; }
    setBusy(true);
    try {
      const r = await confirmWorkout({ name: form.name, category: form.category, durationMin: form.durationMin, reps: form.reps, calories: form.calories, notes: form.notes, date: new Date(form.date).toISOString() });
      toast.success(r.duplicate ? 'Workout already saved' : 'Workout saved');
      onSaved?.();
      onClose();
    } catch (e) { setErrors(e.errors || {}); toast.error(e.message); } finally { setBusy(false); }
  };

  const warnText = hud.warn && MSG[hud.warn][1];
  return (
    <div className="aiscan ss-body ss-wo">
      <ScanCameraView hidden={stage !== 'live'} videoRef={cam.videoRef} status={cam.state.status} error={cam.state.error} mirror={cam.facing === 'user'} onStart={() => cam.start()} scanning={sess.status === 'running'} label={`BODY SCAN // ${sess.status === 'running' ? 'TRACKING' : sess.status === 'paused' ? 'PAUSED' : 'READY'}`}>
        <canvas ref={canvasRef} className={cam.facing === 'user' ? 'mirror' : ''} />
        {pose.state.status === 'loading' && <span className="scan-chip">Loading pose model…</span>}
        {warnText && <span className="scan-chip warn">{warnText}</span>}
      </ScanCameraView>

      <AnimatePresence mode="wait">
      {stage === 'setup' && (
        <Stage key="setup" className="wi-panel">
          <motion.div className="wi-head" variants={item}><h4>Before you start</h4><small>Follow these four tips for accurate rep counting.</small></motion.div>
          <motion.div className="wi-grid" variants={group}>
            {[
              [Ruler, 'Keep your distance', 'Place the camera 2 to 3 metres away, with your whole body in the frame.'],
              [Eye, 'Pick the right angle', 'Push-ups, squats, lunges, curls and sit-ups work best from a side view. Jumping jacks and presses from the front.'],
              [Sun, 'Good light, full privacy', 'Use good light. Video is analysed on your device and is never uploaded.'],
              [ShieldCheck, 'About weights', 'Weights are not detected. Barbell and dumbbell exercises are recognised from your arm movement, so you can rename the exercise before saving.'],
            ].map(([Icon, t, d]) => (
              <motion.div key={t} className="wi-card" variants={item} whileHover={{ y: -4 }}><span className="wi-ico"><Icon size={19} /></span><div><b>{t}</b><p>{d}</p></div></motion.div>
            ))}
          </motion.div>
          <motion.div variants={item}>
            <FormField label="Exercise" htmlFor="aw-mode" hint="Auto-detect needs 2 clean reps to recognise the exercise. Pick one manually if it does not.">
              <Select id="aw-mode" value={mode} onChange={(e) => setMode(e.target.value)}>
                <option value="auto">Auto-detect (recommended)</option>
                {EXERCISE_LIST.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
              </Select>
            </FormField>
          </motion.div>
          <motion.div className="scan-actions" variants={item}><Button icon={Camera} onClick={startCamera}>Start Camera</Button><Button variant="secondary" onClick={onClose}>Cancel</Button></motion.div>
        </Stage>
      )}

      {stage === 'live' && (
        <Stage key="live" className="ss-live">
          {pose.state.status === 'error' && <div className="alert-error">{pose.state.error} <button className="link-btn" onClick={pose.retry}>Retry</button></div>}
          {pose.state.status === 'loading' && <span className="row muted" style={{ gap: 8, fontSize: 12.5 }}><Spinner size={14} /> Loading the pose model (first time only)…</span>}
          <WorkoutHud label={hud.label} locked={hud.locked} reps={hud.reps} activeMs={sess.activeMs} status={sess.status} ready={pose.state.status === 'ready' && cam.state.status === 'ready'}
            onStart={startWorkout} onPause={sess.pause} onResume={sess.resume} onFinish={finish} onFlip={cam.flip} onCancel={onClose} />
        </Stage>
      )}

      {stage === 'failed' && failure && (
        <Stage key="failed" className="ss-narrow ss-card"><DetectionError title={failure.title} message={failure.message} hint={failure.hint} actions={[
          { label: 'Retry Detection', icon: RefreshCw, variant: 'primary', onClick: retry },
          { label: 'Adjust Camera', icon: Settings2, onClick: adjust },
          { label: 'Select Exercise Manually', icon: ListChecks, onClick: () => { setMode(EXERCISE_LIST[0].id); adjust(); } },
          { label: 'Cancel', onClick: onClose },
        ]} /></Stage>
      )}

      {stage === 'review' && detected && (
        <Stage key="review" className="ss-narrow ss-card"><WorkoutConfirmForm detected={detected} values={form} onChange={(v) => { setForm(v); setErrors({}); }} categories={categories} errors={errors} editing={editing}
          onEdit={() => setEditing(true)} onConfirm={confirm} onRetry={() => { sess.reset(); newDetector(); setStage('live'); cam.start(); }} onCancel={onClose} busy={busy} /></Stage>
      )}
      </AnimatePresence>
    </div>
  );
}

export default function WorkoutScanner({ open, onClose, categories = [], onSaved }) {
  const [step, setStep] = useState(0);
  return (
    <ScanShell open={open} onClose={onClose} title="AI Workout Scanner" subtitle="Set up · track reps · review" steps={SHELL_STEPS} step={step}>
      <Body categories={categories} onClose={onClose} onSaved={onSaved} onStep={setStep} />
    </ScanShell>
  );
}