import { useEffect, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Lock, QrCode } from 'lucide-react';
import { getAttendanceByToken, markAttendanceByToken } from '../api';
import { useAuth } from '../AuthContext';

export default function AttendPage() {
  const { token } = useParams();
  const { user } = useAuth();

  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [statusType, setStatusType] = useState(''); // 'success' | 'already' | 'error'
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) return;
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const data = await getAttendanceByToken(token);
        if (active) setSession(data);
      } catch (err) {
        if (active) setError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [token, user]);

  if (!user) {
    return <Navigate to={`/login?redirect=${encodeURIComponent(`/attend/${token}`)}`} replace />;
  }

  async function handleMarkPresent() {
    setSubmitting(true);
    setStatusMessage('');
    setStatusType('');
    setError('');
    try {
      const res = await markAttendanceByToken(token);
      setStatusType('success');
      setStatusMessage(res.message || 'Attendance marked!');
    } catch (err) {
      const msg = err.message || 'Failed to mark attendance';
      if (msg.toLowerCase().includes('already marked')) {
        setStatusType('already');
        setStatusMessage(msg);
      } else {
        setStatusType('error');
        setStatusMessage(msg);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-1 py-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-indigo-100 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400">
          <QrCode className="h-6 w-6" />
        </div>

        {loading ? (
          <p className="py-6 text-sm text-slate-500 dark:text-slate-400">Loading attendance session...</p>
        ) : error ? (
          <div className="space-y-4 py-4">
            <div className="rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:bg-rose-950 dark:text-rose-300">
              {error}
            </div>
            <Link to="/" className="inline-block text-sm font-medium text-indigo-600 hover:underline dark:text-indigo-400">
              Back to events
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <p className="text-xs font-semibold tracking-wide text-indigo-600 uppercase dark:text-indigo-400">
                Event Check-In
              </p>
              <h1 className="mt-1 text-xl font-bold text-slate-900 dark:text-slate-100">
                {session?.eventTitle}
              </h1>
            </div>

            {!session?.is_open ? (
              <div className="flex items-center justify-center gap-2 rounded-xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                <Lock className="h-4 w-4 shrink-0" />
                <span>Attendance is closed for this event.</span>
              </div>
            ) : user.role !== 'participant' ? (
              <div className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                Signed in as an organizer. Only participants can mark attendance.
              </div>
            ) : (
              <div className="space-y-4">
                {statusType === 'success' && (
                  <div className="flex items-center justify-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                    <CheckCircle2 className="h-5 w-5 shrink-0" />
                    <span>{statusMessage}</span>
                  </div>
                )}

                {statusType === 'already' && (
                  <div className="flex items-center justify-center gap-2 rounded-xl bg-indigo-50 px-4 py-3 text-sm font-medium text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                    <CheckCircle2 className="h-5 w-5 shrink-0" />
                    <span>{statusMessage}</span>
                  </div>
                )}

                {statusType === 'error' && (
                  <div className="flex items-center justify-center gap-2 rounded-xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                    <AlertCircle className="h-5 w-5 shrink-0" />
                    <span>{statusMessage}</span>
                  </div>
                )}

                {statusType !== 'success' && statusType !== 'already' && (
                  <button
                    type="button"
                    onClick={handleMarkPresent}
                    disabled={submitting}
                    className="w-full rounded-xl bg-indigo-600 py-3 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
                  >
                    {submitting ? 'Marking...' : 'Mark present'}
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
