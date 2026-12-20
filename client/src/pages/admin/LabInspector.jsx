import { Fragment, useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Eye, Plus, Save, UserX, Wrench } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { bookingApi } from '../../api/bookingApi';
import { resourceApi } from '../../api/resourceApi';
import BookingStatusBadge from '../../components/booking/BookingStatusBadge';

const todayLocal = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

export default function LabInspector() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [lab, setLab] = useState(null);
  const [category, setCategory] = useState('');
  const [equipment, setEquipment] = useState([]);
  const [schedule, setSchedule] = useState(null);
  const [expandedSlots, setExpandedSlots] = useState({});
  const [date, setDate] = useState(todayLocal());
  const [loading, setLoading] = useState(true);
  const [savingCategory, setSavingCategory] = useState(false);
  const [workingId, setWorkingId] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [labInfo, equipmentList, labSchedule] = await Promise.all([
        resourceApi.getLab(id),
        resourceApi.getEquipment({ labId: id }),
        resourceApi.getLabSchedule(id, date),
      ]);
      setLab(labInfo); setCategory(labInfo.category || ''); setEquipment(equipmentList); setSchedule(labSchedule); setError('');
    } catch (requestError) { setError(requestError.response?.data?.message || 'Lab details could not be loaded.'); }
    finally { setLoading(false); }
  }, [id, date]);

  useEffect(() => { load(); }, [load]);

  const saveCategory = async (event) => {
    event.preventDefault(); setSavingCategory(true); setError(''); setMessage('');
    try {
      const updated = await resourceApi.updateLab(id, { category: category.trim() });
      setLab(updated); setCategory(updated.category || ''); setMessage('Lab category saved.');
    } catch (requestError) { setError(requestError.response?.data?.message || 'Category could not be saved.'); }
    finally { setSavingCategory(false); }
  };

  const toggleEquipmentMaintenance = async (item) => {
    setWorkingId(item._id); setError('');
    try {
      if (item.status === 'maintenance') {
        await resourceApi.updateEquipment(item._id, { status: 'available', maintenanceStart: null, maintenanceEnd: null });
      } else {
        await resourceApi.patchEquipmentMaintenance(item._id, { status: 'maintenance', maintenanceNote: item.maintenanceNote || '' });
      }
      const list = await resourceApi.getEquipment({ labId: id }); setEquipment(list);
    } catch (requestError) { setError(requestError.response?.data?.message || 'Maintenance status could not be changed.'); }
    finally { setWorkingId(''); }
  };

  const cancelBooking = async (booking) => {
    if (!window.confirm(`Cancel ${booking.userId?.name || 'this student'}'s booking for ${booking.slot}?`)) return;
    const reason = window.prompt('Optional cancellation reason (leave blank for none):');
    if (reason === null) return;
    setWorkingId(booking._id); setError(''); setMessage('');
    try {
      await bookingApi.cancelBooking(booking._id, reason.trim() ? { reason: reason.trim() } : {});
      setMessage('Student booking cancelled.');
      await load();
    } catch (requestError) { setError(requestError.response?.data?.message || 'Booking could not be cancelled.'); }
    finally { setWorkingId(''); }
  };

  const markNoShow = async (booking) => {
    if (!window.confirm(`Mark ${booking.userId?.name || 'this student'} as a no-show for ${booking.slot}?`)) return;
    setWorkingId(booking._id); setError(''); setMessage('');
    try {
      await bookingApi.markNoShow(booking._id);
      setMessage('Booking marked as a no-show.');
      await load();
    } catch (requestError) { setError(requestError.response?.data?.message || 'Booking could not be marked as a no-show.'); }
    finally { setWorkingId(''); }
  };

  if (loading && !lab) return <main className="page-shell"><div className="page-center"><span className="spinner" />Loading lab…</div></main>;
  if (!lab) return <main className="page-shell"><div className="alert-error">{error || 'Lab not found.'}</div><button className="button-quiet mt-4" onClick={() => navigate('/admin/labs')}><ArrowLeft size={16} />Back to labs</button></main>;

  return <main className="page-shell"><Link className="back-link" to="/admin/labs"><ArrowLeft size={16} />All labs</Link>
    <section className="page-heading-row mt-4"><div><span className="eyebrow">Lab inspector</span><h1 className="page-title">{lab.name}</h1><p className="page-subtitle">Inspect lab details, bookings, attendance, and assigned equipment.</p></div><Link className="button-quiet shrink-0 whitespace-nowrap" to={`/admin/equipment?labId=${lab._id}`}><Plus size={16} />Add equipment to this lab</Link></section>
    {error && <div className="alert-error mb-4">{error}</div>}{message && <div className="alert-success mb-4">{message}</div>}
    <section className="grid gap-4 lg:grid-cols-[1fr_1fr]"><article className="panel p-5"><div className="section-title-row"><div><span className="eyebrow">Specifications</span><h2 className="section-title">Lab details</h2></div><BookingStatusBadge status={lab.status} /></div><dl className="mt-4 grid gap-4 sm:grid-cols-2"><div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">Location</dt><dd className="mt-1 text-sm text-slate-800">{lab.location}</dd></div><div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">Room capacity</dt><dd className="mt-1 text-sm text-slate-800">{lab.capacity} people</dd></div><div className="sm:col-span-2"><dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">Description</dt><dd className="mt-1 text-sm leading-relaxed text-slate-700">{lab.description || 'No description provided.'}</dd></div>{lab.maintenanceNote && <div className="sm:col-span-2"><dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">Maintenance note</dt><dd className="mt-1 text-sm text-rose-700">{lab.maintenanceNote}</dd></div>}</dl></article>
      <form className="panel p-5" onSubmit={saveCategory}><span className="eyebrow">Classification</span><h2 className="section-title">Lab category</h2><label className="form-label mt-4">Assign category<input className="text-input mt-1.5" value={category} onChange={(event) => setCategory(event.target.value)} placeholder="e.g. Engineering, Computing" /></label><button className="button-primary mt-4" disabled={savingCategory}><Save size={16} />{savingCategory ? 'Saving…' : 'Save category'}</button></form></section>

    <section className="panel mt-5 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4">
        <div><span className="eyebrow">Schedule</span><h2 className="section-title">Bookings and slot status</h2></div>
        <label className="select-with-label"><span>Booking date</span><input className="text-input" type="date" value={date} onChange={(event) => setDate(event.target.value)} /></label>
      </div>
      <div className="overflow-x-auto">
        <table className="data-table">
          <thead><tr><th>Slot</th><th>Capacity</th><th>Attendance summary</th><th>Roster</th></tr></thead>
          <tbody>{(schedule?.slots || []).map((slot) => <Fragment key={slot.slot}>
            <tr key={slot.slot}>
              <td>{slot.slot}</td>
              <td><span className={`badge ${slot.isFull ? 'badge-amber' : 'badge-green'}`}>{slot.bookedCount ? `${slot.bookedCount} / ${slot.capacity} booked` : 'Available'}</span>{slot.maintenance && <small className="mt-1 text-rose-600">Maintenance</small>}</td>
              <td>{slot.summary.checkedIn} checked in &middot; {slot.summary.noShow} no-show<small>{slot.summary.approved} approved &middot; {slot.summary.pending} pending</small></td>
              <td><button className="button-quiet shrink-0 whitespace-nowrap" onClick={() => setExpandedSlots((old) => ({ ...old, [slot.slot]: !old[slot.slot] }))}><Eye size={15} />{expandedSlots[slot.slot] ? 'Hide roster' : `View roster (${slot.bookings.length})`}</button></td>
            </tr>
            {expandedSlots[slot.slot] && <tr key={`${slot.slot}-roster`}><td colSpan="4" className="!p-0"><div className="min-w-[52rem] bg-slate-50 p-3"><table className="data-table"><thead><tr><th>Student</th><th>Status</th><th>Attendance</th><th>Admin note</th><th>Actions</th></tr></thead><tbody>{slot.bookings.length ? slot.bookings.map((booking) => <tr key={booking._id}><td>{booking.userId?.name || 'Unknown student'}<small>{booking.userId?.email || ''}</small></td><td><BookingStatusBadge status={booking.status} /></td><td>{booking.noShow ? 'No-show' : booking.checkedInAt ? new Date(booking.checkedInAt).toLocaleString() : 'Not checked in'}</td><td>{booking.adminNote || <>&mdash;</>}</td><td><div className="flex flex-nowrap gap-2">{['pending', 'approved'].includes(booking.status) && <button className="button-danger-outline shrink-0 whitespace-nowrap px-2 py-1 text-xs" disabled={workingId === booking._id} onClick={() => cancelBooking(booking)}>Cancel</button>}{booking.status === 'approved' && !booking.checkedInAt && !booking.noShow && <button className="button-quiet shrink-0 whitespace-nowrap px-2 py-1 text-xs" disabled={workingId === booking._id} onClick={() => markNoShow(booking)}><UserX size={14} />Mark no-show</button>}</div></td></tr>) : <tr><td colSpan="5" className="text-center text-slate-500">No bookings for this slot.</td></tr>}</tbody></table></div></td></tr>}
          </Fragment>)}</tbody>
        </table>
      </div>
    </section>

    <section className="panel mt-5 overflow-hidden"><div className="section-title-row border-b border-slate-100 p-4"><div><span className="eyebrow">Inventory</span><h2 className="section-title">Equipment assigned to {lab.name}</h2></div><Link className="button-primary shrink-0 whitespace-nowrap" to={`/admin/equipment?labId=${lab._id}`}><Plus size={16} />Add equipment</Link></div>{equipment.length === 0 ? <p className="p-5 text-sm text-slate-500">No equipment is assigned to this lab yet.</p> : <div className="overflow-x-auto"><table className="data-table"><thead><tr><th>Equipment</th><th>Category</th><th>Quantity</th><th>Status</th><th>Maintenance</th></tr></thead><tbody>{equipment.map((item) => <tr key={item._id}><td>{item.name}<small>{item.serialNo}</small></td><td>{item.category || 'Uncategorized'}</td><td>{item.availableQuantity ?? 1} / {item.totalQuantity ?? 1}</td><td><BookingStatusBadge status={item.status} /></td><td><button className="button-quiet shrink-0 whitespace-nowrap" disabled={workingId === item._id} onClick={() => toggleEquipmentMaintenance(item)}><Wrench size={15} />{item.status === 'maintenance' ? 'Clear maintenance' : 'Set maintenance'}</button></td></tr>)}</tbody></table></div>}</section>
  </main>;
}
