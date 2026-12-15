const express = require('express');
const db = require('../db');
const { authenticate, requireRole } = require('../middleware/auth');

const router = express.Router();

// GET /api/my/events -> organizer's events incl. drafts
router.get('/events', authenticate, requireRole('organizer'), async (req, res, next) => {
  try {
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
       WHERE e.organizer_id = $1
       GROUP BY e.id
       ORDER BY e.date ASC, e.id ASC`,
      [req.user.id]
    );

    res.json(result.rows);
  } catch (err) {
    next(err);
  }
});

// GET /api/my/registrations -> events I registered for
router.get('/registrations', authenticate, requireRole('participant'), async (req, res, next) => {
  try {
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
         my_reg.team_name,
         my_reg.student_id,
         my_reg.created_at AS registered_at,
         BOOL_OR(a.id IS NOT NULL) AS attended,
         COUNT(DISTINCT all_reg.id)::int AS "registeredCount"
       FROM registrations my_reg
       JOIN events e ON e.id = my_reg.event_id
       LEFT JOIN registrations all_reg ON all_reg.event_id = e.id
       LEFT JOIN attendance a ON a.event_id = e.id AND a.user_id = my_reg.user_id
       WHERE my_reg.user_id = $1
       GROUP BY e.id, my_reg.team_name, my_reg.student_id, my_reg.created_at
       ORDER BY e.date ASC, e.id ASC`,
      [req.user.id]
    );

    res.json(result.rows);
  } catch (err) {
    next(err);
  }
});

// GET /api/my/certificates -> certificates forwarded to the logged-in participant
router.get('/certificates', authenticate, requireRole('participant'), async (req, res, next) => {
  try {
    const result = await db.query(
      `SELECT
         c.id,
         c.certificate_code,
         c.issued_at,
         e.id AS event_id,
         e.title AS event_title,
         e.date AS event_date,
         e.end_date AS event_end_date,
         e.venue,
         e.category,
         org.name AS organizer_name,
         COALESCE(r.participant_name, u.name) AS participant_name,
         COALESCE(r.student_id, u.ktu_id) AS ktu_id,
         r.team_name
       FROM certificates c
       JOIN events e ON e.id = c.event_id
       JOIN users u ON u.id = c.user_id
       LEFT JOIN users org ON org.id = e.organizer_id
       LEFT JOIN registrations r ON r.event_id = e.id AND r.user_id = c.user_id
       WHERE c.user_id = $1
       ORDER BY c.issued_at DESC, c.id DESC`,
      [req.user.id]
    );

    res.json(result.rows);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
