const express = require('express');
const db = require('../db');
const { HttpError } = require('../middleware/errorHandler');
const { authenticate, requireRole } = require('../middleware/auth');
const { requireNonEmptyString } = require('../utils/validate');

const router = express.Router();

// GET /api/attend/:token (public) -> { eventTitle, is_open }
router.get('/:token', async (req, res, next) => {
  try {
    const token = requireNonEmptyString(req.params.token, 'token');
    const result = await db.query(
      `SELECT e.title AS "eventTitle", s.is_open
       FROM attendance_sessions s
       JOIN events e ON e.id = s.event_id
       WHERE s.token = $1`,
      [token]
    );

    if (result.rows.length === 0) {
      throw new HttpError(404, 'Attendance session not found');
    }

    res.json(result.rows[0]);
  } catch (err) {
    next(err);
  }
});

// POST /api/attend/:token (participant auth) -> marks present
router.post('/:token', authenticate, requireRole('participant'), async (req, res, next) => {
  try {
    const token = requireNonEmptyString(req.params.token, 'token');

    const sessionResult = await db.query(
      'SELECT event_id, is_open FROM attendance_sessions WHERE token = $1',
      [token]
    );
    const session = sessionResult.rows[0];
    if (!session) {
      throw new HttpError(404, 'Attendance session not found');
    }

    if (!session.is_open) {
      throw new HttpError(400, 'Attendance is closed for this event');
    }

    const regResult = await db.query(
      'SELECT id FROM registrations WHERE event_id = $1 AND user_id = $2',
      [session.event_id, req.user.id]
    );
    if (regResult.rows.length === 0) {
      throw new HttpError(403, 'You are not registered for this event');
    }

    const existingAttendance = await db.query(
      'SELECT id, marked_at FROM attendance WHERE event_id = $1 AND user_id = $2',
      [session.event_id, req.user.id]
    );
    if (existingAttendance.rows.length > 0) {
      throw new HttpError(409, 'Attendance already marked');
    }

    const insertResult = await db.query(
      `INSERT INTO attendance (event_id, user_id)
       VALUES ($1, $2)
       RETURNING id, event_id, user_id, marked_at`,
      [session.event_id, req.user.id]
    );

    res.status(201).json({
      message: 'Attendance marked!',
      marked_at: insertResult.rows[0].marked_at,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
