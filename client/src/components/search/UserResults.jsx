import Avatar from '../ui/Avatar';
import Badge from '../ui/Badge';
import Highlight from './Highlight';

// Sirf wo users jinhon ne apna profile public kiya hai
export default function UserResults({ data, q, showAll, onViewAll }) {
  if (!data.items.length) return null;
  return (
    <section>
      <div className="row between" style={{ marginBottom: 6 }}><span className="eyebrow-sm">USERS</span>{showAll && data.total > data.items.length && <button className="link-btn" onClick={onViewAll}>View all</button>}</div>
      {data.items.map((u) => (
        <div className="result" key={u.id}>
          <Avatar name={u.name} src={u.avatarUrl} size={34} />
          <span className="grow"><b><Highlight text={u.name} q={q} /></b><small className="dim" style={{ display: 'block' }}>@<Highlight text={u.username} q={q} /></small></span>
          <Badge variant="success">Public profile</Badge>
        </div>
      ))}
    </section>
  );
}