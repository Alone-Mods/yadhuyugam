import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, CalendarDays } from 'lucide-react';
import {
  cancelRegistration,
  formatEventDate,
  getMyCertificates,
  getMyRegistrations,
  isEventEnded,
} from '../api';
import CertificateModal from '../components/CertificateModal';

export default function MyRegistrationsPage() {
  const [events, setEvents] = useState([]);
  const [certByEvent, setCertByEvent] = useState({});
  const [selectedCert, setSelectedCert] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadRegistrations() {
    setLoading(true);
    setError('');
    try {
      const [data, certs] = await Promise.all([
        getMyRegistrations(),
        getMyCertificates(),
      ]);
      setEvents(Array.isArray(data) ? data : []);
      const map = {};
      if (Array.isArray(certs)) {
        for (const c of certs) {
          map[c.event_id] = c;
        }
      }
      setCertByEvent(map);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadRegistrations();
  }, []);

  async function handleCancel(eventId) {
    setError('');
    try {
      await cancelRegistration(eventId);
      setEvents((prev) => prev.filter((e) => e.id !== eventId));
    } catch (err) {
      setError(err.message);
    }
  }

  const upcoming = events.filter((e) => !isEventEnded(e));
  const past = events.filter((e) => isEventEnded(e));

  return (
    <div>
      <div className="eyebrow">Your activity</div>
      <h1 className="page-title">My registrations</h1>
      <p className="page-subtitle">All your campus plans, in one place.</p>

      {error && (
        <div className="alert-error" style={{ marginTop: 18 }}>
          {error}
        </div>
      )}

      {loading ? (
        <div className="empty-state" style={{ marginTop: 24 }}>
          <CalendarDays size={28} />
          <h3>Loading registrations...</h3>
          <p>Fetching your schedule.</p>
        </div>
      ) : (
        <>
          <div className="section-head">
            <div>
              <h2 className="section-title">Upcoming</h2>
              <p className="section-note">{upcoming.length} confirmed registrations</p>
            </div>
          </div>

          <RegistrationTable
            rows={upcoming}
            certByEvent={certByEvent}
            onViewCert={setSelectedCert}
            onCancel={handleCancel}
          />

          <div className="section-head">
            <div>
              <h2 className="section-title">Past events</h2>
              <p className="section-note">{past.length} completed events</p>
            </div>
          </div>

          <RegistrationTable
            rows={past}
            certByEvent={certByEvent}
            onViewCert={setSelectedCert}
            onCancel={handleCancel}
            past
          />
        </>
      )}

      <CertificateModal
        certificate={selectedCert}
        onClose={() => setSelectedCert(null)}
      />
    </div>
  );
}

function RegistrationTable({ rows, certByEvent, onViewCert, onCancel, past = false }) {
  if (!rows.length) {
    return (
      <div className="empty-state">
        <CalendarDays size={28} />
        <h3>{past ? 'No past registrations' : 'No registrations yet'}</h3>
        <p>
          {past
            ? 'Your completed event registrations will show here.'
            : 'Explore upcoming events and register for something exciting.'}
        </p>
        {!past && (
          <Link to="/" className="btn btn-primary btn-sm" style={{ marginTop: 12 }}>
            Browse events
          </Link>
        )}
      </div>
    );
  }

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Event</th>
            <th>Registration</th>
            <th>Date &amp; venue</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((ev) => (
            <tr key={ev.id}>
              <td>
                <div className="table-title">{ev.title}</div>
                <div className="table-sub">{ev.category || 'General'}</div>
              </td>
              <td>
                {ev.team_name ? (
                  <>
                    <div className="table-title">{ev.team_name}</div>
                    <div className="table-sub">Team registration</div>
                  </>
                ) : (
                  <span className="tag tag-blue">ID: {ev.student_id || 'Solo'}</span>
                )}
              </td>
              <td>
                {formatEventDate(ev.date)}
                <div className="table-sub">{ev.venue}</div>
              </td>
              <td>
                <div className="table-actions">
                  {certByEvent[ev.id] && (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => onViewCert(certByEvent[ev.id])}
                    >
                      <Award size={13} /> Certificate
                    </button>
                  )}
                  <Link className="btn btn-secondary btn-sm" to={`/events/${ev.id}`}>
                    View
                  </Link>
                  {!past && (
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      onClick={() => onCancel(ev.id)}
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
