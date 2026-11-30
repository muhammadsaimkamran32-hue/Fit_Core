import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';

export default function GlobalSearchBox({ placeholder, target }) {
  const [q, setQ] = useState('');
  const nav = useNavigate();
  const submit = (e) => {
    e.preventDefault();
    if (q.trim()) {
      nav(`${target}?${target === '/search' ? 'q' : 'search'}=${encodeURIComponent(q.trim())}`);
      setQ('');
    }
  };
  return (
    <form className="top-search" onSubmit={submit} role="search">
      <Search size={16} />
      <input className="input" placeholder={placeholder} value={q} onChange={(e) => setQ(e.target.value)} aria-label={placeholder} />
    </form>
  );
}