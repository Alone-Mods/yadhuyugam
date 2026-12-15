import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, CalendarCheck, CalendarDays, ClipboardList, Ticket } from 'lucide-react';
import {
  formatEventDate,
  getMyCertificates,
  getMyEvents,
  getMyRegistrations,
  getRegisteredCount,
  isEventEnded,
} from '../api';
import { useAuth } from '../AuthContext';
import CertificateModal from '../components/CertificateModal';

export default function ProfilePage() {
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [certificates, setCertificates] = useState([]);
  const [selectedCert, setSelectedCert] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function loadProfileEvents() {
      if (!user) return;
      setLoading(true);
      setError('');
      try {
        if (user.role === 'organizer') {
          const data = await getMyEvents();
          setItems(Array.isArray(data) ? data : []);
          setCertificates([]);
        } else {
          const [data, certs] = await Promise.all([
            getMyRegistrations(),
            getMyCertificates(),
          ]);
          setItems(Array.isArray(data) ? data : []);
          setCertificates(Array.isArray(certs) ? certs : []);
        }
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }
    loadProfileEvents();
  }, [user?.id, user?.role]);

  if (!user) return null;

  const isOrganizer = user.role === 'organizer';
  const upcomingItems = items.filter((ev) => !isEventEnded(ev) && ev.status !== 'draft');
  const pastItems = items.filter((ev) => isEventEnded(ev));
  const draftItems = items.filter((ev) => ev.status === 'draft');

  const initials = user.name
    ? user.name
        .split(' ')
        .map((x) => x[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : 'U';

  return (
    <div>
      <div className="eyebrow">Account</div>
      <h1 className="page-title">Your profile</h1>

      <div className="panel" style={{ marginTop: 22 }}>
        <div className="profile-head">
          <div className="profile-avatar">{initials}</div>
          <div>
            <h2>{user.name}</h2>
            <p>{user.email}</p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
              <span className="tag tag-blue" style={{ textTransform: 'capitalize' }}>
                {user.role}
              </span>
              {user.ktu_id && <span className="tag">KTU ID: {user.ktu_id}</span>}
              {user.department && <span className="tag">{user.department}</span>}
              {user.phone && <span className="tag">{user.phone}</span>}
            </div>
          </div>
        </div>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-top">
            <span>{isOrganizer ? 'Active events' : 'Upcoming events'}</span>
            <span className="stat-icon">
              <CalendarCheck size={16} />
            </span>
          </div>
          <div className="stat-number">{upcomingItems.length}</div>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span>Past events</span>
            <span className="stat-icon">
              <CalendarDays size={16} />
            </span>
          </div>
          <div className="stat-number">{pastItems.length}</div>
        </div>
        {isOrganizer ? (
          <div className="stat-card">
            <div className="stat-top">
              <span>Drafts</span>
              <span className="stat-icon">
                <ClipboardList size={16} />
              </span>
            </div>
            <div className="stat-number">{draftItems.length}</div>
          </div>
        ) : (
          <div className="stat-card">
            <div className="stat-top">
              <span>Certificates</span>
              <span className="stat-icon">
                <Award size={16} />
              </span>
            </div>
            <div className="stat-number">{certificates.length}</div>
          </div>
        )}
        <div className="stat-card">
          <div className="stat-top">
            <span>{isOrganizer ? 'Total events' : 'Total registrations'}</span>
            <span className="stat-icon">
              <Ticket size={16} />
            </span>
          </div>
          <div className="stat-number">{items.length}</div>
        </div>
      </div>

      {error && (
        <div className="alert-error" style={{ marginBottom: 18 }}>
          {error}
        </div>
      )}

      {loading ? (
        <div className="empty-state">
          <CalendarDays size={28} />
          <h3>Loading profile...</h3>
          <p>Fetching your events and certificates.</p>
        </div>
      ) : (
        <>
          {!isOrganizer && (
            <section>
              <div className="section-head">
                <div>
                  <h2 className="section-title">My Certificates</h2>
                  <p className="section-note">Issued for verified QR attendance</p>
                </div>
              </div>

              {certificates.length === 0 ? (
                <div className="empty-state">
                  <Award size={28} />
                  <h3>No certificates issued yet</h3>
                  <p>Attend events via QR check-in to receive certificates here.</p>
                </div>
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Event</th>
                        <th>Certificate Code</th>
                        <th>Date &amp; venue</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {certificates.map((cert) => (
                        <tr key={cert.id}>
                          <td>
                            <div className="table-title">{cert.event_title}</div>
                          </td>
                          <td>
                            <span className="tag tag-amber" style={{ fontFamily: 'monospace' }}>
                              {cert.certificate_code}
                            </span>
                          </td>
                          <td>
                            {formatEventDate(cert.event_date)}
                            <div className="table-sub">{cert.venue}</div>
                          </td>
                          <td>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => setSelectedCert(cert)}
                            >
                              <Award size={13} /> View / Download
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          <section>
            <div className="section-head">
              <div>
                <h2 className="section-title">
                  {isOrganizer ? 'Upcoming events created' : 'Upcoming events'}
                </h2>
              </div>
              <Link to={isOrganizer ? '/organizer' : '/'} className="btn btn-secondary btn-sm">
                {isOrganizer ? 'Manage in Dashboard' : 'Browse events'}
              </Link>
            </div>
            <ProfileEventsTable rows={upcomingItems} isOrganizer={isOrganizer} />
          </section>

          <section>
            <div className="section-head">
              <div>
                <h2 className="section-title">
                  {isOrganizer ? 'Past & ended events' : 'Past events'}
                </h2>
              </div>
            </div>
            <ProfileEventsTable rows={pastItems} isOrganizer={isOrganizer} past />
          </section>
        </>
      )}

      <CertificateModal
        certificate={selectedCert}
        onClose={() => setSelectedCert(null)}
      />
    </div>
  );
}

function ProfileEventsTable({ rows, isOrganizer, past = false }) {
  if (!rows.length) {
    return (
      <div className="empty-state">
        <CalendarDays size={28} />
        <h3>{past ? 'No past events' : 'No upcoming events'}</h3>
        <p>
          {past
            ? 'Completed events will show here.'
            : 'Explore upcoming events to get started.'}
        </p>
      </div>
    );
  }

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Event</th>
            <th>Details</th>
            <th>Date &amp; venue</th>
            <th>Action</th>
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
                {isOrganizer ? (
                  <span>
                    <strong>{getRegisteredCount(ev)}</strong> / {ev.capacity} registered
                  </span>
                ) : ev.team_name ? (
                  <span className="tag tag-blue">Team: {ev.team_name}</span>
                ) : (
                  <span className="tag tag-blue">ID: {ev.student_id || 'Solo'}</span>
                )}
              </td>
              <td>
                {formatEventDate(ev.date)}
                <div className="table-sub">{ev.venue}</div>
              </td>
              <td>
                <Link className="btn btn-secondary btn-sm" to={`/events/${ev.id}`}>
                  View
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
