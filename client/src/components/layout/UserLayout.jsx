import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { LayoutProvider } from '../../context/LayoutContext';
import { useAuth } from '../../hooks/useAuth';
import { usePublicSettings } from '../../context/PublicSettingsContext';
import { userNav } from '../../config/navigation';
import Sidebar from './Sidebar';
import MobileDrawer from './MobileDrawer';
import Topbar from './Topbar';
import PageTransition from './PageTransition';
import CoachWidget from '../coach/CoachWidget';
import AnnouncementBanner from '../system/AnnouncementBanner';

export default function UserLayout() {
  const { user, logout } = useAuth();
  const { settings } = usePublicSettings();
  const nav = useNavigate();
  const { pathname } = useLocation();

  const onLogout = async () => {
    await logout();
    nav('/login');
  };

  const side = (
    <Sidebar
      variant="user"
      sections={userNav}
      user={user}
      subtitle={`@${user?.username}`}
      onLogout={onLogout}
    />
  );

  return (
    <LayoutProvider>
      <div className="shell">
        <aside className="sidebar">{side}</aside>
        <MobileDrawer>{side}</MobileDrawer>

        <div className="main">
          <AnnouncementBanner />
          <Topbar
            variant="user"
            user={user}
            onLogout={onLogout}
            searchPlaceholder="Search FitTrack"
            searchTarget="/search"
            bellTo="/notifications"
          />

          <main className="content">
            <PageTransition key={pathname}>
              <Outlet />
            </PageTransition>
          </main>
        </div>
      </div>

      {settings.features.aiCoach !== false && <CoachWidget />}
    </LayoutProvider>
  );
}