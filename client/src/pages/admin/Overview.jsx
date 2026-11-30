import { Ban, Check, Plus, ShieldCheck, TriangleAlert, Users } from 'lucide-react';
import { usePageMeta } from '../../context/LayoutContext';
import useFetch from '../../hooks/useFetch';
import { getSummary } from '../../services/adminDashboardService';
import StatCard from '../../components/ui/StatCard';
import Card from '../../components/ui/Card';
import Skeleton from '../../components/ui/Skeleton';
import ErrorState from '../../components/ui/ErrorState';
import RegistrationsChart from '../../components/admin/RegistrationsChart';
import PlatformActivityChart from '../../components/admin/PlatformActivityChart';
import StatusDonut from '../../components/admin/StatusDonut';
import RecentUsersTable from '../../components/admin/RecentUsersTable';
import AdminActivityList from '../../components/admin/AdminActivityList';
import LatestSupportList from '../../components/admin/LatestSupportList';


export default function Overview() {
  usePageMeta('Dashboard Overview', '', [{ label: 'Overview' }]);
  const { data, loading, error, reload } = useFetch(getSummary, []);
  if (error && !data) return <Card><ErrorState message={error} onRetry={reload} /></Card>;

  const t = data?.totals;
  const r = data?.registrations;
  const change = r?.changePercent;
  const ph = loading && !data; // pehli baar load ho raha hai => skeletons

  return (
    <>
      <div className="grid grid-6 keep-2">
        <StatCard loading={ph} label="Total Users" icon={Users} value={t?.total} sub={r ? `+${r.thisMonth} this month` : ''} tone="up" />
        <StatCard loading={ph} label="Active Users" icon={Check} value={t?.active} sub={t ? `${t.activePercent}% of total` : ''} />
        <StatCard loading={ph} label="Suspended" icon={TriangleAlert} value={t?.suspended} sub="Accounts blocked by admins" tone={t?.suspended ? 'down' : ''} />
        <StatCard loading={ph} label="Deactivated" icon={Ban} value={t?.deactivated} sub="Sign-in blocked, data kept" />
        <StatCard loading={ph} label="New Registrations" icon={Plus} value={r?.last7} sub={change == null ? 'Last 7 days' : `${change >= 0 ? '+' : ''}${change}% vs previous 7d`} tone={change == null ? '' : change >= 0 ? 'up' : 'down'} />
        <StatCard loading={ph} label="Admin Actions" icon={ShieldCheck} value={data?.adminActionsToday} sub="In the last 24 hours" />
      </div>

      {ph ? (
        <div className="grid grid-3">{[1, 2, 3].map((i) => <Card key={i}><Skeleton height={230} /></Card>)}</div>
      ) : (
        <div className="grid grid-3">
          <RegistrationsChart data={data.registrationsDaily7} />
          <PlatformActivityChart data={data.registrationsDaily30} />
          <StatusDonut totals={data.totals} />
        </div>
      )}

      <div className="grid grid-3">
        {ph ? [1, 2, 3].map((i) => <Card key={i}><Skeleton height={200} /></Card>) : (
          <>
            <RecentUsersTable users={data.recentUsers} />
            <AdminActivityList items={data.recentActivity} />
            <LatestSupportList />
                   </>
        )}
      </div>

      
    </>
  );
}