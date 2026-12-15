import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router-dom';
import { Ticket } from 'lucide-react';
import { AuthProvider, useAuth } from './AuthContext';
import Navbar from './components/Navbar';
import EventsPage from './pages/EventsPage';
import EventDetailPage from './pages/EventDetailPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import MyRegistrationsPage from './pages/MyRegistrationsPage';
import OrganizerDashboardPage from './pages/OrganizerDashboardPage';
import ProfilePage from './pages/ProfilePage';
import AttendPage from './pages/AttendPage';

function RequireAuth({ children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

function RequireRole({ role, children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== role) return <Navigate to="/" replace />;
  return children;
}

function Footer() {
  return (
    <footer className="footer">
      <div className="container footer-inner">
        <Link to="/" className="brand">
          <span className="brand-mark">
            <Ticket size={15} />
          </span>
          <span>EventHub</span>
        </Link>
        <span>Discover your next campus experience.</span>
        <span>© {new Date().getFullYear()} EventHub</span>
      </div>
    </footer>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="app-shell">
          <Navbar />
          <Routes>
            <Route path="/" element={<EventsPage />} />
            <Route
              path="/events/:id"
              element={
                <main>
                  <div className="container">
                    <EventDetailPage />
                  </div>
                </main>
              }
            />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route
              path="/my-registrations"
              element={
                <RequireRole role="participant">
                  <main>
                    <div className="container">
                      <MyRegistrationsPage />
                    </div>
                  </main>
                </RequireRole>
              }
            />
            <Route
              path="/organizer"
              element={
                <RequireRole role="organizer">
                  <main>
                    <div className="container">
                      <OrganizerDashboardPage />
                    </div>
                  </main>
                </RequireRole>
              }
            />
            <Route
              path="/profile"
              element={
                <RequireAuth>
                  <main>
                    <div className="container">
                      <ProfilePage />
                    </div>
                  </main>
                </RequireAuth>
              }
            />
            <Route
              path="/attend/:token"
              element={
                <main>
                  <div className="container">
                    <AttendPage />
                  </div>
                </main>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          <Footer />
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}
