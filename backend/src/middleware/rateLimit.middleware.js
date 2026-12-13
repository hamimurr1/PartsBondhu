import { AppError } from '../utils/apiResponse.js';

const buckets = new Map();

/**
 * Lightweight in-memory sliding-window rate limiter for sensitive endpoints.
 * Automatically skips tight throttling in NODE_ENV=test unless X-Enforce-RateLimit is set.
 */
export function createRateLimiter({
  windowMs = 60_000,
  maxRequests = 30,
  keyPrefix = 'rl',
  message = 'Too many requests. Please wait a moment and try again.',
} = {}) {
  return (req, res, next) => {
    if (process.env.NODE_ENV === 'test' && req.headers['x-enforce-ratelimit'] !== 'true') {
      return next();
    }

    const identity = req.user?.id || req.ip || req.socket?.remoteAddress || 'anon';
    const key = `${keyPrefix}:${identity}`;
    const now = Date.now();

    let timestamps = buckets.get(key);
    if (!timestamps) {
      timestamps = [];
      buckets.set(key, timestamps);
    }

    const cutoff = now - windowMs;
    while (timestamps.length > 0 && timestamps[0] <= cutoff) {
      timestamps.shift();
    }

    if (timestamps.length >= maxRequests) {
      const retryAfterSec = Math.max(1, Math.ceil((timestamps[0] + windowMs - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      return next(new AppError(message, 429, 'RATE_LIMITED'));
    }

    timestamps.push(now);
    res.setHeader('X-RateLimit-Limit', String(maxRequests));
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, maxRequests - timestamps.length)));
    return next();
  };
}

export const authRateLimiter = createRateLimiter({
  windowMs: 15 * 60_000,
  maxRequests: 40,
  keyPrefix: 'auth',
  message: 'Too many authentication attempts. Please try again later.',
});

export const transactionRateLimiter = createRateLimiter({
  windowMs: 60_000,
  maxRequests: 30,
  keyPrefix: 'tx',
  message: 'Too many checkout or order requests. Please slow down.',
});

export const writeRateLimiter = createRateLimiter({
  windowMs: 60_000,
  maxRequests: 60,
  keyPrefix: 'write',
  message: 'Too many write requests. Please pause briefly.',
});
