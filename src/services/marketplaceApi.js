import { apiRequest, API_BASE_URL, getStoredToken } from './apiClient';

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

  // Phase 4: Auth Lifecycle & Profile Management
  forgotPassword: (payload) => apiRequest('/auth/forgot-password', { method: 'POST', body: payload }),
  resetPassword: (payload) => apiRequest('/auth/reset-password', { method: 'POST', body: payload }),
  changePassword: (payload) => apiRequest('/auth/change-password', { method: 'POST', body: payload }),
  getProfile: () => apiRequest('/profile'),
  updateProfile: (payload) => apiRequest('/profile', { method: 'PATCH', body: payload }),
  uploadProfileAvatar: (formData) => apiRequest('/profile/avatar', { method: 'POST', body: formData }),
  getPublicSystemStatus: () => apiRequest('/system/public-status'),

  // Phase 4: Super Admin Command Center
  getSuperAdminOverview: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    ).toString();
    return apiRequest(`/super-admin/overview${qs ? `?${qs}` : ''}`);
  },
  getSuperAdminUsers: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    ).toString();
    return apiRequest(`/super-admin/users${qs ? `?${qs}` : ''}`);
  },
  getSuperAdminUserDetail: (id) => apiRequest(`/super-admin/users/${id}`),
  updateSuperAdminUserStatus: (id, payload) =>
    apiRequest(`/super-admin/users/${id}/status`, { method: 'PATCH', body: payload }),
  getSuperAdminOrders: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    ).toString();
    return apiRequest(`/super-admin/orders${qs ? `?${qs}` : ''}`);
  },
  getSuperAdminOrderDetail: (id) => apiRequest(`/super-admin/orders/${id}`),
  getSuperAdminProducts: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    ).toString();
    return apiRequest(`/super-admin/products${qs ? `?${qs}` : ''}`);
  },
  getSuperAdminPayments: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    ).toString();
    return apiRequest(`/super-admin/payments${qs ? `?${qs}` : ''}`);
  },
  getSuperAdminShipments: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    ).toString();
    return apiRequest(`/super-admin/shipments${qs ? `?${qs}` : ''}`);
  },
  getSuperAdminAuditLogs: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    ).toString();
    return apiRequest(`/super-admin/audit-logs${qs ? `?${qs}` : ''}`);
  },
  getSuperAdminDbHealth: () => apiRequest('/super-admin/database/health'),
  getSuperAdminDbTables: () => apiRequest('/super-admin/database/tables'),
  getSuperAdminDbBackups: () => apiRequest('/super-admin/database/backups'),
  createSuperAdminDbBackup: (payload) =>
    apiRequest('/super-admin/database/backups', { method: 'POST', body: payload }),
  restoreSuperAdminDbBackup: (payload) =>
    apiRequest('/super-admin/database/restore', { method: 'POST', body: payload }),
  getSuperAdminSettings: () => apiRequest('/super-admin/settings'),
  updateSuperAdminSettings: (payload) =>
    apiRequest('/super-admin/settings', { method: 'PATCH', body: payload }),

  // Phase 5 — Garage & Mechanic Service Network + Customer Vehicles + Bookings
  getServiceNetworkMeta: () => apiRequest('/service-network/meta'),
  getGarages: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    ).toString();
    return apiRequest(`/garages${qs ? `?${qs}` : ''}`);
  },
  getGarageDetail: (id) => apiRequest(`/garages/${encodeURIComponent(id)}`),
  getMechanics: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    ).toString();
    return apiRequest(`/mechanics${qs ? `?${qs}` : ''}`);
  },
  getMechanicDetail: (id) => apiRequest(`/mechanics/${encodeURIComponent(id)}`),

  // Customer Vehicles & Service Bookings
  getCustomerVehicles: () => apiRequest('/vehicles'),
  createCustomerVehicle: (payload) => apiRequest('/vehicles', { method: 'POST', body: payload }),
  updateCustomerVehicle: (id, payload) =>
    apiRequest(`/vehicles/${encodeURIComponent(id)}`, { method: 'PATCH', body: payload }),
  deleteCustomerVehicle: (id) =>
    apiRequest(`/vehicles/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  getServiceBookings: () => apiRequest('/service-bookings'),
  createServiceBooking: (formDataOrPayload) =>
    apiRequest('/service-bookings', { method: 'POST', body: formDataOrPayload }),
  getServiceBookingDetail: (id) => apiRequest(`/service-bookings/${encodeURIComponent(id)}`),
  transitionServiceBooking: (id, payload) =>
    apiRequest(`/service-bookings/${encodeURIComponent(id)}/status`, { method: 'PATCH', body: payload }),
  submitServiceBookingReview: (id, payload) =>
    apiRequest(`/service-bookings/${encodeURIComponent(id)}/review`, { method: 'POST', body: payload }),

  // Garage Owner Workspace
  getOwnedGarageWorkspace: () => apiRequest('/garage/profile'),
  saveOwnedGarageProfile: (payload) => apiRequest('/garage/profile', { method: 'POST', body: payload }),
  uploadGarageMedia: (formData) => apiRequest('/garage/media', { method: 'POST', body: formData }),
  uploadGarageVerificationDoc: (formData) => apiRequest('/garage/documents', { method: 'POST', body: formData }),
  createGarageService: (payload) => apiRequest('/garage/services', { method: 'POST', body: payload }),
  updateGarageService: (serviceId, payload) =>
    apiRequest(`/garage/services/${encodeURIComponent(serviceId)}`, { method: 'PATCH', body: payload }),
  deleteGarageService: (serviceId) =>
    apiRequest(`/garage/services/${encodeURIComponent(serviceId)}`, { method: 'DELETE' }),
  inviteOrRegisterGarageMechanic: (payload) =>
    apiRequest('/garage/team/invite', { method: 'POST', body: payload }),
  removeGarageTeamMember: (membershipId) =>
    apiRequest(`/garage/team/${encodeURIComponent(membershipId)}/remove`, { method: 'PATCH' }),
  getGarageOwnerBookings: () => apiRequest('/garage/bookings'),

  // Mechanic Workspace
  getMechanicWorkspace: () => apiRequest('/mechanic/profile'),
  saveMechanicProfile: (payload) => apiRequest('/mechanic/profile', { method: 'POST', body: payload }),
  uploadMechanicPhoto: (formData) => apiRequest('/mechanic/photo', { method: 'POST', body: formData }),
  createMechanicSkill: (payload) => apiRequest('/mechanic/skills', { method: 'POST', body: payload }),
  updateMechanicSkill: (skillId, payload) =>
    apiRequest(`/mechanic/skills/${encodeURIComponent(skillId)}`, { method: 'PATCH', body: payload }),
  deleteMechanicSkill: (skillId) =>
    apiRequest(`/mechanic/skills/${encodeURIComponent(skillId)}`, { method: 'DELETE' }),
  updateMechanicAvailability: (slots) =>
    apiRequest('/mechanic/availability', { method: 'PUT', body: { slots } }),
  uploadMechanicVerificationDoc: (formData) =>
    apiRequest('/mechanic/documents', { method: 'POST', body: formData }),
  respondMechanicInvitation: (membershipId, decision) =>
    apiRequest(`/mechanic/invitations/${encodeURIComponent(membershipId)}`, {
      method: 'PATCH',
      body: { decision },
    }),
  getMechanicBookings: () => apiRequest('/mechanic/bookings'),

  // Admin & Super Admin Provider Verification & Service Booking Oversight
  getAdminProviders: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    ).toString();
    return apiRequest(`/admin/providers${qs ? `?${qs}` : ''}`);
  },
  updateGarageVerificationAdmin: (id, payload) =>
    apiRequest(`/admin/providers/garages/${encodeURIComponent(id)}/verification`, {
      method: 'PATCH',
      body: payload,
    }),
  updateMechanicVerificationAdmin: (id, payload) =>
    apiRequest(`/admin/providers/mechanics/${encodeURIComponent(id)}/verification`, {
      method: 'PATCH',
      body: payload,
    }),
  reviewProviderDocAdmin: (kind, docId, payload) =>
    apiRequest(`/admin/providers/documents/${encodeURIComponent(kind)}/${encodeURIComponent(docId)}`, {
      method: 'PATCH',
      body: payload,
    }),
  getAdminServiceBookings: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    ).toString();
    return apiRequest(`/admin/service-bookings${qs ? `?${qs}` : ''}`);
  },

  getSuperAdminProviders: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    ).toString();
    return apiRequest(`/super-admin/providers${qs ? `?${qs}` : ''}`);
  },
  updateGarageVerificationSuperAdmin: (id, payload) =>
    apiRequest(`/super-admin/providers/garages/${encodeURIComponent(id)}/verification`, {
      method: 'PATCH',
      body: payload,
    }),
  updateMechanicVerificationSuperAdmin: (id, payload) =>
    apiRequest(`/super-admin/providers/mechanics/${encodeURIComponent(id)}/verification`, {
      method: 'PATCH',
      body: payload,
    }),
  reviewProviderDocSuperAdmin: (kind, docId, payload) =>
    apiRequest(`/super-admin/providers/documents/${encodeURIComponent(kind)}/${encodeURIComponent(docId)}`, {
      method: 'PATCH',
      body: payload,
    }),
  getSuperAdminServiceBookings: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    ).toString();
    return apiRequest(`/super-admin/service-bookings${qs ? `?${qs}` : ''}`);
  },
  getSuperAdminDbMeta: () => apiRequest('/super-admin/db/meta'),
  getSuperAdminAllRecords: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    ).toString();
    return apiRequest(`/super-admin/db/all${qs ? `?${qs}` : ''}`);
  },
  getSuperAdminProductDetail: (id) => apiRequest(`/super-admin/products/${encodeURIComponent(id)}`),
  updateSuperAdminProduct: (id, formDataOrPayload) =>
    apiRequest(`/super-admin/products/${encodeURIComponent(id)}`, { method: 'PATCH', body: formDataOrPayload }),
  getSuperAdminGarages: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    ).toString();
    return apiRequest(`/super-admin/garages${qs ? `?${qs}` : ''}`);
  },
  getSuperAdminGarageDetail: (id) => apiRequest(`/super-admin/garages/${encodeURIComponent(id)}`),
  updateSuperAdminGarage: (id, formDataOrPayload) =>
    apiRequest(`/super-admin/garages/${encodeURIComponent(id)}`, { method: 'PATCH', body: formDataOrPayload }),
  getSuperAdminMechanics: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    ).toString();
    return apiRequest(`/super-admin/mechanics${qs ? `?${qs}` : ''}`);
  },
  getSuperAdminMechanicDetail: (id) => apiRequest(`/super-admin/mechanics/${encodeURIComponent(id)}`),
  updateSuperAdminMechanic: (id, formDataOrPayload) =>
    apiRequest(`/super-admin/mechanics/${encodeURIComponent(id)}`, { method: 'PATCH', body: formDataOrPayload }),
  getSuperAdminMerchants: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    ).toString();
    return apiRequest(`/super-admin/merchants${qs ? `?${qs}` : ''}`);
  },
  updateSuperAdminMerchant: (id, payload) =>
    apiRequest(`/super-admin/merchants/${encodeURIComponent(id)}`, { method: 'PATCH', body: payload }),

  // --- Phase 6: Repair Management, Job Cards, Estimates, Invoices, Warranties & Vehicle History ---
  getRepairJobs: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    ).toString();
    return apiRequest(`/repair-jobs${qs ? `?${qs}` : ''}`);
  },
  createRepairJob: (payload) => apiRequest('/repair-jobs', { method: 'POST', body: payload }),
  getRepairJobById: (id) => apiRequest(`/repair-jobs/${encodeURIComponent(id)}`),
  updateRepairDiagnosis: (id, payload) =>
    apiRequest(`/repair-jobs/${encodeURIComponent(id)}/diagnosis`, { method: 'PATCH', body: payload }),
  transitionRepairJobStatus: (id, status, note = '') =>
    apiRequest(`/repair-jobs/${encodeURIComponent(id)}/status`, { method: 'PATCH', body: { status, note } }),
  addRepairTask: (jobId, payload) =>
    apiRequest(`/repair-jobs/${encodeURIComponent(jobId)}/tasks`, { method: 'POST', body: payload }),
  updateRepairTask: (jobId, taskId, payload) =>
    apiRequest(`/repair-jobs/${encodeURIComponent(jobId)}/tasks/${encodeURIComponent(taskId)}`, { method: 'PATCH', body: payload }),
  deleteRepairTask: (jobId, taskId) =>
    apiRequest(`/repair-jobs/${encodeURIComponent(jobId)}/tasks/${encodeURIComponent(taskId)}`, { method: 'DELETE' }),
  uploadRepairAttachment: (jobId, formData) =>
    apiRequest(`/repair-jobs/${encodeURIComponent(jobId)}/attachments`, { method: 'POST', body: formData }),
  addRepairPart: (jobId, payload) =>
    apiRequest(`/repair-jobs/${encodeURIComponent(jobId)}/parts`, { method: 'POST', body: payload }),
  updateRepairPart: (jobId, partRowId, payload) =>
    apiRequest(`/repair-jobs/${encodeURIComponent(jobId)}/parts/${encodeURIComponent(partRowId)}`, { method: 'PATCH', body: payload }),
  deleteRepairPart: (jobId, partRowId) =>
    apiRequest(`/repair-jobs/${encodeURIComponent(jobId)}/parts/${encodeURIComponent(partRowId)}`, { method: 'DELETE' }),
  orderRepairParts: (jobId, payload = {}) =>
    apiRequest(`/repair-jobs/${encodeURIComponent(jobId)}/parts/order`, { method: 'POST', body: payload }),
  addRepairLabour: (jobId, payload) =>
    apiRequest(`/repair-jobs/${encodeURIComponent(jobId)}/labour`, { method: 'POST', body: payload }),
  deleteRepairLabour: (jobId, labourId) =>
    apiRequest(`/repair-jobs/${encodeURIComponent(jobId)}/labour/${encodeURIComponent(labourId)}`, { method: 'DELETE' }),

  createRepairEstimate: (jobId, payload) =>
    apiRequest(`/repair-jobs/${encodeURIComponent(jobId)}/estimates`, { method: 'POST', body: payload }),
  sendRepairEstimate: (estimateId) =>
    apiRequest(`/repair-estimates/${encodeURIComponent(estimateId)}/send`, { method: 'POST' }),
  respondRepairEstimate: (estimateId, payload) =>
    apiRequest(`/repair-estimates/${encodeURIComponent(estimateId)}/respond`, { method: 'POST', body: payload }),

  generateRepairInvoice: (jobId, payload = {}) =>
    apiRequest(`/repair-jobs/${encodeURIComponent(jobId)}/invoices`, { method: 'POST', body: payload }),
  getRepairInvoices: () => apiRequest('/repair-invoices'),
  getRepairInvoiceById: (id) => apiRequest(`/repair-invoices/${encodeURIComponent(id)}`),
  payRepairInvoice: (invoiceId, payload) =>
    apiRequest(`/repair-invoices/${encodeURIComponent(invoiceId)}/payments`, { method: 'POST', body: payload }),
  verifyRepairPayment: (paymentId) =>
    apiRequest(`/repair-payments/${encodeURIComponent(paymentId)}/verify`, { method: 'PATCH' }),

  issueRepairWarranty: (jobId, payload) =>
    apiRequest(`/repair-jobs/${encodeURIComponent(jobId)}/warranties`, { method: 'POST', body: payload }),
  getRepairWarranties: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    ).toString();
    return apiRequest(`/repair-warranties${qs ? `?${qs}` : ''}`);
  },
  submitWarrantyClaim: (warrantyId, payload) =>
    apiRequest(`/repair-warranties/${encodeURIComponent(warrantyId)}/claims`, { method: 'POST', body: payload }),
  reviewWarrantyClaim: (claimId, payload) =>
    apiRequest(`/repair-warranty-claims/${encodeURIComponent(claimId)}/review`, { method: 'PATCH', body: payload }),

  getVehicleRepairHistory: (vehicleId) =>
    apiRequest(`/vehicles/${encodeURIComponent(vehicleId)}/history`),
  getGarageRepairAnalytics: () => apiRequest('/repair-analytics/garage'),
  getAdminRepairOverview: () => apiRequest('/admin/repairs/overview'),
  getSuperAdminRepairOverview: () => apiRequest('/super-admin/repairs/overview'),
};

export async function downloadProtectedPdf(apiPath, fallbackFilename = 'partsbondhu-invoice.pdf') {
  const token = getStoredToken();
  const res = await fetch(`${API_BASE_URL}${apiPath}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    throw new Error('Unable to authorize PDF invoice download.');
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fallbackFilename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function fetchPrivateDocumentUrl(viewPath) {
  const token = typeof window !== 'undefined' ? window.localStorage.getItem('partsbondhu_token') : null;
  const res = await fetch(viewPath, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    throw new Error('Unable to authorize document preview.');
  }
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}
