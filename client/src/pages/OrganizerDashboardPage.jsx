import { useEffect, useState } from 'react';
import { Award, Calendar, Download, ImagePlus, MapPin, Plus, QrCode, Users, X } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import {
  createEvent,
  downloadAttendanceCsv,
  formatEventDate,
  getAssetUrl,
  getEventAttendance,
  getEventParticipants,
  getMyEvents,
  getRegisteredCount,
  isEventEnded,
  issueEventCertificates,
  openAttendanceSession,
  updateAttendanceStatus,
  updateEvent,
  uploadEventBanner,
} from '../api';

const EMPTY_FORM = {
  title: '',
  description: '',
  venue: '',
  date: '',
  end_date: '',
  registration_deadline: '',
  capacity: 50,
  status: 'published',
  event_type: 'solo',
  min_team_size: 3,
  max_team_size: 6,
  banner_url: '',
  category: 'General',
  rules: '',
  prizes: '',
  contact_info: '',
};

function toDateTimeLocal(value) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function OrganizerDashboardPage() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [certMessage, setCertMessage] = useState('');

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);

  const [participantsModal, setParticipantsModal] = useState(null);
  const [participantsLoading, setParticipantsLoading] = useState(false);

  const [attendanceModal, setAttendanceModal] = useState(null);
  const [attendanceList, setAttendanceList] = useState([]);
  const [attendanceLoading, setAttendanceLoading] = useState(false);
  const [publicUrl, setPublicUrl] = useState(
    () => localStorage.getItem('publicBaseUrl') || import.meta.env.VITE_PUBLIC_URL || ''
  );

  function handlePublicUrlChange(val) {
    setPublicUrl(val);
    if (val.trim()) {
      localStorage.setItem('publicBaseUrl', val.trim());
    } else {
      localStorage.removeItem('publicBaseUrl');
    }
  }

  async function loadMyEvents() {
    setLoading(true);
    setError('');
    try {
      const data = await getMyEvents();
      setEvents(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadMyEvents();
  }, []);

  useEffect(() => {
    if (!attendanceModal?.event?.id) return undefined;
    const eventId = attendanceModal.event.id;
    const interval = setInterval(async () => {
      try {
        const list = await getEventAttendance(eventId);
        setAttendanceList(Array.isArray(list) ? list : []);
      } catch {
        // Ignore silent background polling errors
      }
    }, 5000);
    return () => clearInterval(interval);
  }, [attendanceModal?.event?.id]);

  async function handleOpenAttendanceModal(event) {
    setAttendanceModal({ event, session: null });
    setAttendanceList([]);
    setAttendanceLoading(true);
    setError('');
    try {
      const [session, list] = await Promise.all([
        openAttendanceSession(event.id),
        getEventAttendance(event.id),
      ]);
      setAttendanceModal({ event, session });
      setAttendanceList(Array.isArray(list) ? list : []);
    } catch (err) {
      setError(err.message);
      setAttendanceModal(null);
    } finally {
      setAttendanceLoading(false);
    }
  }

  async function handleToggleAttendanceSession(isOpen) {
    if (!attendanceModal?.event?.id) return;
    setError('');
    try {
      const updated = attendanceModal.session
        ? await updateAttendanceStatus(attendanceModal.event.id, isOpen)
        : await openAttendanceSession(attendanceModal.event.id);
      setAttendanceModal((prev) => (prev ? { ...prev, session: updated } : null));
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDownloadCsv() {
    if (!attendanceModal?.event?.id) return;
    setError('');
    try {
      await downloadAttendanceCsv(attendanceModal.event.id);
    } catch (err) {
      setError(err.message);
    }
  }

  function defaultFutureDates() {
    const start = new Date();
    start.setDate(start.getDate() + 1);
    start.setHours(10, 0, 0, 0);

    const end = new Date(start);
    end.setHours(17, 0, 0, 0);

    const deadline = new Date(start);
    deadline.setHours(9, 0, 0, 0);

    return {
      date: toDateTimeLocal(start),
      end_date: toDateTimeLocal(end),
      registration_deadline: toDateTimeLocal(deadline),
    };
  }

  function openCreateForm() {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, ...defaultFutureDates() });
    setShowForm(true);
  }

  function openEditForm(event) {
    setEditingId(event.id);
    setForm({
      title: event.title || '',
      description: event.description || '',
      venue: event.venue || '',
      date: toDateTimeLocal(event.date),
      end_date: toDateTimeLocal(event.end_date),
      registration_deadline: toDateTimeLocal(event.registration_deadline),
      capacity: Number(event.capacity || 50),
      status: event.status || 'draft',
      event_type: event.event_type || 'solo',
      min_team_size: Number(event.min_team_size || 3),
      max_team_size: Number(event.max_team_size || 6),
      banner_url: event.banner_url || '',
      category: event.category || 'General',
      rules: event.rules || '',
      prizes: event.prizes || '',
      contact_info: event.contact_info || '',
    });
    setShowForm(true);
  }

  async function handleBannerUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingBanner(true);
    setError('');
    try {
      const data = await uploadEventBanner(file);
      setForm((prev) => ({ ...prev, banner_url: data.banner_url }));
    } catch (err) {
      setError(err.message);
    } finally {
      setUploadingBanner(false);
      e.target.value = '';
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    const title = form.title.trim();
    const venue = form.venue.trim();
    const capacity = Number(form.capacity);

    if (!title || !venue) {
      setError('Title and venue are required.');
      return;
    }
    if (!Number.isInteger(capacity) || capacity < 1) {
      setError('Capacity must be a whole number of at least 1.');
      return;
    }

    const isTeam = form.event_type === 'team';
    const minTeamSize = isTeam ? Number(form.min_team_size) : 1;
    const maxTeamSize = isTeam ? Number(form.max_team_size) : 1;

    if (isTeam) {
      if (!Number.isInteger(minTeamSize) || minTeamSize < 2) {
        setError('Minimum team size must be at least 2.');
        return;
      }
      if (!Number.isInteger(maxTeamSize) || maxTeamSize < minTeamSize) {
        setError('Maximum team size must be greater than or equal to minimum team size.');
        return;
      }
    }

    setSaving(true);
    try {
      if (form.end_date && new Date(form.end_date) < new Date(form.date)) {
        setError('Event end time must be after start time.');
        return;
      }

      const payload = {
        ...form,
        title,
        description: form.description.trim(),
        venue,
        capacity,
        event_type: form.event_type,
        min_team_size: minTeamSize,
        max_team_size: maxTeamSize,
        banner_url: form.banner_url,
        category: form.category.trim() || 'General',
        rules: form.rules.trim(),
        prizes: form.prizes.trim(),
        contact_info: form.contact_info.trim(),
        date: new Date(form.date).toISOString(),
        end_date: form.end_date ? new Date(form.end_date).toISOString() : null,
        registration_deadline: form.registration_deadline
          ? new Date(form.registration_deadline).toISOString()
          : null,
      };
      if (editingId) {
        await updateEvent(editingId, payload);
      } else {
        await createEvent(payload);
      }
      setShowForm(false);
      await loadMyEvents();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handlePublish(event) {
    setError('');
    try {
      await updateEvent(event.id, { status: 'published' });
      await loadMyEvents();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleEndEvent(event) {
    setError('');
    setCertMessage('');
    try {
      await updateEvent(event.id, { status: 'ended' });
      await loadMyEvents();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleIssueCertificates(event) {
    setError('');
    setCertMessage('');
    try {
      const res = await issueEventCertificates(event.id);
      if (res.issuedCount > 0) {
        setCertMessage(
          `Issued ${res.issuedCount} certificate${res.issuedCount === 1 ? '' : 's'} for "${event.title}" (${res.totalCertified} total).`
        );
      } else {
        setCertMessage(
          `All present attendees for "${event.title}" already have certificates (${res.totalCertified} total).`
        );
      }
      if (attendanceModal?.event?.id === event.id) {
        const list = await getEventAttendance(event.id);
        setAttendanceList(Array.isArray(list) ? list : []);
      }
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleViewParticipants(event) {
    setParticipantsModal({ event, list: [] });
    setParticipantsLoading(true);
    setError('');
    try {
      const list = await getEventParticipants(event.id);
      setParticipantsModal({ event, list: Array.isArray(list) ? list : [] });
    } catch (err) {
      setError(err.message);
      setParticipantsModal(null);
    } finally {
      setParticipantsLoading(false);
    }
  }

  return (
    <div>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Organizer Dashboard</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">Create, edit, publish, and track your events.</p>
        </div>

        <button
          onClick={openCreateForm}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>New Event</span>
        </button>
      </div>

      {error && (
        <div className="mb-4 rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:bg-rose-950 dark:text-rose-300">
          {error}
        </div>
      )}
      {certMessage && (
        <div className="mb-4 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
          {certMessage}
        </div>
      )}

      {showForm && (
        <div className="mb-6 rounded-xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              {editingId ? 'Edit Event' : 'Create New Event'}
            </h2>
            <button
              onClick={() => setShowForm(false)}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Title</label>
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Hackathon Kickoff"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder-slate-500"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Description</label>
              <textarea
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="What is this event about?"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder-slate-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Venue</label>
              <input
                type="text"
                required
                value={form.venue}
                onChange={(e) => setForm({ ...form, venue: e.target.value })}
                placeholder="Main Auditorium"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder-slate-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Event Starts</label>
              <input
                type="datetime-local"
                required
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
                Event Ends (optional)
              </label>
              <input
                type="datetime-local"
                value={form.end_date}
                onChange={(e) => setForm({ ...form, end_date: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
                Registration Deadline (optional)
              </label>
              <input
                type="datetime-local"
                value={form.registration_deadline}
                onChange={(e) => setForm({ ...form, registration_deadline: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
                {form.event_type === 'team' ? 'Capacity (max teams)' : 'Capacity'}
              </label>
              <input
                type="number"
                min={1}
                required
                value={form.capacity}
                onChange={(e) => setForm({ ...form, capacity: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option value="draft">Draft</option>
                <option value="published">Published</option>
                <option value="ended">Ended</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Event Type</label>
              <select
                value={form.event_type}
                onChange={(e) =>
                  setForm({
                    ...form,
                    event_type: e.target.value,
                    min_team_size: e.target.value === 'team' ? Number(form.min_team_size || 3) : 1,
                    max_team_size: e.target.value === 'team' ? Number(form.max_team_size || 6) : 1,
                  })
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option value="solo">Solo Event</option>
                <option value="team">Team Event</option>
              </select>
            </div>

            {form.event_type === 'team' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
                    Min Team Size
                  </label>
                  <input
                    type="number"
                    min={2}
                    required
                    value={form.min_team_size}
                    onChange={(e) => setForm({ ...form, min_team_size: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
                    Max Team Size
                  </label>
                  <input
                    type="number"
                    min={2}
                    required
                    value={form.max_team_size}
                    onChange={(e) => setForm({ ...form, max_team_size: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
              </div>
            )}

            <div className="sm:col-span-2">
              <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
                Event Poster
              </label>
              <div className="flex flex-col gap-3 rounded-lg border border-dashed border-slate-300 p-3 dark:border-slate-700">
                {form.banner_url && (
                  <div className="relative flex justify-center rounded-lg bg-slate-100 p-2 dark:bg-slate-950">
                    <img
                      src={getAssetUrl(form.banner_url)}
                      alt="Poster preview"
                      className="max-h-64 rounded-lg object-contain"
                    />
                    <button
                      type="button"
                      onClick={() => setForm({ ...form, banner_url: '' })}
                      className="absolute top-2 right-2 rounded-full bg-slate-900/70 px-2.5 py-1 text-xs font-medium text-white hover:bg-slate-900 cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                )}
                <label className="inline-flex w-fit cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800">
                  <ImagePlus className="h-4 w-4 text-indigo-500" />
                  <span>{uploadingBanner ? 'Uploading...' : form.banner_url ? 'Change Poster Image' : 'Upload Poster Image'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    disabled={uploadingBanner}
                    onChange={handleBannerUpload}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Category</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option value="General">General</option>
                <option value="Hackathon">Hackathon</option>
                <option value="Workshop">Workshop</option>
                <option value="CTF">CTF</option>
                <option value="Tech Talk">Tech Talk</option>
                <option value="Cultural">Cultural</option>
                <option value="Ceremony">Ceremony</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
                Contact Info (optional)
              </label>
              <input
                type="text"
                value={form.contact_info}
                onChange={(e) => setForm({ ...form, contact_info: e.target.value })}
                placeholder="organizer@example.com | +91 98765 43210"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder-slate-500"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
                Prizes / Perks (optional)
              </label>
              <input
                type="text"
                value={form.prizes}
                onChange={(e) => setForm({ ...form, prizes: e.target.value })}
                placeholder="1st Place: ₹15,000 • Certificates for all participants"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder-slate-500"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
                Rules &amp; Guidelines (optional)
              </label>
              <textarea
                rows={3}
                value={form.rules}
                onChange={(e) => setForm({ ...form, rules: e.target.value })}
                placeholder="1. Bring your college ID card.&#10;2. Follow the code of conduct."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder-slate-500"
              />
            </div>

            <div className="flex justify-end gap-2 sm:col-span-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
              >
                {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Create Event'}
              </button>
            </div>
          </form>
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">Loading your events...</div>
      ) : events.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white py-12 text-center dark:border-slate-700 dark:bg-slate-900">
          <p className="text-sm text-slate-600 dark:text-slate-400">You haven&apos;t created any events yet.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {events.map((event) => {
            const registered = getRegisteredCount(event);
            const hasStarted = new Date(event.date) <= new Date();
            return (
              <div
                key={event.id}
                className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">{event.title}</h3>
                    <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                      {event.event_type === 'team'
                        ? `Team (${event.min_team_size}-${event.max_team_size})`
                        : 'Solo'}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${
                        event.status === 'published'
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                          : event.status === 'ended'
                            ? 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                            : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                      }`}
                    >
                      {event.status}
                    </span>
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
                    <span className="flex items-center gap-1">
                      <Users className="h-3.5 w-3.5 text-indigo-500" />
                      {registered} / {event.capacity} registered
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {event.status === 'draft' && (
                    <button
                      onClick={() => handlePublish(event)}
                      className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                    >
                      Publish
                    </button>
                  )}
                  {event.status === 'published' && (
                    <button
                      onClick={() => handleEndEvent(event)}
                      className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-300 dark:hover:bg-rose-900 cursor-pointer"
                    >
                      End Event
                    </button>
                  )}
                  <button
                    onClick={() => openEditForm(event)}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => handleViewParticipants(event)}
                    className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950 dark:text-indigo-300 dark:hover:bg-indigo-900 cursor-pointer"
                  >
                    Participants
                  </button>
                  <button
                    onClick={() => handleOpenAttendanceModal(event)}
                    disabled={!hasStarted}
                    title={hasStarted ? 'Open QR Attendance' : `Available at ${formatEventDate(event.date)}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 dark:hover:bg-emerald-900 cursor-pointer"
                  >
                    <QrCode className="h-3.5 w-3.5" />
                    <span>{hasStarted ? 'Attendance' : 'QR Locked'}</span>
                  </button>
                  {isEventEnded(event) && (
                    <button
                      onClick={() => handleIssueCertificates(event)}
                      title="Issue certificates to all present attendees"
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-300 dark:hover:bg-amber-900 cursor-pointer"
                    >
                      <Award className="h-3.5 w-3.5" />
                      <span>Issue Certificates</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {participantsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-lg dark:border dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Registered Participants</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">{participantsModal.event.title}</p>
              </div>
              <button
                onClick={() => setParticipantsModal(null)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {participantsLoading ? (
              <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">Loading participants...</p>
            ) : participantsModal.list.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">
                No participants registered yet.
              </p>
            ) : (
              <div className="max-h-80 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
                {participantsModal.list.map((p, idx) => (
                  <div key={`${p.email}-${idx}`} className="py-3 text-sm">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        {p.team_name ? (
                          <p className="font-semibold text-indigo-600 dark:text-indigo-400">
                            Team: {p.team_name}
                          </p>
                        ) : null}
                        <p className="font-medium text-slate-900 dark:text-slate-100">
                          {p.name}
                          {p.student_id ? (
                            <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-xs font-mono text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                              {p.student_id}
                            </span>
                          ) : null}
                          {p.team_name ? (
                            <span className="ml-1.5 text-xs font-normal text-slate-500 dark:text-slate-400">
                              (Leader)
                            </span>
                          ) : null}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">{p.email}</p>
                      </div>
                      <span className="shrink-0 text-xs text-slate-400 dark:text-slate-500">
                        {formatEventDate(p.created_at)}
                      </span>
                    </div>

                    {Array.isArray(p.members) && p.members.length > 1 && (
                      <div className="mt-2 rounded-lg bg-slate-50 p-2.5 text-xs dark:bg-slate-950">
                        <p className="mb-1 font-medium text-slate-600 dark:text-slate-400">Team Members:</p>
                        <ul className="space-y-1">
                          {p.members
                            .filter((m) => !m.is_leader)
                            .map((m, mIdx) => (
                              <li
                                key={`${m.student_id}-${mIdx}`}
                                className="flex items-center justify-between text-slate-700 dark:text-slate-300"
                              >
                                <span>{m.name}</span>
                                <span className="font-mono text-slate-500 dark:text-slate-400">
                                  {m.student_id}
                                </span>
                              </li>
                            ))}
                        </ul>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {attendanceModal && (() => {
        const presentCount = attendanceList.filter((p) => p.present).length;
        const absentCount = attendanceList.length - presentCount;
        const publicBase = (publicUrl.trim() || window.location.origin).replace(/\/+$/, '');
        const attendUrl = attendanceModal.session?.token
          ? `${publicBase}/attend/${attendanceModal.session.token}`
          : '';

        const isTeam = attendanceModal.event.event_type === 'team' || attendanceModal.event.is_group;
        const grouped = isTeam
          ? attendanceList.reduce((acc, item) => {
              const key = item.team_name || 'No Team';
              if (!acc[key]) acc[key] = [];
              acc[key].push(item);
              return acc;
            }, {})
          : null;

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
            <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white p-6 shadow-lg dark:border dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                    QR Attendance
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {attendanceModal.event.title}
                  </p>
                </div>
                <button
                  onClick={() => setAttendanceModal(null)}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {attendanceLoading ? (
                <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                  Loading attendance...
                </p>
              ) : (
                <div className="space-y-5">
                  <div className="flex flex-col items-center gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:flex-row dark:border-slate-800 dark:bg-slate-950">
                    {attendUrl && (
                      <div className="rounded-lg bg-white p-3 shadow-xs">
                        <QRCodeSVG value={attendUrl} size={140} />
                      </div>
                    )}
                    <div className="flex-1 space-y-3 text-center sm:text-left">
                      <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            attendanceModal.session?.is_open
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                              : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                          }`}
                        >
                          {attendanceModal.session?.is_open ? 'Attendance Open' : 'Attendance Closed'}
                        </span>
                        <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                          Present: {presentCount}
                        </span>
                        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                          Absent: {absentCount}
                        </span>
                      </div>

                      {attendUrl && (
                        <div className="space-y-2">
                          <div>
                            <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                              Public / Cloudflare Tunnel URL (so everyone on mobile can scan)
                            </label>
                            <input
                              type="url"
                              value={publicUrl}
                              onChange={(e) => handlePublicUrlChange(e.target.value)}
                              placeholder={window.location.origin}
                              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                            />
                          </div>
                          <p className="break-all text-xs text-slate-600 dark:text-slate-400">
                            Link:{' '}
                            <a
                              href={attendUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="text-indigo-600 hover:underline dark:text-indigo-400"
                            >
                              {attendUrl}
                            </a>
                          </p>
                        </div>
                      )}

                      <div className="flex flex-wrap justify-center gap-2 sm:justify-start">
                        <button
                          type="button"
                          onClick={() => handleToggleAttendanceSession(true)}
                          disabled={attendanceModal.session?.is_open}
                          className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                        >
                          Open attendance
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleAttendanceSession(false)}
                          disabled={!attendanceModal.session?.is_open}
                          className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-300 cursor-pointer"
                        >
                          Close
                        </button>
                        <button
                          type="button"
                          onClick={handleDownloadCsv}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>CSV</span>
                        </button>
                        {isEventEnded(attendanceModal.event) && (
                          <button
                            type="button"
                            onClick={() => handleIssueCertificates(attendanceModal.event)}
                            className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-600 cursor-pointer"
                          >
                            <Award className="h-3.5 w-3.5" />
                            <span>Issue Certificates</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {attendanceList.length === 0 ? (
                    <p className="py-4 text-center text-sm text-slate-500 dark:text-slate-400">
                      No participants registered yet.
                    </p>
                  ) : grouped ? (
                    <div className="space-y-4">
                      {Object.entries(grouped).map(([team, members]) => (
                        <div
                          key={team}
                          className="rounded-lg border border-slate-200 p-3 dark:border-slate-800"
                        >
                          <h3 className="mb-2 text-xs font-bold tracking-wide text-indigo-600 uppercase dark:text-indigo-400">
                            Team: {team} ({members.filter((m) => m.present).length}/{members.length})
                          </h3>
                          <div className="divide-y divide-slate-100 dark:divide-slate-800">
                            {members.map((m, i) => (
                              <div key={`${m.email}-${i}`} className="flex items-center justify-between py-2 text-sm">
                                <div>
                                  <p className="font-medium text-slate-900 dark:text-slate-100">{m.name}</p>
                                  <p className="text-xs text-slate-500 dark:text-slate-400">
                                    {[m.email, m.ktu_id].filter(Boolean).join(' • ')}
                                  </p>
                                </div>
                                <div className="flex items-center gap-1.5">
                                  {m.certified && (
                                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                                      <Award className="h-3 w-3" />
                                      Certified
                                    </span>
                                  )}
                                  <span
                                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                      m.present
                                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                        : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                                    }`}
                                  >
                                    {m.present ? 'Present' : 'Absent'}
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                      {attendanceList.map((m, i) => (
                        <div key={`${m.email}-${i}`} className="flex items-center justify-between py-2.5 text-sm">
                          <div>
                            <p className="font-medium text-slate-900 dark:text-slate-100">{m.name}</p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              {[m.email, m.ktu_id].filter(Boolean).join(' • ')}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5">
                            {m.certified && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                                <Award className="h-3 w-3" />
                                Certified
                              </span>
                            )}
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                m.present
                                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                  : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                              }`}
                            >
                              {m.present ? 'Present' : 'Absent'}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        );
      })()}
    </div>
  );
}
