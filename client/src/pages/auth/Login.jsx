import { useState } from 'react';
import { ArrowRight, KeyRound, Mail } from 'lucide-react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

const demos = {
  student: { email: 'student@campusslot.edu', password: 'Student@123' },
  admin: { email: 'admin@campusslot.edu', password: 'Admin@123' },
};

export default function Login() {
  const { login, user, loading } = useAuth();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  if (!loading && user) return <Navigate to={user.role === 'admin' ? '/admin' : '/resources'} replace />;

  const fill = (role) => setForm(demos[role]);
  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const signedInUser = await login(form.email.trim(), form.password);
      navigate(location.state?.from?.pathname || (signedInUser.role === 'admin' ? '/admin' : '/resources'), { replace: true });
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not sign in. Check your connection and try again.');
    } finally { setSubmitting(false); }
  };

  return (
    <main className="auth-layout">
      <div className="auth-card">
        <div className="mb-7"><span className="eyebrow">Welcome back</span><h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">Sign in to CampusSlot</h1><p className="mt-2 text-sm text-slate-500">Book campus labs and equipment in a few clicks.</p></div>
        {error && <div className="alert-error mb-5" role="alert">{error}</div>}
        <div className="mb-5 grid grid-cols-2 gap-2">
          <button className="demo-button" type="button" onClick={() => fill('student')}><span className="text-xs font-semibold">Fill student demo</span><small>student account</small></button>
          <button className="demo-button" type="button" onClick={() => fill('admin')}><span className="text-xs font-semibold">Fill admin demo</span><small>admin account</small></button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="form-label" htmlFor="email">Email address<div className="input-icon"><Mail size={17} /><input id="email" type="email" autoComplete="email" required value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="you@campus.edu" /></div></label>
          <label className="form-label" htmlFor="password">Password<div className="input-icon"><KeyRound size={17} /><input id="password" type="password" autoComplete="current-password" required value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} placeholder="Your password" /></div></label>
          <button className="button-primary w-full justify-center py-3" disabled={submitting}>{submitting ? 'Signing in…' : <>Continue <ArrowRight size={17} /></>}</button>
        </form>
        <p className="mt-6 text-center text-sm text-slate-500">New to CampusSlot? <Link className="font-semibold text-indigo-700 hover:text-indigo-900" to="/register">Create a student account</Link></p>
      </div>
      <p className="mt-5 text-center text-xs text-slate-400">Your campus spaces, ready when you are.</p>
    </main>
  );
}
