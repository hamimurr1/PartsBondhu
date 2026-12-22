import React, { useState, useEffect, useCallback } from 'react';
import {
  Wrench, PlusCircle, Trash2, CheckCircle, AlertTriangle, Upload, Eye,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { MACHINE_TYPES, SUBSYSTEMS } from '../../data/mockData';
import ProfileManager from '../../components/profile/ProfileManager';
import { useAuth } from '../../context/AuthContext';
import { useMarketplace } from '../../context/MarketplaceContext';
import { marketplaceApi } from '../../services/marketplaceApi';

export default function SellerDashboard() {
  const { user, isLoggedIn, authSource, showToast } = useAuth();
  const { products, addProduct, deleteProduct, refreshCatalog, formatPrice } = useMarketplace();
  const isApiSeller = Boolean(
    isLoggedIn && authSource === 'api' && ['individual_seller', 'admin'].includes(user?.role)
  );

  const [sellerProfile, setSellerProfile] = useState(null);
  const [sellerListings, setSellerListings] = useState([]);
  const [sellerAnalytics, setSellerAnalytics] = useState(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [showProfilePanel, setShowProfilePanel] = useState(false);
  const [imageFile, setImageFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [formData, setFormData] = useState({
    name: '',
    partNumber: '',
    machineType: 'motorcycles',
    brand: 'bajaj',
    model: 'Pulsar 150',
    subsystem: 'engine',
    condition: 'used',
    conditionDescription: '85% life left, inspected OEM salvage part.',
    price: '',
    stockCount: '1',
    location: user?.location || 'Dholairkhal, Dhaka',
    sellerContact: user?.phone || '+880 1918-776655',
    description: '',
  });

  const loadSellerData = useCallback(async () => {
    if (!isApiSeller) return;
    try {
      const [profRes, listRes, anaRes] = await Promise.allSettled([
        marketplaceApi.getSellerProfile(),
        marketplaceApi.getSellerListings(),
        marketplaceApi.getSellerAnalytics(),
      ]);
      if (profRes.status === 'fulfilled' && profRes.value?.data?.profile) {
        setSellerProfile(profRes.value.data.profile);
      }
      if (listRes.status === 'fulfilled' && Array.isArray(listRes.value?.data?.items)) {
        setSellerListings(listRes.value.data.items);
      }
      if (anaRes.status === 'fulfilled' && anaRes.value?.data) {
        setSellerAnalytics(anaRes.value.data);
      }
    } catch {
      // demo fallback
    }
  }, [isApiSeller]);

  useEffect(() => {
    loadSellerData();
  }, [loadSellerData]);

  const displayedListings =
    isApiSeller && sellerListings.length > 0
      ? sellerListings
      : products.filter((p) => p.condition === 'used');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (isApiSeller) {
        const fd = new FormData();
        Object.entries(formData).forEach(([k, v]) => {
          if (v !== undefined && v !== null && v !== '') fd.append(k, String(v));
        });
        if (imageFile) fd.append('image', imageFile);
        const res = await marketplaceApi.createSellerListing(fd);
        showToast(res?.message || 'Spare part listing submitted!');
        await Promise.all([loadSellerData(), refreshCatalog()]);
      } else {
        await addProduct(
          {
            ...formData,
            price: Number(formData.price),
            stockCount: Number(formData.stockCount),
            images: [
              'https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&w=800&q=80',
            ],
            seller: {
              id: user?.id || 'ind-001',
              name: user?.name || 'Shahed Ali',
              location: formData.location,
              verified: false,
            },
          },
          { isIndividual: true }
        );
      }

      setShowAddForm(false);
      setImageFile(null);
      setFormData({
        ...formData,
        name: '',
        partNumber: '',
        price: '',
        description: '',
      });
    } catch (err) {
      showToast(err.message || 'Unable to publish listing.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    const ok = await deleteProduct(id);
    if (ok && isApiSeller) {
      await loadSellerData();
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header Banner */}
      <div className="bg-navy-900 text-white rounded-3xl p-6 sm:p-8 border border-navy-800 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center shrink-0">
            <Wrench className="w-7 h-7" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="font-heading font-black text-xl sm:text-2xl text-white">
                Individual Seller Workspace
              </h1>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-amber-500/20 text-amber-400 border border-amber-500/30">
                Used & Reconditioned Spares
              </span>
              {sellerProfile?.approvalStatus && (
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${
                  sellerProfile.approvalStatus === 'approved'
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                    : 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                }`}>
                  {sellerProfile.approvalStatus}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Logged in as {sellerProfile?.displayName || user?.name || 'Shahed Ali'} • Location:{' '}
              {sellerProfile ? `${sellerProfile.area}, ${sellerProfile.city}` : user?.location || 'Dholairkhal, Old Dhaka'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowProfilePanel(!showProfilePanel)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-navy-800 hover:bg-navy-700 text-slate-100 text-xs font-bold border border-navy-700 transition-colors"
          >
            <span>{showProfilePanel ? 'Hide Profile & Security' : 'Profile & Security'}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowAddForm(!showAddForm)}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-orange hover:bg-brand-orange-hover text-white text-xs font-bold shadow-glow-orange transition-all"
          >
            <PlusCircle className="w-4 h-4" />
            <span>{showAddForm ? 'Close Form' : 'List Used / New Part'}</span>
          </button>
        </div>
      </div>

      {showProfilePanel && <ProfileManager />}

      {/* Add Used/New Listing Form */}
      {showAddForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-card space-y-5"
        >
          <div className="pb-3 border-b border-slate-100">
            <h2 className="font-heading font-black text-lg text-navy-950">Create Individual Seller Listing</h2>
            <p className="text-xs text-slate-500">
              Include accurate OEM numbers, condition inspection notes, and contact location.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
            <input
              required
              placeholder="Part Name *"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="px-3.5 py-2.5 rounded-xl border border-slate-200"
            />
            <input
              required
              placeholder="OEM / Part Number *"
              value={formData.partNumber}
              onChange={(e) => setFormData({ ...formData, partNumber: e.target.value })}
              className="px-3.5 py-2.5 rounded-xl border border-slate-200 font-mono"
            />
            <select
              value={formData.condition}
              onChange={(e) => setFormData({ ...formData, condition: e.target.value })}
              className="px-3.5 py-2.5 rounded-xl border border-slate-200"
            >
              <option value="used">Used / Reconditioned OEM</option>
              <option value="new">Brand New Spare</option>
            </select>

            <select
              value={formData.machineType}
              onChange={(e) => setFormData({ ...formData, machineType: e.target.value })}
              className="px-3.5 py-2.5 rounded-xl border border-slate-200"
            >
              {MACHINE_TYPES.map((m) => (
                <option key={m.id} value={m.id}>{m.name}</option>
              ))}
            </select>
            <input
              required
              placeholder="Compatible Brand (e.g. bajaj, toyota) *"
              value={formData.brand}
              onChange={(e) => setFormData({ ...formData, brand: e.target.value })}
              className="px-3.5 py-2.5 rounded-xl border border-slate-200"
            />
            <input
              required
              placeholder="Compatible Model (e.g. Pulsar 150) *"
              value={formData.model}
              onChange={(e) => setFormData({ ...formData, model: e.target.value })}
              className="px-3.5 py-2.5 rounded-xl border border-slate-200"
            />

            <select
              value={formData.subsystem}
              onChange={(e) => setFormData({ ...formData, subsystem: e.target.value })}
              className="px-3.5 py-2.5 rounded-xl border border-slate-200"
            >
              {SUBSYSTEMS.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
            <input
              required
              type="number"
              min="10"
              placeholder="Selling Price (BDT) *"
              value={formData.price}
              onChange={(e) => setFormData({ ...formData, price: e.target.value })}
              className="px-3.5 py-2.5 rounded-xl border border-slate-200 font-bold"
            />
            <input
              required
              type="number"
              min="1"
              placeholder="Stock Qty *"
              value={formData.stockCount}
              onChange={(e) => setFormData({ ...formData, stockCount: e.target.value })}
              className="px-3.5 py-2.5 rounded-xl border border-slate-200"
            />

            <input
              required
              placeholder="Location (e.g. Dholairkhal, Dhaka)"
              value={formData.location}
              onChange={(e) => setFormData({ ...formData, location: e.target.value })}
              className="px-3.5 py-2.5 rounded-xl border border-slate-200"
            />
            <input
              required
              placeholder="Contact Number"
              value={formData.sellerContact}
              onChange={(e) => setFormData({ ...formData, sellerContact: e.target.value })}
              className="px-3.5 py-2.5 rounded-xl border border-slate-200 font-mono"
            />
            <label className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-dashed border-slate-300 bg-slate-50 cursor-pointer">
              <Upload className="w-4 h-4 text-brand-orange" />
              <span className="truncate">{imageFile ? imageFile.name : 'Upload Real Photo'}</span>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setImageFile(e.target.files?.[0] || null)}
                className="hidden"
              />
            </label>

            <input
              placeholder="Condition Description (wear %, scratches, working state)"
              value={formData.conditionDescription}
              onChange={(e) => setFormData({ ...formData, conditionDescription: e.target.value })}
              className="sm:col-span-2 lg:col-span-3 px-3.5 py-2.5 rounded-xl border border-slate-200"
            />
            <textarea
              rows={2}
              placeholder="Additional description & fitment details..."
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className="sm:col-span-2 lg:col-span-3 px-3.5 py-2.5 rounded-xl border border-slate-200"
            />
          </div>

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-xl bg-brand-orange text-white text-xs font-bold shadow-glow-orange disabled:opacity-50"
            >
              {submitting ? 'Submitting...' : 'Submit Listing'}
            </button>
          </div>
        </form>
      )}

      {/* Metrics Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-card">
          <span className="text-[11px] font-bold uppercase text-slate-400">Active Listings</span>
          <div className="font-heading font-black text-2xl sm:text-3xl text-navy-950 mt-1">
            {sellerAnalytics ? sellerAnalytics.metrics.activeListings : displayedListings.length}
          </div>
          <span className="text-[10px] text-emerald-600 font-semibold block mt-1">Live in marketplace</span>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-card">
          <span className="text-[11px] font-bold uppercase text-slate-400">Total Revenue</span>
          <div className="font-heading font-black text-2xl sm:text-3xl text-brand-orange mt-1">
            {sellerAnalytics ? formatPrice(sellerAnalytics.metrics.totalRevenue) : '৳24,500'}
          </div>
          <span className="text-[10px] text-brand-orange font-semibold block mt-1">Individual sales</span>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-card">
          <span className="text-[11px] font-bold uppercase text-slate-400">Orders Pending</span>
          <div className="font-heading font-black text-2xl sm:text-3xl text-amber-500 mt-1">
            {sellerAnalytics ? sellerAnalytics.metrics.pendingOrders : 3}
          </div>
          <span className="text-[10px] text-amber-600 font-semibold block mt-1">Ready for handoff</span>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-card">
          <span className="text-[11px] font-bold uppercase text-slate-400">Seller Rating</span>
          <div className="font-heading font-black text-2xl sm:text-3xl text-slate-800 mt-1">
            {sellerProfile?.rating || 4.7} ★
          </div>
          <span className="text-[10px] text-slate-400 font-semibold block mt-1">Verified Dholairkhal Seller</span>
        </div>
      </div>

      {/* Listings Management */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-card space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div>
            <h2 className="font-heading font-black text-lg text-navy-950">My Spare Part Listings</h2>
            <p className="text-xs text-slate-500">Real photographs, approval states, and inspection grades</p>
          </div>
        </div>

        <div className="divide-y divide-slate-100">
          {displayedListings.map((item) => (
            <div key={item.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <img src={item.images?.[0]} alt={item.name} className="w-16 h-16 rounded-xl object-cover bg-slate-100 shrink-0" />
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                      item.condition === 'used' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
                    }`}>
                      {item.condition === 'used' ? 'Used Spare' : 'New'}
                    </span>
                    {item.approvalStatus && (
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-slate-100 text-slate-700">
                        {item.approvalStatus}
                      </span>
                    )}
                    <span className="text-[11px] font-mono text-slate-400">{item.partNumber}</span>
                  </div>
                  <h4 className="font-bold text-sm text-navy-950 mt-0.5">{item.name}</h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {item.conditionDescription || `Compatible: ${item.brand?.toUpperCase()} ${item.model}`}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-4">
                <div className="text-right">
                  <span className="font-heading font-black text-base text-brand-orange block">
                    {formatPrice(item.price)}
                  </span>
                  <span className="text-[10px] text-slate-400">{item.stockCount ?? 1} in stock</span>
                </div>
                <Link to={`/product/${item.id}`} className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600">
                  <Eye className="w-4 h-4" />
                </Link>
                <button
                  type="button"
                  onClick={() => handleDelete(item.id)}
                  className="p-2 rounded-xl border border-slate-200 hover:bg-rose-50 text-rose-500 transition-colors"
                  title="Remove listing"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
