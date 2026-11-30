import { usePageMeta } from '../../context/LayoutContext';
import AiActivityPanel from '../../components/admin/AiActivityPanel';

// Admin sidebar ka "AI Activity" page: user ke confirm kiye hue AI workouts aur meals
export default function AiActivity() {
  usePageMeta('AI Activity', 'Workouts and meals your users saved from the AI scanners', [{ label: 'AI Activity' }]);
  return <AiActivityPanel />;
}