import { useEffect, useState } from 'react';
import { Activity, CalendarCheck2, CalendarClock, CalendarX2, FlaskConical, Settings2 } from 'lucide-react';
import { analyticsApi } from '../../api/analyticsApi';
import TrendChart from '../../components/analytics/TrendChart';
import UtilizationChart from '../../components/analytics/UtilizationChart';
import BookingStatusBadge from '../../components/booking/BookingStatusBadge';

const metrics = [
  { key: 'totalBookings', label: 'Total bookings', icon: Activity, color: 'indigo' },
  { key: 'pendingCount', label: 'Awaiting review', icon: CalendarClock, color: 'amber' },
  { key: 'approvedCount', label: 'Approved', icon: CalendarCheck2, color: 'green' },
  { key: 'cancelledCount', label: 'Cancelled', icon: CalendarX2, color: 'rose' },
  { key: 'totalLabs', label: 'Laboratories', icon: FlaskConical, color: 'blue' },
  { key: 'totalEquipment', label: 'Equipment items', icon: Settings2, color: 'violet' },
];

export default function AdminDashboard() {
  const [summary, setSummary] = useState(null);
  const [days, setDays] = useState(7);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    analyticsApi.getSummary({ days }).then((data) => { if (active) { setSummary(data); setError(''); } })
      .catch((requestError) => { if (active) setError(requestError.response?.data?.message || 'Analytics could not be loaded.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [days]);

  return (
    <main className="page-shell">
      <section className="page-heading-row"><div><span className="eyebrow">Campus overview</span><h1 className="page-title">Admin dashboard</h1><p className="page-subtitle">A live snapshot of bookings and resource usage.</p></div><label className="select-with-label"><span>Trend period</span><select className="select-field" value={days} onChange={(event) => setDays(Number(event.target.value))}><option value={7}>Last 7 days</option><option value={14}>Last 14 days</option></select></label></section>
      {error && <div className="alert-error">{error}</div>}
      {loading && !summary ? <div className="page-center"><span className="spinner" />Loading dashboard…</div> : summary && <>
        <section className="metric-grid">{metrics.map(({ key, label, icon: Icon, color }) => <article key={key} className="metric-card"><span className={`metric-icon metric-${color}`}><Icon size={19} /></span><span className="metric-label">{label}</span><strong className="metric-value">{summary[key] ?? 0}</strong></article>)}</section>
        <section className="mt-6 grid gap-5 xl:grid-cols-[1.55fr_1fr]">
          <article className="panel p-5"><div className="section-title-row"><div><span className="eyebrow">Activity</span><h2 className="section-title">Booking trend</h2></div><span className="chart-caption">Requests created per day</span></div><div className="mt-4"><TrendChart data={summary.bookingsByDate} /></div></article>
          <article className="panel p-5"><div><span className="eyebrow">Resource mix</span><h2 className="section-title">Bookings by resource</h2></div><div className="mt-4"><UtilizationChart data={summary.bookingsByResource} /></div><div className="flex justify-center gap-5 text-xs text-slate-500"><span>Labs and equipment</span></div></article>
        </section>
        <section className="panel mt-5 p-5"><div className="section-title-row"><div><span className="eyebrow">Workflow</span><h2 className="section-title">Bookings by status</h2></div></div><div className="mt-4 flex flex-wrap gap-3">{summary.bookingsByStatus?.length ? summary.bookingsByStatus.map((item) => <div className="status-count" key={item.status}><BookingStatusBadge status={item.status} /><strong>{item.count}</strong></div>) : <p className="text-sm text-slate-500">No booking activity yet.</p>}</div></section>
      </>}
    </main>
  );
}
