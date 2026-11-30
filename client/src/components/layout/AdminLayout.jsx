
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { LayoutProvider } from '../../context/LayoutContext';
import { useAdminAuth } from '../../hooks/useAuth';
import { adminNav } from '../../config/navigation';
import Sidebar from './Sidebar';
import MobileDrawer from './MobileDrawer';
import Topbar from './Topbar';
import PageTransition from './PageTransition';
import HelperWidget from '../helper/HelperWidget';

const roleLabel = {
  owner: 'Owner',
  admin: 'Admin',
  support_agent: 'Support Agent',
};

export default function AdminLayout() {
  const { user, logout, can } = useAdminAuth();
  const nav = useNavigate();
  const { pathname } = useLocation();

  const onLogout = async () => {
    await logout();
    nav('/admin/login');
  };

  // Jis module ki permission nahi uska link hide
  const items = adminNav.filter((i) =>
    i.ownerOnly ? user?.role === 'owner' : can(i.perm)
  );

  const side = (
    <Sidebar
      variant="admin"
      sections={[{ items }]}
      user={user}
      subtitle={roleLabel[user?.role]}
      onLogout={onLogout}
    />
  );

  return (
    <LayoutProvider>
      <div className="shell">
        <aside className="sidebar">{side}</aside>

        <MobileDrawer>{side}</MobileDrawer>

        <div className="main">
          <Topbar
            variant="admin"
            rootCrumb="Owner Console"
            user={user}
            onLogout={onLogout}
            searchPlaceholder="Search users, requests, logs"
            searchTarget="/admin/users"
            bellTo="/admin/notifications"
          />

          <main className="content">
            <PageTransition key={pathname}>
              <Outlet />
            </PageTransition>
          </main>
        </div>

        <HelperWidget />
      </div>
    </LayoutProvider>
  );
}
