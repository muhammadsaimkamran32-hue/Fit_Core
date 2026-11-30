import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Lock, RotateCcw, Send } from 'lucide-react';
import Card from '../ui/Card';
import Button from '../ui/Button';
import Badge from '../ui/Badge';
import Textarea from '../ui/Textarea';
import { replyTicket, setTicketStatus } from '../../services/ticketService';
import { useToast } from '../../context/ToastContext';
import { STATUS, catLabel } from '../../utils/support';

const when = (d) => new Date(d).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

// Ticket ki conversation: staff ke jawab left, aapke right
export default function TicketThread({ ticket, onChanged, onBack }) {
  const toast = useToast();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState('');
  const end = useRef(null);
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [ticket.messages.length, ticket.id]);

  const send = async () => {
    if (!text.trim()) return;
    setBusy('send');
    try { await replyTicket(ticket.id, text); setText(''); onChanged(); } catch (e) { toast.error(e.message); } finally { setBusy(''); }
  };
  const status = async (s) => { setBusy(s); try { await setTicketStatus(ticket.id, s); toast.success(s === 'closed' ? 'Ticket closed' : 'Ticket reopened'); onChanged(); } catch (e) { toast.error(e.message); } finally { setBusy(''); } };
  const closed = ticket.status === 'closed';

  return (
    <Card>
      <div className="row between wrap" style={{ gap: 10, marginBottom: 14 }}>
        <div className="row" style={{ gap: 10, minWidth: 0 }}>
          {onBack && <button className="btn-icon" onClick={onBack} aria-label="Back to tickets"><ArrowLeft size={17} /></button>}
          <div style={{ minWidth: 0 }}><h3 className="truncate">{ticket.subject}</h3><small className="dim">{ticket.code} · {catLabel(ticket.category)} · opened {when(ticket.createdAt)}</small></div>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <Badge variant={STATUS[ticket.status].variant}>{STATUS[ticket.status].label}</Badge>
          {!closed && <Button size="sm" variant="ghost" icon={Lock} loading={busy === 'closed'} onClick={() => status('closed')}>Close</Button>}
          {['resolved', 'closed'].includes(ticket.status) && <Button size="sm" variant="secondary" icon={RotateCcw} loading={busy === 'open'} onClick={() => status('open')}>Reopen</Button>}
        </div>
      </div>

      <div className="chat">
        {ticket.messages.map((m) => (
          <div key={m.id} className={`bubble ${m.from}`}>
            <small>{m.author} · {when(m.createdAt)}</small>
            <p>{m.body}</p>
          </div>
        ))}
        <div ref={end} />
      </div>

      {ticket.status === 'resolved' && <p className="muted" style={{ fontSize: 12.5, margin: '10px 0 0' }}>Marked as resolved. If it is not fixed, just reply below and we will reopen it.</p>}
      {closed ? <p className="muted" style={{ marginTop: 14 }}>This ticket is closed. Reopen it to continue the conversation.</p> : (
        <div className="stack" style={{ marginTop: 14, gap: 8 }}>
          <Textarea rows={3} maxLength={2000} placeholder="Write a reply..." value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) send(); }} aria-label="Reply" />
          <div className="row between"><small className="dim">Ctrl + Enter to send</small><Button icon={Send} loading={busy === 'send'} disabled={!text.trim()} onClick={send}>Send reply</Button></div>
        </div>
      )}
    </Card>
  );
}