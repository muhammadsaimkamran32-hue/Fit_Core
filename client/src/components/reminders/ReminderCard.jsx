import { AlarmClock, Apple, Dumbbell, Droplet, Pencil, Scale, Send, Target, Trash2 } from 'lucide-react';
import Toggle from '../ui/Toggle';
import { DAY_LABELS, DAY_NAMES, daysLabel, fmt12, nextLabel } from '../../utils/reminders';

const ICONS = { workout: Dumbbell, meal: Apple, water: Droplet, weigh_in: Scale, goal: Target, custom: AlarmClock };

export default function ReminderCard({ r, onToggle, onEdit, onDelete, onTest }) {
  const Icon = ICONS[r.type] || AlarmClock;
  return (
    <article className={`rcard ${r.enabled ? '' : 'off'}`}>
      <span className="gicon big tone-green"><Icon size={20} /></span>
      <div className="grow" style={{ minWidth: 0 }}>
        <div className="row" style={{ gap: 8 }}><b className="truncate">{r.title}</b><span className="count-pill soft">{r.typeLabel}</span></div>
        <div className="rtime">{fmt12(r.time)} · <span className="muted">{daysLabel(r.days)}</span></div>
        <div className="daychips mini" aria-label={daysLabel(r.days)}>{DAY_LABELS.map((l, d) => <span key={d} className={r.days.includes(d) ? 'on' : ''} title={DAY_NAMES[d]}>{l}</span>)}</div>
        <small className="dim">{r.enabled ? `Next: ${nextLabel(r.time, r.days)}` : 'Paused'}{r.emailToo ? ' · email on' : ''}</small>
      </div>
      <div className="rcard-actions">
        <Toggle checked={r.enabled} onChange={() => onToggle(r)} label={`${r.title} on or off`} />
        <span className="row" style={{ gap: 2 }}>
          <button className="btn-icon" onClick={() => onTest(r)} aria-label={`Send test for ${r.title}`} title="Send test notification"><Send size={15} /></button>
          <button className="btn-icon" onClick={() => onEdit(r)} aria-label={`Edit ${r.title}`}><Pencil size={15} /></button>
          <button className="btn-icon" onClick={() => onDelete(r)} aria-label={`Delete ${r.title}`}><Trash2 size={15} /></button>
        </span>
      </div>
    </article>
  );
}