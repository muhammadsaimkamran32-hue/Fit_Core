import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import useOutsideClick from '../../hooks/useOutsideClick';
import { useNotifications } from '../../context/NotificationContext';
import { GROUP_META } from '../../utils/notifyMeta';
import { timeAgo } from '../../utils/format';

// User area: badge + dropdown (latest notifications). Admin area (abhi live notifications nahi): seedha link
export default function NotificationBell({ to }) {
  const ctx = useNotifications();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useOutsideClick(ref, () => setOpen(false), open);

  if (!ctx) return <Link to={to} className="btn-icon bell" aria-label="Notifications" style={{ width: 42, minHeight: 42 }}><Bell size={18} /></Link>;
  const { counts, recent, pulse, openNotification, markAllRead } = ctx;
  const badge = counts.total > 99 ? '99+' : counts.total;

  return (
    <div className="bell-wrap" ref={ref}>
      <button className="btn-icon bell" style={{ width: 42, minHeight: 42 }} onClick={() => setOpen((o) => !o)} aria-haspopup="true" aria-expanded={open} aria-label={counts.total ? `Notifications, ${counts.total} unread` : 'Notifications'}>
        <Bell size={18} key={pulse} className={pulse ? 'bell-ring' : ''} />
        {counts.total > 0 && <span className="bell-badge">{badge}</span>}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div className="bell-pop" initial={{ opacity: 0, y: -8, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.16 }}>
            <div className="bell-head">
              <div><b>Notifications</b><small className="dim" style={{ display: 'block' }}>{counts.total ? `${counts.total} unread` : 'You are all caught up'}</small></div>
              {counts.total > 0 && <button className="link-btn" onClick={() => markAllRead()}><CheckCheck size={14} /> Mark all read</button>}
            </div>
            <div className="bell-list">
              {!recent.length && <p className="dim" style={{ padding: 22, textAlign: 'center' }}>No notifications yet</p>}
              {recent.map((n) => {
                const m = GROUP_META[n.category];
                return (
                  <button key={n.id} className={`bell-item ${n.read ? '' : 'unread'}`} onClick={() => { setOpen(false); openNotification(n); }}>
                    <span className={`gicon tone-${m.tone}`}><m.icon size={16} /></span>
                    <span className="grow"><b>{n.title}</b><small>{n.body}</small><em>{m.label} · {timeAgo(n.createdAt)}</em></span>
                    {!n.read && <i className="udot" />}
                  </button>
                );
              })}
            </div>
            <Link className="bell-foot" to="/notifications" onClick={() => setOpen(false)}>View all notifications</Link>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}