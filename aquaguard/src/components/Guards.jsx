// Route guards give a good user experience. Real security is the database RLS.
import { Component } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Loading, Notice } from './ui';

export function ProtectedRoute({ roles }) {
  const { user, profile, loading, profileError, signOut } = useAuth();
  const location = useLocation();

  if (loading) return <Loading />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (!profile) {
    return (
      <div className="center-box">
        <Notice kind="error">Could not load your profile: {profileError}. Did you run all SQL scripts?</Notice>
        <button className="btn" onClick={signOut}>Sign out</button>
      </div>
    );
  }
  if (roles && (!roles.includes(profile.role) || profile.is_suspended)) return <Navigate to="/dashboard" replace />;
  return <Outlet />;
}

export class ErrorBoundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="center-box">
        <h1>Something went wrong</h1>
        <p>{this.state.error.message}</p>
        <button className="btn" onClick={() => window.location.assign('/')}>Back to home</button>
      </div>
    );
  }
}
