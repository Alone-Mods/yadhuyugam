const jwt = require('jsonwebtoken');
const { HttpError } = require('./errorHandler');

function getJwtSecret() {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET is missing. Check your .env file.');
  }
  return process.env.JWT_SECRET;
}

function parseToken(req) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return null;
  }
  return header.slice(7).trim();
}

function authenticate(req, res, next) {
  const token = parseToken(req);
  if (!token) {
    return next(new HttpError(401, 'Missing or invalid Authorization header'));
  }

  try {
    const payload = jwt.verify(token, getJwtSecret());
    req.user = payload;
    return next();
  } catch (err) {
    return next(new HttpError(401, 'Invalid or expired token'));
  }
}

function optionalAuthenticate(req, res, next) {
  const token = parseToken(req);
  if (!token) {
    return next();
  }

  try {
    req.user = jwt.verify(token, getJwtSecret());
  } catch (err) {
    // Ignore invalid optional token for public routes
  }
  return next();
}

function requireRole(role) {
  return (req, res, next) => {
    if (!req.user) {
      return next(new HttpError(401, 'Authentication required'));
    }
    if (req.user.role !== role) {
      return next(new HttpError(403, `Access denied: ${role} role required`));
    }
    return next();
  };
}

module.exports = {
  authenticate,
  optionalAuthenticate,
  requireRole,
  getJwtSecret,
};
