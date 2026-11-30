import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import Card from '../ui/Card';
import { FAQ } from '../../utils/support';

// Common sawal: accordion
export default function FaqList() {
  const [open, setOpen] = useState(0);
  return (
    <Card title="Help center" action={<span className="muted">Quick answers</span>}>
      <div className="faq">
        {FAQ.map(([q, a], i) => (
          <div className={`faq-item ${open === i ? 'open' : ''}`} key={q}>
            <button onClick={() => setOpen(open === i ? -1 : i)} aria-expanded={open === i}><span>{q}</span><ChevronDown size={16} /></button>
            {open === i && <p>{a}</p>}
          </div>
        ))}
      </div>
    </Card>
  );
}