import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  AlertTriangle, BarChart3, Bell, CloudRain, Droplet, LayoutDashboard, LogOut, Map,
  Menu, Navigation, Send, Truck, User, Users, ClipboardList,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLive } from '../hooks/useLive';
import { getNotifications } from '../services/api';
import { Logo } from '../components/ui';

const citizen = [
  ['/dashboard', 'Dashboard', LayoutDashboard],
  ['/tankers', 'Water tankers', Truck],
  ['/leaks', 'Leak reports', Droplet],
  ['/flood', 'Flood warnings', CloudRain],
  ['/map', 'Live map', Map],
  ['/notifications', 'Notifications', Bell],
  ['/profile', 'My profile', User],
];
const admin = [
  ['/admin', 'Overview', BarChart3],
  ['/admin/users', 'Users', Users],
  ['/admin/tankers', 'Tankers', Truck],
  ['/admin/requests', 'Bookings', ClipboardList],
  ['/admin/leaks', 'Complaints', Droplet],
  ['/admin/flood', 'Flood control', AlertTriangle],
  ['/admin/notify', 'Send alerts', Send],
];

export default function DashboardLayout() {
  const { profile, user, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const notes = useLive(getNotifications, ['notifications'], [user.id]);
  const unread = (notes.data || []).filter((n) => !n.is_read).length;

  const item = ([to, text, Icon]) => (
    <NavLink key={to} to={to} end={to === '/admin'} onClick={() => setOpen(false)}>
      <Icon size={18} />{text}
      {to === '/notifications' && unread > 0 && <b className="count">{unread}</b>}
    </NavLink>
  );

  const logout = async () => { await signOut(); navigate('/'); };

  return (
    <div className="app">
      {open && <div className="scrim" onClick={() => setOpen(false)} />}
      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <Link to="/"><Logo /></Link>
        <nav>
          {citizen.map(item)}
          {profile.role === 'driver' && item(['/driver', 'Driver console', Navigation])}
          {profile.role === 'admin' && <><h4>Administration</h4>{admin.map(item)}</>}
        </nav>
        <button className="logout" onClick={logout}><LogOut size={18} />Sign out</button>
      </aside>
      <div className="content">
        <div className="topbar">
          <button className="icon-btn menu-btn" onClick={() => setOpen(true)} aria-label="Menu"><Menu /></button>
          <span className="who">{profile.full_name || user.email} <small>{profile.role}</small></span>
          <Link to="/notifications" className="icon-btn" aria-label={`${unread} unread notifications`}>
            <Bell size={20} />{unread > 0 && <b className="count">{unread}</b>}
          </Link>
        </div>
        <main className="page">
          {profile.is_suspended && <div className="notice notice-error">Your account is suspended. You cannot submit new records.</div>}
          <Outlet />
        </main>
      </div>
    </div>
  );
}
