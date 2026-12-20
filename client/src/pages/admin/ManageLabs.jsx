import { useCallback, useEffect, useState } from 'react';
import { FlaskConical, Pencil, Plus, Trash2, Wrench } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { resourceApi } from '../../api/resourceApi';
import BookingStatusBadge from '../../components/booking/BookingStatusBadge';

const emptyForm = { name: '', category: '', location: '', capacity: 24, description: '', maintenanceNote: '' };

export default function ManageLabs() {
  const navigate = useNavigate();
  const [labs, setLabs] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const refresh = useCallback(async () => {
    setLoading(true);
    try { setLabs(await resourceApi.getLabs()); setError(''); }
    catch (requestError) { setError(requestError.response?.data?.message || 'Laboratories could not be loaded.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);

  const edit = (lab) => {
    setEditingId(lab._id);
    setForm({ name: lab.name, category: lab.category || '', location: lab.location, capacity: lab.capacity, description: lab.description || '', maintenanceNote: lab.maintenanceNote || '' });
    setShowForm(true);
    setMessage('');
  };
  const reset = () => { setForm(emptyForm); setEditingId(''); setShowForm(false); };

  const submit = async (event) => {
    event.preventDefault(); setSaving(true); setError(''); setMessage('');
    const payload = { ...form, capacity: Number(form.capacity) };
    try {
      if (editingId) await resourceApi.updateLab(editingId, payload);
      else await resourceApi.createLab(payload);
      setMessage(editingId ? 'Laboratory details saved.' : 'Laboratory created.');
      reset(); await refresh();
    } catch (requestError) { setError(requestError.response?.data?.message || 'Laboratory could not be saved.'); }
    finally { setSaving(false); }
  };

  const toggleMaintenance = async (lab) => {
    try {
      await resourceApi.patchLabMaintenance(lab._id, { status: lab.status === 'maintenance' ? 'available' : 'maintenance', maintenanceNote: lab.maintenanceNote || '' });
      await refresh();
    } catch (requestError) { setError(requestError.response?.data?.message || 'Maintenance status could not be changed.'); }
  };
  const remove = async (lab) => {
    if (!window.confirm(`Delete ${lab.name}?`)) return;
    try { await resourceApi.deleteLab(lab._id); setMessage('Laboratory deleted.'); await refresh(); }
    catch (requestError) { setError(requestError.response?.data?.message || 'Laboratory could not be deleted.'); }
  };

  return (
    <main className="page-shell"><section className="page-heading-row"><div><span className="eyebrow">Resource inventory</span><h1 className="page-title">Manage laboratories</h1><p className="page-subtitle">Create spaces and keep their availability up to date.</p></div><button className="button-primary" onClick={() => { setShowForm((value) => !value); setEditingId(''); setForm(emptyForm); }}><Plus size={17} />Add laboratory</button></section>
      {error && <div className="alert-error mb-4">{error}</div>}{message && <div className="alert-success mb-4">{message}</div>}
      {showForm && <form className="panel mb-5 p-5" onSubmit={submit}><div className="section-title-row"><div><span className="eyebrow">Inventory details</span><h2 className="section-title">{editingId ? 'Edit laboratory' : 'New laboratory'}</h2></div><button type="button" className="button-quiet" onClick={reset}>Close</button></div><div className="form-grid mt-4"><label className="form-label">Name<input className="text-input mt-1.5" required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label><label className="form-label">Category<input id="lab-category-input" className="text-input mt-1.5" value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} /></label><label className="form-label">Location<input className="text-input mt-1.5" required value={form.location} onChange={(event) => setForm({ ...form, location: event.target.value })} /></label><label className="form-label">Capacity<input className="text-input mt-1.5" type="number" min="1" required value={form.capacity} onChange={(event) => setForm({ ...form, capacity: event.target.value })} /></label><label className="form-label md:col-span-2">Description<textarea className="text-area mt-1.5" rows="2" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></label><label className="form-label md:col-span-2">Maintenance note<textarea className="text-area mt-1.5" rows="2" value={form.maintenanceNote} onChange={(event) => setForm({ ...form, maintenanceNote: event.target.value })} /></label></div><div className="mt-4 flex justify-end gap-2"><button type="button" className="button-quiet" onClick={reset}>Cancel</button><button className="button-primary" disabled={saving}>{saving ? 'Saving…' : editingId ? 'Save changes' : 'Create laboratory'}</button></div></form>}
      {loading ? <div className="page-center"><span className="spinner" />Loading laboratories…</div> : labs.length === 0 ? <div className="empty-state"><FlaskConical className="mx-auto mb-3 text-slate-400" /><p>No laboratories yet. Add the first one above.</p></div> : <div className="panel overflow-hidden"><div className="overflow-x-auto"><table className="data-table"><thead><tr><th>Laboratory</th><th>Category</th><th>Location</th><th>Capacity</th><th>Status</th><th className="text-right">Actions</th></tr></thead><tbody>{labs.map((lab) => <tr key={lab._id} role="link" tabIndex={0} className="cursor-pointer" onClick={(event) => { if (!event.target.closest('button, a')) navigate(`/admin/labs/${lab._id}`); }} onKeyDown={(event) => { if (event.target.closest('button, a')) return; if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); navigate(`/admin/labs/${lab._id}`); } }}><td><Link className="font-semibold text-indigo-700 hover:text-indigo-900" to={`/admin/labs/${lab._id}`} onClick={(event) => event.stopPropagation()}>{lab.name}</Link><small>{lab.description}</small></td><td>{lab.category || 'Uncategorized'}</td><td>{lab.location}</td><td>{lab.capacity} people</td><td><BookingStatusBadge status={lab.status} />{lab.maintenanceNote && <small className="mt-1 max-w-48 truncate">{lab.maintenanceNote}</small>}</td><td><div className="flex flex-nowrap justify-end gap-1 whitespace-nowrap">{!lab.category && <button className="button-quiet shrink-0 whitespace-nowrap px-2 py-1 text-xs" onClick={(event) => { event.stopPropagation(); edit(lab); window.setTimeout(() => document.getElementById('lab-category-input')?.focus(), 0); }}>Assign category</button>}<button className="icon-button shrink-0 whitespace-nowrap" title="Toggle maintenance" onClick={(event) => { event.stopPropagation(); toggleMaintenance(lab); }}><Wrench size={16} /></button><button className="icon-button shrink-0 whitespace-nowrap" title="Edit lab" onClick={(event) => { event.stopPropagation(); edit(lab); }}><Pencil size={16} /></button><button className="icon-button shrink-0 whitespace-nowrap text-rose-600" title="Delete lab" onClick={(event) => { event.stopPropagation(); remove(lab); }}><Trash2 size={16} /></button></div></td></tr>)}</tbody></table></div></div>}
    </main>
  );
}
