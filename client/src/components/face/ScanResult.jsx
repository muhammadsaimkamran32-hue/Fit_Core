// client/src/components/face/ScanResult.jsx
// Full-screen natija: IDENTITY VERIFIED (green) / IDENTITY NOT VERIFIED (red) / warning (amber).
import { useMemo } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Check, TriangleAlert, X } from 'lucide-react';
import { Brackets, Gauge, WireHead } from './FaceArt';

const VIEW = {
  VERIFIED: { tone: 'ok', title: 'IDENTITY VERIFIED', sub: 'ACCESS GRANTED', text: 'Welcome to Your Fitness Dashboard', cta: 'Open my dashboard' },
  ENROLLED: { tone: 'ok', title: 'FACE REGISTERED', sub: 'BIOMETRIC PROFILE SAVED', text: 'Your face is registered. You can now use FaceScan to verify your identity.', cta: 'Continue' },
  FACE_MISMATCH: { tone: 'bad', title: 'IDENTITY NOT VERIFIED', sub: 'ACCESS DENIED', text: 'The detected face does not match your registered account.' },
  LIVENESS_FAILED: { tone: 'warn', title: 'LIVENESS CHECK FAILED', sub: 'PLEASE TRY AGAIN', text: 'Follow the on-screen steps and keep your face in the frame.' },
  FACE_NOT_DETECTED: { tone: 'warn', title: 'FACE NOT DETECTED', sub: 'PLEASE TRY AGAIN', text: 'We could not see your face clearly. Try again in good light, facing the camera.' },
  VERIFICATION_FAILED: { tone: 'bad', title: 'VERIFICATION FAILED', sub: 'ACCESS DENIED', text: 'Verification could not be completed. Please try again.' },
};

export const toneOf = (result) => (VIEW[result] || VIEW.VERIFICATION_FAILED).tone;

const range = (frames, k) => {
  const v = (frames || []).map((f) => f[k]).filter((x) => typeof x === 'number');
  return v.length ? `${Math.min(...v).toFixed(2)} .. ${Math.max(...v).toFixed(2)}` : 'n/a';
};
const seq = (frames, k, every = 4) =>
  (frames || []).filter((_, i) => i % every === 0).map((f) => (typeof f[k] === 'number' ? f[k].toFixed(2) : '-')).join(' ');

// Peeche tairte 0/1 (deterministic, har render par wahi)
const Digits = () => {
  const items = useMemo(() => {
    let s = 7;
    const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    return Array.from({ length: 64 }, (_, i) => ({ i, x: rnd() * 100, y: rnd() * 100, d: rnd() * 6, t: rnd() > 0.5 ? '1' : '0', o: 0.18 + rnd() * 0.4 }));
  }, []);
  return (
    <div className="fx-digits" aria-hidden="true">
      {items.map((d) => <span key={d.i} style={{ left: `${d.x}%`, top: `${d.y}%`, animationDelay: `${d.d}s`, opacity: d.o }}>{d.t}</span>)}
    </div>
  );
};

export default function ScanResult({ result, message, debug, onRetry, onDone }) {
  const reduce = useReducedMotion();
  const v = VIEW[result] || VIEW.VERIFICATION_FAILED;
  const Icon = v.tone === 'ok' ? Check : v.tone === 'warn' ? TriangleAlert : X;
  const text = message && v.tone !== 'ok' && message !== v.text ? message : v.text;
  const shake = v.tone === 'bad' && !reduce ? { x: [0, -8, 8, -6, 6, 0] } : {};

  return (
    <div className={`fx-result fx-${v.tone}`} role="status">
      <Digits />
      <div className="fx-rcopy">
        <motion.div className="fx-eyebrow" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.1 }}>{v.tone === 'ok' ? 'BIOMETRIC CHECK COMPLETE' : 'BIOMETRIC CHECK'}</motion.div>
        <motion.h1 className="fx-rtitle" initial={{ opacity: 0, x: -24 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.15, duration: 0.45 }}>{v.title}</motion.h1>
        <motion.div className="fx-rsub" initial={{ opacity: 0, x: -24 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.28, duration: 0.45 }}>{v.sub}</motion.div>
        <motion.p className="fx-rtext" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.45 }}>{text}</motion.p>

        {debug && (
          <pre className="fx-debug">
{`DEBUG (sirf development)
steps  : ${(debug.steps || []).join(' > ') || '-'}
reason : ${debug.reason || '-'}
yaw    : ${range(debug.frames, 'yaw')}
pitch  : ${range(debug.frames, 'pitch')}
ear    : ${range(debug.frames, 'ear')}
frames : ${(debug.frames || []).length}
antispoof: ${debug.spoof && debug.spoof.score != null ? debug.spoof.score.toFixed(2) : 'n/a'}
yaw seq: ${seq(debug.frames, 'yaw')}
ear seq: ${seq(debug.frames, 'ear')}`}
          </pre>
        )}

        <motion.div className="fx-actions" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6 }}>
          {v.tone === 'ok' ? (
            <button type="button" className="fx-btn primary big" onClick={onDone}>{v.cta}</button>
          ) : (
            <>
              <button type="button" className="fx-btn primary big" onClick={onRetry}>Try again</button>
              <button type="button" className="fx-btn ghost" onClick={onDone}>Close</button>
            </>
          )}
        </motion.div>
      </div>

      <div className="fx-rart">
        <motion.div className="fx-rframe" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1, ...shake }} transition={{ duration: 0.5, x: { delay: 0.5, duration: 0.5 } }}>
          <Brackets size={46} className="round" />
          <WireHead />
          <motion.div className="fx-rbadge" initial={{ scale: 0, rotate: -90 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 220, damping: 14, delay: 0.4 }}>
            <span className="fx-pulse" /><Icon size={34} strokeWidth={2.6} />
          </motion.div>
        </motion.div>
        <div className="fx-floor" aria-hidden="true" />
        {v.tone === 'ok' && <div className="fx-rgauges"><Gauge value={100} label="PASS" sub="IDENTITY" size={84} /></div>}
      </div>
    </div>
  );
}