import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Apple, Dumbbell, Mail, MapPin, Repeat, Clock } from 'lucide-react';
import Avatar from '../ui/Avatar';
import StatusBadge from '../ui/StatusBadge';
import { lastLogin } from '../../utils/format';

const W = 300, H = 330;

// User ke naam par cursor jaye to chhota profile card (photo, details, AI totals). Card par cursor jaye to khula rehta hai.
export default function UserHoverCard({ user, children }) {
  const [pos, setPos] = useState(null);
  const timer = useRef(null);
  const ref = useRef(null);

  const show = () => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const r = ref.current?.getBoundingClientRect();
      if (!r) return;
      const left = Math.max(8, Math.min(r.left, window.innerWidth - W - 8));
      const below = r.bottom + 10 + H < window.innerHeight;
      setPos({ left, ...(below ? { top: r.bottom + 10 } : { bottom: window.innerHeight - r.top + 10 }) });
    }, 120);
  };
  const hide = () => { clearTimeout(timer.current); timer.current = setTimeout(() => setPos(null), 140); };
  const keep = () => clearTimeout(timer.current);
  const t = user.totals || {};

  return (
    <>
      <span ref={ref} className="uh-trigger" onMouseEnter={show} onMouseLeave={hide} onFocus={show} onBlur={hide} tabIndex={0}>{children}</span>
      {createPortal(
        <AnimatePresence>
          {pos && (
            <motion.div className="uh-card" style={{ ...pos, width: W }} initial={{ opacity: 0, y: 8, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 6, scale: 0.97 }} transition={{ duration: 0.16 }} onMouseEnter={keep} onMouseLeave={hide}>
              <div className="uh-cover" />
              <div className="uh-top">
                <Avatar name={user.name} src={user.avatarUrl} size={64} className="uh-avatar" />
                {user.status && <StatusBadge status={user.status} />}
              </div>
              <div className="uh-name"><b>{user.name}</b>{user.username && <span>@{user.username}</span>}</div>
              <ul className="uh-info">
                {user.email && <li><Mail size={14} /><span>{user.email}</span></li>}
                {user.location && <li><MapPin size={14} /><span>{user.location}</span></li>}
                {user.id && <li><Clock size={14} /><span>Last login: {lastLogin(user.lastLoginAt)}</span></li>}
              </ul>
              {user.id && (
                <div className="uh-stats">
                  <div><Dumbbell size={14} /><b>{t.workouts || 0}</b><small>AI workouts</small></div>
                  <div><Repeat size={14} /><b>{t.reps || 0}</b><small>Total reps</small></div>
                  <div><Apple size={14} /><b>{t.meals || 0}</b><small>AI meals</small></div>
                </div>
              )}
              {user.id && <Link className="uh-link" to={`/admin/users/${user.id}/edit`}>View full profile →</Link>}
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </>
  );
}