import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { useNotifications } from '../../context/NotificationContext';
import { GROUP_META } from '../../utils/notifyMeta';

const LIFE = 6500;

function Toast({ n, onClose, onOpen }) {
  const [paused, setPaused] = useState(false);
  const meta = GROUP_META[n.category];
  const Icon = meta.icon;
  useEffect(() => {
    if (paused) return undefined;
    const t = setTimeout(onClose, LIFE);
    return () => clearTimeout(t);
  }, [paused]); // eslint-disable-line
  return (
    <motion.div layout initial={{ opacity: 0, x: 60, scale: 0.96 }} animate={{ opacity: 1, x: 0, scale: 1 }} exit={{ opacity: 0, x: 60, scale: 0.96 }} transition={{ type: 'spring', stiffness: 380, damping: 32 }}
      className={`ntoast tone-${meta.tone}`} role="status" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      <button className="ntoast-main" onClick={() => onOpen(n)} aria-label={`${n.title}. Open`}>
        <span className={`gicon tone-${meta.tone}`}><Icon size={18} /></span>
        <span className="ntoast-text">
          <small className="ntoast-group">{meta.label} · now</small>
          <b>{n.title}</b>
          {n.body && <span>{n.body}</span>}
        </span>
      </button>
      <button className="ntoast-x" onClick={onClose} aria-label="Dismiss"><X size={15} /></button>
      <i className={`ntoast-bar ${paused ? 'paused' : ''}`} style={{ animationDuration: `${LIFE}ms` }} key={String(paused)} />
    </motion.div>
  );
}

// Naya notification aate hi screen ke corner mein popup (hover par ruk jata hai, click par us group mein khulta hai)
export default function NotificationToasts() {
  const { toasts, dismissToast, openNotification } = useNotifications();
  return (
    <div className="ntoast-stack" aria-live="polite">
      <AnimatePresence initial={false}>
        {toasts.map((n) => <Toast key={n.id} n={n} onClose={() => dismissToast(n.id)} onOpen={(x) => { dismissToast(x.id); openNotification(x); }} />)}
      </AnimatePresence>
    </div>
  );
}