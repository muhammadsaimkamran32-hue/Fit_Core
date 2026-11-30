import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import Button from '../ui/Button';

export default function SearchBar({ value, onSubmit }) {
  const [q, setQ] = useState(value);
  useEffect(() => setQ(value), [value]);
  return (
    <form className="row" onSubmit={(e) => { e.preventDefault(); onSubmit(q.trim()); }} role="search">
      <div className="input-wrap grow"><span className="input-icon"><Search size={17} /></span><input className="input has-icon" style={{ minHeight: 52 }} placeholder="Search workouts, meals and people" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" autoFocus /></div>
      <Button type="submit" style={{ minHeight: 52 }}>Search</Button>
    </form>
  );
}