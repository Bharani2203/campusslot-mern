import { useState } from 'react';
import { CheckCheck, UserX } from 'lucide-react';
import { bookingApi } from '../api/bookingApi';

export default function BookingVerification() {
  const [verificationCode, setVerificationCode] = useState('');
  const [bookingId, setBookingId] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState('');

  const verify = async (action) => {
    setWorking(true); setError(''); setMessage('');
    try {
      const response = action === 'check-in' ? await bookingApi.checkIn(verificationCode.trim()) : await bookingApi.checkOut(verificationCode.trim());
      setResult(response.booking);
      setMessage(action === 'check-in' ? 'Booking checked in.' : 'Booking checked out and completed.');
    } catch (requestError) { setError(requestError.response?.data?.message || 'Booking verification failed.'); }
    finally { setWorking(false); }
  };

  const markNoShow = async (event) => {
    event.preventDefault(); setWorking(true); setError(''); setMessage('');
    try {
      const response = await bookingApi.markNoShow(bookingId.trim());
      setResult(response.booking); setMessage('Booking marked as a no-show.'); setBookingId('');
    } catch (requestError) { setError(requestError.response?.data?.message || 'Could not mark this booking as a no-show.'); }
    finally { setWorking(false); }
  };

  return <main className="page-shell"><section className="page-heading-row"><div><span className="eyebrow">Front desk</span><h1 className="page-title">Booking verification</h1><p className="page-subtitle">Enter the signed code shown by a student to check a booking in or out.</p></div></section>
    {error && <div className="alert-error mb-4">{error}</div>}{message && <div className="alert-success mb-4">{message}</div>}
    <div className="grid gap-5 lg:grid-cols-2"><section className="panel p-5"><span className="eyebrow">Signed booking code</span><h2 className="section-title">Check in or check out</h2><label className="form-label mt-4">Verification code<textarea className="text-area mt-1.5 font-mono text-xs" rows="5" value={verificationCode} onChange={(event) => setVerificationCode(event.target.value)} placeholder="Paste the booking verification code" /></label><div className="mt-4 flex flex-wrap gap-2"><button className="button-primary" disabled={working || !verificationCode.trim()} onClick={() => verify('check-in')}><CheckCheck size={16} />Check in</button><button className="button-quiet" disabled={working || !verificationCode.trim()} onClick={() => verify('check-out')}>Check out</button></div><p className="mt-3 text-xs text-slate-500">The code is signed by CampusSlot and tied to one approved booking.</p></section>
      <section className="panel p-5"><span className="eyebrow">Attendance</span><h2 className="section-title">Mark a no-show</h2><form className="mt-4" onSubmit={markNoShow}><label className="form-label">Booking ID<input className="text-input mt-1.5 font-mono" required value={bookingId} onChange={(event) => setBookingId(event.target.value)} placeholder="Paste booking ID" /></label><button className="button-danger-outline mt-4" disabled={working || !bookingId.trim()}><UserX size={16} />Mark no-show</button></form><p className="mt-3 text-xs text-slate-500">Only approved bookings without a check-in can be marked as no-shows.</p></section>
    </div>
    {result && <section className="panel mt-5 p-5"><span className="eyebrow">Latest action</span><h2 className="section-title">{result.resourceName || 'Booking'}</h2><p className="mt-2 text-sm text-slate-600">{result.date} · {result.slot}</p><p className="mt-1 break-all font-mono text-xs text-slate-400">{result.id}</p>{result.checkedInAt && <p className="mt-2 text-sm text-emerald-700">Checked in {new Date(result.checkedInAt).toLocaleString()}</p>}{result.checkedOutAt && <p className="mt-2 text-sm text-slate-600">Checked out {new Date(result.checkedOutAt).toLocaleString()}</p>}{result.noShow && <p className="mt-2 text-sm font-semibold text-rose-700">No-show recorded</p>}</section>}
  </main>;
}
