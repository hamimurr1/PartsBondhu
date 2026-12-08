import React, { useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { 
  Store, Package, PlusCircle, Layers, ShoppingBag, 
  TrendingUp, AlertTriangle, Settings, DollarSign, 
  Trash2, Edit, CheckCircle, Eye, ArrowUpRight, BarChart3 
} from 'lucide-react';
import { 
  AreaChart, Area, XAxis, YAxis, CartesianGrid, 
  Tooltip, ResponsiveContainer, BarChart, Bar 
} from 'recharts';
import { MACHINE_TYPES, BRANDS_BY_MACHINE, SUBSYSTEMS } from '../../data/mockData';
import { useAuth } from '../../context/AuthContext';
import { useMarketplace } from '../../context/MarketplaceContext';

export default function MerchantDashboard() {
  const [searchParams, setSearchParams] = useSearchParams();
  const currentTab = searchParams.get('tab') || 'overview';

  const { user } = useAuth();
  const { products, addProduct, deleteProduct, formatPrice } = useMarketplace();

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

  const handleAddSubmit = (e) => {
    e.preventDefault();
    if (!formData.name || !formData.price || !formData.partNumber) {
      alert('Please fill out required fields');
      return;
    }

    addProduct({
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

    // Reset and switch to manage tab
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
  };

  // Realistic Mock Sales Analytics Data for Recharts
  const salesData = [
    { month: 'Jun', revenue: 420000, orders: 48 },
    { month: 'Jul', revenue: 510000, orders: 56 },
    { month: 'Aug', revenue: 490000, orders: 52 },
    { month: 'Sep', revenue: 640000, orders: 74 },
    { month: 'Oct', revenue: 780000, orders: 89 },
    { month: 'Nov', revenue: 920000, orders: 112 },
  ];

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
                {user?.shopName || 'Bhai Bhai Motors & Spare Hub'}
              </h1>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                Verified Merchant
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Bangshal Wholesale Cluster, Dhaka • Merchant Portal ID: #M-8820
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
          Manage Inventory ({products.length})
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
          Merchant Orders (12)
        </button>
      </div>

      {/* TAB 1: OVERVIEW */}
      {currentTab === 'overview' && (
        <div className="space-y-6">
          {/* Key Metric Tiles */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-card">
              <span className="text-[11px] font-bold uppercase text-slate-400">Total Revenue (Nov)</span>
              <div className="font-heading font-black text-2xl sm:text-3xl text-navy-950 mt-1">
                ৳920,000
              </div>
              <span className="text-[10px] text-emerald-600 font-semibold block mt-1">+18.4% from last month</span>
            </div>

            <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-card">
              <span className="text-[11px] font-bold uppercase text-slate-400">Live Active Listings</span>
              <div className="font-heading font-black text-2xl sm:text-3xl text-brand-orange mt-1">
                {products.length}
              </div>
              <span className="text-[10px] text-slate-400 font-semibold block mt-1">Parts in marketplace</span>
            </div>

            <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-card">
              <span className="text-[11px] font-bold uppercase text-slate-400">Orders Pending Dispatch</span>
              <div className="font-heading font-black text-2xl sm:text-3xl text-amber-500 mt-1">
                7
              </div>
              <span className="text-[10px] text-amber-600 font-semibold block mt-1">Pack within 12 hours</span>
            </div>

            <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-card">
              <span className="text-[11px] font-bold uppercase text-slate-400">Stock Alerts</span>
              <div className="font-heading font-black text-2xl sm:text-3xl text-rose-500 mt-1">
                2
              </div>
              <span className="text-[10px] text-rose-600 font-semibold block mt-1">Under 5 units remaining</span>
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
                <AreaChart data={salesData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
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
                {products.map((p) => (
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
                      <span className={`font-bold ${p.stockCount < 5 ? 'text-rose-600' : 'text-slate-800'}`}>
                        {p.stockCount || 10} pcs
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Link to={`/product/${p.id}`} className="p-1.5 rounded hover:bg-slate-100 text-slate-600" title="View in store">
                          <Eye className="w-3.5 h-3.5" />
                        </Link>
                        <button
                          onClick={() => deleteProduct(p.id)}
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
                className="px-6 py-2.5 rounded-xl bg-brand-orange hover:bg-brand-orange-hover text-white text-xs font-bold shadow-glow-orange"
              >
                Publish Spare Part Listing
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TAB 4: ANALYTICS & ORDERS */}
      {(currentTab === 'analytics' || currentTab === 'orders') && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-card space-y-4">
          <h2 className="font-heading font-black text-xl text-navy-950">
            {currentTab === 'analytics' ? 'Detailed Sales & Revenue Analytics' : 'Merchant Order Processing Queue'}
          </h2>
          <p className="text-xs text-slate-500">
            Real-time fulfillment tracking integrated with Sundarban & Steadfast Courier services in Dhaka & regional districts.
          </p>
        </div>
      )}

    </div>
  );
}
