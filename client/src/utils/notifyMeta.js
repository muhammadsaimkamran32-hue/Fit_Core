import { AlarmClock, Apple, Dumbbell, LifeBuoy, ShieldCheck, Target } from 'lucide-react';

// Notification groups: icon, rang aur label
export const GROUP_META = {
  workouts: { label: 'Workouts', icon: Dumbbell, tone: 'green' },
  nutrition: { label: 'Nutrition', icon: Apple, tone: 'blue' },
  progress: { label: 'Goals & Progress', icon: Target, tone: 'purple' },
  reminders: { label: 'Reminders', icon: AlarmClock, tone: 'amber' },
  system: { label: 'Account & System', icon: ShieldCheck, tone: 'neutral' },
  support: { label: 'Support', icon: LifeBuoy, tone: 'pink' },
};
export const GROUP_ORDER = ['workouts', 'nutrition', 'progress', 'reminders', 'system', 'support'];

// Kis notification par kaun si awaaz
export const soundKindFor = (n) => {
  if (['goal_achieved', 'new_pr', 'workout_milestone'].includes(n.type)) return 'success';
  if (n.category === 'reminders' || n.type === 'reminder' || n.type === 'reminder_test') return 'reminder';
  return 'default';
};

const OPEN_LABELS = { '/workouts': 'Open Workouts', '/nutrition': 'Open Nutrition', '/progress': 'Open Progress', '/reminders': 'Open Reminders', '/dashboard': 'Open Dashboard', '/support': 'Open Support' };
export const openLabel = (link) => OPEN_LABELS[(link || '').split('?')[0]] || 'Open';