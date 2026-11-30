import { MessageSquare } from 'lucide-react';
import Card from '../ui/Card';
import EmptyState from '../ui/EmptyState';

export default function LatestSupportList() {
  return (
    <Card title="Latest Support Requests">
      <EmptyState icon={MessageSquare} title="Support queue arrives in Phase 7" text="User requests, complaints and feedback will be listed here." />
    </Card>
  );
}