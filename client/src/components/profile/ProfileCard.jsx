import Card from '../ui/Card';
import Badge from '../ui/Badge';
import AvatarUploader from './AvatarUploader';
import { formatDate } from '../../utils/format';

export default function ProfileCard({ user, stats, onChange }) {
  const rows = [
    ['Workouts Logged', stats.workoutsLogged],
    ['Progress Records', stats.progressRecords],
    ['Goals Achieved', stats.goalsAchieved],
    ['Member Since', formatDate(user.createdAt, { month: 'short', year: 'numeric' })],
  ];
  return (
    <Card>
      <div className="profile-hero">
        <AvatarUploader user={user} onChange={onChange} />
        <h2 style={{ marginTop: 10 }}>{user.name}</h2>
        <span className="muted">@{user.username}</span>
        <Badge variant="success">Active Member</Badge>
      </div>
      <div style={{ marginTop: 18 }}>
        {rows.map(([k, v]) => (
          <div className="kv" key={k}><span>{k}</span><span style={{ fontStyle: 'italic', fontWeight: 800 }}>{v}</span></div>
        ))}
      </div>
    </Card>
  );
}