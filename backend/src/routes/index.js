import { Router } from 'express';
import { testDatabaseConnection } from '../config/db.js';
import { sendSuccess } from '../utils/apiResponse.js';
import authRoutes from './auth.routes.js';
import productRoutes from './product.routes.js';
import aiRoutes from './ai.routes.js';
import cartRoutes from './cart.routes.js';
import wishlistRoutes from './wishlist.routes.js';
import addressRoutes from './address.routes.js';
import checkoutRoutes from './checkout.routes.js';
import orderRoutes from './order.routes.js';
import merchantRoutes from './merchant.routes.js';
import sellerRoutes from './seller.routes.js';
import rarePartsRoutes from './rareParts.routes.js';
import reviewRoutes from './review.routes.js';
import paymentRoutes from './payment.routes.js';
import adminRoutes from './admin.routes.js';
import notificationRoutes from './notification.routes.js';
import deliveryRoutes from './delivery.routes.js';
import shopRoutes from './shop.routes.js';
import communityRoutes from './community.routes.js';
import profileRoutes from './profile.routes.js';
import superAdminRoutes from './superAdmin.routes.js';
import { publicGarageRouter, garageOwnerRouter } from './garage.routes.js';
import { publicMechanicRouter, mechanicWorkspaceRouter } from './mechanic.routes.js';
import { vehicleRouter, bookingRouter } from './booking.routes.js';
import serviceNetworkRoutes from './serviceNetwork.routes.js';
import repairRoutes from './repair.routes.js';

const router = Router();

router.get('/health', async (_req, res, next) => {
  try {
    const dbStatus = await testDatabaseConnection();
    return sendSuccess(res, {
      message: 'PartsBondhu API healthy',
      data: {
        status: 'ok',
        database: dbStatus?.activeDb || 'connected',
        timestamp: new Date().toISOString(),
      },
    });
  } catch (err) {
    return next(err);
  }
});

router.use('/auth', authRoutes);
router.use('/ai', aiRoutes);
router.use('/cart', cartRoutes);
router.use('/wishlist', wishlistRoutes);
router.use('/addresses', addressRoutes);
router.use('/checkout', checkoutRoutes);
router.use('/orders', orderRoutes);
router.use('/merchant', merchantRoutes);
router.use('/seller', sellerRoutes);
router.use('/rare-parts', rarePartsRoutes);
router.use('/payments', paymentRoutes);
router.use('/admin', adminRoutes);
router.use('/super-admin', superAdminRoutes);
router.use('/profile', profileRoutes);
router.use('/notifications', notificationRoutes);
router.use('/delivery', deliveryRoutes);
router.use('/shops', shopRoutes);
router.use('/garages', publicGarageRouter);
router.use('/garage', garageOwnerRouter);
router.use('/mechanics', publicMechanicRouter);
router.use('/mechanic', mechanicWorkspaceRouter);
router.use('/vehicles', vehicleRouter);
router.use('/service-bookings', bookingRouter);
router.use('/service-network', serviceNetworkRoutes);
router.use('/', communityRoutes);
router.use('/', reviewRoutes);
router.use('/', productRoutes);
router.use('/', repairRoutes);

export default router;
