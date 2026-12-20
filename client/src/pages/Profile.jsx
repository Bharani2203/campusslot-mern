import { useState } from 'react';
import { authApi } from '../api/authApi';
import { useAuth } from '../context/AuthContext';

export default function Profile() {
  const { user, updateUser } = useAuth();
  const [form, setForm] = useState({ name: user?.name || '', department: user?.department || '', rollNo: user?.rollNo || '' });
  const [password, setPassword] = useState({ currentPassword: '', newPassword: '' });
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  const saveProfile = async (event) => {
    event.preventDefault(); setSaving(true); setError(''); setMessage('');
    try { const result = await authApi.updateProfile(form); updateUser(result.user); setMessage('Profile saved.'); }
    catch (requestError) { setError(requestError.response?.data?.message || 'Profile could not be saved.'); }
    finally { setSaving(false); }
  };
  const savePassword = async (event) => {
    event.preventDefault(); setSaving(true); setError(''); setMessage('');
    try { const result = await authApi.updatePassword(password); setPassword({ currentPassword: '', newPassword: '' }); setMessage(result.message); }
    catch (requestError) { setError(requestError.response?.data?.message || 'Password could not be updated.'); }
    finally { setSaving(false); }
  };

  return <main className="page-shell"><section className="page-heading-row"><div><span className="eyebrow">Account</span><h1 className="page-title">Your profile</h1><p className="page-subtitle">Manage your campus details and sign-in password.</p></div></section>
    {error && <div className="alert-error mb-4">{error}</div>}{message && <div className="alert-success mb-4">{message}</div>}
    <div className="grid gap-5 lg:grid-cols-2"><form className="panel p-5" onSubmit={saveProfile}><span className="eyebrow">Personal details</span><h2 className="section-title">Profile information</h2><div className="mt-4 grid gap-4"><label className="form-label">Name<input className="text-input mt-1.5" required maxLength="100" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label><label className="form-label">Email<input className="text-input mt-1.5 bg-slate-50" disabled value={user?.email || ''} /></label><label className="form-label">Department<input className="text-input mt-1.5" maxLength="100" value={form.department} onChange={(event) => setForm({ ...form, department: event.target.value })} /></label><label className="form-label">Roll number<input className="text-input mt-1.5" maxLength="50" value={form.rollNo} onChange={(event) => setForm({ ...form, rollNo: event.target.value })} /></label></div><button className="button-primary mt-5" disabled={saving}>Save profile</button></form>
      <form className="panel p-5" onSubmit={savePassword}><span className="eyebrow">Security</span><h2 className="section-title">Change password</h2><div className="mt-4 grid gap-4"><label className="form-label">Current password<input className="text-input mt-1.5" type="password" required autoComplete="current-password" value={password.currentPassword} onChange={(event) => setPassword({ ...password, currentPassword: event.target.value })} /></label><label className="form-label">New password<input className="text-input mt-1.5" type="password" required minLength="8" autoComplete="new-password" value={password.newPassword} onChange={(event) => setPassword({ ...password, newPassword: event.target.value })} /></label></div><button className="button-primary mt-5" disabled={saving}>Update password</button></form></div>
  </main>;
}
