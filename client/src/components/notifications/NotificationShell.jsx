import { Outlet } from 'react-router-dom';
import { NotificationProvider } from '../../context/NotificationContext';
import NotificationToasts from './NotificationToasts';

// Logged-in user area ke upar: live notifications + popup stack
export default function NotificationShell() {
  return (
    <NotificationProvider>
      <Outlet />
      <NotificationToasts />
    </NotificationProvider>
  );
}