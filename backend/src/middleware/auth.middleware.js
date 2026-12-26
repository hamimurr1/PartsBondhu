import { pool } from '../config/db.js';
import { verifyAccessToken } from '../utils/jwt.js';
import { AppError } from '../utils/apiResponse.js';

export async function authenticate(req, _res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : null;

  if (!token) {
    return next(new AppError('Authentication token required.', 401, 'UNAUTHORIZED'));
  }

  let decoded;
  try {
    decoded = verifyAccessToken(token);
  } catch {
    return next(new AppError('Invalid or expired authentication token.', 401, 'INVALID_TOKEN'));
  }

  try {
    const [[row]] = await pool.query(
      'SELECT id, role, is_active, must_change_password FROM users WHERE id = ? LIMIT 1',
      [decoded.id]
    );
    if (!row) {
      return next(new AppError('User account no longer exists.', 401, 'UNAUTHORIZED'));
    }
    if (!row.is_active) {
      return next(new AppError('This account has been suspended.', 403, 'ACCOUNT_INACTIVE'));
    }
    req.user = { ...decoded, role: row.role, mustChangePassword: Boolean(row.must_change_password) };
    return next();
  } catch (err) {
    return next(err);
  }
}

export function optionalAuth(req, _res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : null;
  if (token) {
    try {
      req.user = verifyAccessToken(token);
    } catch {
      req.user = null;
    }
  }
  return next();
}

export function authorize(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError('Authentication required.', 401, 'UNAUTHORIZED'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(new AppError('Insufficient permissions for this resource.', 403, 'FORBIDDEN'));
    }
    return next();
  };
}
