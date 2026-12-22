import { Router } from 'express';
import { authenticate, authorize, optionalAuth } from '../middleware/auth.middleware.js';
import { writeRateLimiter } from '../middleware/rateLimit.middleware.js';
import { uploadProviderMedia, uploadVerificationDoc } from '../middleware/upload.middleware.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { extractClientIp } from '../services/audit.service.js';
import { listGarageOwnerBookings } from '../services/booking.service.js';
import {
  addGarageVerificationDocument,
  addOrUpdateGarageService,
  deleteGarageService,
  discoverGarages,
  getGaragePublicDetail,
  getOwnedGarageWorkspace,
  inviteOrRegisterGarageMechanic,
  removeGarageTeamMember,
  updateGarageMedia,
  upsertGarageProfile,
} from '../services/garage.service.js';

export const publicGarageRouter = Router();

publicGarageRouter.get('/', async (req, res, next) => {
  try {
    const garages = await discoverGarages({
      lat: req.query.lat,
      lng: req.query.lng,
      city: req.query.city || '',
      area: req.query.area || '',
      serviceCategory: req.query.serviceCategory || '',
      vehicleCategory: req.query.vehicleCategory || '',
      brand: req.query.brand || '',
      availableOnly: req.query.availableOnly,
      verifiedOnly: req.query.verifiedOnly,
      search: req.query.search || '',
      sort: req.query.sort || (req.query.lat && req.query.lng ? 'distance' : 'rating'),
    });
    return sendSuccess(res, { data: { garages } });
  } catch (err) {
    return next(err);
  }
});

publicGarageRouter.get('/:id', optionalAuth, async (req, res, next) => {
  try {
    const data = await getGaragePublicDetail(req.params.id, { requesterUser: req.user || null });
    return sendSuccess(res, { data });
  } catch (err) {
    return next(err);
  }
});

export const garageOwnerRouter = Router();
garageOwnerRouter.use(authenticate, authorize('garage_owner'));

garageOwnerRouter.get('/profile', async (req, res, next) => {
  try {
    const data = await getOwnedGarageWorkspace(req.user.id);
    return sendSuccess(res, { data });
  } catch (err) {
    return next(err);
  }
});

garageOwnerRouter.post('/profile', writeRateLimiter, async (req, res, next) => {
  try {
    const data = await upsertGarageProfile(req.user.id, req.body, extractClientIp(req));
    return sendSuccess(res, { statusCode: 201, message: 'Garage profile saved.', data });
  } catch (err) {
    return next(err);
  }
});

garageOwnerRouter.patch('/profile', writeRateLimiter, async (req, res, next) => {
  try {
    const data = await upsertGarageProfile(req.user.id, req.body, extractClientIp(req));
    return sendSuccess(res, { message: 'Garage profile updated.', data });
  } catch (err) {
    return next(err);
  }
});

garageOwnerRouter.post(
  '/media',
  writeRateLimiter,
  uploadProviderMedia.fields([
    { name: 'logo', maxCount: 1 },
    { name: 'cover', maxCount: 1 },
  ]),
  async (req, res, next) => {
    try {
      const data = await updateGarageMedia(req.user.id, {
        logoFile: req.files?.logo?.[0] || null,
        coverFile: req.files?.cover?.[0] || null,
      });
      return sendSuccess(res, { message: 'Garage branding media updated.', data });
    } catch (err) {
      return next(err);
    }
  }
);

garageOwnerRouter.post(
  '/documents',
  writeRateLimiter,
  uploadVerificationDoc.single('document'),
  async (req, res, next) => {
    try {
      const data = await addGarageVerificationDocument(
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

garageOwnerRouter.post('/services', writeRateLimiter, async (req, res, next) => {
  try {
    const data = await addOrUpdateGarageService(req.user.id, null, req.body);
    return sendSuccess(res, { statusCode: 201, message: 'Garage service added.', data });
  } catch (err) {
    return next(err);
  }
});

garageOwnerRouter.patch('/services/:serviceId', writeRateLimiter, async (req, res, next) => {
  try {
    const data = await addOrUpdateGarageService(req.user.id, req.params.serviceId, req.body);
    return sendSuccess(res, { message: 'Garage service updated.', data });
  } catch (err) {
    return next(err);
  }
});

garageOwnerRouter.delete('/services/:serviceId', writeRateLimiter, async (req, res, next) => {
  try {
    const data = await deleteGarageService(req.user.id, req.params.serviceId);
    return sendSuccess(res, { message: 'Garage service removed.', data });
  } catch (err) {
    return next(err);
  }
});

garageOwnerRouter.get('/team', async (req, res, next) => {
  try {
    const data = await getOwnedGarageWorkspace(req.user.id);
    return sendSuccess(res, { data: { team: data.team } });
  } catch (err) {
    return next(err);
  }
});

garageOwnerRouter.post('/team/invite', writeRateLimiter, async (req, res, next) => {
  try {
    const data = await inviteOrRegisterGarageMechanic(req.user.id, req.body, extractClientIp(req));
    return sendSuccess(res, { statusCode: 201, message: 'Mechanic invitation dispatched.', data });
  } catch (err) {
    return next(err);
  }
});

garageOwnerRouter.patch('/team/:membershipId/remove', writeRateLimiter, async (req, res, next) => {
  try {
    const data = await removeGarageTeamMember(req.user.id, req.params.membershipId, extractClientIp(req));
    return sendSuccess(res, { message: 'Mechanic removed from active garage roster.', data });
  } catch (err) {
    return next(err);
  }
});

garageOwnerRouter.get('/bookings', async (req, res, next) => {
  try {
    const bookings = await listGarageOwnerBookings(req.user.id);
    return sendSuccess(res, { data: { bookings } });
  } catch (err) {
    return next(err);
  }
});
