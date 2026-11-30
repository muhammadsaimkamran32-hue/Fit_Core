import { useState } from 'react';
import { Mail, Send } from 'lucide-react';
import Card from '../ui/Card';
import Button from '../ui/Button';
import Badge from '../ui/Badge';
import Select from '../ui/Select';
import Modal from '../ui/Modal';
import Textarea from '../ui/Textarea';
import Pagination from '../ui/Pagination';
import EmptyState from '../ui/EmptyState';
import ErrorState from '../ui/ErrorState';
import Skeleton from '../ui/Skeleton';
import ReasonDialog from './ReasonDialog';
import useFetch from '../../hooks/useFetch';
import { listMessages, setMessageStatus, replyMessage } from '../../services/adminSupportService';
import { useToast } from '../../context/ToastContext';
import { formatShort } from '../../utils/format';

const VARIANT = { new: 'danger', in_progress: 'warning', resolved: 'success' };
const LABEL = { new: 'New', in_progress: 'In progress', resolved: 'Resolved' };

// Landing page ke contact form se aaye messages: status badlo, ya email se jawab do
export default function WebsiteMessages({ canEdit, onChanged }) {
  const toast = useToast();
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [reply, setReply] = useState(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [resolveFor, setResolveFor] = useState(null);
  const { data, loading, error, reload } = useFetch(() => listMessages({ status, page, limit: 8 }), [status, page]);
  const items = data?.items || [];
  const pg = data?.pagination;

    const changeStatus = async (m, s) => { if (s === 'resolved') { setResolveFor(m); return; } try { await setMessageStatus(m.id, s); reload(); onChanged(); } catch (e) { toast.error(e.message); } };
  const send = async () => {
    setBusy(true);
    try { await replyMessage(reply.id, text); toast.success('Reply emailed'); setReply(null); setText(''); reload(); onChanged(); } catch (e) { toast.error(e.message); } finally { setBusy(false); }
  };

  return (
    <Card title="Website contact messages" action={<Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label="Status filter" style={{ width: 'auto', minHeight: 38 }}><option value="">All</option><option value="new">New</option><option value="in_progress">In progress</option><option value="resolved">Resolved</option></Select>}>
      {error && !data ? <ErrorState message={error} onRetry={reload} /> : loading && !data ? <Skeleton height={200} /> : !items.length ? <EmptyState icon={Mail} title="No messages" text="Messages sent from the website contact form appear here." /> : (
        <div className="stack" style={{ gap: 10 }}>
          {items.map((m) => (
            <div className="msg-card" key={m.id}>
              <div className="row between wrap" style={{ gap: 8 }}>
                <div><b>{m.name || 'Visitor'}</b> <span className="dim">{m.email}</span><div className="dim" style={{ fontSize: 12 }}>{m.topic || 'General'} · {formatShort(m.createdAt)}</div></div>
                <Badge variant={VARIANT[m.status]}>{LABEL[m.status]}</Badge>
              </div>
              <p style={{ margin: '10px 0', lineHeight: 1.6 }}>{m.message}</p>
              {m.status === 'resolved' && m.resolutionNote && <p className="dim" style={{ fontSize: 13, marginBottom: 8 }}>Resolution{m.resolvedBy ? ` by ${m.resolvedBy}` : ''}: {m.resolutionNote}</p>}
              {canEdit && (
                <div className="row wrap" style={{ gap: 8 }}>
                  <Select value={m.status} onChange={(e) => changeStatus(m, e.target.value)} aria-label="Set status" style={{ width: 'auto', minHeight: 38 }}><option value="new">New</option><option value="in_progress">In progress</option><option value="resolved">Resolved</option></Select>
                  {m.email && <Button size="sm" icon={Send} onClick={() => { setReply(m); setText(''); }}>Reply by email</Button>}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
      {pg && pg.pages > 1 && <div className="table-foot"><span>Page {pg.page} of {pg.pages}</span><Pagination page={pg.page} pages={pg.pages} onChange={setPage} /></div>}
            <ReasonDialog
        open={!!resolveFor}
        title="Resolve message"
        message="Add a short note on how this was handled. It is saved on the message and in the audit log."
        label="Resolution note"
        placeholder="e.g. Replied by email with the pricing details."
        maxLength={1000}
        confirmLabel="Mark as resolved"
        onClose={() => setResolveFor(null)}
        onConfirm={async (note) => { await setMessageStatus(resolveFor.id, 'resolved', note); toast.success('Marked as resolved'); setResolveFor(null); reload(); onChanged(); }}
      />
      <Modal open={!!reply} onClose={() => setReply(null)} title={`Reply to ${reply?.name || 'visitor'}`}>
        <div className="stack">
          <p className="muted" style={{ fontSize: 13 }}>Sent by email to <b>{reply?.email}</b>, together with their original message.</p>
          <Textarea rows={6} maxLength={2000} placeholder="Write your reply..." value={text} onChange={(e) => setText(e.target.value)} aria-label="Reply" />
          <div className="row" style={{ justifyContent: 'flex-end' }}><Button variant="ghost" onClick={() => setReply(null)}>Cancel</Button><Button icon={Send} loading={busy} disabled={!text.trim()} onClick={send}>Send email</Button></div>
        </div>
      </Modal>
    </Card>
  );
}