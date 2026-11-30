import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, CircleCheck, StickyNote, Send, UserCheck, UserX } from 'lucide-react';
import Card from '../ui/Card';
import Button from '../ui/Button';
import Badge from '../ui/Badge';
import Select from '../ui/Select';
import Textarea from '../ui/Textarea';
import Skeleton from '../ui/Skeleton';
import ReasonDialog from './ReasonDialog';
import { replyTicket, updateTicket } from '../../services/adminSupportService';
import { useToast } from '../../context/ToastContext';
import { ADMIN_STATUS_LABEL, PRIORITY, catLabel } from '../../utils/support';
import { formatDate } from '../../utils/format';

const when = (d) => new Date(d).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

// Ticket detail: user info, conversation (internal notes samet), reply composer, status/priority/assign
export default function AdminTicketPanel({ ticket, loading, canEdit, onChanged, onBack }) {
  const toast = useToast();
  const [text, setText] = useState('');
  const [internal, setInternal] = useState(false);
  const [after, setAfter] = useState(''); // reply ke saath status: '' | waiting | resolved
  const [busy, setBusy] = useState('');
  const [resolving, setResolving] = useState(false);
  const end = useRef(null);
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [ticket?.messages.length, ticket?.id]);
  useEffect(() => { setText(''); setInternal(false); setAfter(''); }, [ticket?.id]);

  if (loading || !ticket) return <Card><Skeleton height={420} /></Card>;
  const closed = ticket.status === 'closed';

  const patch = async (body, key) => { setBusy(key); try { await updateTicket(ticket.id, body); toast.success('Ticket updated'); onChanged(); } catch (e) { toast.error(e.message); } finally { setBusy(''); } };
  const send = async () => {
    if (!text.trim()) return;
    setBusy('send');
    try { await replyTicket(ticket.id, { body: text, internal, status: !internal && after ? after : undefined }); toast.success(internal ? 'Internal note added' : 'Reply sent to the user'); setText(''); setAfter(''); onChanged(); }
    catch (e) { toast.error(e.message); } finally { setBusy(''); }
  };

  return (
    <Card>
      <div className="row between wrap" style={{ gap: 10, marginBottom: 12 }}>
        <div className="row" style={{ gap: 10, minWidth: 0 }}>
          {onBack && <button className="btn-icon" onClick={onBack} aria-label="Back to tickets"><ArrowLeft size={17} /></button>}
          <div style={{ minWidth: 0 }}><h3 className="truncate">{ticket.subject}</h3><small className="dim">{ticket.code} · {catLabel(ticket.category)} · opened {when(ticket.createdAt)}</small></div>
        </div>
        <Badge variant={PRIORITY[ticket.priority].variant}>{PRIORITY[ticket.priority].label} priority</Badge>
      </div>

      <div className="form-grid" style={{ marginBottom: 12 }}>
        <div className="field"><label htmlFor="tp-status">Status</label>
          <Select id="tp-status" value={ticket.status} disabled={!canEdit || busy === 'status'} onChange={(e) => (e.target.value === 'resolved' ? setResolving(true) : patch({ status: e.target.value }, 'status'))}>{Object.entries(ADMIN_STATUS_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select></div>
        <div className="field"><label htmlFor="tp-pri">Priority</label>
          <Select id="tp-pri" value={ticket.priority} disabled={!canEdit || busy === 'pri'} onChange={(e) => patch({ priority: e.target.value }, 'pri')}><option value="low">Low</option><option value="normal">Normal</option><option value="high">High</option></Select></div>
      </div>

      <div className="row between wrap" style={{ gap: 10, padding: '10px 12px', border: '1px solid var(--border-soft)', borderRadius: 14, marginBottom: 14 }}>
        <div><b>{ticket.userName}</b> <span className="dim">@{ticket.username}</span><div className="dim" style={{ fontSize: 12 }}>{ticket.user?.email} · joined {ticket.user ? formatDate(ticket.user.joinedAt) : '-'} · {ticket.user?.tickets} ticket{ticket.user?.tickets === 1 ? '' : 's'}</div></div>
        {canEdit && (ticket.assignedToMe
          ? <Button size="sm" variant="ghost" icon={UserX} loading={busy === 'assign'} onClick={() => patch({ assign: 'none' }, 'assign')}>Unassign me</Button>
          : <Button size="sm" variant="secondary" icon={UserCheck} loading={busy === 'assign'} onClick={() => patch({ assign: 'me' }, 'assign')}>{ticket.assignedTo ? `Assigned to ${ticket.assignedTo}. Take over` : 'Assign to me'}</Button>)}
      </div>
      {ticket.status === 'resolved' && ticket.resolutionNote && (
        <div className="notice" style={{ marginBottom: 14 }}><CircleCheck size={16} /><span><b>Resolved{ticket.resolvedBy ? ` by ${ticket.resolvedBy}` : ''}:</b> {ticket.resolutionNote}</span></div>
      )}
      <div className="chat">
        {ticket.messages.map((m) => (
          <div key={m.id} className={`bubble ${m.internal ? 'note' : m.from === 'staff' ? 'user' : 'staff'}`}>
            <small>{m.internal && <StickyNote size={11} style={{ verticalAlign: '-1px' }} />} {m.internal ? 'Internal note · ' : ''}{m.author} · {when(m.createdAt)}</small>
            <p>{m.body}</p>
          </div>
        ))}
        <div ref={end} />
      </div>

      {canEdit ? (
        <div className="stack" style={{ marginTop: 14, gap: 8 }}>
          <Textarea rows={3} maxLength={2000} placeholder={internal ? 'Private note for staff (the user will not see this)...' : 'Reply to the user...'} value={text} onChange={(e) => setText(e.target.value)} aria-label="Reply" />
          <div className="row between wrap" style={{ gap: 10 }}>
            <label className="row" style={{ gap: 8, cursor: 'pointer' }}><input type="checkbox" checked={internal} onChange={(e) => setInternal(e.target.checked)} /><span>Internal note (staff only)</span></label>
            <div className="row" style={{ gap: 8 }}>
              {!internal && <Select value={after} onChange={(e) => setAfter(e.target.value)} aria-label="Status after reply" style={{ width: 'auto', minHeight: 40 }}><option value="">Keep status</option><option value="waiting">Then: waiting for customer</option><option value="resolved">Then: resolved</option></Select>}
              <Button icon={internal ? StickyNote : Send} loading={busy === 'send'} disabled={!text.trim() || (closed && !internal)} onClick={send}>{internal ? 'Add note' : 'Send reply'}</Button>
            </div>
          </div>
          {closed && !internal && <small className="dim">Ticket is closed. Change the status above to reply.</small>}
        </div>
      ) : <p className="dim" style={{ marginTop: 12 }}>You have view-only access to Support.</p>}
      <ReasonDialog
        open={resolving}
        title="Resolve ticket"
        message="Explain how this was resolved. The user will see this note in the conversation."
        label="Resolution note"
        placeholder="e.g. Your streak count is fixed and should show correctly now."
        maxLength={1000}
        confirmLabel="Mark as resolved"
        onClose={() => setResolving(false)}
        onConfirm={async (note) => { await updateTicket(ticket.id, { status: 'resolved', resolutionNote: note }); toast.success('Ticket resolved'); setResolving(false); onChanged(); }}
      />
    </Card>
  );
}