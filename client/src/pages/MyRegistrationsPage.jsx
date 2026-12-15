import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, Calendar, MapPin } from 'lucide-react';
import {
  cancelRegistration,
  formatEventDate,
  getMyCertificates,
  getMyRegistrations,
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

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">My Registrations</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">Events you are currently registered to attend.</p>
      </div>

      {error && (
        <div className="mb-4 rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:bg-rose-950 dark:text-rose-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">Loading registrations...</div>
      ) : events.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white py-12 text-center dark:border-slate-700 dark:bg-slate-900">
          <p className="mb-2 text-sm text-slate-600 dark:text-slate-400">You haven&apos;t registered for any events yet.</p>
          <Link to="/" className="text-sm font-medium text-indigo-600 hover:underline dark:text-indigo-400">
            Browse events
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {events.map((event) => (
            <div
              key={event.id}
              className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    to={`/events/${event.id}`}
                    className="text-lg font-semibold text-slate-900 hover:text-indigo-600 dark:text-slate-100 dark:hover:text-indigo-400"
                  >
                    {event.title}
                  </Link>
                  {event.team_name && (
                    <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                      Team: {event.team_name}
                    </span>
                  )}
                  {!event.team_name && event.student_id && (
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      ID: {event.student_id}
                    </span>
                  )}
                </div>
                <div className="mt-1 flex flex-wrap gap-4 text-xs text-slate-600 dark:text-slate-400">
                  <span className="flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5 text-indigo-500" />
                    {formatEventDate(event.date)}
                  </span>
                  <span className="flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-indigo-500" />
                    {event.venue}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {certByEvent[event.id] && (
                  <button
                    type="button"
                    onClick={() => setSelectedCert(certByEvent[event.id])}
                    className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-600 cursor-pointer"
                  >
                    <Award className="h-3.5 w-3.5" />
                    <span>Certificate</span>
                  </button>
                )}
                <Link
                  to={`/events/${event.id}`}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  View
                </Link>
                <button
                  onClick={() => handleCancel(event.id)}
                  className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-300 dark:hover:bg-rose-900 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <CertificateModal
        certificate={selectedCert}
        onClose={() => setSelectedCert(null)}
      />
    </div>
  );
}
