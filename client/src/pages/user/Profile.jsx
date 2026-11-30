import { useEffect, useState } from 'react';
import { usePageMeta } from '../../context/LayoutContext';
import { useAuth } from '../../hooks/useAuth';
import { getProfile } from '../../services/profileService';
import ProfileCard from '../../components/profile/ProfileCard';
import ProfileForm from '../../components/profile/ProfileForm';
import ProfilePrivacy from '../../components/profile/ProfilePrivacy';
import FaceEnrollCard from '../../components/face/FaceEnrollCard';
import RecentActivity from '../../components/profile/RecentActivity';
import LoadingState from '../../components/ui/LoadingState';
import ErrorState from '../../components/ui/ErrorState';

export default function Profile() {
  usePageMeta('My Profile', 'View and update your personal information.');
  const { setUser } = useAuth();
  const [state, setState] = useState({ loading: true, error: '', user: null, stats: null });

  const load = () => {
    setState((s) => ({ ...s, loading: true, error: '' }));
    getProfile()
      .then((d) => setState({ loading: false, error: '', ...d }))
      .catch((e) => setState((s) => ({ ...s, loading: false, error: e.message })));
  };
  useEffect(load, []);

  // Profile badla => local state + AuthContext (sidebar/topbar ka avatar/naam bhi update)
  const onUser = (user) => { setUser(user); setState((s) => ({ ...s, user })); };

  if (state.loading && !state.user) return <LoadingState />;
  if (state.error && !state.user) return <ErrorState message={state.error} onRetry={load} />;
  return (
    <div className="profile-grid">
      <ProfileCard user={state.user} stats={state.stats} onChange={onUser} />
      <div className="stack">
        <ProfileForm user={state.user} onSaved={onUser} />
        <ProfilePrivacy />
        <FaceEnrollCard />
        <RecentActivity />
      </div>
    </div>
  );
}