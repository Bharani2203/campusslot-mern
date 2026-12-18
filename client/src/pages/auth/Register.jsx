import { useState } from 'react';
import { ArrowRight, LockKeyhole, Mail, UserRound } from 'lucide-react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export default function Register() {
  const { register, user, loading } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirmPassword: '' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!loading && user) return <Navigate to={user.role === 'admin' ? '/admin' : '/resources'} replace />;

  const update = (event) => setForm({ ...form, [event.target.name]: event.target.value });
  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    if (form.password.length < 8) return setError('Password must be at least 8 characters.');
    if (form.password !== form.confirmPassword) return setError('The passwords do not match.');
    setSubmitting(true);
    try {
      await register({ name: form.name.trim(), email: form.email.trim(), password: form.password });
      navigate('/resources', { replace: true });
    } catch (requestError) {
      const data = requestError.response?.data;
      setError(data?.errors?.map((item) => item.message).join(', ') || data?.message || 'Could not create your account.');
    } finally { setSubmitting(false); }
  };

  return (
    <main className="auth-layout">
      <div className="auth-card">
        <div className="mb-7"><span className="eyebrow">Get started</span><h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">Create your account</h1><p className="mt-2 text-sm text-slate-500">Student accounts can browse and request campus resources.</p></div>
        {error && <div className="alert-error mb-5" role="alert">{error}</div>}
        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="form-label" htmlFor="name">Full name<div className="input-icon"><UserRound size={17} /><input id="name" name="name" autoComplete="name" required value={form.name} onChange={update} placeholder="Jordan Lee" /></div></label>
          <label className="form-label" htmlFor="email">Email address<div className="input-icon"><Mail size={17} /><input id="email" name="email" type="email" autoComplete="email" required value={form.email} onChange={update} placeholder="you@campus.edu" /></div></label>
          <label className="form-label" htmlFor="password">Password<div className="input-icon"><LockKeyhole size={17} /><input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required value={form.password} onChange={update} placeholder="At least 8 characters" /></div></label>
          <label className="form-label" htmlFor="confirmPassword">Confirm password<div className="input-icon"><LockKeyhole size={17} /><input id="confirmPassword" name="confirmPassword" type="password" autoComplete="new-password" required value={form.confirmPassword} onChange={update} placeholder="Enter it once more" /></div></label>
          <button className="button-primary w-full justify-center py-3" disabled={submitting}>{submitting ? 'Creating account…' : <>Create account <ArrowRight size={17} /></>}</button>
        </form>
        <p className="mt-6 text-center text-sm text-slate-500">Already registered? <Link className="font-semibold text-indigo-700" to="/login">Sign in</Link></p>
      </div>
    </main>
  );
}
