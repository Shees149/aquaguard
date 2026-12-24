import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { supabase } from '../supabase/client';
import { useAuth } from '../context/AuthContext';
import { Field, Loading, Logo, Notice } from '../components/ui';
import { passwordProblem } from '../utils/validators';

function Shell({ title, subtitle, children }) {
  return (
    <div className="auth">
      <div className="card auth-card">
        <Logo /><h1>{title}</h1><p className="muted">{subtitle}</p>
        {children}
      </div>
    </div>
  );
}

// Shared "submit" behaviour: busy flag + error/success message.
function useSubmit() {
  const [state, setState] = useState({ busy: false, error: '', done: '' });
  const submit = (action) => async (event) => {
    event.preventDefault();
    setState({ busy: true, error: '', done: '' });
    try {
      const done = await action(Object.fromEntries(new FormData(event.target)));
      setState({ busy: false, error: '', done: done || '' });
    } catch (error) {
      setState({ busy: false, error: error.message, done: '' });
    }
  };
  return [state, submit];
}

const check = ({ error }) => { if (error) throw error; };

export function Login() {
  const { user } = useAuth();
  const location = useLocation();
  const [state, submit] = useSubmit();
  if (user) return <Navigate to={location.state?.from || '/dashboard'} replace />;

  return (
    <Shell title="Welcome back" subtitle="Sign in to your AquaGuard account.">
      <form onSubmit={submit(async ({ email, password }) => check(await supabase.auth.signInWithPassword({ email, password })))}>
        <Field label="Email"><input name="email" type="email" required autoComplete="email" /></Field>
        <Field label="Password"><input name="password" type="password" required autoComplete="current-password" /></Field>
        <Notice kind="error">{state.error}</Notice>
        <button className="btn btn-block" disabled={state.busy}>{state.busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
      <p className="auth-links"><Link to="/forgot-password">Forgot password?</Link><Link to="/signup">Create account</Link></p>
    </Shell>
  );
}

export function Signup() {
  const { user } = useAuth();
  const [state, submit] = useSubmit();
  const [password, setPassword] = useState('');
  if (user) return <Navigate to="/dashboard" replace />;

  const signUp = async (form) => {
    const problem = passwordProblem(form.password, form.confirm);
    if (problem) throw new Error(problem);
    const { data, error } = await supabase.auth.signUp({
      email: form.email,
      password: form.password,
      options: { data: { full_name: form.full_name.trim(), phone: form.phone.trim() }, emailRedirectTo: `${window.location.origin}/dashboard` },
    });
    if (error) throw error;
    return data.session ? '' : 'Check your email and click the confirmation link, then sign in.';
  };

  return (
    <Shell title="Create your account" subtitle="Book tankers, report leaks and get flood warnings.">
      <form onSubmit={submit(signUp)}>
        <Field label="Full name"><input name="full_name" required minLength={2} maxLength={100} /></Field>
        <Field label="Phone"><input name="phone" type="tel" required maxLength={30} /></Field>
        <Field label="Email"><input name="email" type="email" required autoComplete="email" /></Field>
        <Field label="Password"><input name="password" type="password" required autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
        <Field label="Confirm password"><input name="confirm" type="password" required autoComplete="new-password" /></Field>
        <small className="muted">{password && (passwordProblem(password, password) || '✓ Strong enough')}</small>
        <Notice kind="error">{state.error}</Notice>
        <Notice kind="success">{state.done}</Notice>
        <button className="btn btn-block" disabled={state.busy}>{state.busy ? 'Creating…' : 'Create account'}</button>
      </form>
      <p className="auth-links"><Link to="/login">I already have an account</Link></p>
    </Shell>
  );
}

export function ForgotPassword() {
  const [state, submit] = useSubmit();
  return (
    <Shell title="Reset password" subtitle="We will email you a reset link.">
      <form onSubmit={submit(async ({ email }) => {
        check(await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` }));
        return 'If that email has an account, a reset link is on its way.';
      })}>
        <Field label="Email"><input name="email" type="email" required /></Field>
        <Notice kind="error">{state.error}</Notice>
        <Notice kind="success">{state.done}</Notice>
        <button className="btn btn-block" disabled={state.busy}>Send reset link</button>
      </form>
      <p className="auth-links"><Link to="/login">Back to sign in</Link></p>
    </Shell>
  );
}

export function ResetPassword() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [state, submit] = useSubmit();
  if (loading) return <Loading />;

  return (
    <Shell title="Choose a new password" subtitle="Open this page from the link in your email.">
      {!user ? <Notice kind="warn">This link is invalid or expired. <Link to="/forgot-password">Request a new one</Link>.</Notice> : (
        <form onSubmit={submit(async ({ password, confirm }) => {
          const problem = passwordProblem(password, confirm);
          if (problem) throw new Error(problem);
          check(await supabase.auth.updateUser({ password }));
          navigate('/dashboard');
        })}>
          <Field label="New password"><input name="password" type="password" required autoComplete="new-password" /></Field>
          <Field label="Confirm password"><input name="confirm" type="password" required autoComplete="new-password" /></Field>
          <Notice kind="error">{state.error}</Notice>
          <button className="btn btn-block" disabled={state.busy}>Save password</button>
        </form>
      )}
    </Shell>
  );
}
