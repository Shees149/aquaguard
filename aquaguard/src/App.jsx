import { lazy, Suspense } from 'react';
import { Link, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { ProtectedRoute } from './components/Guards';
import { Loading } from './components/ui';
import PublicLayout from './layouts/PublicLayout';
import DashboardLayout from './layouts/DashboardLayout';
import Landing from './pages/Landing';
import { Login, Signup, ForgotPassword, ResetPassword } from './pages/Auth';

const Dashboard = lazy(() => import('./pages/Dashboard'));
const Tankers = lazy(() => import('./pages/Tankers'));
const Leaks = lazy(() => import('./pages/Leaks'));
const Flood = lazy(() => import('./pages/Flood'));
const LiveMap = lazy(() => import('./pages/LiveMap'));
const Notifications = lazy(() => import('./pages/Notifications'));
const Profile = lazy(() => import('./pages/Profile'));
const Driver = lazy(() => import('./pages/Driver'));
const Overview = lazy(() => import('./pages/admin/Overview'));
const AdminUsers = lazy(() => import('./pages/admin/Users'));
const AdminTankers = lazy(() => import('./pages/admin/Tankers'));
const AdminRequests = lazy(() => import('./pages/admin/Requests'));
const AdminLeaks = lazy(() => import('./pages/admin/Leaks'));
const AdminFlood = lazy(() => import('./pages/admin/Flood'));
const AdminNotify = lazy(() => import('./pages/admin/Notify'));

// Flood alerts and the map are public; signed-in users see them inside the dashboard.
function AdaptiveLayout() {
  const { user, profile, loading } = useAuth();
  if (loading) return <Loading />;
  return user && profile ? <DashboardLayout /> : <PublicLayout />;
}

export default function App() {
  return (
    <Suspense fallback={<Loading />}>
      <Routes>
        <Route element={<PublicLayout />}>
          <Route index element={<Landing />} />
          <Route path="login" element={<Login />} />
          <Route path="signup" element={<Signup />} />
          <Route path="forgot-password" element={<ForgotPassword />} />
          <Route path="reset-password" element={<ResetPassword />} />
          <Route path="*" element={<div className="center-box"><h1>Page not found</h1><Link className="btn" to="/">Go home</Link></div>} />
        </Route>

        <Route element={<AdaptiveLayout />}>
          <Route path="flood" element={<Flood />} />
          <Route path="map" element={<LiveMap />} />
        </Route>

        <Route element={<ProtectedRoute />}>
          <Route element={<DashboardLayout />}>
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="tankers" element={<Tankers />} />
            <Route path="leaks" element={<Leaks />} />
            <Route path="notifications" element={<Notifications />} />
            <Route path="profile" element={<Profile />} />
            <Route element={<ProtectedRoute roles={['driver']} />}>
              <Route path="driver" element={<Driver />} />
            </Route>
            <Route path="admin" element={<ProtectedRoute roles={['admin']} />}>
              <Route index element={<Overview />} />
              <Route path="users" element={<AdminUsers />} />
              <Route path="tankers" element={<AdminTankers />} />
              <Route path="requests" element={<AdminRequests />} />
              <Route path="leaks" element={<AdminLeaks />} />
              <Route path="flood" element={<AdminFlood />} />
              <Route path="notify" element={<AdminNotify />} />
            </Route>
          </Route>
        </Route>
      </Routes>
    </Suspense>
  );
}
