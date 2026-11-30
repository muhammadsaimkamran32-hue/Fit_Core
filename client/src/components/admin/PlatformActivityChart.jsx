import Card from '../ui/Card';
import LineChartCard from '../charts/LineChartCard';

const label = (key) => new Date(`${key}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

export default function PlatformActivityChart({ data }) {
  return (
    <Card title="Registration Trend" action={<span className="muted">Last 30 days</span>}>
      <LineChartCard data={data.map((d) => ({ label: label(d.date), full: label(d.date), value: d.count }))} unit=" new" />
    </Card>
  );
}