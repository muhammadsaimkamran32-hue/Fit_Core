import { ListChecks } from 'lucide-react';
import DataTable from '../ui/DataTable';
import StatusBadge from '../ui/StatusBadge';
import EmptyState from '../ui/EmptyState';
import Skeleton from '../ui/Skeleton';
import useMediaQuery from '../../hooks/useMediaQuery';
import { formatDateTime } from '../../utils/format';

// Desktop par table, mobile par cards
export default function AuditTable({ rows, loading }) {
  const mobile = useMediaQuery('(max-width: 767px)');
  const columns = [
    { key: 'createdAt', header: 'TIMESTAMP', render: (r) => formatDateTime(r.createdAt) },
    { key: 'adminName', header: 'ADMIN', render: (r) => <b className="strong">{r.adminName}</b> },
    { key: 'actionLabel', header: 'ACTION', render: (r) => <span className="strong">{r.actionLabel}</span> },
    { key: 'targetLabel', header: 'TARGET', render: (r) => r.targetLabel || '-' },
    { key: 'result', header: 'RESULT', render: (r) => <StatusBadge status={r.result} /> },
  ];
  if (!loading && !rows.length) return <EmptyState icon={ListChecks} title="No activity found" text="Try a different filter." />;
  if (mobile) {
    return (
      <div className="stack" style={{ gap: 10 }}>
        {loading ? [1, 2, 3].map((i) => <Skeleton key={i} height={72} />) : rows.map((r) => (
          <div className="row-card" key={r.id} style={{ alignItems: 'flex-start' }}>
            <div className="grow">
              <b style={{ display: 'block' }}>{r.actionLabel}</b>
              <span className="muted" style={{ fontSize: 12 }}>{r.adminName}{r.targetLabel ? ` → ${r.targetLabel}` : ''}</span>
              <div className="dim" style={{ fontSize: 11.5, marginTop: 2 }}>{formatDateTime(r.createdAt)}</div>
            </div>
            <StatusBadge status={r.result} />
          </div>
        ))}
      </div>
    );
  }
  return <DataTable columns={columns} rows={rows} loading={loading} skeletonRows={10} />;
}