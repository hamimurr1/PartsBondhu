import { apiRequest } from './apiClient';

export const marketplaceApi = {
  // Cart
  getCart: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return apiRequest(`/cart${qs ? `?${qs}` : ''}`);
  },
  addCartItem: (productId, quantity = 1) =>
    apiRequest('/cart/items', { method: 'POST', body: { productId, quantity } }),
  updateCartItem: (itemId, quantity) =>
    apiRequest(`/cart/items/${itemId}`, { method: 'PATCH', body: { quantity } }),
  removeCartItem: (itemId) =>
    apiRequest(`/cart/items/${itemId}`, { method: 'DELETE' }),
  clearCart: () => apiRequest('/cart', { method: 'DELETE' }),

  // Wishlist
  getWishlist: () => apiRequest('/wishlist'),
  addWishlistItem: (productId) => apiRequest(`/wishlist/${productId}`, { method: 'POST' }),
  removeWishlistItem: (productId) => apiRequest(`/wishlist/${productId}`, { method: 'DELETE' }),

  // Addresses & Checkout
  getAddresses: () => apiRequest('/addresses'),
  createAddress: (payload) => apiRequest('/addresses', { method: 'POST', body: payload }),
  updateAddress: (id, payload) => apiRequest(`/addresses/${id}`, { method: 'PATCH', body: payload }),
  deleteAddress: (id) => apiRequest(`/addresses/${id}`, { method: 'DELETE' }),
  validateCheckout: (payload) => apiRequest('/checkout/validate', { method: 'POST', body: payload }),

  // Orders
  createOrder: (payload) => apiRequest('/orders', { method: 'POST', body: payload }),
  getOrders: () => apiRequest('/orders'),
  getOrderById: (id) => apiRequest(`/orders/${id}`),
  cancelOrder: (id, reason) => apiRequest(`/orders/${id}/cancel`, { method: 'PATCH', body: { reason } }),

  // Payments (COD & Sandbox Demo)
  initiatePayment: (payload) => apiRequest('/payments/initiate', { method: 'POST', body: payload }),
  verifyPayment: (payload) => apiRequest('/payments/verify', { method: 'POST', body: payload }),
  getOrderPayments: (orderId) => apiRequest(`/payments/${orderId}`),

  // Merchant Operations
  getMerchantProfile: () => apiRequest('/merchant/profile'),
  updateMerchantProfile: (payload) => apiRequest('/merchant/profile', { method: 'PATCH', body: payload }),
  getMerchantProducts: () => apiRequest('/merchant/products'),
  createMerchantProduct: (payload) => apiRequest('/merchant/products', { method: 'POST', body: payload }),
  updateMerchantProduct: (id, payload) => apiRequest(`/merchant/products/${id}`, { method: 'PATCH', body: payload }),
  deleteMerchantProduct: (id) => apiRequest(`/merchant/products/${id}`, { method: 'DELETE' }),
  getMerchantOrders: () => apiRequest('/merchant/orders'),
  updateMerchantOrderStatus: (id, payload) =>
    apiRequest(`/merchant/orders/${id}/status`, { method: 'PATCH', body: payload }),
  getMerchantAnalytics: () => apiRequest('/merchant/analytics'),

  // Individual Seller Operations
  getSellerProfile: () => apiRequest('/seller/profile'),
  updateSellerProfile: (payload) => apiRequest('/seller/profile', { method: 'PATCH', body: payload }),
  getSellerListings: () => apiRequest('/seller/listings'),
  createSellerListing: (payload) => apiRequest('/seller/listings', { method: 'POST', body: payload }),
  updateSellerListing: (id, payload) => apiRequest(`/seller/listings/${id}`, { method: 'PATCH', body: payload }),
  deleteSellerListing: (id) => apiRequest(`/seller/listings/${id}`, { method: 'DELETE' }),
  getSellerOrders: () => apiRequest('/seller/orders'),
  updateSellerOrderStatus: (id, payload) =>
    apiRequest(`/seller/orders/${id}/status`, { method: 'PATCH', body: payload }),
  getSellerAnalytics: () => apiRequest('/seller/analytics'),

  // Rare Parts Marketplace
  getRareRequests: () => apiRequest('/rare-parts/requests'),
  createRareRequest: (payload) => apiRequest('/rare-parts/requests', { method: 'POST', body: payload }),
  submitRareOffer: (requestId, payload) =>
    apiRequest(`/rare-parts/requests/${requestId}/offers`, { method: 'POST', body: payload }),
  updateRareOffer: (offerId, payload) =>
    apiRequest(`/rare-parts/offers/${offerId}`, { method: 'PATCH', body: payload }),

  // Verified Reviews
  getProductReviews: (productId) => apiRequest(`/products/${productId}/reviews`),
  createProductReview: (productId, payload) =>
    apiRequest(`/products/${productId}/reviews`, { method: 'POST', body: payload }),
  updateReview: (reviewId, payload) => apiRequest(`/reviews/${reviewId}`, { method: 'PATCH', body: payload }),
  deleteReview: (reviewId) => apiRequest(`/reviews/${reviewId}`, { method: 'DELETE' }),

  // Phase 3: Notifications
  getNotifications: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return apiRequest(`/notifications${qs ? `?${qs}` : ''}`);
  },
  markNotificationRead: (id) => apiRequest(`/notifications/${id}/read`, { method: 'PATCH' }),
  markAllNotificationsRead: () => apiRequest('/notifications/read-all', { method: 'PATCH' }),
  getNotificationPreferences: () => apiRequest('/notifications/preferences'),
  updateNotificationPreferences: (payload) =>
    apiRequest('/notifications/preferences', { method: 'PATCH', body: payload }),
  registerDeviceToken: (payload) => apiRequest('/notifications/devices', { method: 'POST', body: payload }),

  // Phase 3: Delivery & Courier
  getCouriers: () => apiRequest('/delivery/couriers'),
  getAllCouriersAdmin: () => apiRequest('/delivery/couriers/all'),
  createCourierPartner: (payload) => apiRequest('/delivery/couriers', { method: 'POST', body: payload }),
  updateCourierPartner: (id, payload) => apiRequest(`/delivery/couriers/${id}`, { method: 'PATCH', body: payload }),
  updateShippingConfig: (payload) => apiRequest('/delivery/shipping-config', { method: 'PATCH', body: payload }),
  getShipments: () => apiRequest('/delivery/shipments'),
  trackShipment: (identifier) => apiRequest(`/delivery/shipments/track/${encodeURIComponent(identifier)}`),
  assignShipment: (payload) => apiRequest('/delivery/shipments', { method: 'POST', body: payload }),
  updateShipmentStatus: (id, payload) =>
    apiRequest(`/delivery/shipments/${id}/status`, { method: 'PATCH', body: payload }),

  // Phase 3: Shop Discovery & Location
  discoverShops: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    ).toString();
    return apiRequest(`/shops${qs ? `?${qs}` : ''}`);
  },
  getShopDetail: (shopId, params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    ).toString();
    return apiRequest(`/shops/${shopId}${qs ? `?${qs}` : ''}`);
  },

  // Phase 3: Public Banners & Customer Complaints
  getActiveBanners: () => apiRequest('/banners'),
  submitComplaint: (payload) => apiRequest('/complaints', { method: 'POST', body: payload }),

  // Phase 3: Admin Control Center
  getAdminOverview: () => apiRequest('/admin/overview'),
  getAdminUsers: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    ).toString();
    return apiRequest(`/admin/users${qs ? `?${qs}` : ''}`);
  },
  updateAdminUser: (id, payload) => apiRequest(`/admin/users/${id}`, { method: 'PATCH', body: payload }),
  getAdminSellersOverview: () => apiRequest('/admin/sellers-overview'),
  updateMerchantApproval: (id, approvalStatus) =>
    apiRequest(`/admin/merchants/${id}/approval`, { method: 'PATCH', body: { approvalStatus } }),
  updateSellerApproval: (id, approvalStatus) =>
    apiRequest(`/admin/sellers/${id}/approval`, { method: 'PATCH', body: { approvalStatus } }),
  getAdminProducts: () => apiRequest('/admin/products'),
  updateProductApproval: (id, approvalStatus) =>
    apiRequest(`/admin/products/${id}/approval`, { method: 'PATCH', body: { approvalStatus } }),
  getAdminOrdersPayments: () => apiRequest('/admin/orders-payments'),
  processAdminRefund: (orderId, payload) =>
    apiRequest(`/admin/orders/${orderId}/refund`, { method: 'PATCH', body: payload }),
  getAdminTaxonomies: () => apiRequest('/admin/taxonomies'),
  upsertAdminTaxonomy: (kind, payload) =>
    apiRequest(`/admin/taxonomies/${kind}`, { method: 'POST', body: payload }),
  updateRareRequestStatusAdmin: (id, status) =>
    apiRequest(`/admin/rare-requests/${id}/status`, { method: 'PATCH', body: { status } }),
  getAdminModeration: () => apiRequest('/admin/moderation'),
  moderateReview: (id, status) =>
    apiRequest(`/admin/reviews/${id}/moderation`, { method: 'PATCH', body: { status } }),
  resolveComplaint: (id, payload) => apiRequest(`/admin/complaints/${id}`, { method: 'PATCH', body: payload }),
  getAdminBanners: () => apiRequest('/admin/banners'),
  createAdminBanner: (payload) => apiRequest('/admin/banners', { method: 'POST', body: payload }),
  updateAdminBanner: (id, payload) => apiRequest(`/admin/banners/${id}`, { method: 'PATCH', body: payload }),
  deleteAdminBanner: (id) => apiRequest(`/admin/banners/${id}`, { method: 'DELETE' }),
  sendAdminAnnouncement: (payload) => apiRequest('/admin/announcements', { method: 'POST', body: payload }),
  getAdminAuditLogs: () => apiRequest('/admin/audit-logs'),
};
