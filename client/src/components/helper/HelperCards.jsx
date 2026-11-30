import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowUpRight, Ban, Check, ChevronRight, CircleAlert, ExternalLink, Loader2, Pencil, ShieldCheck, TrendingDown, TrendingUp, UserCheck, UserX, X } from 'lucide-react';

/* ---------- chhote helpers ---------- */
const fmtDate = (v) => {
  if (!v) return '-';
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return String(v);
  return d.toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
};
const fmtDay = (v) => (v ? new Date(v).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' }) : '-');
const initials = (n) => String(n || '?').split(/\s+/).map((x) => x[0]).slice(0, 2).join('').toUpperCase();

function CountUp({ value }) {
  const num = typeof value === 'number' && Number.isFinite(value);
  const [n, setN] = useState(num ? 0 : value);
  const raf = useRef(0);
  useEffect(() => {
    if (!num) { setN(value); return undefined; }
    const t0 = performance.now();
    const tick = (t) => {
      const p = Math.min(1, (t - t0) / 700);
      setN(Math.round(value * (1 - (1 - p) ** 3)));
      if (p < 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [value, num]);
  return <>{typeof n === 'number' ? n.toLocaleString() : n}</>;
}

export function Avatar({ name, url, size = 44 }) {
  const [bad, setBad] = useState(false);
  return (
    <span className="ah-avatar" style={{ '--s': `${size}px` }}>
      {url && !bad ? <img src={url} alt="" onError={() => setBad(true)} /> : initials(name)}
    </span>
  );
}

const Status = ({ value }) => <span className={`ah-chip ah-chip-${String(value).replace(/[^a-z_]/gi, '').toLowerCase()}`}>{String(value).replace('_', ' ')}</span>;

/* ---------- user profile card ---------- */
function UserProfile({ data: u, busy, onQuick, onOpen }) {
  const act = (status, verb) => onQuick('set_user_status', { userId: u.id, status }, `${verb} @${u.username}`);
  return (
    <div className="ah-card ah-user">
      <div className="ah-user-head">
        <Avatar name={u.name} url={u.avatarUrl} size={52} />
        <div className="ah-user-id">
          <b>{u.name}</b>
          <span>@{u.username}</span>
        </div>
        <Status value={u.status} />
      </div>
      <dl className="ah-facts">
        <div><dt>Email</dt><dd>{u.email}</dd></div>
        <div><dt>Joined</dt><dd>{fmtDay(u.createdAt)}</dd></div>
        <div><dt>Last sign-in</dt><dd>{u.lastLoginAt ? fmtDate(u.lastLoginAt) : 'Never'}</dd></div>
        {u.location ? <div><dt>Location</dt><dd>{u.location}</dd></div> : null}
        {u.heightCm ? <div><dt>Height</dt><dd>{u.heightCm} cm</dd></div> : null}
        {u.currentWeightKg ? <div><dt>Weight</dt><dd>{u.currentWeightKg} kg</dd></div> : null}
      </dl>
      <div className="ah-mini">
        <div><b><CountUp value={u.stats?.workoutsLogged || 0} /></b><span>Workouts</span></div>
        <div><b><CountUp value={u.stats?.workouts7d || 0} /></b><span>Last 7 days</span></div>
        <div><b><CountUp value={u.stats?.tickets || 0} /></b><span>Tickets</span></div>
        <div><b><CountUp value={u.stats?.openTickets || 0} /></b><span>Open</span></div>
      </div>
      {u.history?.length ? (
        <ol className="ah-timeline">
          {u.history.slice(0, 3).map((h, i) => (
            <li key={i}><i /><div><b>{h.previousStatus ? `${h.previousStatus} → ${h.status}` : h.status}</b><span>{fmtDate(h.at)}{h.by ? ` · ${h.by}` : ''}{h.reason ? ` · ${h.reason}` : ''}</span></div></li>
          ))}
        </ol>
      ) : null}
      <div className="ah-btns">
        {u.can?.status && u.status !== 'suspended' && <button type="button" className="ah-btn danger" disabled={busy} onClick={() => act('suspended', 'Suspend')}><Ban size={15} />Suspend</button>}
        {u.can?.status && u.status !== 'active' && <button type="button" className="ah-btn good" disabled={busy} onClick={() => act('active', 'Activate')}><UserCheck size={15} />Activate</button>}
        {u.can?.status && u.status === 'active' && <button type="button" className="ah-btn" disabled={busy} onClick={() => act('deactivated', 'Deactivate')}><UserX size={15} />Deactivate</button>}
        {u.can?.edit && <button type="button" className="ah-btn ghost" onClick={() => onOpen(`/admin/users/${u.id}/edit`)}><Pencil size={15} />Edit page</button>}
      </div>
    </div>
  );
}

/* ---------- user list ---------- */
function UserList({ data, busy, onQuick }) {
  return (
    <div className="ah-card">
      <div className="ah-card-title">{data.title || 'Users'}<span>{data.total} total</span></div>
      <ul className="ah-rows">
        {(data.items || []).map((u) => (
          <li key={u.id}>
            <button type="button" disabled={busy} onClick={() => onQuick('get_user_card', { userId: u.id }, `Open @${u.username}`)}>
              <Avatar name={u.name} url={u.avatarUrl} size={34} />
              <span className="ah-row-main"><b>{u.name}</b><i>@{u.username} · {u.email}</i></span>
              <Status value={u.status} />
              <ChevronRight size={16} />
            </button>
          </li>
        ))}
        {!data.items?.length && <li className="ah-empty">No users found.</li>}
      </ul>
    </div>
  );
}

/* ---------- metrics (+ sparkline) ---------- */
function Spark({ points, label }) {
  if (!points?.length) return null;
  const max = Math.max(1, ...points);
  const w = 260; const h = 46;
  const step = points.length > 1 ? w / (points.length - 1) : w;
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${(i * step).toFixed(1)} ${(h - 4 - (p / max) * (h - 10)).toFixed(1)}`).join(' ');
  return (
    <div className="ah-spark">
      <span>{label}</span>
      <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" role="img" aria-label={`${label} trend`}>
        <path d={`${d} L${w} ${h} L0 ${h} Z`} className="fill" />
        <motion.path d={d} className="line" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.9 }} />
      </svg>
    </div>
  );
}
function Metrics({ data }) {
  return (
    <div className="ah-card">
      <div className="ah-card-title">{data.title}</div>
      <div className="ah-tiles">
        {data.tiles.map((t) => (
          <div key={t.label} className={`ah-tile ${t.tone || ''}`}>
            <b><CountUp value={t.value} /></b>
            <span>{t.label}</span>
            {typeof t.delta === 'number' && <em className={t.delta >= 0 ? 'up' : 'down'}>{t.delta >= 0 ? <TrendingUp size={12} /> : <TrendingDown size={12} />}{Math.abs(t.delta)}%</em>}
          </div>
        ))}
      </div>
      {(data.series || []).map((s) => <Spark key={s.label} {...s} />)}
      {data.seriesLabels ? <div className="ah-spark-axis"><span>{data.seriesLabels[0]}</span><span>{data.seriesLabels[1]}</span></div> : null}
    </div>
  );
}

/* ---------- table ---------- */
function Table({ data }) {
  return (
    <div className="ah-card">
      <div className="ah-card-title">{data.title}<span>{data.rows.length} shown</span></div>
      {data.rows.length ? (
        <div className="ah-table-wrap">
          <table className="ah-table">
            <thead><tr>{data.columns.map((c) => <th key={c.key}>{c.label}</th>)}</tr></thead>
            <tbody>
              {data.rows.map((r, i) => (
                <tr key={i}>{data.columns.map((c) => <td key={c.key}>{c.type === 'status' ? (r[c.key] ? <Status value={r[c.key]} /> : '') : c.type === 'date' ? fmtDate(r[c.key]) : String(r[c.key] ?? '')}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <div className="ah-empty">Nothing here.</div>}
      {data.note ? <div className="ah-note">{data.note}</div> : null}
    </div>
  );
}

/* ---------- ticket ---------- */
function Ticket({ data: t, busy, onQuick, onOpen }) {
  return (
    <div className="ah-card">
      <div className="ah-card-title">{t.code} · {t.subject}<Status value={t.status} /></div>
      <div className="ah-ticket-meta">
        {t.user ? <span>@{t.user.username}</span> : null}<span>{t.category}</span><Status value={t.priority} />{t.assignedTo ? <span>Assigned: {t.assignedTo}</span> : <span>Unassigned</span>}
      </div>
      <div className="ah-thread">
        {t.messages.map((m, i) => (
          <div key={i} className={`ah-msgline ${m.from}${m.internal ? ' internal' : ''}`}>
            <b>{m.internal ? 'Internal note' : m.from === 'staff' ? m.author || 'Staff' : 'User'}</b>
            <p>{m.body}</p>
            <i>{fmtDate(m.at)}</i>
          </div>
        ))}
      </div>
      <div className="ah-btns">
        {!['resolved', 'closed'].includes(t.status) && <button type="button" className="ah-btn good" disabled={busy} onClick={() => onQuick('update_ticket', { ticketId: t.id, status: 'resolved' }, `Resolve ${t.code}`)}><Check size={15} />Resolve</button>}
        {!t.assignedTo && <button type="button" className="ah-btn" disabled={busy} onClick={() => onQuick('update_ticket', { ticketId: t.id, assign: 'me' }, `Assign ${t.code} to me`)}>Assign to me</button>}
        <button type="button" className="ah-btn ghost" onClick={() => onOpen('/admin/support')}><ExternalLink size={15} />Support page</button>
      </div>
    </div>
  );
}

/* ---------- confirm card ---------- */
function Confirm({ card, onDecide }) {
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const d = card.data;
  const state = card.state || 'pending';
  const go = async (decision) => {
    setBusy(decision); setErr('');
    try { await onDecide(card, decision); } catch (e) { setErr(e.message); } finally { setBusy(''); }
  };
  return (
    <div className={`ah-card ah-confirm ${d.danger ? 'danger' : ''} st-${state}`}>
      <div className="ah-card-title"><CircleAlert size={16} />{d.title}</div>
      <ul className="ah-lines">{d.lines.map((l, i) => <li key={i}>{l}</li>)}</ul>
      {state === 'pending' || state === 'running' ? (
        <div className="ah-btns">
          <button type="button" className={`ah-btn ${d.danger ? 'danger' : 'good'}`} disabled={!!busy || state === 'running'} onClick={() => go('confirm')}>{busy === 'confirm' || state === 'running' ? <Loader2 size={15} className="ah-spin" /> : <Check size={15} />}Confirm</button>
          <button type="button" className="ah-btn ghost" disabled={!!busy || state === 'running'} onClick={() => go('cancel')}><X size={15} />Cancel</button>
        </div>
      ) : (
        <div className={`ah-result ${state}`}>{state === 'done' ? <ShieldCheck size={15} /> : <CircleAlert size={15} />}{card.resultText || (state === 'cancelled' ? 'Cancelled. Nothing was changed.' : state)}</div>
      )}
      {err && <div className="ah-result failed"><CircleAlert size={15} />{err}</div>}
    </div>
  );
}

/* ---------- entry ---------- */
export default function HelperCard({ card, busy, onQuick, onDecide, onOpen }) {
  const d = card.data;
  if (card.type === 'user_profile') return <UserProfile data={d} busy={busy} onQuick={onQuick} onOpen={onOpen} />;
  if (card.type === 'user_list') return <UserList data={d} busy={busy} onQuick={onQuick} />;
  if (card.type === 'metrics') return <Metrics data={d} />;
  if (card.type === 'table') return <Table data={d} />;
  if (card.type === 'ticket') return <Ticket data={d} busy={busy} onQuick={onQuick} onOpen={onOpen} />;
  if (card.type === 'confirm') return <Confirm card={card} onDecide={onDecide} />;
  if (card.type === 'link') return <button type="button" className="ah-btn linkbtn" onClick={() => onOpen(d.to)}><ArrowUpRight size={15} />{d.label}</button>;
  return null;
}