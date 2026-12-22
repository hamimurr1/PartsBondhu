import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware.js';
import { writeRateLimiter } from '../middleware/rateLimit.middleware.js';
import { uploadProviderMedia } from '../middleware/upload.middleware.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { extractClientIp } from '../services/audit.service.js';
import {
  createCustomerVehicle,
  deleteCustomerVehicle,
  listCustomerVehicles,
  updateCustomerVehicle,
} from '../services/vehicle.service.js';
import {
  createServiceBooking,
  getBookingDetailForActor,
  listCustomerBookings,
  submitProviderReview,
  transitionServiceBooking,
} from '../services/booking.service.js';

export const vehicleRouter = Router();
vehicleRouter.use(authenticate);

vehicleRouter.get('/', async (req, res, next) => {
  try {
    const vehicles = await listCustomerVehicles(req.user.id);
    return sendSuccess(res, { data: { vehicles } });
  } catch (err) {
    return next(err);
  }
});

vehicleRouter.post('/', writeRateLimiter, async (req, res, next) => {
  try {
    const vehicles = await createCustomerVehicle(req.user.id, req.body);
    return sendSuccess(res, { statusCode: 201, message: 'Vehicle added to garage profile.', data: { vehicles } });
  } catch (err) {
    return next(err);
  }
});

vehicleRouter.patch('/:id', writeRateLimiter, async (req, res, next) => {
  try {
    const vehicles = await updateCustomerVehicle(req.user.id, req.params.id, req.body);
    return sendSuccess(res, { message: 'Vehicle updated.', data: { vehicles } });
  } catch (err) {
    return next(err);
  }
});

vehicleRouter.delete('/:id', writeRateLimiter, async (req, res, next) => {
  try {
    const vehicles = await deleteCustomerVehicle(req.user.id, req.params.id);
    return sendSuccess(res, { message: 'Vehicle removed.', data: { vehicles } });
  } catch (err) {
    return next(err);
  }
});

export const bookingRouter = Router();
bookingRouter.use(authenticate);

bookingRouter.get('/', async (req, res, next) => {
  try {
    const bookings = await listCustomerBookings(req.user.id);
    return sendSuccess(res, { data: { bookings } });
  } catch (err) {
    return next(err);
  }
});

bookingRouter.post(
  '/',
  writeRateLimiter,
  uploadProviderMedia.array('photos', 4),
  async (req, res, next) => {
    try {
      const data = await createServiceBooking(req.user.id, req.body, req.files || [], extractClientIp(req));
      return sendSuccess(res, {
        statusCode: 201,
        message: 'Service booking request submitted cleanly.',
        data,
      });
    } catch (err) {
      return next(err);
    }
  }
);

bookingRouter.get('/:id', async (req, res, next) => {
  try {
    const data = await getBookingDetailForActor(req.params.id, req.user);
    return sendSuccess(res, { data });
  } catch (err) {
    return next(err);
  }
});

bookingRouter.patch('/:id/status', writeRateLimiter, async (req, res, next) => {
  try {
    const data = await transitionServiceBooking(req.params.id, req.user, req.body, extractClientIp(req));
    return sendSuccess(res, { message: 'Service booking status updated.', data });
  } catch (err) {
    return next(err);
  }
});

bookingRouter.post('/:id/review', writeRateLimiter, async (req, res, next) => {
  try {
    const data = await submitProviderReview(req.user.id, req.params.id, req.body);
    return sendSuccess(res, { statusCode: 201, message: 'Thank you! Your verified review was saved.', data });
  } catch (err) {
    return next(err);
  }
});
