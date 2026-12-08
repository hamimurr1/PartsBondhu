import React, { useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { 
  Package, ShoppingBag, Heart, MapPin, Settings, 
  Bell, Star, LogOut, CheckCircle, Clock, Truck, 
  ExternalLink, User, Plus, Trash2, ArrowRight 
} from 'lucide-react';
import ProductCard from '../../components/products/ProductCard';
import { useAuth } from '../../context/AuthContext';
import { useMarketplace } from '../../context/MarketplaceContext';

export default function CustomerDashboard() {
  const [searchParams, setSearchParams] = useSearchParams();
  const currentTab = searchParams.get('tab') || 'overview';

  const { user, logout } = useAuth();
  const { orders, wishlist, products, formatPrice, removeFromCart, addToCart } = useMarketplace();

  // Wishlisted products
  const wishlistedProducts = products.filter((p) => wishlist.includes(p.id));

  const setTab = (tabName) => {
    setSearchParams({ tab: tabName });
  };

  const navItems = [
    { id: 'overview', label: 'Dashboard Overview', icon: <Package className="w-4 h-4" /> },
    { id: 'orders', label: 'My Orders', icon: <ShoppingBag className="w-4 h-4" /> },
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
                    {orders.filter(o => o.status === 'Processing').length}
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
                    {user?.savedAddresses?.length || 2}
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
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            ord.status === 'Delivered'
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
                {orders.map((ord) => (
                  <div key={ord.id} className="p-5 rounded-2xl border border-slate-200 bg-slate-50/50 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-navy-950 text-sm">Order #{ord.id}</span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          ord.status === 'Delivered' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                        }`}>
                          {ord.status}
                        </span>
                      </div>
                      <div className="text-slate-500">
                        Date: <strong className="text-slate-800">{ord.date}</strong> | Courier Track: <strong className="font-mono text-navy-900">{ord.trackingNumber}</strong>
                      </div>
                    </div>

                    {/* Order items */}
                    <div className="space-y-2">
                      {ord.items.map((item, idx) => (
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
                        <span className="font-bold text-slate-600">Total Paid: </span>
                        <span className="font-heading font-black text-base text-brand-orange">{formatPrice(ord.total)}</span>
                      </div>
                    </div>
                  </div>
                ))}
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
                  defaultValue="PB-BD-441092"
                  placeholder="Enter tracking number..."
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white focus:outline-none focus:border-brand-orange font-mono"
                />
                <button className="px-4 py-2 bg-brand-orange text-white text-xs font-bold rounded-xl shadow-glow-orange">
                  Track
                </button>
              </div>

              {/* Visual Shipment Timeline */}
              <div className="p-6 rounded-2xl bg-navy-950 text-white space-y-6 max-w-2xl">
                <div className="flex items-center justify-between text-xs pb-4 border-b border-navy-800">
                  <div>
                    <span className="text-slate-400 block">Waybill Number:</span>
                    <span className="font-mono font-bold text-brand-cyan text-sm">PB-BD-441092</span>
                  </div>
                  <div className="text-right">
                    <span className="text-slate-400 block">Estimated Arrival:</span>
                    <span className="font-bold text-emerald-400">Tomorrow, 4:00 PM</span>
                  </div>
                </div>

                <div className="space-y-6 pl-4 border-l-2 border-brand-orange/60">
                  <div className="relative">
                    <div className="absolute -left-[25px] top-0 w-4 h-4 rounded-full bg-brand-orange ring-4 ring-navy-900" />
                    <h4 className="font-bold text-xs text-white">Out for Delivery - Mirpur Delivery Center</h4>
                    <p className="text-[11px] text-slate-400 mt-0.5">Rider assigned with contact verification OTP</p>
                    <span className="text-[10px] text-slate-500">Today, 09:30 AM</span>
                  </div>

                  <div className="relative">
                    <div className="absolute -left-[25px] top-0 w-4 h-4 rounded-full bg-slate-600 ring-4 ring-navy-900" />
                    <h4 className="font-bold text-xs text-slate-300">Arrived at Dhaka Central Sorting Hub</h4>
                    <p className="text-[11px] text-slate-400 mt-0.5">Transferred from Bangshal Wholesale Depot</p>
                    <span className="text-[10px] text-slate-500">Yesterday, 08:15 PM</span>
                  </div>

                  <div className="relative">
                    <div className="absolute -left-[25px] top-0 w-4 h-4 rounded-full bg-slate-600 ring-4 ring-navy-900" />
                    <h4 className="font-bold text-xs text-slate-300">Picked up & Quality Inspected by Merchant</h4>
                    <p className="text-[11px] text-slate-400 mt-0.5">Bhai Bhai Motors & Spare Hub (Bangshal)</p>
                    <span className="text-[10px] text-slate-500">Yesterday, 03:00 PM</span>
                  </div>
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
                  onClick={() => alert('Add Address Modal Opened')}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-navy-900 text-white text-xs font-bold"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add New Address</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl border-2 border-brand-orange bg-orange-50/20 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-xs text-navy-950">Home / Primary Residence</span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-brand-orange text-white">Default</span>
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    House 14, Road 5, Mirpur DOHS, Dhaka-1216
                  </p>
                  <p className="text-xs text-slate-500">Phone: +880 1711-223344</p>
                </div>

                <div className="p-4 rounded-2xl border border-slate-200 bg-white space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-xs text-navy-950">Auto Garage & Workshop</span>
                    <button className="text-xs text-slate-400 hover:text-brand-orange">Set Default</button>
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    Plot 32, Section 10, Mirpur Industrial Road, Dhaka
                  </p>
                  <p className="text-xs text-slate-500">Phone: +880 1711-223344</p>
                </div>
              </div>
            </div>
          )}

          {/* TAB 6 & 7: REVIEWS & SETTINGS */}
          {(currentTab === 'reviews' || currentTab === 'settings') && (
            <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-card space-y-6">
              <h2 className="font-heading font-black text-xl text-navy-950">
                {currentTab === 'reviews' ? 'My Reviews & Merchant Feedback' : 'Account & Security Settings'}
              </h2>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
                All settings are stored in local demo state. You can edit your profile details, toggle SMS notifications for order dispatch, and adjust security preferences.
              </div>
            </div>
          )}

        </div>

      </div>
    </div>
  );
}
