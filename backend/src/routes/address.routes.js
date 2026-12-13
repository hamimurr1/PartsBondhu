import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware.js';
import { writeRateLimiter } from '../middleware/rateLimit.middleware.js';
import { sendSuccess } from '../utils/apiResponse.js';
import {
  createAddressForUser,
  deleteAddressForUser,
  listAddressesForUser,
  updateAddressForUser,
} from '../services/address.service.js';

const router = Router();
router.use(authenticate);

router.get('/', async (req, res, next) => {
  try {
    const addresses = await listAddressesForUser(req.user.id);
    return sendSuccess(res, { data: { addresses } });
  } catch (err) {
    return next(err);
  }
});

router.post('/', writeRateLimiter, async (req, res, next) => {
  try {
    const address = await createAddressForUser(req.user.id, req.body);
    return sendSuccess(res, { statusCode: 201, message: 'Delivery address saved.', data: { address } });
  } catch (err) {
    return next(err);
  }
});

router.patch('/:id', writeRateLimiter, async (req, res, next) => {
  try {
    const address = await updateAddressForUser(req.user.id, req.params.id, req.body);
    return sendSuccess(res, { message: 'Delivery address updated.', data: { address } });
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id', writeRateLimiter, async (req, res, next) => {
  try {
    const addresses = await deleteAddressForUser(req.user.id, req.params.id);
    return sendSuccess(res, { message: 'Delivery address removed.', data: { addresses } });
  } catch (err) {
    return next(err);
  }
});

export default router;
