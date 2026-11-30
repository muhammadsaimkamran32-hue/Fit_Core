// All + category pills (Strength, Cardio...) - PDF ki tarah
export default function WorkoutFilters({ categories, value, onChange }) {
  return (
    <div className="pills" role="tablist" aria-label="Workout type">
      <button className={value === '' ? 'on' : ''} onClick={() => onChange('')}>All</button>
      {categories.map((c) => <button key={c.id} className={value === c.id ? 'on' : ''} onClick={() => onChange(c.id)}>{c.name}</button>)}
    </div>
  );
}