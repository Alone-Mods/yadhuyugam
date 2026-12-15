const { HttpError } = require('../middleware/errorHandler');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const VALID_ROLES = ['organizer', 'participant'];
const VALID_STATUSES = ['draft', 'published', 'ended'];
const VALID_EVENT_TYPES = ['solo', 'team'];

function requireNonEmptyString(value, fieldName) {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new HttpError(400, `${fieldName} is required`);
  }
  return value.trim();
}

function validateEmail(value) {
  const email = requireNonEmptyString(value, 'email').toLowerCase();
  if (!EMAIL_REGEX.test(email)) {
    throw new HttpError(400, 'Invalid email format');
  }
  return email;
}

function validatePassword(value) {
  if (typeof value !== 'string' || value.length < 6) {
    throw new HttpError(400, 'password must be at least 6 characters');
  }
  return value;
}

function validateRole(value) {
  if (!VALID_ROLES.includes(value)) {
    throw new HttpError(400, 'role must be organizer or participant');
  }
  return value;
}

function parsePositiveInt(value, fieldName = 'id') {
  const num = Number(value);
  if (!Number.isInteger(num) || num <= 0) {
    throw new HttpError(400, `Invalid ${fieldName}`);
  }
  return num;
}

function validateDate(value) {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new HttpError(400, 'date is required');
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw new HttpError(400, 'Invalid date format');
  }
  return parsed.toISOString();
}

function validateStatus(value) {
  if (!VALID_STATUSES.includes(value)) {
    throw new HttpError(400, 'status must be draft, published, or ended');
  }
  return value;
}

function validateOptionalDate(value, fieldName = 'date') {
  if (value === undefined || value === null || value === '') {
    return null;
  }
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new HttpError(400, `Invalid ${fieldName} format`);
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw new HttpError(400, `Invalid ${fieldName} format`);
  }
  return parsed.toISOString();
}

function validateEventType(value) {
  if (!VALID_EVENT_TYPES.includes(value)) {
    throw new HttpError(400, 'event_type must be solo or team');
  }
  return value;
}

function normalizeStudentId(value, fieldName = 'student_id') {
  return requireNonEmptyString(value, fieldName).toUpperCase();
}

function validateBannerUrl(value) {
  if (value === undefined || value === null || value === '') {
    return '';
  }
  if (typeof value !== 'string') {
    throw new HttpError(400, 'banner_url must be a string');
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return '';
  }
  if (
    trimmed.startsWith('/api/events/posters/') ||
    trimmed.startsWith('/uploads/') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://')
  ) {
    return trimmed;
  }
  throw new HttpError(400, 'banner_url must be an uploaded image path or http(s) URL');
}

module.exports = {
  requireNonEmptyString,
  validateEmail,
  validatePassword,
  validateRole,
  parsePositiveInt,
  validateDate,
  validateOptionalDate,
  validateStatus,
  validateEventType,
  normalizeStudentId,
  validateBannerUrl,
};
