import { useState } from 'react';
import { AlarmClock, Plus } from 'lucide-react';
import { usePageMeta } from '../../context/LayoutContext';
import useFetch from '../../hooks/useFetch';
import { useToast } from '../../context/ToastContext';
import { listReminders, toggleReminder, deleteReminder, testReminder } from '../../services/reminderService';
import ReminderCard from '../../components/reminders/ReminderCard';
import ReminderForm from '../../components/reminders/ReminderForm';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import ErrorState from '../../components/ui/ErrorState';
import Skeleton from '../../components/ui/Skeleton';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import { TEMPLATES, TYPES, daysLabel, fmt12 } from '../../utils/reminders';

export default function Reminders() {
  usePageMeta('Reminders', 'Stay on track with timely nudges.');
  const toast = useToast();
  const { data, loading, error, reload, setData } = useFetch(listReminders, []);
  const [form, setForm] = useState({ open: false, initial: null });
  const [del, setDel] = useState(null);
  const items = data?.items || [];
  const active = items.filter((r) => r.enabled).length;

  const openForm = (initial = null) => setForm({ open: true, initial });
  const toggle = async (r) => {
    setData({ ...data, items: items.map((x) => (x.id === r.id ? { ...x, enabled: !x.enabled } : x)) }); // turant
    try { await toggleReminder(r.id, !r.enabled); } catch (e) { toast.error(e.message); reload(); }
  };
  const test = async (r) => { try { await testReminder(r.id); } catch (e) { toast.error(e.message); } }; // popup + sound khud aayenge
  const remove = async () => { try { await deleteReminder(del.id); toast.success('Reminder deleted'); setDel(null); reload(); } catch (e) { toast.error(e.message); } };

  return (
    <>
      <div className="row between wrap">
        <span className="muted">{items.length ? `${active} of ${items.length} reminders on` : 'No reminders yet'}</span>
        <Button icon={Plus} onClick={() => openForm()} disabled={items.length >= (data?.max || 20)}>New reminder</Button>
      </div>

      <Card title="Quick add" action={<span className="muted">Tap to customise</span>}>
        <div className="tpl-grid">
          {TEMPLATES.map((t) => (
            <button key={t.title} className="tpl" onClick={() => openForm(t)}>
              <b>{t.title}</b><small className="dim">{TYPES[t.type].label} · {fmt12(t.time)}</small><small className="dim">{daysLabel(t.days)}</small>
            </button>
          ))}
        </div>
      </Card>

      {error && !data ? <Card><ErrorState message={error} onRetry={reload} /></Card>
        : loading && !data ? <Card><Skeleton height={90} /></Card>
        : !items.length ? <Card><EmptyState icon={AlarmClock} title="No reminders" text="Create one above. We will notify you at the right time, with a sound and popup." /></Card>
        : <div className="stack" style={{ gap: 12 }}>{items.map((r) => <ReminderCard key={r.id} r={r} onToggle={toggle} onEdit={openForm} onDelete={setDel} onTest={test} />)}</div>}

      <p className="dim" style={{ fontSize: 12 }}>Reminders arrive as notifications in the matching group (workout reminders in Workouts, water and meals in Nutrition). We skip a reminder if you have already done it, for example a workout already logged today.</p>

      <ReminderForm open={form.open} initial={form.initial} onClose={() => setForm({ open: false, initial: null })} onSaved={reload} />
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} onConfirm={remove} danger title="Delete reminder?" message={`"${del?.title}" will stop notifying you.`} confirmLabel="Delete" />
    </>
  );
}