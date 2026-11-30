import { Trash2 } from 'lucide-react';

// Routine editor ki ek exercise row: sets, reps, weight, notes
export default function ExerciseRow({ index, row, onChange, onRemove }) {
  const set = (k) => (e) => onChange({ ...row, [k]: e.target.value });
  return (
    <div className="ex-row">
      <span className="plan-no">{index + 1}</span>
      <b className="ex-name truncate">{row.name}</b>
      <label className="ex-f"><small>Sets</small><input className="input mini" type="number" min="1" max="20" value={row.sets} onChange={set('sets')} /></label>
      <label className="ex-f"><small>Reps</small><input className="input mini" type="number" min="1" max="100" value={row.reps} onChange={set('reps')} /></label>
      <label className="ex-f"><small>Weight (kg)</small><input className="input mini" type="number" min="0" max="1000" step="0.5" value={row.weight} onChange={set('weight')} /></label>
      <label className="ex-f ex-notes"><small>Notes</small><input className="input" maxLength={100} placeholder="Optional" value={row.notes} onChange={set('notes')} /></label>
      <button type="button" className="btn-icon" onClick={onRemove} aria-label={`Remove ${row.name}`}><Trash2 size={15} /></button>
    </div>
  );
}