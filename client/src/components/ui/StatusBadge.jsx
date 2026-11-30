import Badge from './Badge';

const MAP = {
  active: ['success', 'Active'],
  pending: ['warning', 'Pending'],
  suspended: ['danger', 'Suspended'],
  deactivated: ['neutral', 'Deactivated'],
  success: ['success', 'Success'],
  denied: ['danger', 'Denied'],
  failed: ['warning', 'Failed'],
};

export default function StatusBadge({ status }) {
  const [v, label] = MAP[status] || ['neutral', status];
  return <Badge variant={v}>{label}</Badge>;
}