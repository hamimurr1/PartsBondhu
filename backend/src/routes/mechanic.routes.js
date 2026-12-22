import { Router } from 'express';
import { authenticate, authorize, optionalAuth } from '../middleware/auth.middleware.js';
import { writeRateLimiter } from '../middleware/rateLimit.middleware.js';
import { uploadProviderMedia, uploadVerificationDoc } from '../middleware/upload.middleware.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { extractClientIp } from '../services/audit.service.js';
import { listMechanicBookings } from '../services/booking.service.js';
import {
  addMechanicVerificationDocument,
  addOrUpdateMechanicSkill,
  deleteMechanicSkill,
  discoverMechanics,
  getMechanicPublicDetail,
  getMechanicWorkspace,
  respondToGarageInvitation,
  updateMechanicAvailabilitySchedule,
  updateMechanicPhoto,
  upsertMechanicProfile,
} from '../services/mechanic.service.js';

export const publicMechanicRouter = Router();

publicMechanicRouter.get('/', async (req, res, next) => {
  try {
    const mechanics = await discoverMechanics({
      lat: req.query.lat,
      lng: req.query.lng,
      city: req.query.city || '',
      area: req.query.area || '',
      specialty: req.query.specialty || '',
      vehicleCategory: req.query.vehicleCategory || '',
      brand: req.query.brand || '',
      availableOnly: req.query.availableOnly,
      independentOnly: req.query.independentOnly,
      search: req.query.search || '',
      sort: req.query.sort || (req.query.lat && req.query.lng ? 'distance' : 'rating'),
    });
    return sendSuccess(res, { data: { mechanics } });
  } catch (err) {
    return next(err);
  }
});

publicMechanicRouter.get('/:id', optionalAuth, async (req, res, next) => {
  try {
    const data = await getMechanicPublicDetail(req.params.id, { requesterUser: req.user || null });
    return sendSuccess(res, { data });
  } catch (err) {
    return next(err);
  }
});

export const mechanicWorkspaceRouter = Router();
mechanicWorkspaceRouter.use(authenticate, authorize('mechanic'));

mechanicWorkspaceRouter.get('/profile', async (req, res, next) => {
  try {
    const data = await getMechanicWorkspace(req.user.id);
    return sendSuccess(res, { data });
  } catch (err) {
    return next(err);
  }
});

mechanicWorkspaceRouter.post('/profile', writeRateLimiter, async (req, res, next) => {
  try {
    const data = await upsertMechanicProfile(req.user.id, req.body, extractClientIp(req));
    return sendSuccess(res, { statusCode: 201, message: 'Mechanic profile saved.', data });
  } catch (err) {
    return next(err);
  }
});

mechanicWorkspaceRouter.patch('/profile', writeRateLimiter, async (req, res, next) => {
  try {
    const data = await upsertMechanicProfile(req.user.id, req.body, extractClientIp(req));
    return sendSuccess(res, { message: 'Mechanic profile updated.', data });
  } catch (err) {
    return next(err);
  }
});

mechanicWorkspaceRouter.post('/photo', writeRateLimiter, uploadProviderMedia.single('photo'), async (req, res, next) => {
  try {
    const data = await updateMechanicPhoto(req.user.id, req.file);
    return sendSuccess(res, { message: 'Mechanic profile photo updated.', data });
  } catch (err) {
    return next(err);
  }
});

mechanicWorkspaceRouter.post('/skills', writeRateLimiter, async (req, res, next) => {
  try {
    const data = await addOrUpdateMechanicSkill(req.user.id, null, req.body);
    return sendSuccess(res, { statusCode: 201, message: 'Mechanic skill added.', data });
  } catch (err) {
    return next(err);
  }
});

mechanicWorkspaceRouter.patch('/skills/:skillId', writeRateLimiter, async (req, res, next) => {
  try {
    const data = await addOrUpdateMechanicSkill(req.user.id, req.params.skillId, req.body);
    return sendSuccess(res, { message: 'Mechanic skill updated.', data });
  } catch (err) {
    return next(err);
  }
});

mechanicWorkspaceRouter.delete('/skills/:skillId', writeRateLimiter, async (req, res, next) => {
  try {
    const data = await deleteMechanicSkill(req.user.id, req.params.skillId);
    return sendSuccess(res, { message: 'Mechanic skill removed.', data });
  } catch (err) {
    return next(err);
  }
});

mechanicWorkspaceRouter.put('/availability', writeRateLimiter, async (req, res, next) => {
  try {
    const data = await updateMechanicAvailabilitySchedule(req.user.id, req.body.slots || []);
    return sendSuccess(res, { message: 'Weekly availability schedule updated.', data });
  } catch (err) {
    return next(err);
  }
});

mechanicWorkspaceRouter.post(
  '/documents',
  writeRateLimiter,
  uploadVerificationDoc.single('document'),
  async (req, res, next) => {
    try {
      const data = await addMechanicVerificationDocument(
        req.user.id,
        req.body,
        req.file,
        extractClientIp(req)
      );
      return sendSuccess(res, {
        statusCode: 201,
        message: 'Verification document submitted securely for admin review.',
        data,
      });
    } catch (err) {
      return next(err);
    }
  }
);

mechanicWorkspaceRouter.get('/invitations', async (req, res, next) => {
  try {
    const data = await getMechanicWorkspace(req.user.id);
    return sendSuccess(res, { data: { invitations: data.invitations } });
  } catch (err) {
    return next(err);
  }
});

mechanicWorkspaceRouter.patch('/invitations/:membershipId', writeRateLimiter, async (req, res, next) => {
  try {
    const data = await respondToGarageInvitation(req.user.id, req.params.membershipId, req.body, extractClientIp(req));
    return sendSuccess(res, { message: 'Garage membership invitation response recorded.', data });
  } catch (err) {
    return next(err);
  }
});

mechanicWorkspaceRouter.get('/bookings', async (req, res, next) => {
  try {
    const bookings = await listMechanicBookings(req.user.id);
    return sendSuccess(res, { data: { bookings } });
  } catch (err) {
    return next(err);
  }
});
