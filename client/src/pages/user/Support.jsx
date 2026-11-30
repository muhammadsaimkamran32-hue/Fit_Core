import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { MessageSquare } from 'lucide-react';
import { usePageMeta } from '../../context/LayoutContext';
import { useNotifications } from '../../context/NotificationContext';
import useFetch from '../../hooks/useFetch';
import useMediaQuery from '../../hooks/useMediaQuery';
import { listTickets, getTicket } from '../../services/ticketService';
import TicketList from '../../components/support/TicketList';
import TicketThread from '../../components/support/TicketThread';
import TicketForm from '../../components/support/TicketForm';
import FaqList from '../../components/support/FaqList';
import Card from '../../components/ui/Card';
import EmptyState from '../../components/ui/EmptyState';
import ErrorState from '../../components/ui/ErrorState';
import Skeleton from '../../components/ui/Skeleton';

export default function Support() {
  usePageMeta('Support', 'Get help from our team.');
  const ctx = useNotifications();
  const narrow = useMediaQuery('(max-width: 1199px)');
  const [params, setParams] = useSearchParams();
  const selected = params.get('ticket') || '';
  const [filter, setFilter] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const list = useFetch(() => listTickets({ status: filter, limit: 12 }), [filter]);
  const [thread, setThread] = useState({ loading: false, error: '', ticket: null });

  const loadThread = (id) => {
    if (!id) return setThread({ loading: false, error: '', ticket: null });
    setThread((s) => ({ ...s, loading: !s.ticket || s.ticket.id !== id, error: '' }));
    getTicket(id).then((d) => setThread({ loading: false, error: '', ticket: d.ticket })).catch((e) => setThread({ loading: false, error: e.message, ticket: null }));
  };
  // Ticket badla ya staff ka naya jawab aaya (notification live aati hai) => dobara load
  useEffect(() => { loadThread(selected); }, [selected, ctx?.version]); // eslint-disable-line
  useEffect(() => { if (ctx?.version) list.reload(); }, [ctx?.version]); // eslint-disable-line

  const select = (id) => setParams(id ? { ticket: id } : {});
  const changed = () => { loadThread(selected); list.reload(); };
  const showThread = !!selected;

  const listCard = <TicketList data={list.data} loading={list.loading} selected={selected} filter={filter} onFilter={setFilter} onSelect={select} onNew={() => setFormOpen(true)} />;
  const right = !showThread ? <FaqList />
    : thread.error ? <Card><ErrorState message={thread.error} onRetry={() => loadThread(selected)} /></Card>
    : thread.loading || !thread.ticket ? <Card><Skeleton height={320} /></Card>
    : <TicketThread ticket={thread.ticket} onChanged={changed} onBack={narrow ? () => select('') : undefined} />;

  return (
    <>
      {list.error && !list.data ? <Card><ErrorState message={list.error} onRetry={list.reload} /></Card> : narrow ? (showThread ? right : <div className="stack">{listCard}<FaqList /></div>) : (
        <div className="split split-left">
          {listCard}
          <div className="stack">
            {right}
            {!showThread && !list.loading && !(list.data?.items.length) && <Card><EmptyState icon={MessageSquare} title="Need a hand?" text="Open a ticket and our team will reply here and by email." /></Card>}
          </div>
        </div>
      )}
      <TicketForm open={formOpen} onClose={() => setFormOpen(false)} onCreated={(id) => { list.reload(); select(id); }} />
    </>
  );
}