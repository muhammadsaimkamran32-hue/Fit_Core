import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, LogOut, User, SlidersHorizontal, ShieldCheck } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import Avatar from '../ui/Avatar';
import useOutsideClick from '../../hooks/useOutsideClick';

export default function UserMenu({ user, variant, onLogout }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useOutsideClick(ref, () => setOpen(false), open);
  return (
    <div className="menu-wrap" ref={ref}>
      <button className="user-trigger" onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open}>
        <Avatar name={user?.name} src={user?.avatarUrl} size={32} />
        <span className="u-name">{user?.name?.split(' ')[0]}</span>
        <ChevronDown size={15} className="muted" />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div className="dropdown" role="menu" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.15 }}>
            <div style={{ padding: '8px 12px' }}>
              <b>{user?.name}</b>
              <div className="muted" style={{ fontSize: 12 }}>{user?.email}</div>
            </div>
            <hr />
            {variant === 'user' && (
              <>
                <Link to="/profile" onClick={() => setOpen(false)}><User size={16} />My Profile</Link>
                <Link to="/settings" onClick={() => setOpen(false)}><SlidersHorizontal size={16} />Settings</Link>
                <hr />
              </>
            )}
            {variant === 'admin' && (
              <>
                <Link to="/admin/account" onClick={() => setOpen(false)}><ShieldCheck size={16} />My Account</Link>
                <hr />
              </>
            )}
            <button onClick={onLogout}><LogOut size={16} />Sign out</button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}