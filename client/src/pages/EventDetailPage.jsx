import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Calendar, MapPin, Users } from 'lucide-react';
import {
  cancelRegistration,
  formatEventDate,
  getEventById,
  getMyRegistrations,
  getRegisteredCount,
  registerForEvent,
} from '../api';
import { useAuth } from '../AuthContext';

export default function EventDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();

  const [event, setEvent] = useState(null);
  const [isRegistered, setIsRegistered] = useState(false);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  async function loadDetails() {
    setLoading(true);
    setError('');
    try {
      const eventData = await getEventById(id);
      setEvent(eventData);

      if (user?.role === 'participant') {
        const myRegs = await getMyRegistrations();
        const found = Array.isArray(myRegs) && myRegs.some((e) => String(e.id) === String(id));
        setIsRegistered(found);
      } else {
        setIsRegistered(false);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDetails();
  }, [id, user?.id]);

  async function handleRegister() {
    setActionLoading(true);
    setError('');
    setMessage('');
    try {
      await registerForEvent(id);
      setMessage('You are registered for this event!');
      await loadDetails();
    } catch (err) {
      setError(err.message);
    } finally {
      setActionLoading(false);
    }
  }

  async function handleCancel() {
    setActionLoading(true);
    setError('');
    setMessage('');
    try {
      await cancelRegistration(id);
      setMessage('Your registration has been cancelled.');
      await loadDetails();
    } catch (err) {
      setError(err.message);
    } finally {
      setActionLoading(false);
    }
  }

  if (loading) {
    return <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">Loading event...</div>;
  }

  if (!event) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6 text-center dark:border-slate-800 dark:bg-slate-900">
        <p className="mb-3 text-sm text-rose-600 dark:text-rose-400">{error || 'Event not found.'}</p>
        <Link to="/" className="text-sm font-medium text-indigo-600 hover:underline dark:text-indigo-400">
          Back to events
        </Link>
      </div>
    );
  }

  const registered = getRegisteredCount(event);
  const capacity = Number(event.capacity || 0);
  const spotsLeft = Math.max(0, capacity - registered);
  const isFull = capacity > 0 && spotsLeft === 0;

  return (
    <div className="mx-auto max-w-2xl">
      <Link
        to="/"
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back to events</span>
      </Link>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex items-start justify-between gap-3">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">{event.title}</h1>
          {event.status === 'draft' && (
            <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
              Draft
            </span>
          )}
        </div>

        <p className="mb-6 whitespace-pre-line text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          {event.description || 'No description provided.'}
        </p>

        <div className="mb-6 grid gap-3 rounded-lg bg-slate-50 p-4 text-sm text-slate-700 sm:grid-cols-3 dark:bg-slate-950 dark:text-slate-300">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 shrink-0 text-indigo-500" />
            <span>{formatEventDate(event.date)}</span>
          </div>
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-indigo-500" />
            <span>{event.venue}</span>
          </div>
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 shrink-0 text-indigo-500" />
            <span>
              {registered} / {capacity} ({isFull ? 'Full' : `${spotsLeft} left`})
            </span>
          </div>
        </div>

        {error && (
          <div className="mb-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-950 dark:text-rose-300">
            {error}
          </div>
        )}
        {message && (
          <div className="mb-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
            {message}
          </div>
        )}

        {user?.role === 'participant' && (
          <div>
            {isRegistered ? (
              <button
                onClick={handleCancel}
                disabled={actionLoading}
                className="rounded-lg border border-rose-300 bg-rose-50 px-4 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-300 dark:hover:bg-rose-900 cursor-pointer"
              >
                {actionLoading ? 'Cancelling...' : 'Cancel Registration'}
              </button>
            ) : (
              <button
                onClick={handleRegister}
                disabled={actionLoading || isFull}
                className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
              >
                {actionLoading ? 'Registering...' : isFull ? 'Event Full' : 'Register Now'}
              </button>
            )}
          </div>
        )}

        {!user && (
          <p className="text-sm text-slate-600 dark:text-slate-400">
            <Link to="/login" className="font-medium text-indigo-600 hover:underline dark:text-indigo-400">
              Sign in as a participant
            </Link>{' '}
            to register for this event.
          </p>
        )}
      </div>
    </div>
  );
}
