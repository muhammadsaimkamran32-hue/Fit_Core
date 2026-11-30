import { AnimatePresence, motion } from 'framer-motion';
import { Pause, Play, Square, SwitchCamera } from 'lucide-react';
import Button from '../ui/Button';

export const fmtClock = (ms) => { const s = Math.floor(ms / 1000); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };

// Live exercise, reps aur active timer + controls. Rep badhne par number upar se aata hai.
export default function WorkoutHud({ label, locked, reps, activeMs, status, ready, onStart, onPause, onResume, onFinish, onFlip, onCancel }) {
  return (
    <div className="stack" style={{ gap: 12 }}>
      <div className="hud">
        <div><span>Exercise</span><b style={{ fontSize: 14, minHeight: 24, display: 'grid', placeItems: 'center' }}>{label}{!locked && status !== 'idle' ? ' …' : ''}</b></div>
        <div className="big">
          <span>Reps</span>
          <b className="an-reps">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span key={reps} initial={{ y: 22, opacity: 0, scale: 0.7 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: -22, opacity: 0, scale: 0.7 }} transition={{ type: 'spring', stiffness: 420, damping: 26 }}>{reps}</motion.span>
            </AnimatePresence>
          </b>
        </div>
        <div><span>Active time</span><b>{fmtClock(activeMs)}</b></div>
      </div>
      <div className="scan-actions">
        {status === 'idle' && <Button icon={Play} onClick={onStart} disabled={!ready}>{ready ? 'Start Workout' : 'Getting ready…'}</Button>}
        {status === 'running' && <Button variant="secondary" icon={Pause} onClick={onPause}>Pause</Button>}
        {status === 'paused' && <Button icon={Play} onClick={onResume}>Resume</Button>}
        {(status === 'running' || status === 'paused') && <Button icon={Square} onClick={onFinish}>Finish</Button>}
        <Button variant="secondary" icon={SwitchCamera} onClick={onFlip}>Flip Camera</Button>
        <Button variant="secondary" onClick={onCancel}>Cancel</Button>
      </div>
    </div>
  );
}