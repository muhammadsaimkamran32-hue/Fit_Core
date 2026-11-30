import { useLocation } from 'react-router-dom';
import { usePublicSettings } from '../../context/PublicSettingsContext';
import MaintenanceScreen from './MaintenanceScreen';

// Maintenance chalu ho to user area ki jagah maintenance screen. /admin hamesha khula (Owner kaam kar sake).
export default function MaintenanceGate({ children }) {
  const { settings } = usePublicSettings();
  const { pathname } = useLocation();
  if (settings.maintenance.active && !pathname.startsWith('/admin')) return <MaintenanceScreen />;
  return children;
}