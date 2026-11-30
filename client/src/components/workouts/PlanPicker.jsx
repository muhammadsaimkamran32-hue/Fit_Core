import { useState } from 'react';
import { Plus } from 'lucide-react';
import Modal from '../ui/Modal';
import Badge from '../ui/Badge';
import Button from '../ui/Button';
import EmptyState from '../ui/EmptyState';
import { adoptPlan } from '../../services/workoutService';
import { useToast } from '../../context/ToastContext';

// Admin ke ready-made plans: "Add" se apna copy ban jata hai
export default function PlanPicker({ open, onClose, templates, onAdded }) {
  const toast = useToast();
  const [busyId, setBusyId] = useState('');
  const add = async (t) => {
    setBusyId(t.id);
    try { await adoptPlan(t.id); toast.success(`${t.name} added to your routines`); onAdded(); } catch (err) { toast.error(err.message); } finally { setBusyId(''); }
  };
  return (
    <Modal open={open} onClose={onClose} title="Ready-made plans">
      <div className="stack" style={{ gap: 8, maxHeight: 400, overflowY: 'auto' }}>
        {!templates.length && <EmptyState title="No plans available" text="Plans published by FitTrack will appear here." />}
        {templates.map((t) => (
          <div className="row-card" key={t.id}>
            <div className="grow"><b style={{ display: 'block' }}>{t.name}</b><span className="dim" style={{ fontSize: 12 }}>{t.exercisesCount} exercises · {t.level}</span></div>
            <Badge variant="info">{t.categoryName}</Badge>
            <Button size="sm" variant="secondary" icon={Plus} loading={busyId === t.id} onClick={() => add(t)}>Add</Button>
          </div>
        ))}
      </div>
    </Modal>
  );
}   