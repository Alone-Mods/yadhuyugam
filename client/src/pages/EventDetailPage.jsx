import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Award,
  Calendar,
  Clock,
  MapPin,
  Phone,
  Plus,
  ScrollText,
  Trash2,
  Users,
  X,
  ZoomIn,
} from 'lucide-react';
import {
  cancelRegistration,
  formatEventDate,
  getAssetUrl,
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

  // Solo & team registration form state
  const [soloName, setSoloName] = useState('');
  const [soloStudentId, setSoloStudentId] = useState('');
  const [teamName, setTeamName] = useState('');
  const [leaderName, setLeaderName] = useState('');
  const [leaderStudentId, setLeaderStudentId] = useState('');
  const [members, setMembers] = useState([]);
  const [posterZoom, setPosterZoom] = useState(false);

  async function loadDetails() {
    setLoading(true);
    setError('');
    try {
      const eventData = await getEventById(id);
      setEvent(eventData);

      setSoloName(user?.name || '');
      setLeaderName(user?.name || '');
      if (eventData.event_type === 'team') {
        const minOthers = Math.max(1, Number(eventData.min_team_size || 3) - 1);
        setMembers(Array.from({ length: minOthers }, () => ({ name: '', student_id: '' })));
      } else {
        setMembers([]);
      }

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

  async function handleRegister(e) {
    e.preventDefault();
    setActionLoading(true);
    setError('');
    setMessage('');
    try {
      const payload =
        event.event_type === 'team'
          ? {
              team_name: teamName.trim(),
              leader_name: leaderName.trim(),
              leader_student_id: leaderStudentId.trim(),
              members: members.map((m) => ({
                name: m.name.trim(),
                student_id: m.student_id.trim(),
              })),
            }
          : {
              name: soloName.trim(),
              student_id: soloStudentId.trim(),
            };

      await registerForEvent(id, payload);
      setMessage(
        event.event_type === 'team'
          ? `Team "${teamName.trim()}" registered!`
          : 'You are registered for this event!'
      );
      await loadDetails();
    } catch (err) {
      setError(err.message);
    } finally {
      setActionLoading(false);
    }
  }

  function updateMember(index, field, value) {
    setMembers((prev) =>
      prev.map((m, i) => (i === index ? { ...m, [field]: value } : m))
    );
  }

  function addMemberRow() {
    const maxOthers = Math.max(1, Number(event?.max_team_size || 6) - 1);
    if (members.length < maxOthers) {
      setMembers((prev) => [...prev, { name: '', student_id: '' }]);
    }
  }

  function removeMemberRow(index) {
    const minOthers = Math.max(1, Number(event?.min_team_size || 3) - 1);
    if (members.length > minOthers) {
      setMembers((prev) => prev.filter((_, i) => i !== index));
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
  const now = new Date();
  const isEnded =
    event.status === 'ended' ||
    Boolean((event.end_date || event.date) && new Date(event.end_date || event.date) < now);
  const isRegClosed =
    !isEnded &&
    Boolean(event.registration_deadline && new Date(event.registration_deadline) < now);
  const posterSrc = getAssetUrl(event.banner_url);

  return (
    <div className={posterSrc ? 'mx-auto max-w-5xl' : 'mx-auto max-w-2xl'}>
      <Link
        to="/"
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back to events</span>
      </Link>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        {!posterSrc && (
          <div className="h-24 w-full bg-gradient-to-r from-indigo-600 to-violet-600" />
        )}

        <div className={posterSrc ? 'grid gap-6 p-6 md:grid-cols-12' : 'p-6'}>
          {posterSrc && (
            <div className="md:col-span-5">
              <div className="sticky top-6 overflow-hidden rounded-xl border border-slate-200 bg-slate-100 p-2 dark:border-slate-800 dark:bg-slate-950">
                <img
                  src={posterSrc}
                  alt={event.title}
                  onClick={() => setPosterZoom(true)}
                  className="max-h-[520px] w-full cursor-zoom-in rounded-lg object-contain"
                />
                <button
                  type="button"
                  onClick={() => setPosterZoom(true)}
                  className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                  <span>View Full Poster</span>
                </button>
              </div>
            </div>
          )}

          <div className={posterSrc ? 'md:col-span-7' : ''}>
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">{event.title}</h1>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {event.category && (
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  {event.category}
                </span>
              )}
              <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                {event.event_type === 'team'
                  ? `Team (${event.min_team_size}-${event.max_team_size} members)`
                  : 'Solo Event'}
              </span>
              {isEnded && (
                <span className="rounded-full bg-slate-200 px-3 py-1 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  {event.status === 'ended' ? 'Ended' : 'Past Event'}
                </span>
              )}
              {isRegClosed && (
                <span className="rounded-full bg-rose-100 px-3 py-1 text-xs font-semibold text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                  Reg. Closed
                </span>
              )}
              {event.status === 'draft' && (
                <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                  Draft
                </span>
              )}
            </div>
          </div>

          <p className="mb-6 whitespace-pre-line text-sm leading-relaxed text-slate-700 dark:text-slate-300">
            {event.description || 'No description provided.'}
          </p>

          {(event.rules || event.prizes || event.contact_info) && (
            <div className="mb-6 space-y-3">
              {event.rules && (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950">
                  <h2 className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
                    <ScrollText className="h-4 w-4 text-indigo-500" />
                    Rules &amp; Guidelines
                  </h2>
                  <p className="whitespace-pre-line text-sm text-slate-700 dark:text-slate-300">
                    {event.rules}
                  </p>
                </div>
              )}

              {event.prizes && (
                <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-4 dark:border-amber-900/60 dark:bg-amber-950/30">
                  <h2 className="mb-1 flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
                    <Award className="h-4 w-4 text-amber-500" />
                    Prizes &amp; Perks
                  </h2>
                  <p className="text-sm text-slate-700 dark:text-slate-300">{event.prizes}</p>
                </div>
              )}

              {event.contact_info && (
                <div className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-400">
                  <Phone className="h-4 w-4 shrink-0 text-indigo-500" />
                  <span>
                    <strong className="font-medium text-slate-800 dark:text-slate-200">Contact:</strong>{' '}
                    {event.contact_info}
                  </span>
                </div>
              )}
            </div>
          )}

        <div className="mb-6 grid gap-3 rounded-lg bg-slate-50 p-4 text-sm text-slate-700 sm:grid-cols-2 dark:bg-slate-950 dark:text-slate-300">
          <div className="flex items-start gap-2">
            <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-indigo-500" />
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Event Schedule</p>
              <p>
                {formatEventDate(event.date)}
                {event.end_date ? ` → ${formatEventDate(event.end_date)}` : ''}
              </p>
            </div>
          </div>
          {event.registration_deadline && (
            <div className="flex items-start gap-2">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Registration Deadline
                </p>
                <p>{formatEventDate(event.registration_deadline)}</p>
              </div>
            </div>
          )}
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
            {isEnded ? (
              <button
                disabled
                className="rounded-lg bg-slate-200 px-5 py-2 text-sm font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-400"
              >
                Event Ended
              </button>
            ) : isRegistered ? (
              <button
                onClick={handleCancel}
                disabled={actionLoading}
                className="rounded-lg border border-rose-300 bg-rose-50 px-4 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-300 dark:hover:bg-rose-900 cursor-pointer"
              >
                {actionLoading ? 'Cancelling...' : 'Cancel Registration'}
              </button>
            ) : isRegClosed ? (
              <button
                disabled
                className="rounded-lg bg-slate-200 px-5 py-2 text-sm font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-400"
              >
                Registration Closed
              </button>
            ) : isFull ? (
              <button
                disabled
                className="rounded-lg bg-slate-300 px-5 py-2 text-sm font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-400"
              >
                Event Full
              </button>
            ) : event.event_type === 'team' ? (
              <form
                onSubmit={handleRegister}
                className="space-y-4 rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950"
              >
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Team Registration ({event.min_team_size}–{event.max_team_size} members including leader)
                </h2>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Team Name
                  </label>
                  <input
                    type="text"
                    required
                    value={teamName}
                    onChange={(e) => setTeamName(e.target.value)}
                    placeholder="Cyber Hawks"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Team Leader Name
                    </label>
                    <input
                      type="text"
                      required
                      value={leaderName}
                      onChange={(e) => setLeaderName(e.target.value)}
                      placeholder="Priya Nair"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Leader Student ID
                    </label>
                    <input
                      type="text"
                      required
                      value={leaderStudentId}
                      onChange={(e) => setLeaderStudentId(e.target.value)}
                      placeholder="KTE23CS001"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm uppercase focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      Other Team Members ({members.length} added)
                    </span>
                    {members.length < Math.max(1, Number(event.max_team_size || 6) - 1) && (
                      <button
                        type="button"
                        onClick={addMemberRow}
                        className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400 cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add Member
                      </button>
                    )}
                  </div>

                  {members.map((m, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="text"
                        required
                        value={m.name}
                        onChange={(e) => updateMember(idx, 'name', e.target.value)}
                        placeholder={`Member ${idx + 2} Name`}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                      />
                      <input
                        type="text"
                        required
                        value={m.student_id}
                        onChange={(e) => updateMember(idx, 'student_id', e.target.value)}
                        placeholder="Student ID"
                        className="w-40 shrink-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm uppercase focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                      />
                      {members.length > Math.max(1, Number(event.min_team_size || 3) - 1) && (
                        <button
                          type="button"
                          onClick={() => removeMemberRow(idx)}
                          className="p-2 text-rose-500 hover:text-rose-700 cursor-pointer"
                          title="Remove member"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                <button
                  type="submit"
                  disabled={actionLoading}
                  className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
                >
                  {actionLoading ? 'Registering Team...' : 'Register Team'}
                </button>
              </form>
            ) : (
              <form
                onSubmit={handleRegister}
                className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950"
              >
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Solo Registration
                </h2>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      value={soloName}
                      onChange={(e) => setSoloName(e.target.value)}
                      placeholder="Your Name"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Student ID
                    </label>
                    <input
                      type="text"
                      required
                      value={soloStudentId}
                      onChange={(e) => setSoloStudentId(e.target.value)}
                      placeholder="KTE23CS045"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm uppercase focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
                >
                  {actionLoading ? 'Registering...' : 'Register Now'}
                </button>
              </form>
            )}
          </div>
        )}

        {!user && !isEnded && !isRegClosed && (
          <p className="text-sm text-slate-600 dark:text-slate-400">
            <Link to="/login" className="font-medium text-indigo-600 hover:underline dark:text-indigo-400">
              Sign in as a participant
            </Link>{' '}
            to register for this event.
          </p>
        )}
          </div>
        </div>
      </div>

      {posterZoom && posterSrc && (
        <div
          onClick={() => setPosterZoom(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4"
        >
          <button
            type="button"
            onClick={() => setPosterZoom(false)}
            className="absolute top-4 right-4 rounded-full bg-white/10 p-2 text-white hover:bg-white/20 cursor-pointer"
          >
            <X className="h-6 w-6" />
          </button>
          <img
            src={posterSrc}
            alt={event.title}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] max-w-[90vw] rounded-xl object-contain shadow-2xl"
          />
        </div>
      )}
    </div>
  );
}
