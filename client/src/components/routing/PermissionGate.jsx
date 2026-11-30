import { ShieldAlert } from 'lucide-react';
import { useAdminAuth } from '../../hooks/useAuth';
import EmptyState from '../ui/EmptyState';

export default function PermissionGate({ module, level = 'view', ownerOnly, children }) {
  const { user, can } = useAdminAuth();
  const allowed = ownerOnly ? user?.role === 'owner' : can(module, level);
  return allowed ? children : <EmptyState icon={ShieldAlert} title="No access" text="Your role does not include permission for this module. Ask the Owner to update your permissions." />;
}   