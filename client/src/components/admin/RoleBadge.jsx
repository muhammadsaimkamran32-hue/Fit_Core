import Badge from '../ui/Badge';

const MAP = {
  owner: ['danger', 'Owner'],
  admin: ['info', 'Admin'],
  support_agent: ['neutral', 'Support Agent'],
};

export default function RoleBadge({ role }) {
  const [variant, label] = MAP[role] || ['neutral', role];
  return <Badge variant={variant}>{label}</Badge>;
}