import { LayoutDashboard, Dumbbell, Apple, TrendingUp, ChartColumn, FileText, AlarmClock, SlidersHorizontal, CircleHelp, Users, Bell, Clock, MessageSquare, ShieldCheck, ListChecks, Settings, Camera, ScanLine } from 'lucide-react';

// implemented:true => asli page; warna ComingSoon page (phase number ke saath)
export const userNav = [
  { label: 'TRACK', items: [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, implemented: true },
    { to: '/workouts', label: 'Workouts', icon: Dumbbell, implemented: true },
    { to: '/nutrition', label: 'Nutrition', icon: Apple, implemented: true },
    { to: '/bioscan', label: 'BioScan', icon: Camera, implemented: true },
    { to: '/progress', label: 'Progress', icon: TrendingUp, implemented: true },
  ] },
  { label: 'INSIGHTS', items: [
    { to: '/analytics', label: 'Analytics', icon: ChartColumn, implemented: true },
    { to: '/reports', label: 'Reports', icon: FileText, implemented: true  },
  ] },
  { label: 'MANAGE', items: [
    { to: '/reminders', label: 'Reminders', icon: AlarmClock, implemented: true },
    { to: '/settings', label: 'Settings', icon: SlidersHorizontal, implemented: true },
    { to: '/support', label: 'Support', icon: CircleHelp, implemented: true },
  ] },
];

// Sidebar mein nahi, par valid routes (header se khulte hain)
export const userExtraRoutes = [
    { to: '/notifications', implemented: true },
    { to: '/search', implemented: true },
];

// Admin sidebar (PDF ke 12 items). perm => us module ki permission chahiye, ownerOnly => sirf Owner
export const adminNav = [
  { to: '/admin', label: 'Dashboard Overview', icon: LayoutDashboard, end: true, implemented: true, perm: 'dashboard' },
  { to: '/admin/users', label: 'User Management', icon: Users, implemented: true, perm: 'users' },
  { to: '/admin/workouts', label: 'Workout Management', icon: Dumbbell, implemented: true, perm: 'workouts' },
  { to: '/admin/nutrition', label: 'Nutrition Management', icon: Apple, implemented: true, perm: 'nutrition' },
  { to: '/admin/progress', label: 'Progress Management', icon: TrendingUp, implemented: true, perm: 'dashboard' },
  { to: '/admin/analytics', label: 'Analytics & Reports', icon: ChartColumn, implemented: true, perm: 'dashboard' },
  { to: '/admin/ai-activity', label: 'AI Activity', icon: ScanLine, implemented: true, perm: 'dashboard' },
  { to: '/admin/notifications', label: 'Notifications', icon: Bell,  implemented: true, perm: 'notifications' },
  { to: '/admin/reminders', label: 'Reminders', icon: Clock, implemented: true, perm: 'notifications' },
  { to: '/admin/support', label: 'Support & Feedback', icon: MessageSquare, implemented: true, perm: 'support' },
  { to: '/admin/admins', label: 'Admin Management', icon: ShieldCheck, implemented: true, ownerOnly: true },
  { to: '/admin/activity-logs', label: 'Activity Logs', icon: ListChecks, implemented: true, perm: 'activityLogs' },
    { to: '/admin/settings', label: 'System Settings', icon: Settings, implemented: true, ownerOnly: true },
];