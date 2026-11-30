import { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import Modal from '../ui/Modal';
import Input from '../ui/Input';
import Badge from '../ui/Badge';
import Button from '../ui/Button';
import LoadingState from '../ui/LoadingState';
import useDebounce from '../../hooks/useDebounce';
import { searchExercises } from '../../services/workoutService';

// Catalogue se exercise chuno (sirf enabled exercises aate hain)
export default function ExercisePicker({ open, onClose, pickedIds, onPick }) {
  const [q, setQ] = useState('');
  const [state, setState] = useState({ items: [], loading: false });
  const dq = useDebounce(q, 300);
  useEffect(() => {
    if (!open) return;
    setState((s) => ({ ...s, loading: true }));
    searchExercises(dq).then((d) => setState({ items: d.items, loading: false })).catch(() => setState({ items: [], loading: false }));
  }, [open, dq]);
  return (
    <Modal open={open} onClose={onClose} title="Add exercise">
      <div className="stack">
        <Input autoFocus placeholder="Search exercises" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search exercises" />
        <div className="stack" style={{ gap: 6, maxHeight: 320, overflowY: 'auto' }}>
          {state.loading ? <LoadingState /> : state.items.map((x) => (
            <button type="button" key={x.id} className="row-card" onClick={() => onPick(x)}>
              <span className="grow"><b style={{ display: 'block' }}>{x.name}</b><span className="dim" style={{ fontSize: 12 }}>{x.categoryName} · {x.muscleGroup} · {x.equipment}</span></span>
              {pickedIds.includes(x.id) ? <Badge variant="success">Added</Badge> : <Plus size={16} />}
            </button>
          ))}
          {!state.loading && !state.items.length && <div className="dim" style={{ textAlign: 'center', padding: 16 }}>No exercises found</div>}
        </div>
        <div className="row" style={{ justifyContent: 'flex-end' }}><Button onClick={onClose}>Done</Button></div>
      </div>
    </Modal>
  );
}