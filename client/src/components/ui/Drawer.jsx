import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';

// side="left" => mobile navigation drawer, side="bottom" => bottom sheet (baad mein detail panels ke liye)
// createPortal: drawer seedha <body> mein render hota hai, isliye parent ki CSS/stacking uspe asar nahi karti
export default function Drawer({ open, onClose, side = 'left', children }) {
  useEffect(() => {
    if (!open) return undefined;
    const esc = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', esc);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', esc); document.body.style.overflow = ''; };
  }, [open, onClose]);

  const bottom = side === 'bottom';
  const panelStyle = bottom
    ? { position: 'fixed', left: 0, right: 0, bottom: 0, maxHeight: '88vh', overflowY: 'auto', zIndex: 1010, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '22px 22px 0 0', padding: 18 }
    : { position: 'fixed', top: 0, bottom: 0, left: 0, width: 'min(300px, 86vw)', overflowY: 'auto', zIndex: 1010, background: 'var(--bg)', borderRight: '1px solid var(--border-soft)' };

  return createPortal(
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            key="ov"
            style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.66)', backdropFilter: 'blur(4px)', zIndex: 1000 }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.aside
            key="panel"
            style={panelStyle}
            initial={bottom ? { y: '100%' } : { x: '-100%' }}
            animate={bottom ? { y: 0 } : { x: 0 }}
            exit={bottom ? { y: '100%' } : { x: '-100%' }}
            transition={{ type: 'tween', duration: 0.26 }}
          >
            {children}
          </motion.aside>
        </>
      )}
    </AnimatePresence>,
    document.body
  );
}