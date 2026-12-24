import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Logo } from '../components/ui';
import { CITY } from '../utils/config';

export default function PublicLayout() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <div className="public">
      <nav className="navbar">
        <Link to="/" onClick={close}><Logo /></Link>
        <button className="icon-btn menu-btn" onClick={() => setOpen(!open)} aria-label="Menu">{open ? <X /> : <Menu />}</button>
        <div className={`nav-links ${open ? 'open' : ''}`} onClick={close}>
          <NavLink to="/" end>Home</NavLink>
          <NavLink to="/flood">Flood alerts</NavLink>
          <NavLink to="/map">Live map</NavLink>
          <NavLink to="/tankers">Tankers</NavLink>
          <NavLink to="/leaks">Report a leak</NavLink>
          {user
            ? <Link className="btn btn-sm" to="/dashboard">Dashboard</Link>
            : <><NavLink to="/login">Sign in</NavLink><Link className="btn btn-sm" to="/signup">Get started</Link></>}
        </div>
      </nav>
      <main><Outlet /></main>
      <footer className="footer">
        <div><Logo /><p>Smarter water management for {CITY.name}. Hackathon prototype, not an official emergency service.</p></div>
        <div><h3>Explore</h3><Link to="/flood">Flood alerts</Link><Link to="/map">Live map</Link><Link to="/signup">Create account</Link></div>
        <div><h3>Contact (sample)</h3><p>support@aquaguard.example</p><p>In an emergency, call your local emergency number.</p></div>
      </footer>
    </div>
  );
}
