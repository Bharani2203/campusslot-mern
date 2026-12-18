const statusStyles = {
  pending: 'badge badge-amber',
  approved: 'badge badge-green',
  rejected: 'badge badge-red',
  cancelled: 'badge badge-muted',
  completed: 'badge badge-blue',
  available: 'badge badge-green',
  maintenance: 'badge badge-red',
  booked: 'badge badge-amber',
};

export default function BookingStatusBadge({ status }) {
  return <span className={statusStyles[status] || 'badge badge-muted'}>{status}</span>;
}
