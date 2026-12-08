import { Link, useLocation } from 'react-router-dom';
import { LogOut, Calendar, Home } from 'react-feather';
import './Navbar.css';

interface NavbarProps {
  user: any;
  onLogout: () => void;
}

export default function Navbar({ user, onLogout }: NavbarProps) {
  const location = useLocation();

  return (
    <nav className="navbar glass-panel">
      <div className="navbar-content">
        <div className="navbar-brand">
          <span className="brand-text">SlotForge</span>
          <span className={`badge ${user.role === 'admin' ? 'active' : 'pending'}`}>
            {user.role}
          </span>
        </div>
        
        <div className="navbar-links">
          <Link to="/" className={`nav-link ${location.pathname === '/' ? 'active' : ''}`}>
            <Home size={18} /> Dashboard
          </Link>
          <Link to="/bookings" className={`nav-link ${location.pathname === '/bookings' ? 'active' : ''}`}>
            <Calendar size={18} /> Bookings
          </Link>
        </div>
        
        <div className="navbar-user">
          <span className="user-name">{user.name}</span>
          <button className="btn btn-outline btn-sm" onClick={onLogout}>
            <LogOut size={16} /> Logout
          </button>
        </div>
      </div>
    </nav>
  );
}
