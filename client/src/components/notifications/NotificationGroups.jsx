import { BellRing } from 'lucide-react';
import { GROUP_META, GROUP_ORDER } from '../../utils/notifyMeta';

// Left side: All + har group, unread count ke saath (count padhne par kam hota hai, naye aane par badhta hai)
export default function NotificationGroups({ value, counts, onChange }) {
  const row = (key, label, Icon, tone, n) => (
    <button key={key} className={`ngroup ${value === key ? 'on' : ''}`} onClick={() => onChange(key)} aria-pressed={value === key}>
      <span className={`gicon tone-${tone}`}><Icon size={16} /></span>
      <span className="grow">{label}</span>
      {n > 0 && <span className="count-pill">{n > 99 ? '99+' : n}</span>}
    </button>
  );
  return (
    <nav className="ngroups" aria-label="Notification groups">
      {row('all', 'All notifications', BellRing, 'neutral', counts.total)}
      {GROUP_ORDER.map((k) => row(k, GROUP_META[k].label, GROUP_META[k].icon, GROUP_META[k].tone, counts.byCategory[k] || 0))}
    </nav>
  );
}