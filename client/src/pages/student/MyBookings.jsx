import { useCallback, useEffect, useState } from 'react';
import { CalendarDays, XCircle } from 'lucide-react';
import { bookingApi } from '../../api/bookingApi';
import BookingStatusBadge from '../../components/booking/BookingStatusBadge';

const filters = ['all', 'pending', 'approved', 'rejected', 'cancelled', 'completed'];
const dateLabel = (value) => new Date(`${value}T00:00:00`).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });

export default function MyBookings() {
  const [bookings, setBookings] = useState([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cancelling, setCancelling] = useState('');
  const [codes, setCodes] = useState({});
  const [codeError, setCodeError] = useState('');

  const refresh = useCallback(async () => {
    setLoading(true);
    try { setBookings(await bookingApi.getMyBookings()); setError(''); }
    catch (requestError) { setError(requestError.response?.data?.message || 'Booking history could not be loaded.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);

  const cancel = async (id) => {
    setCancelling(id);
    try { await bookingApi.cancelBooking(id); await refresh(); }
    catch (requestError) { setError(requestError.response?.data?.message || 'Booking could not be cancelled.'); }
    finally { setCancelling(''); }
  };
  const revealCode = async (id) => {
    setCodeError('');
    try {
      if (codes[id]) { setCodes((old) => ({ ...old, [id]: null })); return; }
      const response = await bookingApi.getVerificationCode(id);
      setCodes((old) => ({ ...old, [id]: response.payload }));
    } catch (requestError) { setCodeError(requestError.response?.data?.message || 'Verification code could not be loaded.'); }
  };
  const visible = bookings.filter((booking) => filter === 'all' || booking.status === filter);

  return (
    <main className="page-shell">
      <section className="page-heading-row"><div><span className="eyebrow">Your schedule</span><h1 className="page-title">My bookings</h1><p className="page-subtitle">Track requests, approvals and past reservations.</p></div><div className="stat-chip"><CalendarDays size={17} /><strong>{bookings.length}</strong><span>total requests</span></div></section>
      <div className="filter-tabs">{filters.map((item) => <button key={item} className={filter === item ? 'filter-tab-active' : 'filter-tab'} onClick={() => setFilter(item)}>{item[0].toUpperCase() + item.slice(1)}{item === 'all' && <span>{bookings.length}</span>}</button>)}</div>
      {error && <div className="alert-error mt-4">{error}</div>}
      {codeError && <div className="alert-error mt-4">{codeError}</div>}
      {loading ? <div className="page-center"><span className="spinner" />Loading bookings…</div> : visible.length === 0 ? <div className="empty-state mt-5"><CalendarDays className="mx-auto mb-3 text-slate-400" /><h2 className="font-semibold text-slate-800">Nothing in this view</h2><p className="mt-1">Your booking activity will appear here.</p></div> : (
        <div className="mt-5 space-y-3">{visible.map((booking) => {
          const resource = booking.resourceId || {};
          return <article key={booking._id} className="booking-row">
            <div className="booking-date-box"><span>{new Date(`${booking.date}T00:00:00`).toLocaleDateString(undefined, { month: 'short' })}</span><strong>{new Date(`${booking.date}T00:00:00`).getDate()}</strong></div>
            <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h2 className="truncate font-semibold text-slate-900">{resource.name || 'Campus resource'}</h2><BookingStatusBadge status={booking.status} /></div><p className="mt-1 text-sm text-slate-500">{dateLabel(booking.date)} · {booking.slot} · {booking.resourceType}</p><p className="mt-2 truncate text-xs text-slate-400">{booking.purpose}</p>{booking.adminNote && <p className="mt-3 rounded-lg bg-indigo-50 px-3 py-2 text-xs text-indigo-800"><strong>Admin note:</strong> {booking.adminNote}</p>}</div>
            <div className="flex shrink-0 flex-col gap-2">{booking.status === 'approved' && <button className="button-quiet" onClick={() => revealCode(booking._id)}>{codes[booking._id] ? 'Hide code' : 'Show verification code'}</button>}{['pending', 'approved'].includes(booking.status) && <button className="button-danger-outline" disabled={cancelling === booking._id} onClick={() => cancel(booking._id)}><XCircle size={15} />{cancelling === booking._id ? 'Cancelling…' : 'Cancel'}</button>}</div>
            {codes[booking._id] && <textarea className="text-area mt-3 w-full font-mono text-[10px]" rows="3" readOnly value={codes[booking._id]} aria-label="Signed booking verification payload" />}
          </article>;
        })}</div>
      )}
    </main>
  );
}
