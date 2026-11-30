import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAdminAuth } from '../../hooks/useAuth';
import LoadingState from '../ui/LoadingState';

export default function AdminRoute() {
  const { user, loading } = useAdminAuth();
  const loc = useLocation();
  if (loading) return <LoadingState full />;
  return user ? <Outlet /> : <Navigate to="/admin/login" replace state={{ from: loc.pathname }} />;
}