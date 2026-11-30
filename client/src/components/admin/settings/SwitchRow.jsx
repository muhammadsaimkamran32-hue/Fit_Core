import { motion } from 'framer-motion';

// Animated on/off row (spring knob)
export default function SwitchRow({ icon: Icon, title, description, checked, onChange, disabled, danger }) {
  return (
    <motion.div layout className={`ss-switch-row ${checked ? 'on' : ''} ${danger ? 'danger' : ''}`} whileHover={disabled ? undefined : { y: -1 }}>
      {Icon && <span className="ss-ico"><Icon size={18} /></span>}
      <div className="grow" style={{ minWidth: 0 }}>
        <b>{title}</b>
        {description && <small className="dim">{description}</small>}
      </div>
      <button type="button" role="switch" aria-checked={checked} aria-label={title} disabled={disabled} className={`ss-switch ${checked ? 'on' : ''}`} onClick={() => onChange(!checked)}>
        <motion.span layout transition={{ type: 'spring', stiffness: 600, damping: 32 }} />
      </button>
    </motion.div>
  );
}