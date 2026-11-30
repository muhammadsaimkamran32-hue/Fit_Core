import { Link } from 'react-router-dom';
import { Mail, MailOpen, Trash2 } from 'lucide-react';
import { motion } from 'framer-motion';
import Badge from '../ui/Badge';
import { GROUP_META, openLabel } from '../../utils/notifyMeta';
import { timeAgo } from '../../utils/format';

export default function NotificationItem({ n, expanded, highlight, onToggle, onRead, onDelete }) {
  const m = GROUP_META[n.category];
  const Icon = m.icon;
  return (
    <motion.li layout id={`n-${n.id}`} className={`nitem ${n.read ? '' : 'unread'} ${expanded ? 'open' : ''} ${highlight ? 'hl' : ''}`} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: -20 }}>
      <button className="nitem-head" onClick={onToggle} aria-expanded={expanded}>
        <span className={`gicon tone-${m.tone}`}><Icon size={17} /></span>
        <span className="grow">
          <b>{n.title}</b>
          {!expanded && n.body && <small>{n.body}</small>}
        </span>
        <span className="nitem-meta">
          {n.priority === 'high' && <Badge variant="warning">Important</Badge>}
          <time dateTime={n.createdAt} title={new Date(n.createdAt).toLocaleString()}>{timeAgo(n.createdAt)}</time>
          {!n.read && <i className="udot" aria-label="Unread" />}
        </span>
      </button>
      {expanded && (
        <div className="nitem-body">
          <p>{n.body || 'No additional details.'}</p>
          <div className="row wrap" style={{ gap: 8 }}>
            {n.link && <Link className="btn btn-primary btn-sm" to={n.link}>{openLabel(n.link)}</Link>}
            <button className="btn btn-secondary btn-sm" onClick={() => onRead(!n.read)}>{n.read ? <><Mail size={14} /> Mark as unread</> : <><MailOpen size={14} /> Mark as read</>}</button>
            <button className="btn btn-ghost btn-sm" onClick={onDelete}><Trash2 size={14} /> Delete</button>
            <span className="dim" style={{ fontSize: 12, marginLeft: 'auto' }}>{new Date(n.createdAt).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}</span>
          </div>
        </div>
      )}
    </motion.li>
  );
}