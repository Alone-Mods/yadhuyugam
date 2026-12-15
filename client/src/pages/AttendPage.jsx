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
    <div style={{ maxWidth: 460, margin: '24px auto' }}>
      <div className="panel" style={{ textAlign: 'center', padding: 28 }}>
        <div
          className="stat-icon"
          style={{ width: 48, height: 48, margin: '0 auto 14px', borderRadius: 12 }}
        >
          <QrCode size={22} />
        </div>

        {loading ? (
          <p style={{ color: 'var(--muted)', padding: '20px 0' }}>
            Loading attendance session...
          </p>
        ) : error ? (
          <div style={{ display: 'grid', gap: 14 }}>
            <div className="alert-error">{error}</div>
            <Link to="/" className="btn btn-secondary btn-sm" style={{ margin: '0 auto' }}>
              Back to events
            </Link>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 16 }}>
            <div>
              <div className="eyebrow">Event Check-In</div>
              <h1 style={{ fontSize: 22, margin: '6px 0 0', fontWeight: 780 }}>
                {session?.eventTitle}
              </h1>
            </div>

            {!session?.is_open ? (
              <div className="alert-error" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                <Lock size={16} />
                <span>Attendance is closed for this event.</span>
              </div>
            ) : user.role !== 'participant' ? (
              <div className="notice">
                Signed in as an organizer. Only participants can mark attendance.
              </div>
            ) : (
              <div style={{ display: 'grid', gap: 12 }}>
                {statusType === 'success' && (
                  <div className="alert-success" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                    <CheckCircle2 size={18} />
                    <span>{statusMessage}</span>
                  </div>
                )}

                {statusType === 'already' && (
                  <div className="notice" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                    <CheckCircle2 size={18} />
                    <span>{statusMessage}</span>
                  </div>
                )}

                {statusType === 'error' && (
                  <div className="alert-error" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                    <AlertCircle size={18} />
                    <span>{statusMessage}</span>
                  </div>
                )}

                {statusType !== 'success' && statusType !== 'already' && (
                  <button
                    type="button"
                    onClick={handleMarkPresent}
                    disabled={submitting}
                    className="btn btn-primary"
                    style={{ width: '100%' }}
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
