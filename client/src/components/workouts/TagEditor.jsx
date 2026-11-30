import { useState } from 'react';
import { X } from 'lucide-react';

// #push #chest jaise tags: Enter, comma ya space se add
export default function TagEditor({ tags, onChange, max = 8 }) {
  const [text, setText] = useState('');
  const add = () => {
    const t = text.trim().replace(/^#/, '').toLowerCase().replace(/\s+/g, '-').slice(0, 20);
    if (t && !tags.includes(t) && tags.length < max) onChange([...tags, t]);
    setText('');
  };
  return (
    <div className="tag-box">
      {tags.map((t) => <span className="tag" key={t}>#{t}<button type="button" onClick={() => onChange(tags.filter((x) => x !== t))} aria-label={`Remove ${t}`}><X size={12} /></button></span>)}
      <input value={text} placeholder={tags.length < max ? 'Add a tag' : ''} disabled={tags.length >= max} aria-label="Add a tag"
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => { if (['Enter', ',', ' '].includes(e.key)) { e.preventDefault(); add(); } else if (e.key === 'Backspace' && !text && tags.length) onChange(tags.slice(0, -1)); }}
        onBlur={add} />
    </div>
  );
}