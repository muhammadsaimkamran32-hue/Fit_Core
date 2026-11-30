import { motion } from 'framer-motion';
import { RotateCcw } from 'lucide-react';

export function ResetLink({ onClick }) {
  return <button type="button" className="link-btn" onClick={onClick}><RotateCcw size={13} /> Reset to defaults</button>;
}

// Settings ka animated card: icon + title + description + (optional) action
export default function SettingsSection({ icon: Icon, title, description, action, children, delay = 0 }) {
  return (
    <motion.section className="ss-section" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay, duration: 0.35, ease: 'easeOut' }}>
      <header className="ss-section-head">
        {Icon && <span className="ss-ico"><Icon size={18} /></span>}
        <div><h3>{title}</h3>{description && <p>{description}</p>}</div>
        {action && <span className="push">{action}</span>}
      </header>
      {children}
    </motion.section>
  );
}