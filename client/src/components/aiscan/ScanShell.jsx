import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { Check, ScanLine, X } from 'lucide-react';

// Shared animation variants (Food aur Workout dono scanner use karte hain)
export const item = { hidden: { opacity: 0, y: 22 }, show: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 260, damping: 26 } } };
export const group = { hidden: {}, show: { transition: { staggerChildren: 0.08, delayChildren: 0.12 } } };
const stageV = {
  hidden: { opacity: 0, y: 26, scale: 0.985 },
  show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.35, ease: [0.22, 1, 0.36, 1], staggerChildren: 0.1 } },
  exit: { opacity: 0, y: -14, scale: 0.99, transition: { duration: 0.18 } },
};

// Har stage (analyzing / result / saved ...) isi mein lipat kar aata hai: slide + fade, andar ke items ek ek karke
export function Stage({ children, className = '' }) {
  return <motion.div className={className} variants={stageV} initial="hidden" animate="show" exit="exit">{children}</motion.div>;
}

// Poori screen ka scanner: animated header, progress stepper, open/close transition
export default function ScanShell({ open, onClose, title, subtitle, steps, step, children }) {
  useEffect(() => {
    if (!open) return undefined;
    const esc = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', esc);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', esc); document.body.style.overflow = ''; };
  }, [open, onClose]);

  return createPortal(
    <MotionConfig reducedMotion="user">
      <AnimatePresence>
        {open && (
          <motion.div className="scan-screen" role="dialog" aria-modal="true" aria-label={title} initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.98 }} transition={{ duration: 0.25 }}>
            <header className="ss-head">
              <div className="ss-title">
                <motion.span className="ss-logo" initial={{ scale: 0, rotate: -90 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 300, damping: 18, delay: 0.1 }}><ScanLine size={18} /></motion.span>
                <div><h2>{title}</h2><small>{subtitle}</small></div>
              </div>
              <ol className="an-stepper" aria-label="Progress">
                {steps.map((s, i) => (
                  <li key={s} className={i < step ? 'done' : i === step ? 'now' : ''}>
                    <span className="an-dot">{i < step ? <Check size={13} strokeWidth={3} /> : i + 1}</span>
                    <em>{s}</em>
                    {i < steps.length - 1 && <span className="an-line"><motion.i initial={false} animate={{ scaleX: i < step ? 1 : 0 }} transition={{ duration: 0.5, ease: 'easeOut' }} /></span>}
                  </li>
                ))}
              </ol>
              <motion.button className="btn-icon" onClick={onClose} aria-label="Close scanner" whileHover={{ rotate: 90 }} whileTap={{ scale: 0.9 }}><X size={18} /></motion.button>
            </header>
            <main className="ss-main">{children}</main>
          </motion.div>
        )}
      </AnimatePresence>
    </MotionConfig>,
    document.body,
  );
}