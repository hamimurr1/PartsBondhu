import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware.js';
import { writeRateLimiter } from '../middleware/rateLimit.middleware.js';
import { uploadAvatarImage } from '../middleware/upload.middleware.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { extractClientIp } from '../services/audit.service.js';
import {
  getCompleteProfileForUser,
  updateCompleteProfileForUser,
  updateProfileAvatarForUser,
} from '../services/profile.service.js';

const router = Router();
router.use(authenticate);

router.get('/', async (req, res, next) => {
  try {
    const data = await getCompleteProfileForUser(req.user.id);
    return sendSuccess(res, { data });
  } catch (err) {
    return next(err);
  }
});

router.patch('/', writeRateLimiter, async (req, res, next) => {
  try {
    const data = await updateCompleteProfileForUser(req.user.id, req.body, {
      ipAddress: extractClientIp(req),
    });
    return sendSuccess(res, { message: 'Profile updated successfully.', data });
  } catch (err) {
    return next(err);
  }
});

router.post('/avatar', writeRateLimiter, uploadAvatarImage.single('avatar'), async (req, res, next) => {
  try {
    const data = await updateProfileAvatarForUser(req.user.id, req.file, {
      ipAddress: extractClientIp(req),
    });
    return sendSuccess(res, { message: 'Profile picture updated successfully.', data });
  } catch (err) {
    return next(err);
  }
});

export default router;
