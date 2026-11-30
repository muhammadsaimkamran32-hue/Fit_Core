import { Link } from 'react-router-dom';
import { Target } from 'lucide-react';
import Card from '../ui/Card';
import ProgressBar from '../ui/ProgressBar';
import EmptyState from '../ui/EmptyState';

// Active goals (top 3) aur unka progress
export default function GoalsSnapshot({ goals }) {
  return (
    <Card title="Goals" action={<Link to="/progress" style={{ fontSize: 12.5 }}>{goals.achieved} of {goals.total} achieved</Link>}>
      {!goals.active.length ? <EmptyState icon={Target} title="No active goals" text="Set a goal on the Progress page and track it here." action={<Link className="btn btn-secondary btn-sm" to="/progress">Set a goal</Link>} /> : (
        <div className="stack" style={{ gap: 14 }}>
          {goals.active.map((g) => (
            <div key={g.id}>
              <div className="row between" style={{ marginBottom: 6 }}><b className="truncate">{g.title}</b><span className="muted">{g.percent}%</span></div>
              <ProgressBar value={g.percent} />
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}