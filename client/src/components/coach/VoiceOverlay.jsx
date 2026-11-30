import { AnimatePresence, motion } from 'framer-motion';
import { Check, X } from 'lucide-react';
import CoachOrb from './CoachOrb';
import '../../styles/coach-voice.css';

// Waveform ki 27 lakeerein (fixed pattern, random nahi)
const BARS = Array.from({ length: 27 }, (_, i) => ({ d: ((i * 37) % 11) / 11, h: 0.4 + (((i * 53) % 7) / 7) * 0.6 }));
const ORIGIN = '88% 94%'; // mic button ka kona: yahin se gola phailta hai

export default function VoiceOverlay({ open, heard, langLabel, onDone, onCancel, rm }) {
  const talking = Boolean(String(heard || '').trim());
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="voice"
          className={`cv${talking ? ' talk' : ''}`}
          role="dialog"
          aria-label="Voice input"
          initial={rm ? { opacity: 0 } : { clipPath: `circle(0% at ${ORIGIN})` }}
          animate={rm ? { opacity: 1 } : { clipPath: `circle(150% at ${ORIGIN})` }}
          exit={rm ? { opacity: 0 } : { clipPath: `circle(0% at ${ORIGIN})` }}
          transition={{ duration: 0.55, ease: [0.2, 0.8, 0.2, 1] }}
        >
          <i className="cv-blob a" aria-hidden="true" />
          <i className="cv-blob b" aria-hidden="true" />

          <div className="cv-top">
            <span className="cv-chip">{langLabel || 'Voice'}</span>
            <button type="button" className="cv-btn sm" onClick={onCancel} aria-label="Cancel voice input"><X size={16} /></button>
          </div>

          <div className="cv-mid">
            <motion.div className="cv-stage" initial={rm ? false : { scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.15, type: 'spring', stiffness: 220, damping: 20 }}>
              <i className="cv-glow" aria-hidden="true" />
              <i className="cv-pulse" aria-hidden="true" />
              <i className="cv-pulse p2" aria-hidden="true" />
              <i className="cv-ring r1" aria-hidden="true" />
              <i className="cv-ring r2" aria-hidden="true" />
              <i className="cv-ring r3" aria-hidden="true" />
              <div className="cv-orb"><CoachOrb size={118} state="listening" /></div>
            </motion.div>

            <motion.div className="cv-copy" initial={rm ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3, duration: 0.3 }}>
              <h3>{talking ? 'Listening…' : 'Ask me anything'}</h3>
              <p dir="auto" className={`cv-text${talking ? ' on' : ''}`} aria-live="polite">
                {talking ? heard : 'Speak in Urdu or English. I am listening.'}
              </p>
            </motion.div>

            <div className="cv-wave" aria-hidden="true">
              {BARS.map((b, i) => <i key={i} style={{ '--d': b.d, '--h': b.h }} />)}
            </div>
          </div>

          <motion.div className="cv-ctl" initial={rm ? false : { opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35, type: 'spring', stiffness: 300, damping: 24 }}>
            <button type="button" className="cv-btn" onClick={onCancel} aria-label="Cancel"><X size={20} /></button>
            <button type="button" className="cv-btn cv-done" onClick={onDone} aria-label="Finish and send"><Check size={30} strokeWidth={3} /></button>
            <span className="cv-spacer" aria-hidden="true" />
          </motion.div>
          <small className="cv-hint">Stops by itself when you finish speaking</small>
        </motion.div>
      )}
    </AnimatePresence>
  );
}