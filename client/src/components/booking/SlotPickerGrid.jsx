import { Clock3, Wrench } from 'lucide-react';

export default function SlotPickerGrid({ slots = [], selectedSlot, onSelect, note, onWaitlist, waitlistedSlots = [], joiningSlot, capacityType = 'exclusive' }) {
  if (!slots.length) return <div className="empty-state">Choose a date to see available slots.</div>;
  return (
    <div>
      {note && <p className="mb-3 text-sm text-slate-500">{note}</p>}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
        {slots.map(({ slot, status, remainingCapacity, capacity }) => {
          const selected = selectedSlot === slot;
          const blocked = status !== 'available';
          return (
            <button
              key={slot}
              type="button"
              disabled={blocked}
              onClick={() => onSelect(slot)}
              className={`slot-card slot-card-${status} ${selected ? 'slot-card-selected' : ''} ${blocked ? 'slot-card-blocked' : ''}`}
              aria-pressed={selected}
              title={status === 'maintenance' ? 'Unavailable during maintenance' : status === 'booked' ? 'Already booked' : 'Available'}
            >
              {status === 'maintenance' ? <Wrench size={16} /> : <Clock3 size={16} />}
              <span>{slot}</span>
              <small>{status}</small>
              <small>{capacityType === 'seats' ? `${remainingCapacity} seats remaining` : `${remainingCapacity} units remaining`}</small>
            </button>
          );
        })}
      </div>
      {onWaitlist && slots.some((item) => item.status === 'booked') && <div className="mt-4 border-t border-slate-100 pt-3"><p className="mb-2 text-xs font-semibold text-slate-600">Booked slots</p><div className="flex flex-wrap gap-2">{slots.filter((item) => item.status === 'booked').map(({ slot }) => <button key={slot} type="button" className="button-quiet" disabled={joiningSlot === slot || waitlistedSlots.includes(slot)} onClick={() => onWaitlist(slot)}>{waitlistedSlots.includes(slot) ? `On waitlist · ${slot}` : joiningSlot === slot ? 'Joining…' : `Join waitlist · ${slot}`}</button>)}</div></div>}
      <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-500">
        <span className="legend"><i className="dot dot-green" />Available</span>
        <span className="legend"><i className="dot dot-amber" />Booked</span>
        <span className="legend"><i className="dot dot-red" />Maintenance</span>
      </div>
    </div>
  );
}
