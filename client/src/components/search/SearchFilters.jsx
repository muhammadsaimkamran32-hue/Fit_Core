import { useEffect, useState } from 'react';
import Card from '../ui/Card';
import Button from '../ui/Button';
import Select from '../ui/Select';
import { MEALS } from '../../utils/constants';

// Draft filters: "Apply Filters" dabane par hi search chalta hai
export default function SearchFilters({ categories, value, onApply }) {
  const [f, setF] = useState(value);
  useEffect(() => setF(value), [value]);
  const toggle = (k, v) => setF({ ...f, [k]: f[k] === v ? '' : v });
  return (
    <Card title="Filters" action={<button className="link-btn" onClick={() => { const c = { category: '', meal: '', range: '30', sort: 'recent' }; setF(c); onApply(c); }}>Clear all</button>}>
      <div className="stack" style={{ gap: 14 }}>
        <div><div className="label" style={{ marginBottom: 8 }}>Workout Category</div><div className="pills small">{categories.map((c) => <button key={c.id} className={f.category === c.id ? 'on' : ''} onClick={() => toggle('category', c.id)}>{c.name}</button>)}</div></div>
        <div><div className="label" style={{ marginBottom: 8 }}>Meal Type</div><div className="pills small">{MEALS.map(([v, l]) => <button key={v} className={f.meal === v ? 'on' : ''} onClick={() => toggle('meal', v)}>{l}</button>)}</div></div>
        <div className="field"><label htmlFor="sf-range">Date Range</label><Select id="sf-range" value={f.range} onChange={(e) => setF({ ...f, range: e.target.value })}><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option><option value="all">All time</option></Select></div>
        <div className="field"><label htmlFor="sf-sort">Sort By</label><Select id="sf-sort" value={f.sort} onChange={(e) => setF({ ...f, sort: e.target.value })}><option value="recent">Most recent</option><option value="oldest">Oldest first</option></Select></div>
        <Button variant="secondary" block onClick={() => onApply(f)}>Apply Filters</Button>
      </div>
    </Card>
  );
}