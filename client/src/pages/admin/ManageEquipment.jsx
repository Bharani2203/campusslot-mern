import { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, Settings2, Trash2, Wrench } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { resourceApi } from '../../api/resourceApi';
import BookingStatusBadge from '../../components/booking/BookingStatusBadge';

const emptyForm = { name: '', category: '', serialNo: '', labId: '', totalQuantity: 1, availableQuantity: 1, description: '', maintenanceNote: '', maintenanceStart: '', maintenanceEnd: '' };
const dateValue = (value) => value ? new Date(value).toISOString().slice(0, 10) : '';

export default function ManageEquipment() {
  const [searchParams] = useSearchParams();
  const initialLabId = searchParams.get('labId') || '';
  const [items, setItems] = useState([]);
  const [labs, setLabs] = useState([]);
  const [form, setForm] = useState({ ...emptyForm, labId: initialLabId });
  const [editingId, setEditingId] = useState('');
  const [showForm, setShowForm] = useState(Boolean(initialLabId));
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [equipment, labList] = await Promise.all([resourceApi.getEquipment(), resourceApi.getLabs()]);
      setItems(equipment); setLabs(labList); setError('');
      setForm((old) => old.labId || !labList.length ? old : { ...old, labId: labList[0]._id });
    } catch (requestError) { setError(requestError.response?.data?.message || 'Inventory could not be loaded.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);

  const reset = () => { setForm({ ...emptyForm, labId: initialLabId || labs[0]?._id || '' }); setEditingId(''); setShowForm(false); };
  const edit = (item) => {
    setEditingId(item._id);
    setForm({ name: item.name, category: item.category || '', serialNo: item.serialNo, labId: item.labId?._id || item.labId, totalQuantity: item.totalQuantity ?? 1, availableQuantity: item.availableQuantity ?? 1, description: item.description || '', maintenanceNote: item.maintenanceNote || '', maintenanceStart: dateValue(item.maintenanceStart), maintenanceEnd: dateValue(item.maintenanceEnd) });
    setShowForm(true);
  };
  const submit = async (event) => {
    event.preventDefault(); setSaving(true); setError(''); setMessage('');
    const payload = { ...form, totalQuantity: Number(form.totalQuantity), availableQuantity: Number(form.availableQuantity), maintenanceStart: form.maintenanceStart ? `${form.maintenanceStart}T00:00:00.000Z` : null, maintenanceEnd: form.maintenanceEnd ? `${form.maintenanceEnd}T23:59:59.000Z` : null };
    try {
      if (editingId) await resourceApi.updateEquipment(editingId, payload);
      else await resourceApi.createEquipment(payload);
      setMessage(editingId ? 'Equipment details saved.' : 'Equipment added.');
      reset(); await refresh();
    } catch (requestError) { setError(requestError.response?.data?.message || 'Equipment could not be saved.'); }
    finally { setSaving(false); }
  };
  const toggleMaintenance = async (item) => {
    try {
      if (item.status === 'maintenance') {
        await resourceApi.updateEquipment(item._id, { status: 'available', maintenanceStart: null, maintenanceEnd: null });
      } else {
        await resourceApi.patchEquipmentMaintenance(item._id, { status: 'maintenance', maintenanceNote: item.maintenanceNote || '' });
      }
      await refresh();
    }
    catch (requestError) { setError(requestError.response?.data?.message || 'Maintenance status could not be changed.'); }
  };
  const remove = async (item) => {
    if (!window.confirm(`Delete ${item.name}?`)) return;
    try { await resourceApi.deleteEquipment(item._id); setMessage('Equipment deleted.'); await refresh(); }
    catch (requestError) { setError(requestError.response?.data?.message || 'Equipment could not be deleted.'); }
  };

  return (
    <main className="page-shell"><section className="page-heading-row"><div><span className="eyebrow">Resource inventory</span><h1 className="page-title">Manage equipment</h1><p className="page-subtitle">Track serial numbers, lab assignments and maintenance windows.</p></div><button className="button-primary" onClick={() => { setForm({ ...emptyForm, labId: labs[0]?._id || '' }); setEditingId(''); setShowForm(true); }}><Plus size={17} />Add equipment</button></section>
      {error && <div className="alert-error mb-4">{error}</div>}{message && <div className="alert-success mb-4">{message}</div>}
      {showForm && <form className="panel mb-5 p-5" onSubmit={submit}><div className="section-title-row"><div><span className="eyebrow">Inventory details</span><h2 className="section-title">{editingId ? 'Edit equipment' : 'New equipment'}</h2></div><button type="button" className="button-quiet" onClick={reset}>Close</button></div><div className="form-grid mt-4"><label className="form-label">Name<input className="text-input mt-1.5" required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label><label className="form-label">Category<input className="text-input mt-1.5" value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} /></label><label className="form-label">Serial number<input className="text-input mt-1.5" required value={form.serialNo} onChange={(event) => setForm({ ...form, serialNo: event.target.value })} /></label><label className="form-label">Assigned lab<select className="select-field mt-1.5" required value={form.labId} onChange={(event) => setForm({ ...form, labId: event.target.value })}><option value="" disabled>Select a lab</option>{labs.map((lab) => <option key={lab._id} value={lab._id}>{lab.name}</option>)}</select></label><label className="form-label">Total quantity<input className="text-input mt-1.5" type="number" min="1" required value={form.totalQuantity} onChange={(event) => setForm({ ...form, totalQuantity: event.target.value })} /></label><label className="form-label">Available quantity<input className="text-input mt-1.5" type="number" min="1" max={form.totalQuantity} required value={form.availableQuantity} onChange={(event) => setForm({ ...form, availableQuantity: event.target.value })} /></label><label className="form-label">Maintenance note<input className="text-input mt-1.5" value={form.maintenanceNote} onChange={(event) => setForm({ ...form, maintenanceNote: event.target.value })} /></label><label className="form-label">Maintenance starts<input className="text-input mt-1.5" type="date" value={form.maintenanceStart} onChange={(event) => setForm({ ...form, maintenanceStart: event.target.value })} /></label><label className="form-label">Maintenance ends<input className="text-input mt-1.5" type="date" value={form.maintenanceEnd} onChange={(event) => setForm({ ...form, maintenanceEnd: event.target.value })} /></label><label className="form-label md:col-span-2">Description<textarea className="text-area mt-1.5" rows="2" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></label></div>{labs.length === 0 && <p className="mt-3 text-sm text-rose-600">Create a lab before adding equipment.</p>}<div className="mt-4 flex justify-end gap-2"><button type="button" className="button-quiet" onClick={reset}>Cancel</button><button className="button-primary" disabled={saving || !labs.length}>{saving ? 'Saving…' : editingId ? 'Save changes' : 'Add equipment'}</button></div></form>}
      {loading ? <div className="page-center"><span className="spinner" />Loading equipment…</div> : items.length === 0 ? <div className="empty-state"><Settings2 className="mx-auto mb-3 text-slate-400" /><p>No equipment in the inventory yet.</p></div> : <div className="panel overflow-hidden"><div className="overflow-x-auto"><table className="data-table"><thead><tr><th>Equipment</th><th>Serial number</th><th>Lab</th><th>Quantity</th><th>Maintenance</th><th>Status</th><th className="text-right">Actions</th></tr></thead><tbody>{items.map((item) => <tr key={item._id}><td><strong>{item.name}</strong><small>{item.description}</small></td><td>{item.serialNo}<small>{item.category || 'Uncategorized'}</small></td><td>{item.labId?.name || '—'}</td><td>{item.availableQuantity ?? 1} / {item.totalQuantity ?? 1}</td><td>{item.maintenanceStart ? `${dateValue(item.maintenanceStart)} — ${dateValue(item.maintenanceEnd) || 'open'}` : '—'}</td><td><BookingStatusBadge status={item.status} /></td><td><div className="flex flex-nowrap justify-end gap-1 whitespace-nowrap"><button className="icon-button shrink-0 whitespace-nowrap" title="Toggle maintenance" onClick={() => toggleMaintenance(item)}><Wrench size={16} /></button><button className="icon-button shrink-0 whitespace-nowrap" title="Edit equipment" onClick={() => edit(item)}><Pencil size={16} /></button><button className="icon-button shrink-0 whitespace-nowrap text-rose-600" title="Delete equipment" onClick={() => remove(item)}><Trash2 size={16} /></button></div></td></tr>)}</tbody></table></div></div>}
    </main>
  );
}
