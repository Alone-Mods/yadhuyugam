const crypto = require('crypto');
const express = require('express');
const multer = require('multer');
const db = require('../db');
const { HttpError } = require('../middleware/errorHandler');
const {
  authenticate,
  optionalAuthenticate,
  requireRole,
} = require('../middleware/auth');
const {
  requireNonEmptyString,
  parsePositiveInt,
  validateDate,
  validateOptionalDate,
  validateStatus,
  validateEventType,
  normalizeStudentId,
  validateBannerUrl,
} = require('../utils/validate');

const router = express.Router();

const ALLOWED_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

const bannerUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_MIMES.has(file.mimetype)) {
      return cb(new HttpError(400, 'Only JPG, PNG, WEBP, or GIF images are allowed'));
    }
    return cb(null, true);
  },
});

function resolveTeamSettings(eventType, rawMin, rawMax) {
  if (eventType === 'solo') {
    return { minTeamSize: 1, maxTeamSize: 1 };
  }

  const minTeamSize = rawMin !== undefined ? parsePositiveInt(rawMin, 'min_team_size') : 3;
  const maxTeamSize = rawMax !== undefined ? parsePositiveInt(rawMax, 'max_team_size') : 6;

  if (minTeamSize < 2) {
    throw new HttpError(400, 'min_team_size must be at least 2 for team events');
  }
  if (maxTeamSize < minTeamSize) {
    throw new HttpError(400, 'max_team_size must be greater than or equal to min_team_size');
  }

  return { minTeamSize, maxTeamSize };
}

function buildRegistrationRoster(event, body, user) {
  if (event.event_type === 'solo') {
    const name =
      typeof body?.name === 'string' && body.name.trim().length > 0
        ? body.name.trim()
        : user.name;
    const studentId = normalizeStudentId(body?.student_id, 'student_id');

    return {
      teamName: null,
      participantName: name,
      studentId,
      roster: [{ name, student_id: studentId, is_leader: true }],
    };
  }

  const teamName = requireNonEmptyString(body?.team_name, 'team_name');
  const leaderName = requireNonEmptyString(body?.leader_name, 'leader_name');
  const leaderStudentId = normalizeStudentId(body?.leader_student_id, 'leader_student_id');

  const rawMembers = Array.isArray(body?.members) ? body.members : [];
  const members = rawMembers.map((m, index) => ({
    name: requireNonEmptyString(m?.name, `member ${index + 1} name`),
    student_id: normalizeStudentId(m?.student_id, `member ${index + 1} student_id`),
    is_leader: false,
  }));

  const roster = [
    { name: leaderName, student_id: leaderStudentId, is_leader: true },
    ...members,
  ];

  const totalSize = roster.length;
  if (totalSize < event.min_team_size || totalSize > event.max_team_size) {
    throw new HttpError(
      400,
      `Team size must be between ${event.min_team_size} and ${event.max_team_size} members (including leader)`
    );
  }

  const seenIds = new Set();
  for (const person of roster) {
    if (seenIds.has(person.student_id)) {
      throw new HttpError(400, `Duplicate student ID in team: ${person.student_id}`);
    }
    seenIds.add(person.student_id);
  }

  return {
    teamName,
    participantName: leaderName,
    studentId: leaderStudentId,
    roster,
  };
}

// GET /api/events?search= -> published & ended events, each with registeredCount
router.get('/', async (req, res, next) => {
  try {
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const params = [];
    let whereClause = "WHERE e.status IN ('published', 'ended')";

    if (search.length > 0) {
      params.push(`%${search}%`);
      whereClause += ` AND (e.title ILIKE $1 OR e.description ILIKE $1 OR e.venue ILIKE $1)`;
    }

    const result = await db.query(
      `SELECT
         e.id,
         e.organizer_id,
         e.title,
         e.description,
         e.venue,
         e.date,
         e.end_date,
         e.registration_deadline,
         e.capacity,
         e.status,
         e.event_type,
         e.min_team_size,
         e.max_team_size,
         e.banner_url,
         e.category,
         e.rules,
         e.prizes,
         e.contact_info,
         COUNT(r.id)::int AS "registeredCount"
       FROM events e
       LEFT JOIN registrations r ON r.event_id = e.id
       ${whereClause}
       GROUP BY e.id
       ORDER BY e.date ASC, e.id ASC`,
      params
    );

    res.json(result.rows);
  } catch (err) {
    next(err);
  }
});

// POST /api/events/banner (organizer) -> store poster image in Postgres
router.post(
  '/banner',
  authenticate,
  requireRole('organizer'),
  bannerUpload.single('banner'),
  async (req, res, next) => {
    try {
      if (!req.file) {
        throw new HttpError(400, 'Banner image file is required');
      }
      const result = await db.query(
        `INSERT INTO posters (mime_type, data)
         VALUES ($1, $2)
         RETURNING id`,
        [req.file.mimetype, req.file.buffer]
      );
      return res.status(201).json({ banner_url: `/api/events/posters/${result.rows[0].id}` });
    } catch (err) {
      return next(err);
    }
  }
);

// GET /api/events/posters/:posterId -> serve poster image from Postgres
router.get('/posters/:posterId', async (req, res, next) => {
  try {
    const posterId = parsePositiveInt(req.params.posterId, 'poster id');
    const result = await db.query(
      'SELECT mime_type, data FROM posters WHERE id = $1',
      [posterId]
    );
    const poster = result.rows[0];
    if (!poster) {
      throw new HttpError(404, 'Poster not found');
    }
    res.set('Content-Type', poster.mime_type);
    res.set('Cache-Control', 'public, max-age=86400');
    return res.send(poster.data);
  } catch (err) {
    return next(err);
  }
});

// GET /api/events/:id -> event with registeredCount
router.get('/:id', optionalAuthenticate, async (req, res, next) => {
  try {
    const eventId = parsePositiveInt(req.params.id, 'event id');

    const result = await db.query(
      `SELECT
         e.id,
         e.organizer_id,
         e.title,
         e.description,
         e.venue,
         e.date,
         e.end_date,
         e.registration_deadline,
         e.capacity,
         e.status,
         e.event_type,
         e.min_team_size,
         e.max_team_size,
         e.banner_url,
         e.category,
         e.rules,
         e.prizes,
         e.contact_info,
         COUNT(r.id)::int AS "registeredCount"
       FROM events e
       LEFT JOIN registrations r ON r.event_id = e.id
       WHERE e.id = $1
       GROUP BY e.id`,
      [eventId]
    );

    const event = result.rows[0];
    if (!event) {
      throw new HttpError(404, 'Event not found');
    }

    const isOwner = req.user && req.user.id === event.organizer_id;
    if (event.status === 'draft' && !isOwner) {
      throw new HttpError(404, 'Event not found');
    }

    res.json(event);
  } catch (err) {
    next(err);
  }
});

// POST /api/events (organizer)
router.post('/', authenticate, requireRole('organizer'), async (req, res, next) => {
  try {
    const title = requireNonEmptyString(req.body?.title, 'title');
    const description =
      typeof req.body?.description === 'string' ? req.body.description.trim() : '';
    const venue = requireNonEmptyString(req.body?.venue, 'venue');
    const date = validateDate(req.body?.date);
    const endDate = validateOptionalDate(req.body?.end_date, 'end_date');
    const registrationDeadline = validateOptionalDate(
      req.body?.registration_deadline,
      'registration_deadline'
    );
    if (endDate && new Date(endDate) < new Date(date)) {
      throw new HttpError(400, 'Event end time must be after start time');
    }
    const capacity = parsePositiveInt(req.body?.capacity, 'capacity');
    const status =
      req.body?.status !== undefined ? validateStatus(req.body.status) : 'draft';
    const eventType =
      req.body?.event_type !== undefined
        ? validateEventType(req.body.event_type)
        : 'solo';
    const { minTeamSize, maxTeamSize } = resolveTeamSettings(
      eventType,
      req.body?.min_team_size,
      req.body?.max_team_size
    );
    const bannerUrl = validateBannerUrl(req.body?.banner_url);
    const category =
      typeof req.body?.category === 'string' && req.body.category.trim().length > 0
        ? req.body.category.trim()
        : 'General';
    const rules = typeof req.body?.rules === 'string' ? req.body.rules.trim() : '';
    const prizes = typeof req.body?.prizes === 'string' ? req.body.prizes.trim() : '';
    const contactInfo =
      typeof req.body?.contact_info === 'string' ? req.body.contact_info.trim() : '';

    const result = await db.query(
      `INSERT INTO events (
         organizer_id, title, description, venue, date, end_date, registration_deadline,
         capacity, status, event_type, min_team_size, max_team_size,
         banner_url, category, rules, prizes, contact_info
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)
       RETURNING id, organizer_id, title, description, venue, date, end_date, registration_deadline,
                 capacity, status, event_type, min_team_size, max_team_size,
                 banner_url, category, rules, prizes, contact_info`,
      [
        req.user.id,
        title,
        description,
        venue,
        date,
        endDate,
        registrationDeadline,
        capacity,
        status,
        eventType,
        minTeamSize,
        maxTeamSize,
        bannerUrl,
        category,
        rules,
        prizes,
        contactInfo,
      ]
    );

    res.status(201).json({
      ...result.rows[0],
      registeredCount: 0,
    });
  } catch (err) {
    next(err);
  }
});

// PUT /api/events/:id (owner only; also used to publish)
router.put('/:id', authenticate, requireRole('organizer'), async (req, res, next) => {
  try {
    const eventId = parsePositiveInt(req.params.id, 'event id');

    const existingResult = await db.query(
      `SELECT
         e.*,
         COUNT(r.id)::int AS "registeredCount"
       FROM events e
       LEFT JOIN registrations r ON r.event_id = e.id
       WHERE e.id = $1
       GROUP BY e.id`,
      [eventId]
    );

    const existing = existingResult.rows[0];
    if (!existing) {
      throw new HttpError(404, 'Event not found');
    }

    if (existing.organizer_id !== req.user.id) {
      throw new HttpError(403, 'Only the event owner can update this event');
    }

    const title =
      req.body?.title !== undefined
        ? requireNonEmptyString(req.body.title, 'title')
        : existing.title;
    const description =
      req.body?.description !== undefined
        ? typeof req.body.description === 'string'
          ? req.body.description.trim()
          : ''
        : existing.description;
    const venue =
      req.body?.venue !== undefined
        ? requireNonEmptyString(req.body.venue, 'venue')
        : existing.venue;
    const date =
      req.body?.date !== undefined ? validateDate(req.body.date) : existing.date;
    const endDate =
      req.body?.end_date !== undefined
        ? validateOptionalDate(req.body.end_date, 'end_date')
        : existing.end_date;
    const registrationDeadline =
      req.body?.registration_deadline !== undefined
        ? validateOptionalDate(req.body.registration_deadline, 'registration_deadline')
        : existing.registration_deadline;
    if (endDate && new Date(endDate) < new Date(date)) {
      throw new HttpError(400, 'Event end time must be after start time');
    }
    const capacity =
      req.body?.capacity !== undefined
        ? parsePositiveInt(req.body.capacity, 'capacity')
        : existing.capacity;
    const status =
      req.body?.status !== undefined
        ? validateStatus(req.body.status)
        : existing.status;
    const eventType =
      req.body?.event_type !== undefined
        ? validateEventType(req.body.event_type)
        : existing.event_type;
    const { minTeamSize, maxTeamSize } = resolveTeamSettings(
      eventType,
      req.body?.min_team_size !== undefined ? req.body.min_team_size : existing.min_team_size,
      req.body?.max_team_size !== undefined ? req.body.max_team_size : existing.max_team_size
    );
    const bannerUrl =
      req.body?.banner_url !== undefined
        ? validateBannerUrl(req.body.banner_url)
        : existing.banner_url;
    const category =
      req.body?.category !== undefined
        ? typeof req.body.category === 'string' && req.body.category.trim().length > 0
          ? req.body.category.trim()
          : 'General'
        : existing.category;
    const rules =
      req.body?.rules !== undefined
        ? typeof req.body.rules === 'string'
          ? req.body.rules.trim()
          : ''
        : existing.rules;
    const prizes =
      req.body?.prizes !== undefined
        ? typeof req.body.prizes === 'string'
          ? req.body.prizes.trim()
          : ''
        : existing.prizes;
    const contactInfo =
      req.body?.contact_info !== undefined
        ? typeof req.body.contact_info === 'string'
          ? req.body.contact_info.trim()
          : ''
        : existing.contact_info;

    if (capacity < existing.registeredCount) {
      throw new HttpError(
        400,
        `Capacity cannot be less than current registrations (${existing.registeredCount})`
      );
    }

    const updatedResult = await db.query(
      `UPDATE events
       SET title = $1, description = $2, venue = $3, date = $4, end_date = $5,
           registration_deadline = $6, capacity = $7, status = $8, event_type = $9,
           min_team_size = $10, max_team_size = $11, banner_url = $12, category = $13,
           rules = $14, prizes = $15, contact_info = $16
       WHERE id = $17
       RETURNING id, organizer_id, title, description, venue, date, end_date, registration_deadline,
                 capacity, status, event_type, min_team_size, max_team_size,
                 banner_url, category, rules, prizes, contact_info`,
      [
        title,
        description,
        venue,
        date,
        endDate,
        registrationDeadline,
        capacity,
        status,
        eventType,
        minTeamSize,
        maxTeamSize,
        bannerUrl,
        category,
        rules,
        prizes,
        contactInfo,
        eventId,
      ]
    );

    res.json({
      ...updatedResult.rows[0],
      registeredCount: existing.registeredCount,
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/events/:id/register (participant)
router.post('/:id/register', authenticate, requireRole('participant'), async (req, res, next) => {
  const client = await db.getClient();
  try {
    const eventId = parsePositiveInt(req.params.id, 'event id');

    await client.query('BEGIN');

    // Lock the event row to prevent concurrent over-capacity race conditions
    const eventResult = await client.query(
      `SELECT id, capacity, status, date, end_date, registration_deadline,
              event_type, min_team_size, max_team_size
       FROM events
       WHERE id = $1
       FOR UPDATE`,
      [eventId]
    );
    const event = eventResult.rows[0];

    if (!event || event.status === 'draft') {
      throw new HttpError(404, 'Published event not found');
    }
    if (event.status === 'ended') {
      throw new HttpError(400, 'This event has ended');
    }
    const now = new Date();
    const effectiveEnd = event.end_date
      ? new Date(event.end_date)
      : new Date(new Date(event.date).setHours(23, 59, 59, 999));
    if (effectiveEnd < now) {
      throw new HttpError(400, 'This event has already ended');
    }
    if (event.registration_deadline && new Date(event.registration_deadline) < now) {
      throw new HttpError(400, 'Registration deadline has passed');
    }

    const duplicateCheck = await client.query(
      'SELECT id FROM registrations WHERE event_id = $1 AND user_id = $2',
      [eventId, req.user.id]
    );
    if (duplicateCheck.rows.length > 0) {
      throw new HttpError(409, 'Already registered for this event');
    }

    const countResult = await client.query(
      'SELECT COUNT(*)::int AS count FROM registrations WHERE event_id = $1',
      [eventId]
    );
    if (countResult.rows[0].count >= event.capacity) {
      throw new HttpError(409, 'Event is at full capacity');
    }

    const { teamName, participantName, studentId, roster } = buildRegistrationRoster(
      event,
      req.body,
      req.user
    );

    const existingIdsResult = await client.query(
      'SELECT student_id FROM team_members WHERE event_id = $1 AND student_id = ANY($2::text[])',
      [eventId, roster.map((p) => p.student_id)]
    );
    if (existingIdsResult.rows.length > 0) {
      throw new HttpError(
        409,
        `Student ID ${existingIdsResult.rows[0].student_id} is already registered for this event`
      );
    }

    const insertResult = await client.query(
      `INSERT INTO registrations (event_id, user_id, student_id, participant_name, team_name)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, event_id, user_id, student_id, participant_name, team_name, created_at`,
      [eventId, req.user.id, studentId, participantName, teamName]
    );
    const registration = insertResult.rows[0];

    for (const member of roster) {
      await client.query(
        `INSERT INTO team_members (registration_id, event_id, name, student_id, is_leader)
         VALUES ($1, $2, $3, $4, $5)`,
        [registration.id, eventId, member.name, member.student_id, member.is_leader]
      );
    }

    await client.query('COMMIT');
    res.status(201).json({
      ...registration,
      members: roster,
    });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    next(err);
  } finally {
    client.release();
  }
});

// DELETE /api/events/:id/register (participant)
router.delete('/:id/register', authenticate, requireRole('participant'), async (req, res, next) => {
  try {
    const eventId = parsePositiveInt(req.params.id, 'event id');

    const result = await db.query(
      'DELETE FROM registrations WHERE event_id = $1 AND user_id = $2 RETURNING id',
      [eventId, req.user.id]
    );

    if (result.rowCount === 0) {
      throw new HttpError(404, 'Registration not found');
    }

    res.json({ message: 'Registration cancelled' });
  } catch (err) {
    next(err);
  }
});

// GET /api/events/:id/participants (owner only)
router.get('/:id/participants', authenticate, requireRole('organizer'), async (req, res, next) => {
  try {
    const eventId = parsePositiveInt(req.params.id, 'event id');

    const eventResult = await db.query(
      'SELECT id, organizer_id, event_type FROM events WHERE id = $1',
      [eventId]
    );
    const event = eventResult.rows[0];

    if (!event) {
      throw new HttpError(404, 'Event not found');
    }
    if (event.organizer_id !== req.user.id) {
      throw new HttpError(403, 'Only the event owner can view participants');
    }

    const registrationsResult = await db.query(
      `SELECT
         r.id,
         COALESCE(r.participant_name, u.name) AS name,
         u.email,
         r.student_id,
         r.team_name,
         r.created_at
       FROM registrations r
       JOIN users u ON u.id = r.user_id
       WHERE r.event_id = $1
       ORDER BY r.created_at ASC`,
      [eventId]
    );

    const membersResult = await db.query(
      `SELECT registration_id, name, student_id, is_leader
       FROM team_members
       WHERE event_id = $1
       ORDER BY is_leader DESC, id ASC`,
      [eventId]
    );

    const membersByReg = new Map();
    for (const m of membersResult.rows) {
      if (!membersByReg.has(m.registration_id)) {
        membersByReg.set(m.registration_id, []);
      }
      membersByReg.get(m.registration_id).push({
        name: m.name,
        student_id: m.student_id,
        is_leader: m.is_leader,
      });
    }

    const participants = registrationsResult.rows.map((row) => ({
      ...row,
      members: membersByReg.get(row.id) || [],
    }));

    res.json(participants);
  } catch (err) {
    next(err);
  }
});

async function requireEventOwner(eventId, userId, actionText) {
  const eventResult = await db.query(
    'SELECT id, organizer_id, date, end_date, status FROM events WHERE id = $1',
    [eventId]
  );
  const event = eventResult.rows[0];
  if (!event) {
    throw new HttpError(404, 'Event not found');
  }
  if (event.organizer_id !== userId) {
    throw new HttpError(403, `Only the event owner can ${actionText}`);
  }
  return event;
}

async function fetchEventAttendance(eventId) {
  const result = await db.query(
    `SELECT
       COALESCE(r.participant_name, u.name) AS name,
       u.email,
       r.student_id AS ktu_id,
       r.team_name,
       (a.id IS NOT NULL) AS present,
       a.marked_at,
       (c.id IS NOT NULL) AS certified,
       c.certificate_code,
       c.issued_at
     FROM registrations r
     JOIN users u ON u.id = r.user_id
     LEFT JOIN attendance a ON a.event_id = r.event_id AND a.user_id = r.user_id
     LEFT JOIN certificates c ON c.event_id = r.event_id AND c.user_id = r.user_id
     WHERE r.event_id = $1
     ORDER BY r.team_name ASC NULLS LAST, name ASC`,
    [eventId]
  );
  return result.rows;
}

// PUT /api/events/:id/attendance (owner) -> creates session if missing, returns { token, is_open }
router.put('/:id/attendance', authenticate, requireRole('organizer'), async (req, res, next) => {
  try {
    const eventId = parsePositiveInt(req.params.id, 'event id');
    const event = await requireEventOwner(eventId, req.user.id, 'manage attendance');

    if (new Date(event.date) > new Date()) {
      throw new HttpError(400, 'Attendance QR is only available once the event has started');
    }

    const existing = await db.query(
      'SELECT token, is_open FROM attendance_sessions WHERE event_id = $1',
      [eventId]
    );
    if (existing.rows.length > 0) {
      return res.json(existing.rows[0]);
    }

    const token = crypto.randomBytes(16).toString('hex');
    const created = await db.query(
      `INSERT INTO attendance_sessions (event_id, token, is_open)
       VALUES ($1, $2, TRUE)
       RETURNING token, is_open`,
      [eventId, token]
    );

    res.status(201).json(created.rows[0]);
  } catch (err) {
    next(err);
  }
});

// PATCH /api/events/:id/attendance { is_open } (owner)
router.patch('/:id/attendance', authenticate, requireRole('organizer'), async (req, res, next) => {
  try {
    const eventId = parsePositiveInt(req.params.id, 'event id');
    if (typeof req.body?.is_open !== 'boolean') {
      throw new HttpError(400, 'is_open must be a boolean');
    }
    await requireEventOwner(eventId, req.user.id, 'manage attendance');

    const updated = await db.query(
      `UPDATE attendance_sessions
       SET is_open = $1
       WHERE event_id = $2
       RETURNING token, is_open`,
      [req.body.is_open, eventId]
    );

    if (updated.rowCount === 0) {
      throw new HttpError(404, 'Attendance session not found; open attendance first');
    }

    res.json(updated.rows[0]);
  } catch (err) {
    next(err);
  }
});

// GET /api/events/:id/attendance (owner) -> registered participants with team_name, present, marked_at
router.get('/:id/attendance', authenticate, requireRole('organizer'), async (req, res, next) => {
  try {
    const eventId = parsePositiveInt(req.params.id, 'event id');
    await requireEventOwner(eventId, req.user.id, 'view attendance');
    const rows = await fetchEventAttendance(eventId);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// GET /api/events/:id/attendance.csv (owner)
router.get('/:id/attendance.csv', authenticate, requireRole('organizer'), async (req, res, next) => {
  try {
    const eventId = parsePositiveInt(req.params.id, 'event id');
    await requireEventOwner(eventId, req.user.id, 'export attendance');
    const rows = await fetchEventAttendance(eventId);

    const escapeCsv = (val) => {
      const str = val === null || val === undefined ? '' : String(val);
      return `"${str.replace(/"/g, '""')}"`;
    };

    const header = ['name', 'email', 'ktu_id', 'team_name', 'present', 'marked_at'].join(',');
    const lines = rows.map((row) =>
      [
        escapeCsv(row.name),
        escapeCsv(row.email),
        escapeCsv(row.ktu_id),
        escapeCsv(row.team_name),
        row.present ? 'true' : 'false',
        escapeCsv(row.marked_at ? new Date(row.marked_at).toISOString() : ''),
      ].join(',')
    );

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="attendance-event-${eventId}.csv"`);
    res.send([header, ...lines].join('\n'));
  } catch (err) {
    next(err);
  }
});

// POST /api/events/:id/certificates (owner) -> issue certificates to all present attendees
router.post('/:id/certificates', authenticate, requireRole('organizer'), async (req, res, next) => {
  const client = await db.getClient();
  try {
    const eventId = parsePositiveInt(req.params.id, 'event id');
    const event = await requireEventOwner(eventId, req.user.id, 'issue certificates');

    const now = new Date();
    const effectiveEnd = event.end_date
      ? new Date(event.end_date)
      : new Date(new Date(event.date).setHours(23, 59, 59, 999));
    const hasEnded = event.status === 'ended' || effectiveEnd < now;

    if (!hasEnded) {
      throw new HttpError(400, 'Certificates can only be issued after the event has ended');
    }

    const attendeesRes = await client.query(
      'SELECT user_id FROM attendance WHERE event_id = $1',
      [eventId]
    );
    if (attendeesRes.rows.length === 0) {
      throw new HttpError(400, 'No present attendees found for this event');
    }

    await client.query('BEGIN');

    const newlyIssued = [];
    for (const row of attendeesRes.rows) {
      const code = `CERT-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
      const insertRes = await client.query(
        `INSERT INTO certificates (event_id, user_id, certificate_code)
         VALUES ($1, $2, $3)
         ON CONFLICT (event_id, user_id) DO NOTHING
         RETURNING id, event_id, user_id, certificate_code, issued_at`,
        [eventId, row.user_id, code]
      );
      if (insertRes.rows.length > 0) {
        newlyIssued.push(insertRes.rows[0]);
      }
    }

    const totalRes = await client.query(
      'SELECT COUNT(*)::int AS total FROM certificates WHERE event_id = $1',
      [eventId]
    );

    await client.query('COMMIT');

    res.status(newlyIssued.length > 0 ? 201 : 200).json({
      issuedCount: newlyIssued.length,
      totalCertified: totalRes.rows[0].total,
      certificates: newlyIssued,
    });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    next(err);
  } finally {
    client.release();
  }
});

module.exports = router;
