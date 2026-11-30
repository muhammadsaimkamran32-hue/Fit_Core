import { Inbox } from 'lucide-react';

export default function EmptyState({ icon: Icon = Inbox, title, text, action }) {
  return (
    <div className="empty">
      <div className="e-icon"><Icon size={24} /></div>
      <h3>{title}</h3>
      {text && <p style={{ maxWidth: 360 }}>{text}</p>}
      {action}
    </div>
  );
}