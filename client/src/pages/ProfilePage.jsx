import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, Calendar, Mail, MapPin, ShieldCheck, User } from 'lucide-react';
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
          const [regs, certs] = await Promise.all([
            getMyRegistrations(),
            getMyCertificates(),
          ]);
          setItems(Array.isArray(regs) ? regs : []);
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

  return (
    <div className="space-y-6">
      {/* User Details Card */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-indigo-100 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400">
              <User className="h-7 w-7" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">{user.name}</h1>
                <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 capitalize dark:bg-indigo-950 dark:text-indigo-300">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {user.role}
                </span>
              </div>
              <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-600 dark:text-slate-400">
                <Mail className="h-4 w-4 text-slate-400" />
                {user.email}
              </p>
              {(user.ktu_id || user.department || user.phone) && (
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {[user.ktu_id, user.department, user.phone].filter(Boolean).join(' • ')}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:flex">
            <div className="rounded-lg bg-slate-50 px-4 py-2 text-center dark:bg-slate-950">
              <p className="text-lg font-bold text-indigo-600 dark:text-indigo-400">
                {upcomingItems.length}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isOrganizer ? 'Active Events' : 'Upcoming'}
              </p>
            </div>
            <div className="rounded-lg bg-slate-50 px-4 py-2 text-center dark:bg-slate-950">
              <p className="text-lg font-bold text-slate-700 dark:text-slate-300">
                {pastItems.length}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">Past Events</p>
            </div>
            {isOrganizer ? (
              <div className="rounded-lg bg-slate-50 px-4 py-2 text-center dark:bg-slate-950">
                <p className="text-lg font-bold text-amber-600 dark:text-amber-400">
                  {draftItems.length}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">Drafts</p>
              </div>
            ) : (
              <div className="rounded-lg bg-slate-50 px-4 py-2 text-center dark:bg-slate-950">
                <p className="text-lg font-bold text-amber-600 dark:text-amber-400">
                  {certificates.length}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">Certificates</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:bg-rose-950 dark:text-rose-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
          Loading your events...
        </div>
      ) : (
        <div className="space-y-8">
          {/* Certificates Section (Participants) */}
          {!isOrganizer && (
            <section>
              <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold text-slate-900 dark:text-slate-100">
                <Award className="h-5 w-5 text-amber-500" />
                <span>My Certificates ({certificates.length})</span>
              </h2>

              {certificates.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-white py-8 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
                  No certificates issued yet. Attend events via QR check-in to receive certificates here!
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {certificates.map((cert) => (
                    <div
                      key={cert.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/40 p-4 dark:border-amber-900/50 dark:bg-amber-950/20"
                    >
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-slate-100">
                          {cert.event_title}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                          {formatEventDate(cert.event_date)} • {cert.venue}
                        </p>
                        <p className="mt-1 font-mono text-[11px] text-amber-700 dark:text-amber-400">
                          {cert.certificate_code}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedCert(cert)}
                        className="shrink-0 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-600 cursor-pointer"
                      >
                        View
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Upcoming Section */}
          <section>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                {isOrganizer ? 'Upcoming Events Created' : 'Registered Upcoming Events'} ({upcomingItems.length})
              </h2>
              <Link
                to={isOrganizer ? '/organizer' : '/'}
                className="text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
              >
                {isOrganizer ? 'Manage in Dashboard' : 'Browse more events'}
              </Link>
            </div>

            {upcomingItems.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white py-8 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
                {isOrganizer
                  ? 'No active upcoming events yet.'
                  : 'You have no upcoming registered events.'}
              </div>
            ) : (
              <div className="space-y-3">
                {upcomingItems.map((ev) => (
                  <ProfileEventRow key={ev.id} event={ev} isOrganizer={isOrganizer} />
                ))}
              </div>
            )}
          </section>

          {/* Past Events Section */}
          <section>
            <h2 className="mb-3 text-lg font-semibold text-slate-900 dark:text-slate-100">
              {isOrganizer ? 'Past & Ended Events' : 'Past Registered Events'} ({pastItems.length})
            </h2>

            {pastItems.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white py-8 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
                No past events yet.
              </div>
            ) : (
              <div className="space-y-3">
                {pastItems.map((ev) => (
                  <ProfileEventRow key={ev.id} event={ev} isOrganizer={isOrganizer} isPast />
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      <CertificateModal
        certificate={selectedCert}
        onClose={() => setSelectedCert(null)}
      />
    </div>
  );
}

function ProfileEventRow({ event, isOrganizer, isPast = false }) {
  return (
    <div className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to={`/events/${event.id}`}
            className="font-semibold text-slate-900 hover:text-indigo-600 dark:text-slate-100 dark:hover:text-indigo-400"
          >
            {event.title}
          </Link>
          {event.team_name && (
            <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
              Team: {event.team_name}
            </span>
          )}
          {!event.team_name && event.student_id && (
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
              ID: {event.student_id}
            </span>
          )}
          {isPast && (
            <span className="rounded-full bg-slate-200 px-2 py-0.5 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
              {event.status === 'ended' ? 'Ended' : 'Past'}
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
          {isOrganizer && (
            <span>
              {getRegisteredCount(event)} / {event.capacity} registered
            </span>
          )}
        </div>
      </div>

      <Link
        to={`/events/${event.id}`}
        className="w-fit rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
      >
        View Event
      </Link>
    </div>
  );
}
