import Card from '../ui/Card';
import BarChartCard from '../charts/BarChartCard';

const label = (key) => new Date(`${key}T12:00:00`).toLocaleDateString('en-US', { weekday: 'short' });
const full = (key) => new Date(`${key}T12:00:00`).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });

export default function RegistrationsChart({ data }) {
  return (
    <Card title="User Registrations" action={<span className="muted">Last 7 days</span>}>
      <BarChartCard data={data.map((d) => ({ label: label(d.date), full: full(d.date), value: d.count }))} unit=" new" />
    </Card>
  );
}