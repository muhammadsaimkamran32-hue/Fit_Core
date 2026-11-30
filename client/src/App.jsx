
import { Route, Routes } from 'react-router-dom';
import AreaScope from './components/routing/AreaScope';
import ScrollToTop from './components/routing/ScrollToTop';
import ProtectedRoute from './components/routing/ProtectedRoute';
import PublicRoute from './components/routing/PublicRoute';
import AdminRoute from './components/routing/AdminRoute';
import PermissionGate from './components/routing/PermissionGate';

import UserLayout from './components/layout/UserLayout';
import AdminLayout from './components/layout/AdminLayout';
import NotificationShell from './components/notifications/NotificationShell';

import ComingSoon from './components/ui/ComingSoon';

import { AdminAuthProvider } from './context/AuthContext';
import { userNav, userExtraRoutes, adminNav } from './config/navigation';

// Public pages
import Landing from './pages/public/Landing';
import Login from './pages/public/Login';
import Register from './pages/public/Register';
import ForgotPassword from './pages/public/ForgotPassword';
import ResetPassword from './pages/public/ResetPassword';
import PrivacyPolicy from './pages/public/PrivacyPolicy';
import Terms from './pages/public/Terms';
import NotFound from './pages/public/NotFound';

// User pages
import Dashboard from './pages/user/Dashboard';
import Profile from './pages/user/Profile';
import Workouts from './pages/user/Workouts';
import WorkoutEditor from './pages/user/WorkoutEditor';
import Nutrition from './pages/user/Nutrition';
import BioScan from './pages/user/BioScan';
import Progress from './pages/user/Progress';
import Analytics from './pages/user/Analytics';
import Search from './pages/user/Search';
import Notifications from './pages/user/Notifications';
import Reminders from './pages/user/Reminders';

// Admin pages
import AdminLogin from './pages/admin/AdminLogin';
import Overview from './pages/admin/Overview';
import Users from './pages/admin/Users';
import UserEdit from './pages/admin/UserEdit';
import ActivityLogs from './pages/admin/ActivityLogs';
import WorkoutPlans from './pages/admin/WorkoutPlans';
import WorkoutPlanEdit from './pages/admin/WorkoutPlanEdit';
import ExerciseCatalogue from './pages/admin/ExerciseCatalogue';
import ExerciseEdit from './pages/admin/ExerciseEdit';
import WorkoutCategories from './pages/admin/WorkoutCategories';
import FoodItems from './pages/admin/FoodItems';
import NutritionInfo from './pages/admin/NutritionInfo';
import FoodCategories from './pages/admin/FoodCategories';
import FoodItemEdit from './pages/admin/FoodItemEdit';
import AdminProgress from './pages/admin/Progress';
import AdminAnalytics from './pages/admin/Analytics';
import Settings from './pages/user/Settings';
import AdminNotifications from './pages/admin/Notifications';
import ReminderRules from './pages/admin/ReminderRules';
import Reports from './pages/user/Reports';
import Support from './pages/user/Support';
import AdminSupport from './pages/admin/Support';
import AiActivity from './pages/admin/AiActivity';
import Admins from './pages/admin/Admins';
import AdminEdit from './pages/admin/AdminEdit';
import AcceptInvite from './pages/admin/AcceptInvite';
import SystemSettings from './pages/admin/SystemSettings';
import AdminAccount from './pages/admin/Account';

// Modules not implemented yet
const userSoon = [
  ...userNav.flatMap((s) => s.items),
  ...userExtraRoutes,
].filter((i) => !i.implemented);

const adminSoon = adminNav.filter((i) => !i.implemented);

// Admin authentication provider
function AdminArea() {
  return (
    <AdminAuthProvider>
      <AreaScope area="admin" />
    </AdminAuthProvider>
  );
}

export default function App() {
  return (
    <>
      <ScrollToTop />

      <Routes>
        {/* ---------- User area: teal theme ---------- */}

        <Route element={<AreaScope area="user" />}>
          <Route path="/" element={<Landing />} />
          <Route path="/privacy" element={<PrivacyPolicy />} />
          <Route path="/terms" element={<Terms />} />

          <Route element={<PublicRoute />}>
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />
          </Route>

          <Route element={<ProtectedRoute />}>
            <Route element={<NotificationShell />}>
              <Route element={<UserLayout />}>

                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="/profile" element={<Profile />} />

                <Route path="/workouts" element={<Workouts />} />
                <Route path="/workouts/routines/new" element={<WorkoutEditor />} />
                <Route path="/workouts/routines/:id/edit" element={<WorkoutEditor />} />

                <Route path="/nutrition" element={<Nutrition />} />
                <Route path="/bioscan" element={<BioScan />} />

                <Route path="/progress" element={<Progress />} />
                <Route path="/analytics" element={<Analytics />} />
                <Route path="/search" element={<Search />} />

                {/* Notifications and Reminders */}
                <Route path="/notifications" element={<Notifications />} />
                <Route path="/reminders" element={<Reminders />} />
                <Route path="/settings" element={<Settings />} />
                <Route path="/reports" element={<Reports />} />
                <Route path="/support" element={<Support />} />

                {/* Coming Soon Routes */}
                {userSoon.map((i) => (
                  <Route
                    key={i.to}
                    path={i.to}
                    element={
                      <ComingSoon
                        title={i.title}
                        subtitle={i.sub}
                        phase={i.phase}
                        backTo="/dashboard"
                      />
                    }
                  />
                ))}

              </Route>
            </Route>
          </Route>
        </Route>

        {/* ---------- Admin area: red theme ---------- */}

        <Route element={<AdminArea />}>
          <Route path="/admin/login" element={<AdminLogin />} />
          <Route path="/admin/accept-invite" element={<AcceptInvite />} />

          <Route element={<AdminRoute />}>
            <Route element={<AdminLayout />}>

              <Route
                path="/admin"
                element={
                  <PermissionGate module="dashboard">
                    <Overview />
                  </PermissionGate>
                }
              />

              <Route
                path="/admin/users"
                element={
                  <PermissionGate module="users">
                    <Users />
                  </PermissionGate>
                }
              />

              <Route
                path="/admin/users/:id/edit"
                element={
                  <PermissionGate module="users" level="edit">
                    <UserEdit />
                  </PermissionGate>
                }
              />

              <Route
                path="/admin/activity-logs"
                element={
                  <PermissionGate module="activityLogs">
                    <ActivityLogs />
                  </PermissionGate>
                }
              />

              <Route
                path="/admin/workouts"
                element={
                  <PermissionGate module="workouts">
                    <WorkoutPlans />
                  </PermissionGate>
                }
              />

              <Route
                path="/admin/workouts/exercises"
                element={
                  <PermissionGate module="workouts">
                    <ExerciseCatalogue />
                  </PermissionGate>
                }
              />

              <Route
                path="/admin/workouts/categories"
                element={
                  <PermissionGate module="workouts">
                    <WorkoutCategories />
                  </PermissionGate>
                }
              />

              <Route
                path="/admin/workouts/plans/new"
                element={
                  <PermissionGate module="workouts" level="edit">
                    <WorkoutPlanEdit />
                  </PermissionGate>
                }
              />

              <Route
                path="/admin/workouts/plans/:id/edit"
                element={
                  <PermissionGate module="workouts" level="edit">
                    <WorkoutPlanEdit />
                  </PermissionGate>
                }
              />

              <Route
                path="/admin/workouts/exercises/:id/edit"
                element={
                  <PermissionGate module="workouts" level="edit">
                    <ExerciseEdit />
                  </PermissionGate>
                }
              />

              <Route
                path="/admin/nutrition"
                element={
                  <PermissionGate module="nutrition">
                    <FoodItems />
                  </PermissionGate>
                }
              />

              <Route
                path="/admin/nutrition/info"
                element={
                  <PermissionGate module="nutrition">
                    <NutritionInfo />
                  </PermissionGate>
                }
              />

              <Route
                path="/admin/nutrition/categories"
                element={
                  <PermissionGate module="nutrition">
                    <FoodCategories />
                  </PermissionGate>
                }
              />

              <Route
                path="/admin/nutrition/foods/:id/edit"
                element={
                  <PermissionGate module="nutrition" level="edit">
                    <FoodItemEdit />
                  </PermissionGate>
                }
              />

              <Route
                path="/admin/progress"
                element={
                  <PermissionGate module="dashboard">
                    <AdminProgress />
                  </PermissionGate>
                }
              />

              <Route
                path="/admin/analytics"
                element={
                  <PermissionGate module="dashboard">
                    <AdminAnalytics />
                  </PermissionGate>
                }
              />
              <Route
                path="/admin/ai-activity"
                element={
                  <PermissionGate module="dashboard">
                    <AiActivity />
                  </PermissionGate>} />

              <Route path="/admin/notifications" element={<PermissionGate module="notifications"><AdminNotifications /></PermissionGate>} />
              <Route path="/admin/reminders" element={<PermissionGate module="notifications"><ReminderRules /></PermissionGate>} />
              <Route path="/admin/support" element={<PermissionGate module="support"><AdminSupport /></PermissionGate>} />
              <Route path="/admin/admins" element={<PermissionGate ownerOnly><Admins /></PermissionGate>} />
              <Route path="/admin/admins/:id/edit" element={<PermissionGate ownerOnly><AdminEdit /></PermissionGate>} />
              <Route path="/admin/settings" element={<PermissionGate ownerOnly><SystemSettings /></PermissionGate>} />
              <Route path="/admin/account" element={<AdminAccount />} />

              {/* Admin Coming Soon Routes */}
              {adminSoon.map((i) => (
                <Route
                  key={i.to}
                  path={i.to}
                  element={
                    <ComingSoon
                      title={i.title}
                      subtitle=""
                      phase={i.phase}
                      backTo="/admin"
                      backLabel="Back to overview"
                    />
                  }
                />
              ))}

            </Route>
          </Route>
        </Route>

        {/* ---------- 404 ---------- */}

        <Route path="*" element={<NotFound />} />

      </Routes>
    </>
  );
}
