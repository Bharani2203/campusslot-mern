import { useEffect, useState } from 'react';
import { Activity, CalendarCheck2, CalendarClock, CalendarX2, Download, FlaskConical, Settings2, UserX } from 'lucide-react';
import { analyticsApi } from '../../api/analyticsApi';
import { adminApi } from '../../api/adminApi';
import { bookingApi } from '../../api/bookingApi';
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
  { key: 'noShowCount', label: 'No-shows', icon: UserX, color: 'rose' },
];
const bookingFilters = ['all', 'pending', 'approved', 'cancelled', 'rejected', 'completed'];

export default function AdminDashboard() {
  const [summary, setSummary] = useState(null);
  const [days, setDays] = useState(7);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('overview');
  const [logs, setLogs] = useState(null);
  const [logPage, setLogPage] = useState(1);
  const [logFilter, setLogFilter] = useState('');
  const [logError, setLogError] = useState('');
  const [exporting, setExporting] = useState(false);
  const [summaryRevision, setSummaryRevision] = useState(0);
  const [history, setHistory] = useState([]);
  const [historyStatus, setHistoryStatus] = useState('all');
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState('');
  const [cancellingBookingId, setCancellingBookingId] = useState('');
  const [historyRevision, setHistoryRevision] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    analyticsApi.getSummary({ days }).then((data) => { if (active) { setSummary(data); setError(''); } })
      .catch((requestError) => { if (active) setError(requestError.response?.data?.message || 'Analytics could not be loaded.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [days, summaryRevision]);

  useEffect(() => {
    if (tab !== 'history') return;
    let active = true;
    setHistoryLoading(true);
    bookingApi.getBookings(historyStatus === 'all' ? {} : { status: historyStatus })
      .then((items) => { if (active) { setHistory(items); setHistoryError(''); } })
      .catch((requestError) => { if (active) setHistoryError(requestError.response?.data?.message || 'Booking history could not be loaded.'); })
      .finally(() => { if (active) setHistoryLoading(false); });
    return () => { active = false; };
  }, [tab, historyStatus, historyRevision]);

  useEffect(() => {
    if (tab !== 'activity') return;
    let active = true;
    adminApi.getActivityLogs({ page: logPage, limit: 20, ...(logFilter ? { q: logFilter } : {}) })
      .then((data) => { if (active) { setLogs(data); setLogError(''); } })
      .catch((requestError) => { if (active) setLogError(requestError.response?.data?.message || 'Activity logs could not be loaded.'); });
    return () => { active = false; };
  }, [tab, logPage, logFilter]);

  const exportCsv = async () => {
    setExporting(true); setError('');
    try {
      const blob = await adminApi.exportBookingsCsv();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a'); link.href = url; link.download = 'campusslot-bookings.csv'; link.click(); URL.revokeObjectURL(url);
    } catch (requestError) { setError(requestError.response?.data?.message || 'CSV export could not be downloaded.'); }
    finally { setExporting(false); }
  };

  const cancelSlot = async (booking) => {
    if (!window.confirm(`Cancel the ${booking.slot} booking for ${booking.resourceId?.name || 'this resource'}?`)) return;
    const reason = window.prompt('Optional cancellation reason (leave blank for none):');
    if (reason === null) return;
    setCancellingBookingId(booking._id); setHistoryError('');
    try {
      await bookingApi.cancelBooking(booking._id, reason.trim() ? { reason: reason.trim() } : {});
      setHistoryRevision((revision) => revision + 1);
      setSummaryRevision((revision) => revision + 1);
    } catch (requestError) { setHistoryError(requestError.response?.data?.message || 'Booking could not be cancelled.'); }
    finally { setCancellingBookingId(''); }
  };

  return (
    <main className="page-shell">
      <section className="page-heading-row"><div><span className="eyebrow">Campus overview</span><h1 className="page-title">Admin dashboard</h1><p className="page-subtitle">A live snapshot of bookings and resource usage.</p></div><button className="button-quiet" onClick={exportCsv} disabled={exporting}><Download size={16} />{exporting ? 'Preparing CSV…' : 'Export Bookings CSV'}</button></section>
      <div className="mb-5 flex flex-wrap gap-2 border-b border-slate-200"><button className={`px-3 py-2 text-sm font-semibold ${tab === 'overview' ? 'border-b-2 border-indigo-600 text-indigo-700' : 'text-slate-500'}`} onClick={() => setTab('overview')}>Overview</button><button className={`px-3 py-2 text-sm font-semibold ${tab === 'history' ? 'border-b-2 border-indigo-600 text-indigo-700' : 'text-slate-500'}`} onClick={() => setTab('history')}>Booking history</button><button className={`px-3 py-2 text-sm font-semibold ${tab === 'activity' ? 'border-b-2 border-indigo-600 text-indigo-700' : 'text-slate-500'}`} onClick={() => setTab('activity')}>Activity logs</button></div>
      {error && <div className="alert-error">{error}</div>}
      {tab === 'history' ? <section className="panel overflow-hidden"><div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4"><div><h2 className="section-title">Booking history</h2><p className="mt-1 text-xs text-slate-500">Review booking state and release slots when needed.</p></div><label className="select-with-label"><span>Status</span><select className="select-field min-w-40" value={historyStatus} onChange={(event) => setHistoryStatus(event.target.value)}>{bookingFilters.map((status) => <option key={status} value={status}>{status === 'all' ? 'All bookings' : status[0].toUpperCase() + status.slice(1)}</option>)}</select></label></div>{historyError && <p className="p-4 text-sm text-rose-600">{historyError}</p>}{historyLoading ? <div className="page-center"><span className="spinner" />Loading booking history…</div> : <div className="overflow-x-auto"><table className="data-table"><thead><tr><th>Student</th><th>Resource</th><th>Date &amp; slot</th><th>Status</th><th>Attendance</th><th>Admin note</th><th>Action</th></tr></thead><tbody>{history.map((booking) => <tr key={booking._id}><td>{booking.userId?.name || 'Unknown student'}<small>{booking.userId?.email || ''}</small></td><td>{booking.resourceId?.name || 'Resource unavailable'}<small>{booking.resourceType}</small></td><td>{booking.date}<small>{booking.slot}</small></td><td><BookingStatusBadge status={booking.status} /></td><td>{booking.noShow ? 'No-show' : booking.checkedInAt ? 'Checked in' : 'Not checked in'}{booking.checkedInAt && <small>{new Date(booking.checkedInAt).toLocaleString()}</small>}</td><td>{booking.adminNote || '—'}</td><td>{['approved', 'pending'].includes(booking.status) ? <button className="button-danger-outline shrink-0 whitespace-nowrap" disabled={cancellingBookingId === booking._id} onClick={() => cancelSlot(booking)}>{cancellingBookingId === booking._id ? 'Cancelling…' : 'Cancel slot'}</button> : '—'}</td></tr>)}</tbody></table>{history.length === 0 && <p className="p-5 text-sm text-slate-500">No bookings in this status.</p>}</div>}</section> : tab === 'activity' ? <section className="panel overflow-hidden"><div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4"><div><h2 className="section-title">Recent activity</h2><p className="mt-1 text-xs text-slate-500">Administrative and account changes</p></div><input className="text-input max-w-64" placeholder="Filter activity" value={logFilter} onChange={(event) => { setLogFilter(event.target.value); setLogPage(1); }} /></div>{logError && <p className="p-4 text-sm text-rose-600">{logError}</p>}<div className="overflow-x-auto"><table className="data-table"><thead><tr><th>Activity</th><th>Actor</th><th>Type</th><th>When</th></tr></thead><tbody>{logs?.items?.map((log) => <tr key={log._id}><td><strong>{log.summary}</strong><small>{log.action} · {log.entityId}</small></td><td>{log.actorName}<small>{log.actorEmail}</small></td><td>{log.entityType}</td><td>{new Date(log.createdAt).toLocaleString()}</td></tr>)}</tbody></table></div>{logs?.items?.length === 0 && <p className="p-5 text-sm text-slate-500">No activity found.</p>}<div className="flex items-center justify-between border-t border-slate-100 p-3 text-sm"><span className="text-slate-500">{logs?.total || 0} records</span><div className="flex gap-2"><button className="button-quiet" disabled={logPage <= 1} onClick={() => setLogPage((page) => page - 1)}>Previous</button><span className="px-2 py-2 text-xs text-slate-500">Page {logs?.page || 1} of {Math.max(logs?.pages || 1, 1)}</span><button className="button-quiet" disabled={!logs || logPage >= logs.pages} onClick={() => setLogPage((page) => page + 1)}>Next</button></div></div></section> : <>
      {loading && !summary ? <div className="page-center"><span className="spinner" />Loading dashboard…</div> : summary && <>
        <section className="metric-grid">{metrics.map(({ key, label, icon: Icon, color }) => <article key={key} className="metric-card"><span className={`metric-icon metric-${color}`}><Icon size={19} /></span><span className="metric-label">{label}</span><strong className="metric-value">{summary[key] ?? 0}</strong></article>)}</section>
        <section className="mt-6 grid gap-5 xl:grid-cols-[1.55fr_1fr]">
          <article className="panel p-5"><div className="section-title-row"><div><span className="eyebrow">Activity</span><h2 className="section-title">Booking trend</h2></div><span className="chart-caption">Requests created per day</span></div><div className="mt-4"><TrendChart data={summary.bookingsByDate} /></div></article>
          <article className="panel p-5"><div><span className="eyebrow">Resource mix</span><h2 className="section-title">Bookings by resource</h2></div><div className="mt-4"><UtilizationChart data={summary.bookingsByResource} /></div><div className="flex justify-center gap-5 text-xs text-slate-500"><span>Labs and equipment</span></div></article>
        </section>
        <section className="panel mt-5 p-5"><div className="section-title-row"><div><span className="eyebrow">Workflow</span><h2 className="section-title">Bookings by status</h2></div></div><div className="mt-4 flex flex-wrap gap-3">{summary.bookingsByStatus?.length ? summary.bookingsByStatus.map((item) => <div className="status-count" key={item.status}><BookingStatusBadge status={item.status} /><strong>{item.count}</strong></div>) : <p className="text-sm text-slate-500">No booking activity yet.</p>}</div></section>
      </>}
      </>}
    </main>
  );
}
