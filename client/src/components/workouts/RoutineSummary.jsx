import Card from '../ui/Card';
import Badge from '../ui/Badge';
import { formatShort } from '../../utils/format';

export default function RoutineSummary({ categoryName, exercises, updatedAt }) {
  return (
    <Card title="Routine Summary">
      <div className="kv"><span>Category</span><span>{categoryName ? <Badge variant="success">{categoryName}</Badge> : '-'}</span></div>
      <div className="kv"><span>Exercises</span><span>{exercises.length}</span></div>
      <div className="kv"><span>Total sets</span><span>{exercises.reduce((a, x) => a + (Number(x.sets) || 0), 0)}</span></div>
      <div className="kv"><span>Last edited</span><span>{updatedAt ? formatShort(updatedAt) : 'Not saved yet'}</span></div>
    </Card>
  );
}