const API_BASE = import.meta.env.VITE_API_URL || '';

async function request(path, options = {}) {
  const token = localStorage.getItem('token');
  const headers = { ...options.headers };

  if (options.body && !(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  const data = await res.json().catch(() => null);

  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data;
}

export function registerUser(payload) {
  return request('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function loginUser(payload) {
  return request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function getEvents(search = '') {
  const query = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
  return request(`/api/events${query}`);
}

export function getEventById(id) {
  return request(`/api/events/${id}`);
}

export function getMyEvents() {
  return request('/api/my/events');
}

export function createEvent(payload) {
  return request('/api/events', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateEvent(id, payload) {
  return request(`/api/events/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export function registerForEvent(id, payload = {}) {
  return request(`/api/events/${id}/register`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function cancelRegistration(id) {
  return request(`/api/events/${id}/register`, {
    method: 'DELETE',
  });
}

export function getMyRegistrations() {
  return request('/api/my/registrations');
}

export function getEventParticipants(id) {
  return request(`/api/events/${id}/participants`);
}

export function uploadEventBanner(file) {
  const formData = new FormData();
  formData.append('banner', file);
  return request('/api/events/banner', {
    method: 'POST',
    body: formData,
  });
}

export function getAssetUrl(path) {
  if (!path) return '';
  if (path.startsWith('http://') || path.startsWith('https://')) {
    return path;
  }
  return `${API_BASE}${path}`;
}

export function getRegisteredCount(event) {
  return Number(event?.registeredCount ?? event?.registered_count ?? 0);
}

export function formatEventDate(value) {
  if (!value) return 'TBD';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export function isEventEnded(event) {
  if (!event) return false;
  if (event.status === 'ended') return true;
  const now = new Date();
  if (event.end_date) {
    return new Date(event.end_date) < now;
  }
  if (!event.date) return false;
  const endOfDay = new Date(event.date);
  endOfDay.setHours(23, 59, 59, 999);
  return endOfDay < now;
}

export function isRegistrationClosed(event) {
  if (!event || isEventEnded(event)) return false;
  if (!event.registration_deadline) return false;
  return new Date(event.registration_deadline) < new Date();
}

export function openAttendanceSession(eventId) {
  return request(`/api/events/${eventId}/attendance`, {
    method: 'PUT',
  });
}

export function updateAttendanceStatus(eventId, isOpen) {
  return request(`/api/events/${eventId}/attendance`, {
    method: 'PATCH',
    body: JSON.stringify({ is_open: isOpen }),
  });
}

export function getEventAttendance(eventId) {
  return request(`/api/events/${eventId}/attendance`);
}

export async function downloadAttendanceCsv(eventId) {
  const token = localStorage.getItem('token');
  const res = await fetch(`${API_BASE}/api/events/${eventId}/attendance.csv`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw new Error(data?.error || `Failed to download CSV (${res.status})`);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `attendance-event-${eventId}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

export function getAttendanceByToken(token) {
  return request(`/api/attend/${encodeURIComponent(token)}`);
}

export function markAttendanceByToken(token) {
  return request(`/api/attend/${encodeURIComponent(token)}`, {
    method: 'POST',
  });
}

export function issueEventCertificates(eventId) {
  return request(`/api/events/${eventId}/certificates`, {
    method: 'POST',
  });
}

export function getMyCertificates() {
  return request('/api/my/certificates');
}
