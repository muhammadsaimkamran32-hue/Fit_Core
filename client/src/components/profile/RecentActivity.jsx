import { Activity } from 'lucide-react';
import Card from '../ui/Card';
import EmptyState from '../ui/EmptyState';

export default function RecentActivity() {
  return (
    <Card title="Recent Activity">
      <EmptyState icon={Activity} title="No activity yet" text="Completed workouts and achieved goals will appear here once you start logging." />
    </Card>
  );
}