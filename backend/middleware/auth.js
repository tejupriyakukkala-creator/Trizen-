const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const AppError = require('../utils/AppError');

const COOKIE_NAME = 'servicehub_token';

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.trim().length < 32) {
    throw new AppError('Server authentication configuration error.', 500, 'AUTH_CONFIG_ERROR');
  }
  return secret;
}

function deriveCsrfToken(csrfId) {
  return crypto.createHmac('sha256', getJwtSecret()).update(String(csrfId)).digest('hex');
}

function signAuthSession(user) {
  const csrfId = crypto.randomUUID();
  const expiresIn = process.env.JWT_EXPIRES_IN || '7d';
  const token = jwt.sign(
    {
      sub: user._id.toString(),
      role: user.role,
      csrfId,
    },
    getJwtSecret(),
    { expiresIn }
  );
  const csrfToken = deriveCsrfToken(csrfId);
  return { token, csrfToken, csrfId };
}

function getCookieOptions() {
  const isProd = process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  };
}

function setAuthCookie(res, token) {
  res.cookie(COOKIE_NAME, token, getCookieOptions());
}

function clearAuthCookie(res) {
  const opts = getCookieOptions();
  res.clearCookie(COOKIE_NAME, {
    httpOnly: opts.httpOnly,
    secure: opts.secure,
    sameSite: opts.sameSite,
    path: opts.path,
  });
}

async function requireAuth(req, res, next) {
  try {
    const cookieToken = req.cookies?.[COOKIE_NAME];
    const authHeader = req.headers.authorization;
    const bearerToken =
      authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;

    const token = cookieToken || bearerToken;
    if (!token) {
      return next(new AppError('Authentication required. Please log in.', 401, 'UNAUTHORIZED'));
    }

    let decoded;
    try {
      decoded = jwt.verify(token, getJwtSecret());
    } catch (err) {
      return next(
        new AppError(
          err.name === 'TokenExpiredError'
            ? 'Session expired. Please log in again.'
            : 'Invalid authentication token.',
          401,
          'INVALID_TOKEN'
        )
      );
    }

    const user = await User.findById(decoded.sub);
    if (!user || !user.isActive) {
      return next(new AppError('Account not found or inactive.', 401, 'ACCOUNT_INACTIVE'));
    }

    req.user = user;
    req.auth = {
      csrfId: decoded.csrfId,
      viaCookie: Boolean(cookieToken),
    };
    return next();
  } catch (err) {
    return next(err);
  }
}

function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(new AppError('Authentication required.', 401, 'UNAUTHORIZED'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new AppError('You do not have permission to access this resource.', 403, 'FORBIDDEN')
      );
    }
    return next();
  };
}

function requireCsrf(req, res, next) {
  const safeMethods = new Set(['GET', 'HEAD', 'OPTIONS']);
  if (safeMethods.has(req.method)) {
    return next();
  }

  // Only enforce CSRF token validation when authenticated via cookie
  if (!req.auth?.viaCookie) {
    return next();
  }

  const provided = req.headers['x-csrf-token'];
  if (!provided || typeof provided !== 'string' || !req.auth?.csrfId) {
    return next(new AppError('Missing or invalid CSRF token.', 403, 'CSRF_INVALID'));
  }

  const expected = deriveCsrfToken(req.auth.csrfId);
  const providedBuf = Buffer.from(provided, 'utf8');
  const expectedBuf = Buffer.from(expected, 'utf8');

  if (providedBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(providedBuf, expectedBuf)) {
    return next(new AppError('Invalid CSRF token.', 403, 'CSRF_INVALID'));
  }

  return next();
}

module.exports = {
  COOKIE_NAME,
  deriveCsrfToken,
  signAuthSession,
  setAuthCookie,
  clearAuthCookie,
  requireAuth,
  requireRole,
  requireCsrf,
};
