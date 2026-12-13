import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware.js';
import { writeRateLimiter } from '../middleware/rateLimit.middleware.js';
import { sendSuccess } from '../utils/apiResponse.js';
import {
  getNotificationProviderStatus,
  getPreferencesForUser,
  listNotificationsForUser,
  markAllNotificationsRead,
  markNotificationRead,
  registerDeviceToken,
  updatePreferencesForUser,
} from '../services/notification.service.js';

const router = Router();
router.use(authenticate);

router.get('/', async (req, res, next) => {
  try {
    const data = await listNotificationsForUser(req.user.id, {
      limit: req.query.limit,
      unreadOnly: req.query.unread === 'true',
    });
    return sendSuccess(res, { data });
  } catch (err) {
    return next(err);
  }
});

router.patch('/read-all', writeRateLimiter, async (req, res, next) => {
  try {
    const data = await markAllNotificationsRead(req.user.id);
    return sendSuccess(res, { message: 'All notifications marked read.', data });
  } catch (err) {
    return next(err);
  }
});

router.patch('/:id/read', writeRateLimiter, async (req, res, next) => {
  try {
    const data = await markNotificationRead(req.user.id, req.params.id);
    return sendSuccess(res, { message: 'Notification marked read.', data });
  } catch (err) {
    return next(err);
  }
});

router.get('/preferences', async (req, res, next) => {
  try {
    const preferences = await getPreferencesForUser(req.user.id);
    return sendSuccess(res, { data: { preferences } });
  } catch (err) {
    return next(err);
  }
});

router.patch('/preferences', writeRateLimiter, async (req, res, next) => {
  try {
    const preferences = await updatePreferencesForUser(req.user.id, req.body);
    return sendSuccess(res, { message: 'Notification preferences updated.', data: { preferences } });
  } catch (err) {
    return next(err);
  }
});

router.post('/devices', writeRateLimiter, async (req, res, next) => {
  try {
    const result = await registerDeviceToken(req.user.id, req.body);
    return sendSuccess(res, { statusCode: 201, message: 'Device token registered.', data: result });
  } catch (err) {
    return next(err);
  }
});

router.get('/setup-status', (_req, res) => {
  return sendSuccess(res, { data: getNotificationProviderStatus() });
});

export default router;
