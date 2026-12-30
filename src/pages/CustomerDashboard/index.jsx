import React, { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { 
  Package, ShoppingBag, Heart, MapPin, Settings, 
  Bell, Star, LogOut, CheckCircle, Clock, Truck, 
  ExternalLink, User, Plus, Trash2, ArrowRight, Wrench, Calendar 
} from 'lucide-react';
import ProductCard from '../../components/products/ProductCard';
import ProfileManager from '../../components/profile/ProfileManager';
import RoleRepairWorkspace from '../../components/repairs/RoleRepairWorkspace';
import {
  RescheduleStatusBanner,
  RescheduleRequestForm,
  BookingHistoryAccordion,
  BOOKING_TIME_SLOTS,
  formatShortDate,
  getDhakaTodayDate,
} from '../../components/bookings/BookingRescheduleWidgets';
import { useAuth } from '../../context/AuthContext';
import { useMarketplace } from '../../context/MarketplaceContext';
import { marketplaceApi } from '../../services/marketplaceApi';

export default function CustomerDashboard() {
  const [searchParams, setSearchParams] = useSearchParams();
  const currentTab = searchParams.get('tab') || 'overview';

  const { user, authSource, logout, showToast } = useAuth();
  const {
    orders,
    cancelOrder,
    wishlist,
    products,
    addresses,
    addAddress,
    updateAddress,
    deleteAddress,
    formatPrice,
  } = useMarketplace();

  const [trackQuery, setTrackQuery] = useState(orders[0]?.trackingNumber || 'PB-BD-441092');
  const [liveShipment, setLiveShipment] = useState(null);
  const [notifPrefs, setNotifPrefs] = useState({
    inAppEnabled: true,
    emailEnabled: true,
    pushEnabled: true,
    orderUpdates: true,
    paymentUpdates: true,
    rareOfferAlerts: true,
    promotions: true,
  });
  const [complaintForm, setComplaintForm] = useState({ orderId: '', subject: '', category: 'delivery_issue', description: '' });
  const [vehicles, setVehicles] = useState([]);
  const [serviceBookings, setServiceBookings] = useState([]);
  const [vehicleForm, setVehicleForm] = useState({
    machineCategoryId: 'motorcycles',
    brandName: '',
    modelName: '',
    vehicleYear: '2022',
    registrationNo: '',
    fuelType: 'petrol',
    isDefault: true,
  });
  const [reviewForm, setReviewForm] = useState({ bookingId: '', rating: 5, comment: '' });
  const [rescheduleForm, setRescheduleForm] = useState({
    bookingId: '',
    proposedDate: '',
    proposedTimeSlot: '03:00 PM',
    note: '',
  });
  const [bookingSubmitting, setBookingSubmitting] = useState(false);

  const loadCustomerServiceData = () => {
    if (authSource !== 'api') return;
    marketplaceApi.getCustomerVehicles().then((r) => r?.data?.vehicles && setVehicles(r.data.vehicles)).catch(() => {});
    marketplaceApi.getServiceBookings().then((r) => r?.data?.bookings && setServiceBookings(r.data.bookings)).catch(() => {});
  };

  useEffect(() => {
    if (authSource !== 'api') return;
    loadCustomerServiceData();
    marketplaceApi
      .getNotificationPreferences()
      .then((res) => {
        if (res?.data?.preferences) setNotifPrefs(res.data.preferences);
      })
      .catch(() => {});
  }, [authSource]);

  const handleTrackLookup = async (idToLookup) => {
    const q = (idToLookup || trackQuery).trim();
    if (!q || authSource !== 'api') return;
    try {
      const res = await marketplaceApi.trackShipment(q);
      if (res?.data?.shipment) setLiveShipment(res.data.shipment);
    } catch {
      setLiveShipment(null);
    }
  };

  const handleToggleNotifPref = async (key) => {
    const next = { ...notifPrefs, [key]: !notifPrefs[key] };
    setNotifPrefs(next);
    if (authSource === 'api') {
      try {
        await marketplaceApi.updateNotificationPreferences({ [key]: next[key] });
        showToast('Notification preference updated.');
      } catch {
        // revert silently if network error
      }
    }
  };

  const handleSaveVehicle = async (e) => {
    e.preventDefault();
    try {
      const res = await marketplaceApi.createCustomerVehicle(vehicleForm);
      if (res?.data?.vehicles) setVehicles(res.data.vehicles);
      setVehicleForm({ ...vehicleForm, brandName: '', modelName: '', registrationNo: '' });
      showToast('Vehicle added to your saved garage!');
    } catch (err) {
      showToast(err.message || 'Unable to save vehicle.', 'error');
    }
  };

  const handleDeleteVehicle = async (id) => {
    try {
      const res = await marketplaceApi.deleteCustomerVehicle(id);
      if (res?.data?.vehicles) setVehicles(res.data.vehicles);
      showToast('Vehicle removed.');
    } catch (err) {
      showToast(err.message || 'Failed to delete vehicle.', 'error');
    }
  };

  const handleServiceBookingUpdate = async (bookingId, payload) => {
    setBookingSubmitting(true);
    try {
      await marketplaceApi.transitionServiceBooking(bookingId, payload);
      showToast(
        payload?.status === 'reschedule_requested'
          ? 'Reschedule request submitted for garage approval.'
          : 'Service booking updated.'
      );
      setRescheduleForm({ bookingId: '', proposedDate: '', proposedTimeSlot: '03:00 PM', note: '' });
      loadCustomerServiceData();
    } catch (err) {
      showToast(err.message || 'Unable to update booking.', 'error');
    } finally {
      setBookingSubmitting(false);
    }
  };

  const openCustomerRescheduleForm = (bk) => {
    const today = getDhakaTodayDate();
    const curDate = formatShortDate(bk.scheduledDate || bk.preferredDate);
    const defaultDate = curDate && curDate >= today ? curDate : today;
    const curSlot = bk.scheduledTimeSlot || bk.preferredTimeSlot || '';
    const altSlot = BOOKING_TIME_SLOTS.find((s) => s.toLowerCase() !== curSlot.toLowerCase()) || '03:00 PM';
    setRescheduleForm({
      bookingId: bk.id,
      proposedDate: defaultDate,
      proposedTimeSlot: altSlot,
      note: '',
    });
  };

  const handleSubmitProviderReview = async (e) => {
    e.preventDefault();
    try {
      await marketplaceApi.submitServiceBookingReview(reviewForm.bookingId, {
        rating: Number(reviewForm.rating),
        comment: reviewForm.comment,
      });
      showToast('Verified service review submitted!');
      setReviewForm({ bookingId: '', rating: 5, comment: '' });
      loadCustomerServiceData();
    } catch (err) {
      showToast(err.message || 'Unable to submit review.', 'error');
    }
  };

  const handleSubmitComplaint = async (e) => {
    e.preventDefault();
    try {
      await marketplaceApi.submitComplaint(complaintForm);
      showToast('Support ticket submitted to PartsBondhu Admin team.');
      setComplaintForm({ orderId: '', subject: '', category: 'delivery_issue', description: '' });
    } catch (err) {
      showToast(err.message || 'Unable to submit support ticket.', 'error');
    }
  };
  const [showAddAddress, setShowAddAddress] = useState(false);
  const [addrForm, setAddrForm] = useState({
    label: 'Garage / Workshop',
    recipientName: user?.name || '',
    phone: user?.phone || '+880 17',
    city: 'Dhaka',
    streetAddress: '',
    isDefault: false,
  });

  const trackedOrder =
    orders.find((o) => o.trackingNumber?.toLowerCase() === trackQuery.trim().toLowerCase() || o.id?.toLowerCase() === trackQuery.trim().toLowerCase()) ||
    orders[0];

  const handleSaveAddress = async (e) => {
    e.preventDefault();
    try {
      await addAddress(addrForm);
      setShowAddAddress(false);
      setAddrForm({ ...addrForm, streetAddress: '' });
    } catch (err) {
      showToast(err.message || 'Unable to save address.', 'error');
    }
  };

  // Wishlisted products
  const wishlistedProducts = products.filter((p) => wishlist.includes(p.id));

  const setTab = (tabName) => {
    setSearchParams({ tab: tabName });
  };

  const navItems = [
    { id: 'overview', label: 'Dashboard Overview', icon: <Package className="w-4 h-4" /> },
    { id: 'orders', label: 'My Orders', icon: <ShoppingBag className="w-4 h-4" /> },
    { id: 'bookings', label: 'Service Bookings', icon: <Calendar className="w-4 h-4" /> },
    { id: 'repairs', label: 'Repairs & Invoices', icon: <Wrench className="w-4 h-4" /> },
    { id: 'vehicles', label: 'My Vehicles', icon: <Wrench className="w-4 h-4" /> },
    { id: 'track', label: 'Track Order', icon: <Truck className="w-4 h-4" /> },
    { id: 'wishlist', label: 'Wishlist Items', icon: <Heart className="w-4 h-4" /> },
    { id: 'addresses', label: 'Saved Addresses', icon: <MapPin className="w-4 h-4" /> },
    { id: 'reviews', label: 'My Reviews', icon: <Star className="w-4 h-4" /> },
    { id: 'settings', label: 'Account Settings', icon: <Settings className="w-4 h-4" /> }
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* SIDEBAR NAVIGATION */}
        <div className="lg:col-span-3 bg-white rounded-3xl p-6 border border-slate-200 shadow-card space-y-6">
          {/* User Brief */}
          <div className="flex items-center gap-3 pb-6 border-b border-slate-100">
            <img
              src={user?.avatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&q=80'}
              alt={user?.name}
              className="w-12 h-12 rounded-2xl object-cover ring-2 ring-brand-orange/30"
            />
            <div className="overflow-hidden">
              <h3 className="font-heading font-bold text-sm text-navy-950 truncate">{user?.name || 'Customer'}</h3>
              <p className="text-xs text-slate-400 truncate">{user?.email}</p>
              <span className="inline-block mt-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-orange-50 text-brand-orange border border-brand-orange/20">
                Customer Account
              </span>
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="space-y-1">
            {navItems.map((item) => {
              const isActive = currentTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setTab(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                    isActive
                      ? 'bg-navy-900 text-white shadow-sm font-bold'
                      : 'text-slate-600 hover:text-navy-900 hover:bg-slate-50'
                  }`}
                >
                  <span className={isActive ? 'text-brand-orange' : 'text-slate-400'}>{item.icon}</span>
                  <span>{item.label}</span>
                  {item.id === 'wishlist' && wishlist.length > 0 && (
                    <span className="ml-auto px-2 py-0.5 rounded-full text-[10px] bg-brand-orange text-white">
                      {wishlist.length}
                    </span>
                  )}
                  {item.id === 'orders' && orders.length > 0 && (
                    <span className="ml-auto px-2 py-0.5 rounded-full text-[10px] bg-slate-100 text-slate-700">
                      {orders.length}
                    </span>
                  )}
                </button>
              );
            })}

            <button
              onClick={logout}
              className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-rose-500 hover:bg-rose-50 transition-colors pt-4 border-t border-slate-100 mt-4"
            >
              <LogOut className="w-4 h-4" />
              <span>Log Out</span>
            </button>
          </nav>
        </div>

        {/* MAIN DASHBOARD CONTENT */}
        <div className="lg:col-span-9 space-y-6">
          
          {/* TAB 1: OVERVIEW */}
          {currentTab === 'overview' && (
            <div className="space-y-6">
              {/* Summary Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-card">
                  <span className="text-[11px] font-bold uppercase text-slate-400">Total Orders</span>
                  <div className="font-heading font-black text-2xl sm:text-3xl text-navy-950 mt-1">
                    {orders.length}
                  </div>
                  <span className="text-[10px] text-emerald-600 font-semibold block mt-1">Lifetime Purchases</span>
                </div>

                <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-card">
                  <span className="text-[11px] font-bold uppercase text-slate-400">In Transit</span>
                  <div className="font-heading font-black text-2xl sm:text-3xl text-brand-orange mt-1">
                    {orders.filter((o) => ['pending', 'confirmed', 'processing', 'shipped'].includes(String(o.status || '').toLowerCase())).length}
                  </div>
                  <span className="text-[10px] text-slate-400 font-semibold block mt-1">Active Deliveries</span>
                </div>

                <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-card">
                  <span className="text-[11px] font-bold uppercase text-slate-400">Wishlist</span>
                  <div className="font-heading font-black text-2xl sm:text-3xl text-brand-cyan mt-1">
                    {wishlist.length}
                  </div>
                  <span className="text-[10px] text-slate-400 font-semibold block mt-1">Saved for later</span>
                </div>

                <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-card">
                  <span className="text-[11px] font-bold uppercase text-slate-400">Saved Addresses</span>
                  <div className="font-heading font-black text-2xl sm:text-3xl text-slate-800 mt-1">
                    {addresses.length}
                  </div>
                  <span className="text-[10px] text-slate-400 font-semibold block mt-1">Garage & Home</span>
                </div>
              </div>

              {/* Recent Orders Overview */}
              <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-card space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <h3 className="font-heading font-bold text-base text-navy-950">Recent Orders</h3>
                  <button onClick={() => setTab('orders')} className="text-xs font-bold text-brand-orange hover:underline">
                    View All
                  </button>
                </div>

                <div className="divide-y divide-slate-100">
                  {orders.slice(0, 3).map((ord) => (
                    <div key={ord.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-xs text-navy-950">#{ord.id}</span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            String(ord.status || '').toLowerCase() === 'delivered'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}>
                            {ord.status}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 mt-1">
                          {ord.items.map(i => `${i.name} (x${i.quantity})`).join(', ')}
                        </p>
                        <span className="text-[11px] text-slate-400 block mt-0.5">Ordered on {ord.date} • {ord.paymentMethod}</span>
                      </div>

                      <div className="flex items-center gap-4 sm:text-right">
                        <div>
                          <span className="font-heading font-black text-sm text-navy-950 block">
                            {formatPrice(ord.total)}
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono">Trk: {ord.trackingNumber}</span>
                        </div>
                        <button
                          onClick={() => setTab('track')}
                          className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700"
                        >
                          Track
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: MY ORDERS */}
          {currentTab === 'orders' && (
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-card space-y-6">
              <div className="pb-4 border-b border-slate-100">
                <h2 className="font-heading font-black text-xl text-navy-950">My Order History</h2>
                <p className="text-xs text-slate-500">Track and review all your purchases across Bangladesh merchants</p>
              </div>

              <div className="space-y-4">
                {orders.map((ord) => {
                  const st = String(ord.status || 'pending').toLowerCase();
                  const canCancel = st === 'pending' || st === 'confirmed';
                  return (
                  <div key={ord.id} className="p-5 rounded-2xl border border-slate-200 bg-slate-50/50 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-navy-950 text-sm">Order #{ord.id}</span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          st === 'delivered'
                            ? 'bg-emerald-100 text-emerald-800'
                            : st === 'cancelled'
                            ? 'bg-rose-100 text-rose-700'
                            : 'bg-amber-100 text-amber-800'
                        }`}>
                          {ord.status}
                        </span>
                        {ord.paymentStatus && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-slate-200 text-slate-700">
                            Pay: {ord.paymentStatus}
                          </span>
                        )}
                      </div>
                      <div className="text-slate-500">
                        Date: <strong className="text-slate-800">{ord.date}</strong> | Courier Track: <strong className="font-mono text-navy-900">{ord.trackingNumber}</strong>
                      </div>
                    </div>

                    {/* Order items */}
                    <div className="space-y-2">
                      {(ord.items || []).map((item, idx) => (
                        <div key={idx} className="flex items-center justify-between text-xs">
                          <span className="font-medium text-slate-800">{item.name}</span>
                          <span className="text-slate-600 font-mono">{formatPrice(item.price)} × {item.quantity}</span>
                        </div>
                      ))}
                    </div>

                    <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
                      <div>
                        <span className="text-slate-500">Shipping to: </span>
                        <span className="font-medium text-slate-800">{ord.deliveryAddress}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            setTrackQuery(ord.trackingNumber || ord.id);
                            setTab('track');
                          }}
                          className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700"
                        >
                          Track
                        </button>
                        {canCancel && (
                          <button
                            type="button"
                            onClick={() => cancelOrder(ord.id, 'Cancelled from Customer Dashboard')}
                            className="px-3 py-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-xs font-bold text-rose-700"
                          >
                            Cancel Order
                          </button>
                        )}
                        <span className="font-bold text-slate-600">Total: </span>
                        <span className="font-heading font-black text-base text-brand-orange">{formatPrice(ord.total)}</span>
                      </div>
                    </div>
                  </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 3: TRACK ORDER */}
          {currentTab === 'track' && (
            <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-card space-y-6">
              <div>
                <h2 className="font-heading font-black text-xl text-navy-950">Track Shipment in Real-Time</h2>
                <p className="text-xs text-slate-500">Live integration with Sundarban, SA Paribahan, RedX & Steadfast</p>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex gap-3 max-w-lg">
                <input
                  type="text"
                  value={trackQuery}
                  onChange={(e) => setTrackQuery(e.target.value)}
                  placeholder="Enter tracking or order ID..."
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white focus:outline-none focus:border-brand-orange font-mono"
                />
                <button
                  type="button"
                  onClick={() => handleTrackLookup(trackQuery)}
                  className="px-4 py-2 bg-brand-orange text-white text-xs font-bold rounded-xl shadow-glow-orange"
                >
                  Track
                </button>
              </div>

              {/* Visual Shipment Timeline */}
              <div className="p-6 rounded-2xl bg-navy-950 text-white space-y-6 max-w-2xl">
                <div className="flex items-center justify-between text-xs pb-4 border-b border-navy-800">
                  <div>
                    <span className="text-slate-400 block">Waybill / Courier:</span>
                    <span className="font-mono font-bold text-brand-cyan text-sm">
                      {liveShipment?.trackingNumber || trackedOrder?.trackingNumber || trackQuery}
                      {liveShipment?.courierName ? ` (${liveShipment.courierName})` : ''}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-slate-400 block">Current Status:</span>
                    <span className="font-bold text-emerald-400 uppercase">
                      {liveShipment?.status?.replace(/_/g, ' ') || trackedOrder?.status || 'In Transit'}
                    </span>
                  </div>
                </div>

                <div className="space-y-6 pl-4 border-l-2 border-brand-orange/60">
                  {(liveShipment?.events?.length > 0
                    ? liveShipment.events.map((e) => ({ status: e.status.replace(/_/g, ' '), note: `${e.description}${e.location ? ` — ${e.location}` : ''}`, timestamp: e.timestamp }))
                    : trackedOrder?.history?.length > 0
                    ? [...trackedOrder.history].reverse()
                    : [
                        {
                          status: trackedOrder?.status || 'pending',
                          note: `Order #${trackedOrder?.id || 'PB'} registered for dispatch`,
                          timestamp: trackedOrder?.createdAt || trackedOrder?.date,
                        },
                      ]
                  ).map((step, i) => (
                    <div key={i} className="relative">
                      <div className={`absolute -left-[25px] top-0 w-4 h-4 rounded-full ring-4 ring-navy-900 ${i === 0 ? 'bg-brand-orange' : 'bg-slate-600'}`} />
                      <h4 className="font-bold text-xs text-white uppercase">{step.status}</h4>
                      <p className="text-[11px] text-slate-400 mt-0.5">{step.note}</p>
                      <span className="text-[10px] text-slate-500">
                        {step.timestamp ? new Date(step.timestamp).toLocaleString() : ''}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: WISHLIST */}
          {currentTab === 'wishlist' && (
            <div className="space-y-6">
              <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-card flex items-center justify-between">
                <div>
                  <h2 className="font-heading font-black text-xl text-navy-950">Saved Wishlist</h2>
                  <p className="text-xs text-slate-500">Items saved for your vehicle's upcoming maintenance</p>
                </div>
                <span className="text-xs font-bold px-3 py-1 rounded-full bg-orange-50 text-brand-orange border border-brand-orange/30">
                  {wishlistedProducts.length} Items
                </span>
              </div>

              {wishlistedProducts.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {wishlistedProducts.map((p) => (
                    <ProductCard key={p.id} product={p} />
                  ))}
                </div>
              ) : (
                <div className="bg-white rounded-3xl p-12 text-center border border-slate-200">
                  <p className="text-sm text-slate-500">Your wishlist is currently empty.</p>
                  <Link to="/marketplace" className="inline-block mt-3 px-4 py-2 bg-brand-orange text-white font-bold text-xs rounded-xl shadow-glow-orange">
                    Explore Marketplace
                  </Link>
                </div>
              )}
            </div>
          )}

          {/* TAB 5: SAVED ADDRESSES */}
          {currentTab === 'addresses' && (
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-card space-y-6">
              <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                <div>
                  <h2 className="font-heading font-black text-xl text-navy-950">Saved Delivery Addresses</h2>
                  <p className="text-xs text-slate-500">Manage garage, workshop or residential shipping locations</p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddAddress(!showAddAddress)}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-navy-900 text-white text-xs font-bold"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{showAddAddress ? 'Close Form' : 'Add New Address'}</span>
                </button>
              </div>

              {showAddAddress && (
                <form onSubmit={handleSaveAddress} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <input
                    required
                    placeholder="Label (e.g. Mirpur Workshop)"
                    value={addrForm.label}
                    onChange={(e) => setAddrForm({ ...addrForm, label: e.target.value })}
                    className="px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  />
                  <input
                    required
                    placeholder="Recipient Name"
                    value={addrForm.recipientName}
                    onChange={(e) => setAddrForm({ ...addrForm, recipientName: e.target.value })}
                    className="px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  />
                  <input
                    required
                    placeholder="Phone (+880 1...)"
                    value={addrForm.phone}
                    onChange={(e) => setAddrForm({ ...addrForm, phone: e.target.value })}
                    className="px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  />
                  <input
                    required
                    placeholder="City / District"
                    value={addrForm.city}
                    onChange={(e) => setAddrForm({ ...addrForm, city: e.target.value })}
                    className="px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  />
                  <input
                    required
                    placeholder="Full Street Address"
                    value={addrForm.streetAddress}
                    onChange={(e) => setAddrForm({ ...addrForm, streetAddress: e.target.value })}
                    className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  />
                  <div className="sm:col-span-2 flex items-center justify-between">
                    <label className="flex items-center gap-2 text-slate-600 font-semibold">
                      <input
                        type="checkbox"
                        checked={addrForm.isDefault}
                        onChange={(e) => setAddrForm({ ...addrForm, isDefault: e.target.checked })}
                      />
                      <span>Set as default checkout address</span>
                    </label>
                    <button type="submit" className="px-4 py-2 rounded-xl bg-brand-orange text-white font-bold">
                      Save Address
                    </button>
                  </div>
                </form>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {addresses.map((addr) => (
                  <div
                    key={addr.id}
                    className={`p-4 rounded-2xl space-y-2 ${
                      addr.isDefault ? 'border-2 border-brand-orange bg-orange-50/20' : 'border border-slate-200 bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-xs text-navy-950">{addr.label}</span>
                      <div className="flex items-center gap-2">
                        {addr.isDefault ? (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-brand-orange text-white">Default</span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => updateAddress(addr.id, { isDefault: true })}
                            className="text-xs text-slate-500 hover:text-brand-orange font-semibold"
                          >
                            Set Default
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => deleteAddress(addr.id)}
                          className="p-1 text-slate-400 hover:text-rose-600"
                          title="Delete address"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="text-xs text-slate-700 leading-relaxed">
                      {addr.streetAddress}, {addr.city}
                    </p>
                    <p className="text-xs text-slate-500">
                      {addr.recipientName} • {addr.phone}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 6 & 7: SERVICE BOOKINGS, VEHICLES, REVIEWS & SETTINGS */}
          {currentTab === 'bookings' && (
            <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-card space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-heading font-black text-xl text-navy-950">My Garage &amp; Mechanic Bookings</h2>
                  <p className="text-xs text-slate-500">Track repair progress, request reschedules, respond to proposed times, or submit verified feedback.</p>
                </div>
                <Link to="/book-service" className="px-4 py-2 rounded-xl bg-brand-orange text-white text-xs font-bold">
                  + Book Service
                </Link>
              </div>

              {serviceBookings.length > 0 && (
                <div className="flex flex-wrap gap-2 text-[11px] font-bold">
                  <span className="px-3 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                    Pending Reschedules: {serviceBookings.filter((b) => b.status === 'reschedule_requested').length}
                  </span>
                  <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                    Accepted Reschedules: {serviceBookings.filter((b) => b.rescheduleInfo?.state === 'accepted').length}
                  </span>
                  <span className="px-3 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                    Rejected Reschedules: {serviceBookings.filter((b) => b.rescheduleInfo?.state === 'rejected').length}
                  </span>
                </div>
              )}

              {rescheduleForm.bookingId && (() => {
                const targetBooking = serviceBookings.find((b) => b.id === rescheduleForm.bookingId);
                if (!targetBooking) return null;
                return (
                  <RescheduleRequestForm
                    title="Reschedule Booking"
                    booking={targetBooking}
                    formState={rescheduleForm}
                    onChange={setRescheduleForm}
                    submitting={bookingSubmitting}
                    submitLabel="Request Reschedule"
                    onCancel={() => setRescheduleForm({ bookingId: '', proposedDate: '', proposedTimeSlot: '03:00 PM', note: '' })}
                    onSubmit={() =>
                      handleServiceBookingUpdate(rescheduleForm.bookingId, {
                        status: 'reschedule_requested',
                        proposedDate: rescheduleForm.proposedDate,
                        proposedTimeSlot: rescheduleForm.proposedTimeSlot,
                        note: rescheduleForm.note,
                      })
                    }
                  />
                );
              })()}

              {reviewForm.bookingId && (
                <form onSubmit={handleSubmitProviderReview} className="p-4 rounded-2xl bg-amber-50 border border-amber-200 space-y-3 text-xs">
                  <p className="font-bold text-amber-900">Rate Completed Service</p>
                  <div className="flex flex-wrap gap-2">
                    <select value={reviewForm.rating} onChange={(e) => setReviewForm({ ...reviewForm, rating: Number(e.target.value) })} className="px-3 py-2 rounded-xl border border-amber-300 bg-white">
                      {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} Stars</option>)}
                    </select>
                    <input required placeholder="Share your experience..." value={reviewForm.comment} onChange={(e) => setReviewForm({ ...reviewForm, comment: e.target.value })} className="flex-1 px-3 py-2 rounded-xl border border-amber-300 bg-white" />
                    <button type="submit" className="px-4 py-2 rounded-xl bg-navy-900 text-white font-bold">Submit Review</button>
                    <button type="button" onClick={() => setReviewForm({ bookingId: '', rating: 5, comment: '' })} className="px-3 py-2 rounded-xl border border-slate-300 bg-white font-bold">Cancel</button>
                  </div>
                </form>
              )}

              {serviceBookings.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-2xl space-y-2">
                  <p>You have not booked a garage or mechanic appointment yet.</p>
                  <Link to="/garages" className="inline-block px-4 py-2 rounded-xl bg-navy-900 text-white font-bold">Explore Verified Garages</Link>
                </div>
              ) : (
                <div className="space-y-3">
                  {serviceBookings.map((bk) => (
                    <div key={bk.id} className="p-4 rounded-2xl border border-slate-200 space-y-3 text-xs">
                      <div className="flex flex-wrap justify-between gap-2">
                        <div>
                          <span className="font-mono font-bold text-navy-950">#{bk.bookingCode}</span>
                          <span className="ml-2 px-2 py-0.5 rounded-full bg-slate-100 text-navy-950 font-bold uppercase text-[10px]">
                            {bk.status.replace(/_/g, ' ')}
                          </span>
                          <h4 className="font-bold text-sm text-navy-950 mt-1">{bk.serviceName}</h4>
                          <p className="text-slate-500">
                            Provider: <strong>{bk.garageName || bk.mechanicName}</strong> • Vehicle: {bk.vehicleBrand} {bk.vehicleModel}
                          </p>
                          {bk.assignedMechanicName && (
                            <p className="text-emerald-700 font-semibold">Assigned Mechanic: {bk.assignedMechanicName}</p>
                          )}
                        </div>
                        <div className="text-right">
                          <p className="font-bold text-navy-950">
                            {formatShortDate(bk.scheduledDate || bk.preferredDate)} ({bk.scheduledTimeSlot || bk.preferredTimeSlot})
                          </p>
                          <p className="text-[11px] text-slate-400">
                            Requested initially: {formatShortDate(bk.preferredDate)} ({bk.preferredTimeSlot})
                          </p>
                        </div>
                      </div>

                      <RescheduleStatusBanner booking={bk} viewerRole="customer" />

                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                        {bk.status === 'reschedule_requested' && bk.rescheduleInfo?.initiatorRole !== 'customer' && (
                          <>
                            <button
                              type="button"
                              disabled={bookingSubmitting}
                              onClick={() => handleServiceBookingUpdate(bk.id, { status: 'confirmed' })}
                              className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold"
                            >
                              Accept Proposed Time
                            </button>
                            <button
                              type="button"
                              disabled={bookingSubmitting}
                              onClick={() => handleServiceBookingUpdate(bk.id, { status: 'rejected', keepOriginalSchedule: true, reason: 'Proposed slot declined by customer' })}
                              className="px-3 py-1.5 rounded-lg bg-amber-100 text-amber-900 border border-amber-300 font-bold"
                            >
                              Decline Proposal
                            </button>
                          </>
                        )}
                        {bk.status === 'reschedule_requested' && bk.rescheduleInfo?.initiatorRole === 'customer' && (
                          <span className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 font-semibold text-[11px]">
                            Awaiting Garage Review
                          </span>
                        )}
                        {bk.status === 'accepted' && (
                          <button type="button" disabled={bookingSubmitting} onClick={() => handleServiceBookingUpdate(bk.id, { status: 'confirmed' })} className="px-3 py-1.5 rounded-lg bg-navy-900 text-white font-bold">
                            Confirm Appointment
                          </button>
                        )}
                        {['pending', 'accepted', 'confirmed'].includes(bk.status) && (
                          <button
                            type="button"
                            onClick={() => openCustomerRescheduleForm(bk)}
                            className="px-3 py-1.5 rounded-lg bg-amber-500 text-white font-bold hover:bg-amber-600"
                          >
                            Reschedule Booking
                          </button>
                        )}
                        {['pending', 'accepted', 'reschedule_requested', 'confirmed'].includes(bk.status) && (
                          <button type="button" disabled={bookingSubmitting} onClick={() => handleServiceBookingUpdate(bk.id, { status: 'cancelled', reason: 'Cancelled by customer' })} className="px-3 py-1.5 rounded-lg bg-rose-50 text-rose-600 border border-rose-200 font-bold">
                            Cancel Booking
                          </button>
                        )}
                        {bk.status === 'completed' && !bk.hasReview && (
                          <button type="button" onClick={() => setReviewForm({ bookingId: bk.id, rating: 5, comment: '' })} className="px-3 py-1.5 rounded-lg bg-amber-500 text-white font-bold">
                            Leave Service Review
                          </button>
                        )}
                      </div>

                      <BookingHistoryAccordion booking={bk} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {currentTab === 'repairs' && (
            <RoleRepairWorkspace roleMode="customer" bookings={serviceBookings} />
          )}

          {currentTab === 'vehicles' && (
            <div className="space-y-6">
              <form onSubmit={handleSaveVehicle} className="bg-white rounded-3xl p-6 border border-slate-200 shadow-card space-y-4 text-xs">
                <h2 className="font-heading font-black text-xl text-navy-950">Add Vehicle to Your Saved Garage</h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <select value={vehicleForm.machineCategoryId} onChange={(e) => setVehicleForm({ ...vehicleForm, machineCategoryId: e.target.value })} className="px-3 py-2.5 rounded-xl border border-slate-200">
                    <option value="motorcycles">Motorcycle</option>
                    <option value="cars">Car / Sedan</option>
                    <option value="commercial">Commercial / Pickup</option>
                    <option value="tractors">Tractor</option>
                  </select>
                  <input required placeholder="Brand * (e.g. Yamaha, Toyota)" value={vehicleForm.brandName} onChange={(e) => setVehicleForm({ ...vehicleForm, brandName: e.target.value })} className="px-3 py-2.5 rounded-xl border border-slate-200" />
                  <input required placeholder="Model * (e.g. FZ-S V3, Axio)" value={vehicleForm.modelName} onChange={(e) => setVehicleForm({ ...vehicleForm, modelName: e.target.value })} className="px-3 py-2.5 rounded-xl border border-slate-200" />
                  <input type="number" placeholder="Year" value={vehicleForm.vehicleYear} onChange={(e) => setVehicleForm({ ...vehicleForm, vehicleYear: e.target.value })} className="px-3 py-2.5 rounded-xl border border-slate-200" />
                  <input placeholder="Registration No." value={vehicleForm.registrationNo} onChange={(e) => setVehicleForm({ ...vehicleForm, registrationNo: e.target.value })} className="px-3 py-2.5 rounded-xl border border-slate-200" />
                  <button type="submit" className="px-4 py-2.5 rounded-xl bg-navy-900 text-white font-bold">Save Vehicle</button>
                </div>
              </form>

              <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-card space-y-3">
                <h3 className="font-heading font-black text-base text-navy-950">Saved Vehicles ({vehicles.length})</h3>
                {vehicles.map((v) => (
                  <div key={v.id} className="p-4 rounded-2xl border border-slate-200 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-bold text-navy-950">{v.brandName} {v.modelName} ({v.vehicleYear || '-'})</p>
                      <p className="text-slate-500">{v.registrationNo || v.fuelType} • {v.machineCategoryName || v.machineCategoryId}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Link
                        to={`/vehicles/${v.id}/history`}
                        className="px-3 py-1.5 rounded-lg bg-[#14213D] text-white font-bold"
                      >
                        Repair History
                      </Link>
                      <button type="button" onClick={() => handleDeleteVehicle(v.id)} className="p-2 rounded-lg text-rose-600 hover:bg-rose-50">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {currentTab === 'reviews' && (
            <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-card space-y-4">
              <h2 className="font-heading font-black text-xl text-navy-950">Review Eligible Purchased Parts</h2>
              <p className="text-xs text-slate-500">
                Open any confirmed or delivered order item below to submit a verified buyer review.
              </p>
              <div className="divide-y divide-slate-100">
                {orders
                  .filter((o) => ['delivered', 'confirmed'].includes(String(o.status || '').toLowerCase()))
                  .flatMap((o) => (o.items || []).map((it) => ({ ...it, orderId: o.id })))
                  .map((it, idx) => (
                    <div key={idx} className="py-3 flex items-center justify-between text-xs">
                      <div>
                        <span className="font-bold text-navy-950 block">{it.name}</span>
                        <span className="text-slate-400">Order #{it.orderId}</span>
                      </div>
                      {it.productId && (
                        <Link
                          to={`/product/${it.productId}`}
                          className="px-3 py-1.5 rounded-xl bg-navy-900 text-white font-bold"
                        >
                          Write / View Review
                        </Link>
                      )}
                    </div>
                  ))}
              </div>
            </div>
          )}

          {currentTab === 'settings' && (
            <div className="space-y-6">
              <ProfileManager />

              <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-card space-y-4">
                <h2 className="font-heading font-black text-xl text-navy-950">Account & Notification Preferences</h2>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-1">
                  <p><strong>Account Name:</strong> {user?.name}</p>
                  <p><strong>Email:</strong> {user?.email}</p>
                  <p><strong>Location:</strong> {user?.location || 'Dhaka, Bangladesh'}</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  {[
                    ['inAppEnabled', 'In-App Notifications'],
                    ['orderUpdates', 'Order & Courier Delivery Alerts'],
                    ['paymentUpdates', 'Payment & Refund Updates'],
                    ['rareOfferAlerts', 'Rare Parts Seller Quotes'],
                  ].map(([key, label]) => (
                    <label key={key} className="flex items-center justify-between p-3 rounded-xl border border-slate-200 bg-white cursor-pointer">
                      <span className="font-semibold text-navy-950">{label}</span>
                      <input
                        type="checkbox"
                        checked={Boolean(notifPrefs[key])}
                        onChange={() => handleToggleNotifPref(key)}
                      />
                    </label>
                  ))}
                </div>
              </div>

              <form onSubmit={handleSubmitComplaint} className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-card space-y-4 text-xs">
                <h3 className="font-heading font-black text-lg text-navy-950">Report an Order or Part Issue</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <select
                    value={complaintForm.orderId}
                    onChange={(e) => setComplaintForm({ ...complaintForm, orderId: e.target.value })}
                    className="px-3 py-2.5 rounded-xl border border-slate-200"
                  >
                    <option value="">Related Order (Optional)</option>
                    {orders.map((o) => (
                      <option key={o.id} value={o.id}>#{o.id}</option>
                    ))}
                  </select>
                  <select
                    value={complaintForm.category}
                    onChange={(e) => setComplaintForm({ ...complaintForm, category: e.target.value })}
                    className="px-3 py-2.5 rounded-xl border border-slate-200"
                  >
                    <option value="delivery_issue">Courier / Delivery Issue</option>
                    <option value="garage_service">Garage Service Quality</option>
                    <option value="mechanic_conduct">Mechanic Conduct / Pricing</option>
                    <option value="damaged">Damaged Item</option>
                    <option value="counterfeit">Suspected Counterfeit</option>
                    <option value="payment">Payment / Refund</option>
                    <option value="other">Other</option>
                  </select>
                </div>
                <input
                  required
                  placeholder="Issue Subject *"
                  value={complaintForm.subject}
                  onChange={(e) => setComplaintForm({ ...complaintForm, subject: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200"
                />
                <textarea
                  required
                  rows={2}
                  placeholder="Describe the issue for our moderation team..."
                  value={complaintForm.description}
                  onChange={(e) => setComplaintForm({ ...complaintForm, description: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200"
                />
                <button type="submit" className="px-4 py-2.5 rounded-xl bg-navy-900 text-white font-bold">
                  Submit Support Ticket
                </button>
              </form>
            </div>
          )}

        </div>

      </div>
    </div>
  );
}
