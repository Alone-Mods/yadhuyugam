const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const db = require('../db');
const { HttpError } = require('../middleware/errorHandler');
const { getJwtSecret } = require('../middleware/auth');
const {
  requireNonEmptyString,
  validateEmail,
  validatePassword,
  validateRole,
} = require('../utils/validate');

const router = express.Router();
const SALT_ROUNDS = 10;

function signToken(user) {
  return jwt.sign(
    {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
    getJwtSecret(),
    { expiresIn: '7d' }
  );
}

// POST /api/auth/register
router.post('/register', async (req, res, next) => {
  try {
    const name = requireNonEmptyString(req.body?.name, 'name');
    const email = validateEmail(req.body?.email);
    const password = validatePassword(req.body?.password);
    const role = validateRole(req.body?.role);
    const ktuId = typeof req.body?.ktu_id === 'string' && req.body.ktu_id.trim() ? req.body.ktu_id.trim() : null;
    const phone = typeof req.body?.phone === 'string' && req.body.phone.trim() ? req.body.phone.trim() : null;
    const department = typeof req.body?.department === 'string' && req.body.department.trim() ? req.body.department.trim() : null;

    const existing = await db.query('SELECT id FROM users WHERE email = $1', [email]);
    if (existing.rows.length > 0) {
      throw new HttpError(409, 'Email is already registered');
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

    const result = await db.query(
      `INSERT INTO users (name, email, password_hash, role, ktu_id, phone, department)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, name, email, role, ktu_id, phone, department`,
      [name, email, passwordHash, role, ktuId, phone, department]
    );

    const user = result.rows[0];
    const token = signToken(user);

    res.status(201).json({ token, user });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/login
router.post('/login', async (req, res, next) => {
  try {
    const email = validateEmail(req.body?.email);
    const password = requireNonEmptyString(req.body?.password, 'password');

    const result = await db.query(
      'SELECT id, name, email, password_hash, role, ktu_id, phone, department FROM users WHERE email = $1',
      [email]
    );

    const row = result.rows[0];
    if (!row) {
      throw new HttpError(401, 'Invalid email or password');
    }

    const isMatch = await bcrypt.compare(password, row.password_hash);
    if (!isMatch) {
      throw new HttpError(401, 'Invalid email or password');
    }

    const user = {
      id: row.id,
      name: row.name,
      email: row.email,
      role: row.role,
      ktu_id: row.ktu_id || null,
      phone: row.phone || null,
      department: row.department || null,
    };
    const token = signToken(user);

    res.json({ token, user });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
