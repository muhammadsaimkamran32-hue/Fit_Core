import { useEffect } from 'react';
import { motion } from 'framer-motion';
import { Activity, Database, History, Mail, Server, Users } from 'lucide-react';
import SettingsSection from '../SettingsSection';
import EmptyState from '../../ui/EmptyState';
import Skeleton from '../../ui/Skeleton';
import useFetch from '../../../hooks/useFetch';
import { getSystemStatus } from '../../../services/adminSettingsService';
import { duration, fmtDateTime } from '../../../utils/settingsUi';

const short = (v) => (v === null || v === undefined || v === '' ? 'none' : typeof v === 'string' ? (v.length > 20 ? `${v.slice(0, 19)}…` : v) : String(v));
const EMAIL = { ok: ['ok', 'Connected'], timeout: ['warn', 'Slow to respond'], unavailable: ['warn', 'Not configured'] };
const container = { hidden: {}, show: { transition: { staggerChildren: 0.07 } } };
const item = { hidden: { opacity: 0, y: 14 }, show: { opacity: 1, y: 0 } };

export default function StatusPanel({ history }) {
  const { data: s, error, reload } = useFetch(getSystemStatus, []);
  useEffect(() => { const t = setInterval(reload, 20000); return () => clearInterval(t); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const em = EMAIL[s?.email.state] || ['warn', '...'];

  return (
    <>
      <SettingsSection icon={Activity} title="System status" description="Live health of the server. Refreshes every 20 seconds.">
        {error && !s ? <p className="alert-error">{error}</p> : !s ? <div className="ss-grid"><Skeleton height={130} /><Skeleton height={130} /><Skeleton height={130} /></div> : (
          <motion.div className="ss-grid" variants={container} initial="hidden" animate="show">
            <motion.div variants={item} className="ss-stat">
              <h4><span className="row" style={{ gap: 8 }}><Server size={15} />API server</span><span className="ss-pill ok"><i className="ss-dot pulse" />Running</span></h4>
              <div className="big">{duration(s.api.uptimeSeconds)}</div>
              <div className="row-line"><span>Environment</span><b>{s.api.env}</b></div>
              <div className="row-line"><span>Node</span><b>{s.api.node}</b></div>
              <div className="row-line"><span>Memory</span><b>{s.api.memoryMb} MB</b></div>
            </motion.div>
            <motion.div variants={item} className="ss-stat">
              <h4><span className="row" style={{ gap: 8 }}><Database size={15} />Database</span><span className={`ss-pill ${s.database.ok ? 'ok' : 'live'}`}><i className={`ss-dot ${s.database.ok ? 'pulse' : ''}`} />{s.database.ok ? 'Connected' : 'Down'}</span></h4>
              <div className="big">{s.database.latencyMs !== null ? `${s.database.latencyMs} ms` : '-'}</div>
              <div className="row-line"><span>Name</span><b>{s.database.name || '-'}</b></div>
            </motion.div>
            <motion.div variants={item} className="ss-stat">
              <h4><span className="row" style={{ gap: 8 }}><Mail size={15} />Email (SMTP)</span><span className={`ss-pill ${em[0]}`}><i className="ss-dot" />{em[1]}</span></h4>
              <div className="row-line"><span>Sign-in codes and invites</span><b>{s.email.state === 'ok' ? 'Delivered' : 'Printed in terminal (dev)'}</b></div>
            </motion.div>
            <motion.div variants={item} className="ss-stat">
              <h4><span className="row" style={{ gap: 8 }}><Users size={15} />Platform</span></h4>
              <div className="row-line"><span>Users</span><b>{s.counts.users ?? '-'}</b></div>
              <div className="row-line"><span>Team members</span><b>{s.counts.staff ?? '-'}</b></div>
              <div className="row-line"><span>Open support tickets</span><b>{s.counts.openTickets ?? '-'}</b></div>
            </motion.div>
          </motion.div>
        )}
      </SettingsSection>

      <SettingsSection icon={History} title="Change history" description="Every settings change is recorded with who and why." delay={0.08}>
        {!history.length ? <EmptyState title="No changes yet" text="Saved changes will be listed here." /> : (
          <div className="ss-timeline">
            {history.map((h) => (
              <div className="ss-tl-item" key={h.id}>
                <b>{h.label}</b> <span className="dim">by {h.by}</span>
                <small>{fmtDateTime(h.at)}{h.reason ? ` · "${h.reason}"` : ''}</small>
                {h.changes.length > 0 && <div className="ss-tl-chips">{h.changes.slice(0, 6).map((c) => <span key={c.path}>{c.path}: {short(c.from)} → {short(c.to)}</span>)}</div>}
              </div>
            ))}
          </div>
        )}
      </SettingsSection>
    </>
  );
}