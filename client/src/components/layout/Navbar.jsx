import { useEffect, useRef, useState } from 'react';
import { Bell, CalendarDays, FlaskConical, LayoutDashboard, LogOut, Menu, Settings2, X } from 'lucide-react';
import { Link, NavLink } from 'react-router-dom';
import { notificationApi } from '../../api/notificationApi';
import { bookingApi } from '../../api/bookingApi';
import { useAuth } from '../../context/AuthContext';

function NotificationBell() {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const containerRef = useRef(null);
  const unreadCount = notifications.filter((item) => !item.isRead).length;

  const refresh = async () => {
    try { setNotifications(await notificationApi.getNotifications()); setError(''); }
    catch { setError('Notifications could not be loaded.'); }
  };

  useEffect(() => { if (user) bookingApi.generateUpcomingReminders().catch(() => {}).finally(refresh); }, [user?.id]);

  useEffect(() => {
    if (!open) return undefined;
    const closeOnOutsideClick = (event) => {
      if (!containerRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', closeOnOutsideClick);
    return () => document.removeEventListener('pointerdown', closeOnOutsideClick);
  }, [open]);

  const markRead = async (id) => {
    try {
      const updated = await notificationApi.markAsRead(id);
      setNotifications((items) => items.map((item) => item._id === id ? updated : item));
    } catch { setError('Could not update this notification.'); }
  };

  const markAllRead = async () => {
    const unread = notifications.filter((item) => !item.isRead);
    try {
      const results = await Promise.all(unread.map((item) => notificationApi.markAsRead(item._id)));
      const byId = new Map(results.map((item) => [item._id, item]));
      setNotifications((items) => items.map((item) => byId.get(item._id) || item));
    } catch { setError('Some notifications could not be marked read.'); }
  };

  if (!user) return null;
  return (
    <div className="relative" ref={containerRef}>
      <button className="icon-button relative" onClick={() => { setOpen((value) => !value); if (!open) refresh(); }} aria-label="Notifications">
        <Bell size={19} />
        {unreadCount > 0 && <span className="notification-count">{unreadCount > 9 ? '9+' : unreadCount}</span>}
      </button>
      {open && <>
        <section className="notification-panel">
          <header className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <div><h2 className="font-semibold text-slate-900">Notifications</h2><p className="text-xs text-slate-500">{unreadCount} unread</p></div>
            <button className="text-xs font-semibold text-indigo-600 hover:text-indigo-800" onClick={markAllRead} disabled={!unreadCount}>Mark all read</button>
          </header>
          {error && <p className="px-4 pt-3 text-xs text-rose-600">{error}</p>}
          <div className="max-h-[24rem] overflow-y-auto">
            {notifications.length === 0 ? <p className="p-5 text-sm text-slate-500">You’re all caught up.</p> : notifications.map((item) => (
              <button key={item._id} onClick={() => !item.isRead && markRead(item._id)} className={`notification-row ${item.isRead ? '' : 'notification-unread'}`}>
                <span className={`mt-1 h-2 w-2 shrink-0 rounded-full ${item.isRead ? 'bg-transparent' : 'bg-indigo-600'}`} />
                <span className="min-w-0 text-left"><strong className="block text-sm text-slate-800">{item.title}</strong><span className="mt-1 block text-xs leading-relaxed text-slate-500">{item.message}</span><time className="mt-2 block text-[11px] text-slate-400">{new Date(item.createdAt).toLocaleString()}</time></span>
              </button>
            ))}
          </div>
        </section>
      </>}
    </div>
  );
}

export default function Navbar() {
  const { user, logout, isAdmin, isLabStaff } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const links = user ? (isAdmin
    ? [
      { to: '/admin', label: 'Overview', icon: LayoutDashboard },
      { to: '/admin/approvals', label: 'Approvals', icon: CalendarDays },
      { to: '/verify', label: 'Verification', icon: CalendarDays },
      { to: '/admin/labs', label: 'Labs', icon: FlaskConical },
      { to: '/admin/equipment', label: 'Equipment', icon: Settings2 },
    ]
    : isLabStaff ? [
      { to: '/verify', label: 'Verification', icon: CalendarDays },
    ] : [
      { to: '/resources', label: 'Browse resources', icon: FlaskConical },
      { to: '/my-bookings', label: 'My bookings', icon: CalendarDays },
    ]) : [];

  const navItems = links.map(({ to, label, icon: Icon }) => (
    <NavLink key={to} to={to} onClick={() => setMobileOpen(false)} className={({ isActive }) => `nav-item ${isActive ? 'nav-item-active' : ''}`}>
      <Icon size={17} />{label}
    </NavLink>
  ));

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-[4.25rem] max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to={user ? (isAdmin ? '/admin' : isLabStaff ? '/verify' : '/resources') : '/'} className="flex items-center gap-2.5" onClick={() => setMobileOpen(false)}>
          <span className="brand-mark"><FlaskConical size={19} /></span>
          <span><strong className="block text-sm tracking-tight text-slate-950">CampusSlot</strong><small className="hidden text-[10px] font-medium uppercase tracking-[.16em] text-slate-400 sm:block">Campus resources</small></span>
        </Link>
        <nav className="hidden items-center gap-1 lg:flex">{navItems}</nav>
        <div className="flex items-center gap-2">
          {user ? <>
            <NotificationBell />
            <Link to="/profile" onClick={() => setMobileOpen(false)} className="hidden border-l border-slate-200 pl-3 sm:block"><span className="block max-w-36 truncate text-xs font-semibold text-slate-800">{user.name}</span><span className="text-[10px] capitalize text-slate-400">Profile · {user.role}</span></Link>
            <button className="icon-button hidden sm:flex" aria-label="Sign out" title="Sign out" onClick={logout}><LogOut size={17} /></button>
          </> : <>
            <Link className="button-quiet hidden sm:inline-flex" to="/login">Sign in</Link>
            <Link className="button-primary hidden sm:inline-flex" to="/register">Create account</Link>
          </>}
          <button className="icon-button lg:hidden" aria-label={mobileOpen ? 'Close menu' : 'Open menu'} onClick={() => setMobileOpen((value) => !value)}>{mobileOpen ? <X size={20} /> : <Menu size={20} />}</button>
        </div>
      </div>
      {mobileOpen && <div className="border-t border-slate-100 bg-white px-4 py-3 lg:hidden"><nav className="mx-auto flex max-w-7xl flex-col gap-1">{navItems}{user && <NavLink className="nav-item" to="/profile" onClick={() => setMobileOpen(false)}>My profile</NavLink>}{!user && <><NavLink className="nav-item" to="/login" onClick={() => setMobileOpen(false)}>Sign in</NavLink><NavLink className="nav-item" to="/register" onClick={() => setMobileOpen(false)}>Create account</NavLink></>}{user && <button className="nav-item text-left text-rose-600" onClick={logout}><LogOut size={17} />Sign out</button>}</nav></div>}
    </header>
  );
}
