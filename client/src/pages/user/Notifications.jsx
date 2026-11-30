import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BellOff, CheckCheck, Eraser } from 'lucide-react';
import { usePageMeta } from '../../context/LayoutContext';
import { useNotifications } from '../../context/NotificationContext';
import { useToast } from '../../context/ToastContext';
import { listNotifications } from '../../services/notificationService';
import NotificationGroups from '../../components/notifications/NotificationGroups';
import NotificationList from '../../components/notifications/NotificationList';
import NotifyPreferences from '../../components/notifications/NotifyPreferences';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Pagination from '../../components/ui/Pagination';
import EmptyState from '../../components/ui/EmptyState';
import ErrorState from '../../components/ui/ErrorState';
import Skeleton from '../../components/ui/Skeleton';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import { GROUP_META } from '../../utils/notifyMeta';

export default function Notifications() {
  usePageMeta('Notifications', 'Everything that needs your attention, grouped by topic.');
  const toast = useToast();
  const ctx = useNotifications();
  const [params, setParams] = useSearchParams();
  const group = params.get('group') || 'all';
  const open = params.get('open') || '';
  const [filter, setFilter] = useState('all'); // all | unread
  const [page, setPage] = useState(1);
  const [state, setState] = useState({ loading: true, error: '', items: [], pagination: null });
  const [expanded, setExpanded] = useState(open);
  const [highlight, setHighlight] = useState('');
  const [confirm, setConfirm] = useState(null); // { scope }
  const focusRef = useRef(open); // bell/popup se aaye ho to pehli load us notification par

  const load = useCallback(async () => {
    try {
      const d = await listNotifications({ group: group === 'all' ? '' : group, status: filter, page, limit: 15, focus: focusRef.current });
      if (focusRef.current && d.focus) {
        focusRef.current = '';
        setFilter('all'); setPage(d.pagination.page); setExpanded(d.focus); setHighlight(d.focus);
        if (d.group !== group) setParams({ group: d.group, open: d.focus }, { replace: true });
        setTimeout(() => setHighlight(''), 3000);
      }
      setState({ loading: false, error: '', items: d.items, pagination: d.pagination });
    } catch (e) { setState((s) => ({ ...s, loading: false, error: e.message })); }
  }, [group, filter, page, setParams]);

  useEffect(() => { load(); }, [load, ctx.version]);
  // Focus wali notification screen ke beech mein laao
  useEffect(() => { if (expanded) document.getElementById(`n-${expanded}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, [state.items, expanded]);

  const pickGroup = (g) => { focusRef.current = ''; setExpanded(''); setPage(1); setParams(g === 'all' ? {} : { group: g }); };
  const patchItem = (id, patch) => setState((s) => ({ ...s, items: s.items.map((x) => (x.id === id ? { ...x, ...patch } : x)) }));

  const toggle = async (n) => {
    const opening = expanded !== n.id;
    setExpanded(opening ? n.id : '');
    if (opening && !n.read) { patchItem(n.id, { read: true }); ctx.markRead(n.id, true).catch(() => patchItem(n.id, { read: false })); } // kholte hi read
  };
  const setRead = async (n, read) => { patchItem(n.id, { read }); try { await ctx.markRead(n.id, read); } catch (e) { patchItem(n.id, { read: !read }); toast.error(e.message); } };
  const remove = async (n) => { try { await ctx.removeOne(n.id); setState((s) => ({ ...s, items: s.items.filter((x) => x.id !== n.id) })); toast.success('Notification deleted'); } catch (e) { toast.error(e.message); } };
  const readAll = async () => { try { await ctx.markAllRead(group === 'all' ? undefined : group); setState((s) => ({ ...s, items: s.items.map((x) => ({ ...x, read: true })) })); toast.success('Marked as read'); } catch (e) { toast.error(e.message); } };
  const clear = async () => { try { const d = await ctx.clear(group === 'all' ? undefined : group, confirm.scope); toast.success(d.deleted ? `${d.deleted} cleared` : 'Nothing to clear'); } catch (e) { toast.error(e.message); } finally { setConfirm(null); } };

  const unreadHere = group === 'all' ? ctx.counts.total : ctx.counts.byCategory[group] || 0;
  const title = group === 'all' ? 'All notifications' : GROUP_META[group]?.label;
  const { items, pagination: pg } = state;

  return (
    <div className="split split-left">
      <div className="stack">
        <NotificationGroups value={group} counts={ctx.counts} onChange={pickGroup} />
        <NotifyPreferences />
      </div>
      <Card>
        <div className="row between wrap" style={{ marginBottom: 14, gap: 10 }}>
          <div><h3>{title}</h3><span className="dim" style={{ fontSize: 12.5 }}>{unreadHere ? `${unreadHere} unread` : 'All read'}</span></div>
          <div className="row wrap" style={{ gap: 8 }}>
            <div className="seg-mini" role="tablist" aria-label="Filter">
              <button className={filter === 'all' ? 'on' : ''} onClick={() => { setFilter('all'); setPage(1); }}>All</button>
              <button className={filter === 'unread' ? 'on' : ''} onClick={() => { setFilter('unread'); setPage(1); }}>Unread</button>
            </div>
            <Button size="sm" variant="secondary" icon={CheckCheck} disabled={!unreadHere} onClick={readAll}>Mark all read</Button>
            <Button size="sm" variant="ghost" icon={Eraser} onClick={() => setConfirm({ scope: 'read' })}>Clear read</Button>
            <Button size="sm" variant="ghost" onClick={() => setConfirm({ scope: 'all' })}>Clear all</Button>
          </div>
        </div>
        {state.error && !items.length ? <ErrorState message={state.error} onRetry={load} />
          : state.loading ? <div className="stack"><Skeleton height={58} /><Skeleton height={58} /><Skeleton height={58} /></div>
          : !items.length ? <EmptyState icon={BellOff} title={filter === 'unread' ? 'No unread notifications' : 'Nothing here yet'} text={filter === 'unread' ? 'You are all caught up in this group.' : 'New notifications for this group will appear here.'} />
          : <NotificationList items={items} expandedId={expanded} highlightId={highlight} onToggle={toggle} onRead={setRead} onDelete={remove} />}
        {pg && pg.pages > 1 && <div className="table-foot"><span>Page {pg.page} of {pg.pages}</span><Pagination page={pg.page} pages={pg.pages} onChange={setPage} /></div>}
      </Card>
      <ConfirmDialog open={!!confirm} onClose={() => setConfirm(null)} onConfirm={clear} danger
        title={confirm?.scope === 'all' ? 'Clear all notifications?' : 'Clear read notifications?'}
        message={`${confirm?.scope === 'all' ? 'Every notification' : 'All notifications you have already read'} in ${title.toLowerCase()} will be permanently removed.`} confirmLabel="Clear" />
    </div>
  );
}