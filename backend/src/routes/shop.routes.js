import { Router } from 'express';
import { sendSuccess } from '../utils/apiResponse.js';
import { discoverShops, getShopProfileAndInventory } from '../services/shop.service.js';

const router = Router();

router.get('/', async (req, res, next) => {
  try {
    const shops = await discoverShops({
      lat: req.query.lat,
      lng: req.query.lng,
      city: req.query.city || '',
      search: req.query.search || '',
      machineType: req.query.machineType || '',
      partSearch: req.query.partSearch || '',
      sort: req.query.sort || (req.query.lat && req.query.lng ? 'distance' : 'rating'),
    });
    return sendSuccess(res, { data: { shops } });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const data = await getShopProfileAndInventory(req.params.id, {
      search: req.query.search || '',
      condition: req.query.condition || '',
    });
    return sendSuccess(res, { data });
  } catch (err) {
    return next(err);
  }
});

export default router;
