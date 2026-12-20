import { useCallback, useEffect, useState } from 'react';
import { Check, Clock3, X } from 'lucide-react';
import { bookingApi } from '../../api/bookingApi';
import BookingStatusBadge from '../../components/booking/BookingStatusBadge';

export default function ApprovalQueue() {
  const [bookings, setBookings] = useState([]);
  const [notes, setNotes] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [workingId, setWorkingId] = useState('');

  const refresh = useCallback(async () => {
    setLoading(true);
    try { setBookings(await bookingApi.getBookings({ status: 'pending' })); setError(''); }
    catch (requestError) { setError(requestError.response?.data?.message || 'Approval queue could not be loaded.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);

  const decide = async (booking, action) => {
    setWorkingId(booking._id);
    setError('');
    try {
      const mutation = action === 'approve' ? bookingApi.approveBooking : bookingApi.rejectBooking;
      await mutation(booking._id, { adminRemarks: notes[booking._id] || '' });
      await refresh();
    } catch (requestError) { setError(requestError.response?.data?.message || `Could not ${action} this request.`); }
    finally { setWorkingId(''); }
  };

  return (
    <main className="page-shell"><section className="page-heading-row"><div><span className="eyebrow">Review requests</span><h1 className="page-title">Approval queue</h1><p className="page-subtitle">Approve or reject pending campus resource bookings.</p></div><div className="stat-chip"><Clock3 size={17} /><strong>{bookings.length}</strong><span>pending</span></div></section>
      {error && <div className="alert-error mb-4">{error}</div>}
      {loading ? <div className="page-center"><span className="spinner" />Loading requests…</div> : bookings.length === 0 ? <div className="empty-state"><Check className="mx-auto mb-3 text-emerald-600" /><h2 className="font-semibold text-slate-800">Queue is clear</h2><p className="mt-1">New booking requests will appear here.</p></div> : <section className="space-y-4">{bookings.map((booking) => {
        const resource = booking.resourceId || {};
        const owner = booking.userId || {};
        return <article className="panel p-5" key={booking._id}><div className="flex flex-wrap items-start justify-between gap-3"><div><div className="flex flex-wrap items-center gap-2"><h2 className="text-lg font-semibold text-slate-900">{resource.name || 'Campus resource'}</h2><BookingStatusBadge status={booking.status} /></div><p className="mt-1 text-sm text-slate-500">{booking.date} · {booking.slot} · {booking.resourceType}</p><p className="mt-2 text-xs text-slate-400">Requested by {owner.name || owner.email || 'Student'}</p></div><time className="text-xs text-slate-400">{new Date(booking.createdAt).toLocaleDateString()}</time></div><div className="mt-4 rounded-lg bg-slate-50 p-3 text-sm text-slate-700">{booking.purpose}</div><label className="form-label mt-4" htmlFor={`note-${booking._id}`}>Admin note <span className="font-normal text-slate-400">(optional)</span><textarea id={`note-${booking._id}`} rows="2" className="text-area mt-1.5" placeholder="Add context for the student…" value={notes[booking._id] || ''} onChange={(event) => setNotes((old) => ({ ...old, [booking._id]: event.target.value }))} /></label><div className="mt-4 flex flex-nowrap justify-end gap-2"><button className="button-danger-outline shrink-0 whitespace-nowrap" disabled={workingId === booking._id} onClick={() => decide(booking, 'reject')}><X size={16} />Reject</button><button className="button-primary shrink-0 whitespace-nowrap" disabled={workingId === booking._id} onClick={() => decide(booking, 'approve')}><Check size={16} />{workingId === booking._id ? 'Saving…' : 'Approve'}</button></div></article>;
      })}</section>}
    </main>
  );
}
