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

    const existing = await db.query('SELECT id FROM users WHERE email = $1', [email]);
    if (existing.rows.length > 0) {
      throw new HttpError(409, 'Email is already registered');
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

    const result = await db.query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, $4)
       RETURNING id, name, email, role`,
      [name, email, passwordHash, role]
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
      'SELECT id, name, email, password_hash, role FROM users WHERE email = $1',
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
    };
    const token = signToken(user);

    res.json({ token, user });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
