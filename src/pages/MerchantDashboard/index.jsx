import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { 
  Store, Package, PlusCircle, Layers, ShoppingBag, 
  TrendingUp, AlertTriangle, Settings, DollarSign, 
  Trash2, Edit, CheckCircle, Eye, ArrowUpRight, BarChart3, Upload 
} from 'lucide-react';
import { 
  AreaChart, Area, XAxis, YAxis, CartesianGrid, 
  Tooltip, ResponsiveContainer, BarChart, Bar 
} from 'recharts';
import { MACHINE_TYPES, BRANDS_BY_MACHINE, SUBSYSTEMS } from '../../data/mockData';
import ProfileManager from '../../components/profile/ProfileManager';
import { useAuth } from '../../context/AuthContext';
import { useMarketplace } from '../../context/MarketplaceContext';
import { marketplaceApi } from '../../services/marketplaceApi';

export default function MerchantDashboard() {
  const [searchParams, setSearchParams] = useSearchParams();
  const currentTab = searchParams.get('tab') || 'overview';

  const { user, isLoggedIn, authSource, showToast } = useAuth();
  const { products, addProduct, deleteProduct, refreshCatalog, formatPrice } = useMarketplace();
  const isApiMerchant = Boolean(isLoggedIn && authSource === 'api' && ['merchant', 'admin'].includes(user?.role));

  const [merchantProfile, setMerchantProfile] = useState(null);
  const [merchantProducts, setMerchantProducts] = useState([]);
  const [merchantOrders, setMerchantOrders] = useState([]);
  const [analyticsData, setAnalyticsData] = useState(null);
  const [couriers, setCouriers] = useState([]);
  const [imageFile, setImageFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const loadMerchantWorkspace = useCallback(async () => {
    if (!isApiMerchant) return;
    try {
      const [profRes, prodRes, ordRes, anaRes, courRes] = await Promise.allSettled([
        marketplaceApi.getMerchantProfile(),
        marketplaceApi.getMerchantProducts(),
        marketplaceApi.getMerchantOrders(),
        marketplaceApi.getMerchantAnalytics(),
        marketplaceApi.getCouriers(),
      ]);
      if (profRes.status === 'fulfilled' && profRes.value?.data?.primaryShop) {
        setMerchantProfile(profRes.value.data.primaryShop);
      }
      if (prodRes.status === 'fulfilled' && Array.isArray(prodRes.value?.data?.items)) {
        setMerchantProducts(prodRes.value.data.items);
      }
      if (ordRes.status === 'fulfilled' && Array.isArray(ordRes.value?.data?.orders)) {
        setMerchantOrders(ordRes.value.data.orders);
      }
      if (anaRes.status === 'fulfilled' && anaRes.value?.data) {
        setAnalyticsData(anaRes.value.data);
      }
      if (courRes.status === 'fulfilled' && Array.isArray(courRes.value?.data?.couriers)) {
        setCouriers(courRes.value.data.couriers);
      }
    } catch {
      // keep demo fallback
    }
  }, [isApiMerchant]);

  useEffect(() => {
    loadMerchantWorkspace();
  }, [loadMerchantWorkspace]);

  const displayedProducts = isApiMerchant && merchantProducts.length > 0 ? merchantProducts : products;

  const setTab = (tabName) => {
    setSearchParams({ tab: tabName });
  };

  // Add Product Form State
  const [formData, setFormData] = useState({
    name: '',
    nameBn: '',
    machineType: 'motorcycles',
    brand: 'yamaha',
    model: 'FZ-S V2/V3',
    subsystem: 'braking',
    condition: 'new',
    partNumber: '',
    price: '',
    originalPrice: '',
    stockCount: '10',
    description: '',
    images: ['https://images.unsplash.com/photo-1600705722908-bab1e61c0b4d?auto=format&fit=crop&w=600&q=80'],
    location: user?.location || 'Bangshal, Dhaka'
  });

  const handleAddSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name || !formData.price || !formData.partNumber) {
      showToast('Please fill out required fields', 'error');
      return;
    }

    setSubmitting(true);
    try {
      if (isApiMerchant) {
        const fd = new FormData();
        fd.append('name', formData.name);
        if (formData.nameBn) fd.append('nameBn', formData.nameBn);
        fd.append('partNumber', formData.partNumber);
        fd.append('machineType', formData.machineType);
        fd.append('brand', formData.brand);
        fd.append('model', formData.model);
        fd.append('subsystem', formData.subsystem);
        fd.append('condition', formData.condition);
        fd.append('price', String(Number(formData.price)));
        if (formData.originalPrice) fd.append('originalPrice', String(Number(formData.originalPrice)));
        fd.append('stockCount', String(Number(formData.stockCount)));
        fd.append('description', formData.description || '');
        fd.append('location', formData.location || 'Bangshal, Dhaka');
        if (imageFile) {
          fd.append('image', imageFile);
        }
        await marketplaceApi.createMerchantProduct(fd);
        showToast(`New spare part published: ${formData.name}`);
        await Promise.all([loadMerchantWorkspace(), refreshCatalog()]);
      } else {
        await addProduct({
          ...formData,
          price: Number(formData.price),
          originalPrice: formData.originalPrice ? Number(formData.originalPrice) : undefined,
          stockCount: Number(formData.stockCount),
          seller: {
            id: user?.shopId || 'shop-1',
            name: user?.shopName || 'Bhai Bhai Motors & Spare Hub',
            location: user?.location || 'Bangshal, Dhaka',
            verified: true
          }
        });
      }

      setImageFile(null);
      setFormData({
        name: '',
        nameBn: '',
        machineType: 'motorcycles',
        brand: 'yamaha',
        model: 'FZ-S V2/V3',
        subsystem: 'braking',
        condition: 'new',
        partNumber: '',
        price: '',
        originalPrice: '',
        stockCount: '10',
        description: '',
        images: ['https://images.unsplash.com/photo-1600705722908-bab1e61c0b4d?auto=format&fit=crop&w=600&q=80'],
        location: user?.location || 'Bangshal, Dhaka'
      });
      setTab('products');
    } catch (err) {
      showToast(err.message || 'Unable to publish spare part listing.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOrderStatusChange = async (orderId, nextStatus) => {
    try {
      await marketplaceApi.updateMerchantOrderStatus(orderId, {
        status: nextStatus,
        note: `Updated to ${nextStatus} by ${merchantProfile?.shopName || user?.name}`,
      });
      showToast(`Order #${orderId} moved to ${nextStatus}`);
      await loadMerchantWorkspace();
    } catch (err) {
      showToast(err.message || 'Failed to update order status.', 'error');
    }
  };

  const handleAssignCourier = async (orderId, courierPartnerId) => {
    if (!courierPartnerId) return;
    try {
      const res = await marketplaceApi.assignShipment({ orderId, courierPartnerId });
      showToast(`Assigned courier! Tracking #${res?.data?.shipment?.trackingNumber}`);
      await loadMerchantWorkspace();
    } catch (err) {
      showToast(err.message || 'Failed to assign courier.', 'error');
    }
  };

  const handleDeleteListing = async (productId) => {
    const ok = await deleteProduct(productId);
    if (ok && isApiMerchant) {
      await loadMerchantWorkspace();
    }
  };

  // Fallback Mock Sales Analytics Data if offline/no orders
  const fallbackSalesData = [
    { month: 'Jun', revenue: 420000, orders: 48 },
    { month: 'Jul', revenue: 510000, orders: 56 },
    { month: 'Aug', revenue: 490000, orders: 52 },
    { month: 'Sep', revenue: 640000, orders: 74 },
    { month: 'Oct', revenue: 780000, orders: 89 },
    { month: 'Nov', revenue: 920000, orders: 112 },
  ];
  const chartData =
    analyticsData?.monthlyRevenue && analyticsData.monthlyRevenue.length > 0
      ? analyticsData.monthlyRevenue
      : fallbackSalesData;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      
      {/* Top Banner with Merchant Credentials */}
      <div className="bg-navy-950 text-white rounded-3xl p-6 sm:p-8 border border-navy-800 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-brand-orange to-amber-600 text-white flex items-center justify-center font-bold text-xl shadow-glow-orange shrink-0">
            <Store className="w-8 h-8" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-heading font-black text-xl sm:text-2xl text-white">
                {merchantProfile?.shopName || user?.shopName || 'Bhai Bhai Motors & Spare Hub'}
              </h1>
              <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${
                merchantProfile?.approvalStatus === 'pending'
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                  : 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
              }`}>
                {merchantProfile?.approvalStatus === 'pending' ? 'Pending Approval' : 'Verified Merchant'}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              {merchantProfile?.locationLabel || 'Bangshal Wholesale Cluster, Dhaka'} • Merchant ID: #{merchantProfile?.id || user?.shopId || 'M-8820'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setTab('add-product')}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-orange hover:bg-brand-orange-hover text-white font-bold text-xs shadow-glow-orange transition-all"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Add New Spare Part</span>
          </button>
          <Link
            to="/shop/shop-1"
            className="px-4 py-2.5 rounded-xl bg-navy-800 hover:bg-navy-700 text-slate-200 text-xs font-bold border border-navy-700 transition-colors"
          >
            View Public Shop
          </Link>
        </div>
      </div>

      {/* Navigation Sub-Tabs */}
      <div className="flex border-b border-slate-200 gap-2 overflow-x-auto pb-1 text-xs font-bold scrollbar-none">
        <button
          onClick={() => setTab('overview')}
          className={`px-4 py-2.5 rounded-xl transition-all ${
            currentTab === 'overview'
              ? 'bg-navy-900 text-white shadow-sm'
              : 'text-slate-600 hover:text-navy-900 hover:bg-slate-100'
          }`}
        >
          Dashboard Overview
        </button>

        <button
          onClick={() => setTab('products')}
          className={`px-4 py-2.5 rounded-xl transition-all ${
            currentTab === 'products'
              ? 'bg-navy-900 text-white shadow-sm'
              : 'text-slate-600 hover:text-navy-900 hover:bg-slate-100'
          }`}
        >
          Manage Inventory ({displayedProducts.length})
        </button>

        <button
          onClick={() => setTab('add-product')}
          className={`px-4 py-2.5 rounded-xl transition-all ${
            currentTab === 'add-product'
              ? 'bg-navy-900 text-white shadow-sm'
              : 'text-slate-600 hover:text-navy-900 hover:bg-slate-100'
          }`}
        >
          Add New Product
        </button>

        <button
          onClick={() => setTab('analytics')}
          className={`px-4 py-2.5 rounded-xl transition-all ${
            currentTab === 'analytics'
              ? 'bg-navy-900 text-white shadow-sm'
              : 'text-slate-600 hover:text-navy-900 hover:bg-slate-100'
          }`}
        >
          Sales & Analytics
        </button>

        <button
          onClick={() => setTab('orders')}
          className={`px-4 py-2.5 rounded-xl transition-all ${
            currentTab === 'orders'
              ? 'bg-navy-900 text-white shadow-sm'
              : 'text-slate-600 hover:text-navy-900 hover:bg-slate-100'
          }`}
        >
          Merchant Orders ({isApiMerchant ? merchantOrders.length : 12})
        </button>

        <button
          onClick={() => setTab('profile')}
          className={`px-4 py-2.5 rounded-xl transition-all ${
            currentTab === 'profile'
              ? 'bg-navy-900 text-white shadow-sm'
              : 'text-slate-600 hover:text-navy-900 hover:bg-slate-100'
          }`}
        >
          Shop Profile & Security
        </button>
      </div>

      {/* TAB 1: OVERVIEW */}
      {currentTab === 'overview' && (
        <div className="space-y-6">
          {/* Key Metric Tiles */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-card">
              <span className="text-[11px] font-bold uppercase text-slate-400">Total Revenue</span>
              <div className="font-heading font-black text-2xl sm:text-3xl text-navy-950 mt-1">
                {analyticsData ? formatPrice(analyticsData.metrics.totalRevenue) : '৳920,000'}
              </div>
              <span className="text-[10px] text-emerald-600 font-semibold block mt-1">
                {analyticsData ? `${analyticsData.metrics.totalOrders} total orders` : '+18.4% from last month'}
              </span>
            </div>

            <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-card">
              <span className="text-[11px] font-bold uppercase text-slate-400">Live Active Listings</span>
              <div className="font-heading font-black text-2xl sm:text-3xl text-brand-orange mt-1">
                {analyticsData ? analyticsData.metrics.activeListings : displayedProducts.length}
              </div>
              <span className="text-[10px] text-slate-400 font-semibold block mt-1">Parts in marketplace</span>
            </div>

            <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-card">
              <span className="text-[11px] font-bold uppercase text-slate-400">Orders Pending Dispatch</span>
              <div className="font-heading font-black text-2xl sm:text-3xl text-amber-500 mt-1">
                {analyticsData ? analyticsData.metrics.pendingOrders : 7}
              </div>
              <span className="text-[10px] text-amber-600 font-semibold block mt-1">Pack within 12 hours</span>
            </div>

            <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-card">
              <span className="text-[11px] font-bold uppercase text-slate-400">Stock Alerts</span>
              <div className="font-heading font-black text-2xl sm:text-3xl text-rose-500 mt-1">
                {analyticsData ? analyticsData.metrics.lowStockCount : 2}
              </div>
              <span className="text-[10px] text-rose-600 font-semibold block mt-1">Low stock threshold</span>
            </div>
          </div>

          {/* Revenue Area Chart */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-card space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="font-heading font-bold text-base text-navy-950">Revenue Growth Trend (Last 6 Months)</h3>
                <p className="text-xs text-slate-500">Gross parts sales across Bangladesh deliveries</p>
              </div>
              <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-lg">
                +42% Growth
              </span>
            </div>

            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorRev" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#FF6B35" stopOpacity={0.8}/>
                      <stop offset="95%" stopColor="#FF6B35" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="month" stroke="#94a3b8" fontSize={11} />
                  <YAxis stroke="#94a3b8" fontSize={11} tickFormatter={(val) => `৳${val/1000}k`} />
                  <Tooltip formatter={(value) => [`৳${value.toLocaleString()}`, 'Revenue']} />
                  <Area type="monotone" dataKey="revenue" stroke="#FF6B35" strokeWidth={2.5} fillOpacity={1} fill="url(#colorRev)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: MANAGE PRODUCTS TABLE */}
      {currentTab === 'products' && (
        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-card space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div>
              <h2 className="font-heading font-black text-xl text-navy-950">Active Inventory Management</h2>
              <p className="text-xs text-slate-500">Manage stock quantities, pricing and condition badges</p>
            </div>

            <button
              onClick={() => setTab('add-product')}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-brand-orange text-white text-xs font-bold shadow-glow-orange"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>Add New Part</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-bold border-y border-slate-200">
                <tr>
                  <th className="py-3 px-4">Product Details</th>
                  <th className="py-3 px-3">OEM / Part #</th>
                  <th className="py-3 px-3">Condition</th>
                  <th className="py-3 px-3">Price</th>
                  <th className="py-3 px-3">Stock Units</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {displayedProducts.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 flex items-center gap-3">
                      <img src={p.images?.[0]} alt={p.name} className="w-10 h-10 rounded-lg object-cover bg-slate-100 shrink-0" />
                      <div className="max-w-xs">
                        <Link to={`/product/${p.id}`} className="font-bold text-navy-950 hover:text-brand-orange truncate block">
                          {p.name}
                        </Link>
                        <span className="text-[11px] text-slate-400">{p.brand?.toUpperCase()} • {p.model}</span>
                      </div>
                    </td>
                    <td className="py-3 px-3 font-mono font-semibold text-slate-700">{p.partNumber}</td>
                    <td className="py-3 px-3">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        p.condition === 'used' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
                      }`}>
                        {p.condition === 'used' ? 'Used' : 'New OEM'}
                      </span>
                    </td>
                    <td className="py-3 px-3 font-heading font-bold text-navy-950">{formatPrice(p.price)}</td>
                    <td className="py-3 px-3">
                      <span className={`font-bold ${p.stockCount <= (p.lowStockThreshold || 5) ? 'text-rose-600' : 'text-slate-800'}`}>
                        {p.stockCount ?? 0} pcs
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Link to={`/product/${p.id}`} className="p-1.5 rounded hover:bg-slate-100 text-slate-600" title="View in store">
                          <Eye className="w-3.5 h-3.5" />
                        </Link>
                        <button
                          onClick={() => handleDeleteListing(p.id)}
                          className="p-1.5 rounded hover:bg-rose-50 text-rose-500"
                          title="Delete Listing"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: ADD NEW PRODUCT FORM */}
      {currentTab === 'add-product' && (
        <div className="bg-white rounded-3xl p-6 sm:p-10 border border-slate-200 shadow-card space-y-6 max-w-4xl">
          <div className="pb-4 border-b border-slate-100">
            <h2 className="font-heading font-black text-2xl text-navy-950">Add New Spare Part to Marketplace</h2>
            <p className="text-xs text-slate-500">Provide accurate OEM numbers and fitment details to increase seller conversion</p>
          </div>

          <form onSubmit={handleAddSubmit} className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Product Title (English) *
                </label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g. Yamaha FZ-S V2/V3 Genuine Rear Disc Brake Pad Set"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-brand-orange"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Product Title (Bangla optional)
                </label>
                <input
                  type="text"
                  value={formData.nameBn}
                  onChange={(e) => setFormData({ ...formData, nameBn: e.target.value })}
                  placeholder="e.g. ইয়ামাহা এফজেড রিয়ার ব্রেক প্যাড"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-brand-orange"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  OEM Part Number *
                </label>
                <input
                  type="text"
                  required
                  value={formData.partNumber}
                  onChange={(e) => setFormData({ ...formData, partNumber: e.target.value })}
                  placeholder="e.g. 2FB-W0046-00"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono focus:outline-none focus:border-brand-orange"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Machine Classification *
                </label>
                <select
                  value={formData.machineType}
                  onChange={(e) => setFormData({ ...formData, machineType: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-brand-orange"
                >
                  {MACHINE_TYPES.map(m => (
                    <option key={m.id} value={m.id}>{m.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Brand *
                </label>
                <select
                  value={formData.brand}
                  onChange={(e) => setFormData({ ...formData, brand: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-brand-orange"
                >
                  <option value="yamaha">Yamaha</option>
                  <option value="honda">Honda</option>
                  <option value="bajaj">Bajaj</option>
                  <option value="suzuki">Suzuki</option>
                  <option value="toyota">Toyota</option>
                  <option value="sonalika">Sonalika</option>
                  <option value="dongfeng">Dongfeng</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Compatible Model *
                </label>
                <input
                  type="text"
                  required
                  value={formData.model}
                  onChange={(e) => setFormData({ ...formData, model: e.target.value })}
                  placeholder="e.g. FZ-S V2/V3, Pulsar 150, Axio 1NZ"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-brand-orange"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Mechanical Subsystem *
                </label>
                <select
                  value={formData.subsystem}
                  onChange={(e) => setFormData({ ...formData, subsystem: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-brand-orange"
                >
                  {SUBSYSTEMS.map(s => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Condition *
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, condition: 'new' })}
                    className={`py-2 px-3 rounded-xl border text-xs font-bold ${
                      formData.condition === 'new' ? 'bg-emerald-600 text-white border-emerald-600' : 'border-slate-200 text-slate-700'
                    }`}
                  >
                    Brand New OEM
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, condition: 'used' })}
                    className={`py-2 px-3 rounded-xl border text-xs font-bold ${
                      formData.condition === 'used' ? 'bg-amber-500 text-white border-amber-500' : 'border-slate-200 text-slate-700'
                    }`}
                  >
                    Used / Reconditioned
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Selling Price (BDT) *
                </label>
                <input
                  type="number"
                  required
                  value={formData.price}
                  onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                  placeholder="e.g. 1350"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-brand-orange font-bold text-navy-950"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Available Stock Quantity *
                </label>
                <input
                  type="number"
                  required
                  value={formData.stockCount}
                  onChange={(e) => setFormData({ ...formData, stockCount: e.target.value })}
                  placeholder="e.g. 15"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-brand-orange"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Shop Physical Location
                </label>
                <input
                  type="text"
                  value={formData.location}
                  onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                  placeholder="e.g. Bangshal, Dhaka"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-brand-orange"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Product Photo (Upload Image up to 5MB)
                </label>
                <div className="flex items-center gap-3">
                  <label className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer">
                    <Upload className="w-4 h-4 text-brand-orange" />
                    <span>{imageFile ? imageFile.name : 'Choose JPG / PNG / WebP'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      onChange={(e) => setImageFile(e.target.files?.[0] || null)}
                      className="hidden"
                    />
                  </label>
                  {imageFile && (
                    <button type="button" onClick={() => setImageFile(null)} className="text-xs text-rose-600 font-semibold">
                      Remove
                    </button>
                  )}
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Part Description & Quality Notes
                </label>
                <textarea
                  rows={3}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Describe material, compatibility, origin, warranty or testing notes..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-brand-orange"
                />
              </div>

            </div>

            <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setTab('products')}
                className="px-5 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-2.5 rounded-xl bg-brand-orange hover:bg-brand-orange-hover text-white text-xs font-bold shadow-glow-orange disabled:opacity-50"
              >
                {submitting ? 'Publishing...' : 'Publish Spare Part Listing'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TAB 4: ANALYTICS & INVENTORY MOVEMENTS */}
      {currentTab === 'analytics' && (
        <div className="space-y-6">
          {analyticsData?.topProducts?.length > 0 && (
            <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-card space-y-4">
              <h2 className="font-heading font-black text-xl text-navy-950">Best-Selling Spare Parts Performance</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 uppercase font-bold border-y border-slate-200">
                    <tr>
                      <th className="py-2.5 px-3">Part</th>
                      <th className="py-2.5 px-3">OEM #</th>
                      <th className="py-2.5 px-3">Units Sold</th>
                      <th className="py-2.5 px-3">Revenue</th>
                      <th className="py-2.5 px-3">Stock Left</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {analyticsData.topProducts.map((tp) => (
                      <tr key={tp.id}>
                        <td className="py-2.5 px-3 font-bold text-navy-950">{tp.name}</td>
                        <td className="py-2.5 px-3 font-mono">{tp.partNumber}</td>
                        <td className="py-2.5 px-3 font-bold text-emerald-700">{tp.unitsSold}</td>
                        <td className="py-2.5 px-3 font-bold">{formatPrice(tp.revenue)}</td>
                        <td className="py-2.5 px-3">{tp.stockCount} pcs</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {analyticsData?.topProducts?.length > 0 && (
            <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-card space-y-4">
              <h2 className="font-heading font-black text-xl text-navy-950">Demand Velocity &amp; Restock Coverage</h2>
              <p className="text-xs text-slate-500">
                Computed directly from MySQL order items and live stock counts to highlight high-turnover spare parts.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                {analyticsData.topProducts.slice(0, 3).map((tp) => {
                  const ratio = tp.unitsSold > 0 ? Math.max(1, Math.round((tp.stockCount / tp.unitsSold) * 30)) : null;
                  return (
                    <div key={`fc-${tp.id}`} className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-1">
                      <span className="font-bold text-navy-950 block truncate">{tp.name}</span>
                      <span className="font-mono text-[11px] text-slate-500">Sold: {tp.unitsSold} pcs • On Hand: {tp.stockCount} pcs</span>
                      <span className={`inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${tp.stockCount <= 5 ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'}`}>
                        {tp.stockCount <= 0 ? 'Reorder Immediately' : ratio ? `Est. ~${ratio}d coverage at recent demand` : 'Healthy Stock'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-card space-y-3">
            <h2 className="font-heading font-black text-lg text-navy-950">Supplier &amp; Logistics Integration Architecture</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200">
                <span className="font-bold text-emerald-900 block">Live on MySQL Backend</span>
                <span className="text-emerald-800">Multi-vendor inventory ledger, low-stock alerts, workshop job-card parts ordering, and regional courier assignment.</span>
              </div>
              <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200">
                <span className="font-bold text-amber-900 block">Awaiting External Credentials</span>
                <span className="text-amber-800">Automated international distributor EDI/API sync &amp; live third-party courier webhook tracking run via extensible adapter hooks once provider keys are supplied.</span>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-card space-y-4">
            <h2 className="font-heading font-black text-xl text-navy-950">Low Stock Alerts & Inventory Movements</h2>
            <p className="text-xs text-slate-500">
              Real-time stock adjustments recorded across checkouts, cancellations, and manual restocks.
            </p>

            {analyticsData?.lowStockItems?.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {analyticsData.lowStockItems.map((item) => (
                  <div key={item.id} className="p-3 rounded-2xl border border-rose-200 bg-rose-50/50 text-xs">
                    <span className="font-bold text-navy-950 block truncate">{item.name}</span>
                    <span className="font-mono text-slate-500">{item.partNumber}</span>
                    <span className="block mt-1 font-bold text-rose-600">
                      {item.stockCount} remaining (alert ≤ {item.lowStockThreshold})
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="overflow-x-auto pt-2">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase font-bold border-y border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3">Part</th>
                    <th className="py-2.5 px-3">Type</th>
                    <th className="py-2.5 px-3">Change</th>
                    <th className="py-2.5 px-3">New Stock</th>
                    <th className="py-2.5 px-3">Note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(analyticsData?.inventoryMovements || []).map((mv) => (
                    <tr key={mv.id}>
                      <td className="py-2.5 px-3 font-semibold text-navy-950">{mv.productName}</td>
                      <td className="py-2.5 px-3 uppercase font-mono text-[11px]">{mv.movementType}</td>
                      <td className={`py-2.5 px-3 font-bold ${mv.quantityChange >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                        {mv.quantityChange >= 0 ? `+${mv.quantityChange}` : mv.quantityChange}
                      </td>
                      <td className="py-2.5 px-3 font-bold">{mv.newQuantity} pcs</td>
                      <td className="py-2.5 px-3 text-slate-500">{mv.note}</td>
                    </tr>
                  ))}
                  {(!analyticsData?.inventoryMovements || analyticsData.inventoryMovements.length === 0) && (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-slate-400">
                        Sign in with a real Merchant JWT account to view live MySQL inventory movement logs.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: MERCHANT ORDERS QUEUE */}
      {currentTab === 'orders' && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-card space-y-4">
          <h2 className="font-heading font-black text-xl text-navy-950">Merchant Order Processing Queue</h2>
          <p className="text-xs text-slate-500">
            Manage order confirmations, courier handoff, and delivery completion across your shop's parts.
          </p>

          <div className="space-y-4">
            {merchantOrders.map((ord) => (
              <div key={ord.id} className="p-4 rounded-2xl border border-slate-200 bg-slate-50/50 space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-navy-950">Order #{ord.id}</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-navy-900 text-white">
                      {ord.status}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-slate-200 text-slate-700">
                      Pay: {ord.paymentStatus}
                    </span>
                  </div>
                  <span className="font-heading font-black text-brand-orange text-sm">{formatPrice(ord.total)}</span>
                </div>

                <div className="space-y-1">
                  {(ord.items || []).map((it, idx) => (
                    <div key={idx} className="flex justify-between text-slate-700">
                      <span>{it.name} × {it.quantity}</span>
                      <span className="font-mono">{formatPrice(it.price * it.quantity)}</span>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200">
                  <span className="text-slate-500">{ord.recipientName} • {ord.deliveryAddress}</span>
                  <div className="flex flex-wrap gap-2 items-center">
                    {couriers.length > 0 && ord.status !== 'cancelled' && ord.status !== 'delivered' && (
                      <select
                        defaultValue=""
                        onChange={(e) => handleAssignCourier(ord.id, e.target.value)}
                        className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-xs font-semibold"
                      >
                        <option value="" disabled>Assign Courier...</option>
                        {couriers.map((c) => (
                          <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                      </select>
                    )}
                    {ord.status === 'pending' && (
                      <button
                        type="button"
                        onClick={() => handleOrderStatusChange(ord.id, 'confirmed')}
                        className="px-3 py-1 rounded-lg bg-emerald-600 text-white font-bold"
                      >
                        Confirm Order
                      </button>
                    )}
                    {['pending', 'confirmed'].includes(ord.status) && (
                      <button
                        type="button"
                        onClick={() => handleOrderStatusChange(ord.id, 'processing')}
                        className="px-3 py-1 rounded-lg bg-amber-500 text-white font-bold"
                      >
                        Mark Processing
                      </button>
                    )}
                    {['confirmed', 'processing'].includes(ord.status) && (
                      <button
                        type="button"
                        onClick={() => handleOrderStatusChange(ord.id, 'shipped')}
                        className="px-3 py-1 rounded-lg bg-sky-600 text-white font-bold"
                      >
                        Dispatch / Ship
                      </button>
                    )}
                    {ord.status === 'shipped' && (
                      <button
                        type="button"
                        onClick={() => handleOrderStatusChange(ord.id, 'delivered')}
                        className="px-3 py-1 rounded-lg bg-emerald-700 text-white font-bold"
                      >
                        Mark Delivered
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
            {merchantOrders.length === 0 && (
              <div className="p-8 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-2xl">
                No merchant orders waiting in your queue right now.
              </div>
            )}
          </div>
        </div>
      )}

      {currentTab === 'profile' && (
        <ProfileManager />
      )}

    </div>
  );
}
