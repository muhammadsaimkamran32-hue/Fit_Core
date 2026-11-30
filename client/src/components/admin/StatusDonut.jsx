import Card from '../ui/Card';
import DonutChartCard from '../charts/DonutChartCard';
import useThemeColors from '../../hooks/useThemeColors';

export default function StatusDonut({ totals }) {
  const c = useThemeColors();
  const data = [
    { name: 'Active', value: totals.active, color: c.primary },
    { name: 'Pending', value: totals.pending, color: c.amber },
    { name: 'Suspended', value: totals.suspended, color: '#8a1128' },
    { name: 'Deactivated', value: totals.deactivated, color: '#6e6e76' },
  ];
  return (
    <Card title="Account Status">
      <DonutChartCard data={data} centerValue={totals.total} centerLabel="USERS" />
    </Card>
  );
}