import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu, Moon, Sun, Ticket, X } from 'lucide-react';
import { useAuth } from '../AuthContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [dark, setDark] = useState(() => localStorage.getItem('theme') === 'dark');
  const [open, setOpen] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem('theme', dark ? 'dark' : 'light');
  }, [dark]);

  function handleLogout() {
    logout();
    setOpen(false);
    navigate('/login');
  }

  const initials = user?.name
    ? user.name
        .split(' ')
        .map((x) => x[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : 'U';

  return (
    <header className="topbar">
      <div className="container nav-inner">
        <Link to="/" className="brand" onClick={() => setOpen(false)}>
          <span className="brand-mark">
            <Ticket size={18} />
          </span>
          <span>EventHub</span>
        </Link>

        <nav className={`nav-links ${open ? 'open' : ''}`}>
          <Link
            to="/"
            className={location.pathname === '/' ? 'active' : ''}
            onClick={() => setOpen(false)}
          >
            Events
          </Link>

          {user?.role === 'participant' && (
            <Link
              to="/my-registrations"
              className={location.pathname.startsWith('/my-registrations') ? 'active' : ''}
              onClick={() => setOpen(false)}
            >
              My Registrations
            </Link>
          )}

          {user?.role === 'organizer' && (
            <Link
              to="/organizer"
              className={location.pathname.startsWith('/organizer') ? 'active' : ''}
              onClick={() => setOpen(false)}
            >
              Organizer Dashboard
            </Link>
          )}

          {user && open && (
            <button
              type="button"
              onClick={handleLogout}
              className="btn btn-secondary btn-sm"
              style={{ alignSelf: 'flex-start' }}
            >
              Logout
            </button>
          )}
        </nav>

        <div className="nav-actions">
          <button
            type="button"
            className="icon-btn"
            onClick={() => setDark((prev) => !prev)}
            aria-label="Toggle theme"
          >
            {dark ? <Sun size={17} /> : <Moon size={17} />}
          </button>

          {user ? (
            <>
              <Link to="/profile" className="user-pill" title="View Profile">
                <span className="avatar">{initials}</span>
                <span className="user-meta">
                  <strong>{user.name}</strong>
                  <small style={{ textTransform: 'capitalize' }}>{user.role}</small>
                </span>
              </Link>
              <button type="button" className="btn btn-ghost btn-sm logout" onClick={handleLogout}>
                Logout
              </button>
            </>
          ) : (
            <>
              <Link className="btn btn-secondary btn-sm" to="/login">
                Log in
              </Link>
              <Link className="btn btn-primary btn-sm" to="/register">
                Sign up
              </Link>
            </>
          )}

          <button
            type="button"
            className="icon-btn mobile-menu"
            onClick={() => setOpen((prev) => !prev)}
            aria-label="Open menu"
          >
            {open ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>
    </header>
  );
}
