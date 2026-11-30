import { Link } from 'react-router-dom';
import { usePageMeta } from '../../context/LayoutContext';
import { useAuth } from '../../hooks/useAuth';
import NotifyPreferences from '../../components/notifications/NotifyPreferences';
import NotifyExtras from '../../components/settings/NotifyExtras';
import ChangePasswordForm from '../../components/settings/ChangePasswordForm';
import ThemePicker from '../../components/settings/ThemePicker';
import UnitsPicker from '../../components/settings/UnitsPicker';
import ProfilePrivacy from '../../components/profile/ProfilePrivacy';
import Card from '../../components/ui/Card';
import { formatDate } from '../../utils/format';

export default function Settings() {
  usePageMeta('Settings', 'Customize appearance, units, notifications, privacy and security.');
  const { user } = useAuth();
  return (
    <div className="grid grid-2" style={{ alignItems: 'start' }}>
      <div className="stack">
        <ThemePicker />
        <UnitsPicker />
        <NotifyPreferences />
        <NotifyExtras />
      </div>
      <div className="stack">
        <Card title="Account">
          <div className="kv"><span>Name</span><span>{user.name}</span></div>
          <div className="kv"><span>Username</span><span>@{user.username}</span></div>
          <div className="kv"><span>Email</span><span>{user.email}</span></div>
          <div className="kv"><span>Member since</span><span>{formatDate(user.createdAt)}</span></div>
          <Link className="btn btn-secondary btn-sm" to="/profile" style={{ marginTop: 12 }}>Edit profile</Link>
        </Card>
        <ProfilePrivacy />
        <ChangePasswordForm />
      </div>
    </div>
  );
}