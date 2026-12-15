const express = require('express');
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
  validateStatus,
} = require('../utils/validate');

const router = express.Router();

// GET /api/events?search= -> published events, each with registeredCount
router.get('/', async (req, res, next) => {
  try {
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const params = [];
    let whereClause = "WHERE e.status = 'published'";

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
         e.capacity,
         e.status,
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
         e.capacity,
         e.status,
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
    if (event.status !== 'published' && !isOwner) {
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
    const capacity = parsePositiveInt(req.body?.capacity, 'capacity');
    const status =
      req.body?.status !== undefined ? validateStatus(req.body.status) : 'draft';

    const result = await db.query(
      `INSERT INTO events (organizer_id, title, description, venue, date, capacity, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, organizer_id, title, description, venue, date, capacity, status`,
      [req.user.id, title, description, venue, date, capacity, status]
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
    const capacity =
      req.body?.capacity !== undefined
        ? parsePositiveInt(req.body.capacity, 'capacity')
        : existing.capacity;
    const status =
      req.body?.status !== undefined
        ? validateStatus(req.body.status)
        : existing.status;

    if (capacity < existing.registeredCount) {
      throw new HttpError(
        400,
        `Capacity cannot be less than current registrations (${existing.registeredCount})`
      );
    }

    const updatedResult = await db.query(
      `UPDATE events
       SET title = $1, description = $2, venue = $3, date = $4, capacity = $5, status = $6
       WHERE id = $7
       RETURNING id, organizer_id, title, description, venue, date, capacity, status`,
      [title, description, venue, date, capacity, status, eventId]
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
      'SELECT id, capacity, status FROM events WHERE id = $1 FOR UPDATE',
      [eventId]
    );
    const event = eventResult.rows[0];

    if (!event || event.status !== 'published') {
      throw new HttpError(404, 'Published event not found');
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

    const insertResult = await client.query(
      `INSERT INTO registrations (event_id, user_id)
       VALUES ($1, $2)
       RETURNING id, event_id, user_id, created_at`,
      [eventId, req.user.id]
    );

    await client.query('COMMIT');
    res.status(201).json(insertResult.rows[0]);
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

// GET /api/events/:id/participants (owner only) -> [{name,email,created_at}]
router.get('/:id/participants', authenticate, requireRole('organizer'), async (req, res, next) => {
  try {
    const eventId = parsePositiveInt(req.params.id, 'event id');

    const eventResult = await db.query(
      'SELECT id, organizer_id FROM events WHERE id = $1',
      [eventId]
    );
    const event = eventResult.rows[0];

    if (!event) {
      throw new HttpError(404, 'Event not found');
    }
    if (event.organizer_id !== req.user.id) {
      throw new HttpError(403, 'Only the event owner can view participants');
    }

    const participants = await db.query(
      `SELECT u.name, u.email, r.created_at
       FROM registrations r
       JOIN users u ON u.id = r.user_id
       WHERE r.event_id = $1
       ORDER BY r.created_at ASC`,
      [eventId]
    );

    res.json(participants.rows);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
