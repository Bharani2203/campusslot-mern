import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, CalendarDays, MapPin, Users } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { bookingApi } from '../../api/bookingApi';
import { resourceApi } from '../../api/resourceApi';
import BookingStatusBadge from '../../components/booking/BookingStatusBadge';
import SlotPickerGrid from '../../components/booking/SlotPickerGrid';

const todayLocal = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

export default function ResourceDetail() {
  const { resourceType, id } = useParams();
  const [resource, setResource] = useState(null);
  const [slots, setSlots] = useState([]);
  const [capacityType, setCapacityType] = useState('exclusive');
  const [date, setDate] = useState(todayLocal());
  const [selectedSlot, setSelectedSlot] = useState('');
  const [purpose, setPurpose] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [joiningSlot, setJoiningSlot] = useState('');
  const [waitlistedSlots, setWaitlistedSlots] = useState([]);
  const isLab = resourceType === 'lab';

  const loadAvailability = async () => {
    if (!date || !id) return;
    try {
      const result = await bookingApi.getAvailability({ resourceType, resourceId: id, date });
      setSlots(result.slots);
      setCapacityType(result.capacityType || (resourceType === 'lab' ? 'seats' : 'equipment'));
      setError('');
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Availability could not be loaded.');
      setSlots([]);
    }
  };

  useEffect(() => {
    let active = true;
    setLoading(true);
    const getter = isLab ? resourceApi.getLabs : resourceApi.getEquipment;
    getter().then((items) => {
      if (!active) return;
      const found = items.find((item) => item._id === id);
      setResource(found || null);
      if (!found) setError('This resource could not be found.');
    }).catch((requestError) => {
      if (active) setError(requestError.response?.data?.message || 'Resource could not be loaded.');
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id, isLab]);

  useEffect(() => { setSelectedSlot(''); setMessage(''); setWaitlistedSlots([]); loadAvailability(); }, [date, resourceType, id]);

  const minDate = useMemo(todayLocal, []);
  const selectedSlotInfo = slots.find((item) => item.slot === selectedSlot);
  const submitBooking = async (event) => {
    event.preventDefault();
    if (!selectedSlot) return setError('Choose an available time slot first.');
    if (!purpose.trim()) return setError('Add a short purpose for this booking.');
    setSubmitting(true);
    setError('');
    setMessage('');
    try {
      await bookingApi.createBooking({ resourceType, resourceId: id, date, slot: selectedSlot, purpose: purpose.trim() });
      setMessage('Booking request submitted. You can track its status in My bookings.');
      setPurpose('');
      setSelectedSlot('');
      await loadAvailability();
    } catch (requestError) {
      if (requestError.response?.status === 409) {
        const conflictMessage = 'That slot was just taken or blocked for maintenance. Availability has been refreshed. Please choose another slot.';
        await loadAvailability();
        setError(conflictMessage);
      } else {
        setError(requestError.response?.data?.message || 'Booking request could not be submitted.');
      }
    } finally { setSubmitting(false); }
  };

  const joinWaitlist = async (slot) => {
    setJoiningSlot(slot); setError(''); setMessage('');
    try {
      await bookingApi.joinWaitlist({ resourceType, resourceId: id, date, slot });
      setWaitlistedSlots((old) => [...old, slot]);
      setMessage(`You joined the waitlist for ${slot}. We’ll notify you if it opens.`);
    } catch (requestError) { setError(requestError.response?.data?.message || 'Could not join this waitlist.'); }
    finally { setJoiningSlot(''); }
  };

  if (loading) return <main className="page-center"><span className="spinner" />Loading resource…</main>;
  if (!resource) return <main className="page-shell"><div className="alert-error">{error || 'Resource not found.'}</div><Link className="resource-link mt-4" to="/resources"><ArrowLeft size={16} />Back to resources</Link></main>;

  return (
    <main className="page-shell">
      <Link className="back-link" to="/resources"><ArrowLeft size={16} />All resources</Link>
      <section className="detail-hero mt-5">
        <div><div className="flex items-center gap-3"><span className="eyebrow">{isLab ? 'Laboratory' : 'Equipment'}</span><BookingStatusBadge status={resource.status} /></div><h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950">{resource.name}</h1><p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600">{resource.description || 'Reserve this campus resource for your upcoming project or lab session.'}</p><div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-500">{isLab ? <><span className="inline-flex items-center gap-1.5"><MapPin size={15} />{resource.location}</span><span className="inline-flex items-center gap-1.5"><Users size={15} />Capacity {resource.capacity}</span></> : <><span>Serial {resource.serialNo}</span><span>{resource.labId?.name}</span></>}</div></div>
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.15fr_.85fr]">
        <section className="panel p-5 sm:p-6"><div className="section-title-row"><div><span className="eyebrow">Live schedule</span><h2 className="section-title">Choose a time</h2></div><span className="text-xs text-slate-400">Times shown in campus local time</span></div>
          <label className="form-label mt-5 max-w-xs" htmlFor="booking-date">Booking date<div className="input-icon"><CalendarDays size={17} /><input id="booking-date" type="date" min={minDate} value={date} onChange={(event) => setDate(event.target.value)} /></div></label>
          {error && <div className="alert-error mt-4" role="alert">{error}</div>}
          {message && <div className="alert-success mt-4" role="status">{message}</div>}
          <div className="mt-5"><SlotPickerGrid slots={slots} selectedSlot={selectedSlot} onSelect={(slot) => { setSelectedSlot(slot); setError(''); }} onWaitlist={joinWaitlist} waitlistedSlots={waitlistedSlots} joiningSlot={joiningSlot} capacityType={capacityType} note={resource.status === 'maintenance' ? resource.maintenanceNote || 'This resource is currently under maintenance.' : ''} /></div>
        </section>
        <section className="panel h-fit p-5 sm:p-6"><span className="eyebrow">Request reservation</span><h2 className="section-title mt-1">Booking details</h2><form className="mt-5 space-y-4" onSubmit={submitBooking}>
          <div className="rounded-xl bg-slate-50 p-4 text-sm"><div className="text-xs font-medium uppercase tracking-wide text-slate-400">Your selection</div><div className="mt-1 font-semibold text-slate-800">{date}{selectedSlot ? ` · ${selectedSlot}` : ' · Select a time slot'}</div><p className="mt-1 text-xs text-slate-500">{selectedSlotInfo ? capacityType === 'seats' ? `${selectedSlotInfo.remainingCapacity} seats remaining of ${selectedSlotInfo.capacity}` : `${selectedSlotInfo.remainingCapacity} equipment units remaining of ${selectedSlotInfo.capacity}` : capacityType === 'seats' ? `Lab bookings share up to ${slots[0]?.capacity || 1} seats per slot.` : `Equipment bookings share up to ${slots[0]?.capacity || 1} units per slot.`}</p></div>
          <label className="form-label" htmlFor="purpose">What will you use it for?<textarea id="purpose" rows="4" maxLength="500" className="text-area mt-1.5" value={purpose} onChange={(event) => setPurpose(event.target.value)} placeholder="Briefly describe your project or session…" /></label>
          <button className="button-primary w-full justify-center py-3" disabled={submitting || !selectedSlot}>{submitting ? 'Submitting…' : 'Submit booking request'}</button>
          <p className="text-center text-xs leading-relaxed text-slate-400">Your request will be marked pending until an administrator reviews it.</p>
        </form></section>
      </div>
    </main>
  );
}
