// All / Workouts / Nutrition / Users - har tab ke saath count
export default function ResultTabs({ counts, value, onChange }) {
  const tabs = [['all', 'All', counts.total], ['workouts', 'Workouts', counts.workouts], ['nutrition', 'Nutrition', counts.nutrition], ['users', 'Users', counts.users]];
  return (
    <div className="pills" role="tablist" aria-label="Result type">
      {tabs.map(([k, l, n]) => <button key={k} className={value === k ? 'on' : ''} onClick={() => onChange(k)}>{l} · {n}</button>)}
    </div>
  );
}