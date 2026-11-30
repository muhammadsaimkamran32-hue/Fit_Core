import { AnimatePresence } from 'framer-motion';
import NotificationItem from './NotificationItem';

const dayKey = (d) => new Date(d).toDateString();
const label = (d) => {
  const key = dayKey(d);
  if (key === new Date().toDateString()) return 'Today';
  if (key === new Date(Date.now() - 86400000).toDateString()) return 'Yesterday';
  return new Date(d).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
};

// Din ke hisaab se sections: Today / Yesterday / date
export default function NotificationList({ items, expandedId, highlightId, onToggle, onRead, onDelete }) {
  const sections = [];
  items.forEach((n) => {
    const l = label(n.createdAt);
    const last = sections[sections.length - 1];
    if (last && last.label === l) last.items.push(n); else sections.push({ label: l, items: [n] });
  });
  return (
    <div className="stack" style={{ gap: 18 }}>
      {sections.map((s) => (
        <section key={s.label}>
          <h4 className="nday">{s.label}</h4>
          <ul className="nlist">
            <AnimatePresence initial={false}>
              {s.items.map((n) => <NotificationItem key={n.id} n={n} expanded={expandedId === n.id} highlight={highlightId === n.id} onToggle={() => onToggle(n)} onRead={(r) => onRead(n, r)} onDelete={() => onDelete(n)} />)}
            </AnimatePresence>
          </ul>
        </section>
      ))}
    </div>
  );
}