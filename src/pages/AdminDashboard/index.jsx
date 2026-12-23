import React, { useState, useEffect, useCallback } from 'react';
import {
  Users, Store, ShieldCheck, Package, ShoppingBag, DollarSign,
  Check, X, Search, AlertCircle, Settings, Layers, Truck,
  Megaphone, FileText, RefreshCw, MessageSquare, Trash2, Plus,
} from 'lucide-react';
import {
  BarChart, Bar, AreaChart, Area, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer,
} from 'recharts';
import { useMarketplace } from '../../context/MarketplaceContext';
import { useAuth } from '../../context/AuthContext';
import { marketplaceApi } from '../../services/marketplaceApi';
import ProviderModerationPanel from '../../components/admin/ProviderModerationPanel';
import RepairOversightPanel from '../../components/repairs/RepairOversightPanel';

const ADMIN_TABS = [
  { id: 'overview', label: 'Overview & Analytics' },
  { id: 'approvals', label: 'Approvals' },
  { id: 'providers', label: 'Garages & Mechanics' },
  { id: 'repairs', label: 'Repairs, Invoices & Warranties' },
  { id: 'users', label: 'Users & Sellers' },
  { id: 'orders', label: 'Orders & Payments' },
  { id: 'delivery', label: 'Delivery & Couriers' },
  { id: 'taxonomies', label: 'Categories & Rare Parts' },
  { id: 'moderation', label: 'Reviews & Complaints' },
  { id: 'banners', label: 'Banners & Announcements' },
  { id: 'audit', label: 'Audit Logs' },
];

export default function AdminDashboard() {
  const { products, rareRequests, refreshRareRequests, refreshCatalog, formatPrice } = useMarketplace();
  const { user, isLoggedIn, authSource, showToast } = useAuth();
  const isApiAdmin = Boolean(isLoggedIn && authSource === 'api' && user?.role === 'admin');

  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(false);

  // Admin data states
  const [overview, setOverview] = useState(null);
  const [sellersData, setSellersData] = useState({ merchants: [], sellers: [] });
  const [adminProducts, setAdminProducts] = useState([]);
  const [usersList, setUsersList] = useState([]);
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('');
  const [ordersPayments, setOrdersPayments] = useState({ orders: [], payments: [] });
  const [couriersData, setCouriersData] = useState({ couriers: [], shippingRules: null, capabilities: null });
  const [shipments, setShipments] = useState([]);
  const [taxonomies, setTaxonomies] = useState({ machineCategories: [], productCategories: [], brands: [], models: [] });
  const [moderation, setModeration] = useState({ reviews: [], complaints: [] });
  const [banners, setBanners] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);

  // Forms
  const [assignForm, setAssignForm] = useState({ orderId: '', courierPartnerId: 'courier-steadfast', notes: '' });
  const [shippingForm, setShippingForm] = useState({
    dhakaBaseFee: 120,
    outsideDhakaFee: 180,
    expressBusFee: 250,
    freeShippingThreshold: 10000,
  });
  const [courierForm, setCourierForm] = useState({
    name: '',
    code: '',
    coverageArea: 'All 64 Districts',
    baseFeeDhaka: 120,
    baseFeeOutside: 180,
    estimatedDays: '1-3 Days',
  });
  const [taxonomyForm, setTaxonomyForm] = useState({
    kind: 'category',
    name: '',
    machineCategoryId: 'motorcycles',
    brandId: '',
  });
  const [bannerForm, setBannerForm] = useState({
    title: '',
    subtitle: '',
    badgeText: 'CAMPAIGN',
    ctaLabel: 'Explore Parts',
    ctaLink: '/marketplace',
    placement: 'marketplace',
  });
  const [announcementForm, setAnnouncementForm] = useState({
    targetRole: 'all',
    title: '',
    message: '',
    linkUrl: '/marketplace',
  });

  const loadAdminWorkspace = useCallback(async () => {
    if (!isApiAdmin) return;
    setLoading(true);
    try {
      const [ov, sl, pr, us, op, cr, sh, tx, md, bn, al] = await Promise.allSettled([
        marketplaceApi.getAdminOverview(),
        marketplaceApi.getAdminSellersOverview(),
        marketplaceApi.getAdminProducts(),
        marketplaceApi.getAdminUsers({ role: userRoleFilter, search: userSearch }),
        marketplaceApi.getAdminOrdersPayments(),
        marketplaceApi.getAllCouriersAdmin(),
        marketplaceApi.getShipments(),
        marketplaceApi.getAdminTaxonomies(),
        marketplaceApi.getAdminModeration(),
        marketplaceApi.getAdminBanners(),
        marketplaceApi.getAdminAuditLogs(),
      ]);

      if (ov.status === 'fulfilled' && ov.value?.data) setOverview(ov.value.data);
      if (sl.status === 'fulfilled' && sl.value?.data) setSellersData(sl.value.data);
      if (pr.status === 'fulfilled' && pr.value?.data?.items) setAdminProducts(pr.value.data.items);
      if (us.status === 'fulfilled' && us.value?.data?.users) setUsersList(us.value.data.users);
      if (op.status === 'fulfilled' && op.value?.data) setOrdersPayments(op.value.data);
      if (cr.status === 'fulfilled' && cr.value?.data) {
        setCouriersData(cr.value.data);
        if (cr.value.data.shippingRules) setShippingForm(cr.value.data.shippingRules);
      }
      if (sh.status === 'fulfilled' && sh.value?.data?.shipments) setShipments(sh.value.data.shipments);
      if (tx.status === 'fulfilled' && tx.value?.data) setTaxonomies(tx.value.data);
      if (md.status === 'fulfilled' && md.value?.data) setModeration(md.value.data);
      if (bn.status === 'fulfilled' && bn.value?.data?.banners) setBanners(bn.value.data.banners);
      if (al.status === 'fulfilled' && al.value?.data?.logs) setAuditLogs(al.value.data.logs);
    } catch {
      // handled safely per call
    } finally {
      setLoading(false);
    }
  }, [isApiAdmin, userRoleFilter, userSearch]);

  useEffect(() => {
    loadAdminWorkspace();
  }, [loadAdminWorkspace]);

  const handleMerchantDecision = async (id, status, label) => {
    try {
      await marketplaceApi.updateMerchantApproval(id, status);
      showToast(`Merchant "${label}" marked ${status}.`);
      loadAdminWorkspace();
    } catch (err) {
      showToast(err.message || 'Action failed', 'error');
    }
  };

  const handleSellerDecision = async (id, status, label) => {
    try {
      await marketplaceApi.updateSellerApproval(id, status);
      showToast(`Seller "${label}" marked ${status}.`);
      loadAdminWorkspace();
    } catch (err) {
      showToast(err.message || 'Action failed', 'error');
    }
  };

  const handleProductApproval = async (id, status) => {
    try {
      await marketplaceApi.updateProductApproval(id, status);
      showToast(`Product listing ${status}.`);
      await Promise.all([loadAdminWorkspace(), refreshCatalog()]);
    } catch (err) {
      showToast(err.message || 'Action failed', 'error');
    }
  };

  const handleUserToggle = async (u) => {
    try {
      await marketplaceApi.updateAdminUser(u.id, { isActive: !u.isActive });
      showToast(`User ${u.name} ${!u.isActive ? 'activated' : 'suspended'}.`);
      loadAdminWorkspace();
    } catch (err) {
      showToast(err.message || 'Unable to update user', 'error');
    }
  };

  const handleRefundOrder = async (orderId) => {
    try {
      await marketplaceApi.processAdminRefund(orderId, { reason: 'Admin refund & inventory restoration', cancelOrder: true });
      showToast(`Order #${orderId} refunded.`);
      await Promise.all([loadAdminWorkspace(), refreshCatalog()]);
    } catch (err) {
      showToast(err.message || 'Refund failed', 'error');
    }
  };

  const handleAssignCourier = async (e) => {
    e.preventDefault();
    try {
      await marketplaceApi.assignShipment(assignForm);
      showToast(`Courier assigned to Order #${assignForm.orderId}.`);
      setAssignForm({ orderId: '', courierPartnerId: couriersData.couriers[0]?.id || 'courier-steadfast', notes: '' });
      loadAdminWorkspace();
    } catch (err) {
      showToast(err.message || 'Failed to assign courier', 'error');
    }
  };

  const handleShipmentAdvance = async (shipmentId, status) => {
    try {
      await marketplaceApi.updateShipmentStatus(shipmentId, {
        status,
        description: `Status updated to ${status.replace(/_/g, ' ')} by Admin Control Center`,
      });
      showToast(`Shipment moved to ${status}.`);
      loadAdminWorkspace();
    } catch (err) {
      showToast(err.message || 'Update failed', 'error');
    }
  };

  const handleSaveShippingRules = async (e) => {
    e.preventDefault();
    try {
      await marketplaceApi.updateShippingConfig(shippingForm);
      showToast('Platform shipping fees updated!');
      loadAdminWorkspace();
    } catch (err) {
      showToast(err.message || 'Failed to update shipping rules', 'error');
    }
  };

  const handleCreateCourier = async (e) => {
    e.preventDefault();
    try {
      await marketplaceApi.createCourierPartner(courierForm);
      showToast(`Courier partner ${courierForm.name} added!`);
      setCourierForm({ name: '', code: '', coverageArea: 'All 64 Districts', baseFeeDhaka: 120, baseFeeOutside: 180, estimatedDays: '1-3 Days' });
      loadAdminWorkspace();
    } catch (err) {
      showToast(err.message || 'Failed to add courier', 'error');
    }
  };

  const handleCreateTaxonomy = async (e) => {
    e.preventDefault();
    try {
      await marketplaceApi.upsertAdminTaxonomy(taxonomyForm.kind, taxonomyForm);
      showToast('Taxonomy saved cleanly!');
      setTaxonomyForm({ ...taxonomyForm, name: '' });
      loadAdminWorkspace();
    } catch (err) {
      showToast(err.message || 'Failed to save taxonomy', 'error');
    }
  };

  const handleCreateBanner = async (e) => {
    e.preventDefault();
    try {
      await marketplaceApi.createAdminBanner(bannerForm);
      showToast('Promotional banner published!');
      setBannerForm({ title: '', subtitle: '', badgeText: 'CAMPAIGN', ctaLabel: 'Explore Parts', ctaLink: '/marketplace', placement: 'marketplace' });
      loadAdminWorkspace();
    } catch (err) {
      showToast(err.message || 'Failed to create banner', 'error');
    }
  };

  const handleBroadcastAnnouncement = async (e) => {
    e.preventDefault();
    try {
      const res = await marketplaceApi.sendAdminAnnouncement(announcementForm);
      showToast(res?.message || 'Announcement sent!');
      setAnnouncementForm({ targetRole: 'all', title: '', message: '', linkUrl: '/marketplace' });
      loadAdminWorkspace();
    } catch (err) {
      showToast(err.message || 'Failed to send announcement', 'error');
    }
  };

  const kpis = overview?.kpis || {
    totalUsers: 4,
    totalCustomers: 1,
    totalMerchants: 6,
    approvedMerchants: 6,
    pendingMerchants: 0,
    totalSellers: 1,
    pendingSellers: 0,
    totalProducts: products.length,
    pendingProducts: 0,
    totalOrders: 1,
    totalRevenue: 1470,
    pendingPaymentsCount: 0,
    pendingPaymentsAmount: 0,
    openComplaints: 0,
  };

  const categoryData = overview?.charts?.categoryDistribution || [
    { name: 'Motorcycles', listings: 5, revenue: 6500 },
    { name: 'Cars', listings: 3, revenue: 4200 },
    { name: 'Tractors', listings: 2, revenue: 8800 },
  ];

  const revenueTrend = overview?.charts?.revenueTrend || [{ month: 'Current', orders: 1, revenue: kpis.totalRevenue }];
  const pendingCount = kpis.pendingMerchants + kpis.pendingSellers + kpis.pendingProducts;

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 font-sans">
      {/* Admin Top Header */}
      <div className="bg-[#14213D] text-white rounded-3xl p-6 sm:p-8 border border-[#AEBBCB]/20 shadow-2xl space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
              <span className="text-xs font-bold uppercase tracking-wider text-[#C92A2A]">
                PartsBondhu Central Command • Admin Control Center
              </span>
            </div>
            <h1 className="font-heading font-black text-2xl sm:text-3xl text-white mt-1">
              Platform Governance, Logistics & Analytics
            </h1>
            <p className="text-xs text-[#AEBBCB] mt-1">
              {isApiAdmin
                ? 'Connected to live MySQL database with role-protected audit trail'
                : 'Sign in as admin@partsbondhu.com for live database administration'}
            </p>
          </div>

          <button
            type="button"
            onClick={loadAdminWorkspace}
            disabled={!isApiAdmin || loading}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[#252D3A] hover:bg-[#323C4D] border border-[#AEBBCB]/25 text-xs font-bold text-white disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh Data</span>
          </button>
        </div>

        {/* Navigation Pills */}
        <div className="flex flex-wrap gap-2">
          {ADMIN_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                activeTab === t.id
                  ? 'bg-[#C92A2A] text-white shadow-md'
                  : 'bg-[#252D3A] text-slate-300 hover:text-white border border-white/10'
              }`}
            >
              {t.label}
              {t.id === 'approvals' && pendingCount > 0 ? ` (${pendingCount})` : ''}
              {t.id === 'moderation' && kpis.openComplaints > 0 ? ` (${kpis.openComplaints})` : ''}
            </button>
          ))}
        </div>
      </div>

      {!isApiAdmin && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>
            You are viewing demo metrics. Log in with an authenticated Admin JWT (e.g. <code>admin@partsbondhu.com</code>) to execute real administrative mutations.
          </span>
        </div>
      )}

      {/* KPI ROW */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-3">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-card">
          <span className="text-[10px] font-bold uppercase text-slate-400">Customers</span>
          <div className="font-heading font-black text-xl text-navy-950 mt-1">{kpis.totalCustomers}</div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-card">
          <span className="text-[10px] font-bold uppercase text-slate-400">Merchants</span>
          <div className="font-heading font-black text-xl text-[#C92A2A] mt-1">{kpis.totalMerchants}</div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-card">
          <span className="text-[10px] font-bold uppercase text-slate-400">Used Sellers</span>
          <div className="font-heading font-black text-xl text-navy-900 mt-1">{kpis.totalSellers}</div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-card">
          <span className="text-[10px] font-bold uppercase text-slate-400">Products</span>
          <div className="font-heading font-black text-xl text-emerald-700 mt-1">{kpis.totalProducts}</div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-card">
          <span className="text-[10px] font-bold uppercase text-slate-400">Orders</span>
          <div className="font-heading font-black text-xl text-navy-950 mt-1">{kpis.totalOrders}</div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-card">
          <span className="text-[10px] font-bold uppercase text-slate-400">Platform Revenue</span>
          <div className="font-heading font-black text-xl text-emerald-700 mt-1">{formatPrice(kpis.totalRevenue)}</div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-card">
          <span className="text-[10px] font-bold uppercase text-slate-400">Pending Pay</span>
          <div className="font-heading font-black text-xl text-amber-600 mt-1">{formatPrice(kpis.pendingPaymentsAmount)}</div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-card">
          <span className="text-[10px] font-bold uppercase text-slate-400">Open Tickets</span>
          <div className="font-heading font-black text-xl text-rose-600 mt-1">{kpis.openComplaints}</div>
        </div>
      </div>

      {/* TAB 1: OVERVIEW & ANALYTICS */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 bg-white rounded-3xl p-6 border border-slate-200 shadow-card space-y-4">
              <h3 className="font-heading font-bold text-base text-navy-950">Revenue & Order Trends</h3>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={revenueTrend}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis dataKey="month" fontSize={11} stroke="#64748b" />
                    <YAxis fontSize={11} stroke="#64748b" />
                    <Tooltip formatter={(val, key) => [key === 'revenue' ? formatPrice(val) : val, key]} />
                    <Area type="monotone" dataKey="revenue" stroke="#C92A2A" fill="#C92A2A" fillOpacity={0.18} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-6 bg-white rounded-3xl p-6 border border-slate-200 shadow-card space-y-4">
              <h3 className="font-heading font-bold text-base text-navy-950">Listings by Machine Category</h3>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={categoryData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis dataKey="name" fontSize={11} stroke="#64748b" />
                    <YAxis fontSize={11} stroke="#64748b" />
                    <Tooltip />
                    <Bar dataKey="listings" fill="#14213D" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-card space-y-3">
              <h3 className="font-heading font-bold text-base text-navy-950">Merchant Performance</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 uppercase font-bold">
                    <tr>
                      <th className="py-2 px-3">Shop</th>
                      <th className="py-2 px-3">Orders</th>
                      <th className="py-2 px-3">Revenue</th>
                      <th className="py-2 px-3">Rating</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(overview?.charts?.merchantPerformance || []).slice(0, 6).map((m) => (
                      <tr key={m.id}>
                        <td className="py-2 px-3 font-bold text-navy-950">{m.shopName}</td>
                        <td className="py-2 px-3">{m.ordersCount}</td>
                        <td className="py-2 px-3 font-semibold">{formatPrice(m.revenue)}</td>
                        <td className="py-2 px-3">{m.rating} ★</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-card space-y-3">
              <h3 className="font-heading font-bold text-base text-navy-950">Most Popular Spare Parts</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 uppercase font-bold">
                    <tr>
                      <th className="py-2 px-3">Part</th>
                      <th className="py-2 px-3">Units Sold</th>
                      <th className="py-2 px-3">Stock</th>
                      <th className="py-2 px-3">Rating</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(overview?.charts?.popularProducts || []).slice(0, 6).map((p) => (
                      <tr key={p.id}>
                        <td className="py-2 px-3 font-bold text-navy-950 truncate max-w-[200px]">{p.name}</td>
                        <td className="py-2 px-3">{p.unitsSold}</td>
                        <td className="py-2 px-3">{p.stockCount}</td>
                        <td className="py-2 px-3">{p.rating} ★</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: APPROVALS */}
      {activeTab === 'approvals' && (
        <div className="space-y-6">
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-card space-y-4">
            <h2 className="font-heading font-black text-lg text-navy-950">Merchant Shop Verification</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase font-bold">
                  <tr>
                    <th className="py-2.5 px-3">Shop</th>
                    <th className="py-2.5 px-3">Owner</th>
                    <th className="py-2.5 px-3">City / License</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sellersData.merchants.map((m) => (
                    <tr key={m.id}>
                      <td className="py-2.5 px-3 font-bold text-navy-950">{m.shopName}</td>
                      <td className="py-2.5 px-3">{m.ownerName} ({m.ownerEmail})</td>
                      <td className="py-2.5 px-3">{m.city} • {m.tradeLicense || 'Pending KYC'}</td>
                      <td className="py-2.5 px-3 uppercase font-bold">{m.approvalStatus}</td>
                      <td className="py-2.5 px-3 text-right space-x-2">
                        <button onClick={() => handleMerchantDecision(m.id, 'approved', m.shopName)} className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold">Approve</button>
                        <button onClick={() => handleMerchantDecision(m.id, 'suspended', m.shopName)} className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-600 font-bold">Suspend</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-card space-y-4">
            <h2 className="font-heading font-black text-lg text-navy-950">Individual Sellers & Product Listing Approval</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase font-bold">
                  <tr>
                    <th className="py-2.5 px-3">Listing / Seller</th>
                    <th className="py-2.5 px-3">Part # / Price</th>
                    <th className="py-2.5 px-3">Type</th>
                    <th className="py-2.5 px-3">Approval</th>
                    <th className="py-2.5 px-3 text-right">Moderate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sellersData.sellers.map((s) => (
                    <tr key={s.id} className="bg-amber-50/30">
                      <td className="py-2.5 px-3 font-bold text-navy-950">Seller Account: {s.displayName}</td>
                      <td className="py-2.5 px-3">{s.area}, {s.city}</td>
                      <td className="py-2.5 px-3">Individual Seller</td>
                      <td className="py-2.5 px-3 uppercase font-bold">{s.approvalStatus}</td>
                      <td className="py-2.5 px-3 text-right space-x-2">
                        <button onClick={() => handleSellerDecision(s.id, 'approved', s.displayName)} className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold">Approve</button>
                        <button onClick={() => handleSellerDecision(s.id, 'rejected', s.displayName)} className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-600 font-bold">Reject</button>
                      </td>
                    </tr>
                  ))}
                  {adminProducts.map((p) => (
                    <tr key={p.id}>
                      <td className="py-2.5 px-3 font-bold text-navy-950">{p.name}</td>
                      <td className="py-2.5 px-3 font-mono">{p.partNumber} • {formatPrice(p.price)}</td>
                      <td className="py-2.5 px-3 uppercase">{p.listingType}</td>
                      <td className="py-2.5 px-3 uppercase font-bold">{p.approvalStatus}</td>
                      <td className="py-2.5 px-3 text-right space-x-2">
                        <button onClick={() => handleProductApproval(p.id, 'approved')} className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold">Approve</button>
                        <button onClick={() => handleProductApproval(p.id, 'rejected')} className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-600 font-bold">Reject</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: USERS & SELLERS */}
      {activeTab === 'users' && (
        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-card space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-heading font-black text-lg text-navy-950">Customers, Merchants & Sellers Directory</h2>
            <div className="flex gap-2 text-xs">
              <input
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search name, email, phone..."
                className="px-3 py-2 rounded-xl border border-slate-200"
              />
              <select
                value={userRoleFilter}
                onChange={(e) => setUserRoleFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200"
              >
                <option value="">All Roles</option>
                <option value="customer">Customer</option>
                <option value="merchant">Merchant</option>
                <option value="individual_seller">Individual Seller</option>
                <option value="admin">Admin</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase font-bold">
                <tr>
                  <th className="py-2.5 px-3">Name</th>
                  <th className="py-2.5 px-3">Email / Phone</th>
                  <th className="py-2.5 px-3">Role</th>
                  <th className="py-2.5 px-3">Location</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {usersList.map((u) => (
                  <tr key={u.id}>
                    <td className="py-2.5 px-3 font-bold text-navy-950">{u.name}</td>
                    <td className="py-2.5 px-3">{u.email} • {u.phone}</td>
                    <td className="py-2.5 px-3 uppercase font-mono">{u.role}</td>
                    <td className="py-2.5 px-3">{u.location}</td>
                    <td className="py-2.5 px-3 font-bold">{u.isActive ? 'Active' : 'Suspended'}</td>
                    <td className="py-2.5 px-3 text-right">
                      {u.id !== user?.id && (
                        <button
                          onClick={() => handleUserToggle(u)}
                          className={`px-2.5 py-1 rounded-lg font-bold ${u.isActive ? 'bg-rose-50 text-rose-600' : 'bg-emerald-600 text-white'}`}
                        >
                          {u.isActive ? 'Deactivate' : 'Activate'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: ORDERS & PAYMENTS */}
      {activeTab === 'orders' && (
        <div className="space-y-6">
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-card space-y-4">
            <h2 className="font-heading font-black text-lg text-navy-950">Order & Refund Oversight</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase font-bold">
                  <tr>
                    <th className="py-2.5 px-3">Order ID</th>
                    <th className="py-2.5 px-3">Customer</th>
                    <th className="py-2.5 px-3">Total</th>
                    <th className="py-2.5 px-3">Order / Pay</th>
                    <th className="py-2.5 px-3">Courier</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {ordersPayments.orders.map((o) => (
                    <tr key={o.id}>
                      <td className="py-2.5 px-3 font-mono font-bold text-navy-950">{o.id}</td>
                      <td className="py-2.5 px-3">{o.customerName}</td>
                      <td className="py-2.5 px-3 font-bold">{formatPrice(o.total)}</td>
                      <td className="py-2.5 px-3 uppercase">{o.status} / {o.paymentStatus}</td>
                      <td className="py-2.5 px-3">{o.courierName || 'Not assigned'} ({o.trackingNumber || '-'})</td>
                      <td className="py-2.5 px-3 text-right">
                        {o.paymentStatus !== 'refunded' && (
                          <button
                            onClick={() => handleRefundOrder(o.id)}
                            className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold"
                          >
                            Refund / Cancel
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-card space-y-4">
            <h2 className="font-heading font-black text-lg text-navy-950">Payment Transaction Monitoring</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase font-bold">
                  <tr>
                    <th className="py-2.5 px-3">Tx ID</th>
                    <th className="py-2.5 px-3">Order</th>
                    <th className="py-2.5 px-3">Method / Mode</th>
                    <th className="py-2.5 px-3">Amount</th>
                    <th className="py-2.5 px-3">Gateway Ref</th>
                    <th className="py-2.5 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {ordersPayments.payments.map((p) => (
                    <tr key={p.id}>
                      <td className="py-2.5 px-3 font-mono font-bold">{p.id}</td>
                      <td className="py-2.5 px-3 font-mono">{p.orderId}</td>
                      <td className="py-2.5 px-3 uppercase">{p.method} ({p.providerMode})</td>
                      <td className="py-2.5 px-3 font-bold">{formatPrice(p.amount)}</td>
                      <td className="py-2.5 px-3 font-mono">{p.gatewayRef || '-'}</td>
                      <td className="py-2.5 px-3 uppercase font-bold">{p.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: DELIVERY & COURIERS */}
      {activeTab === 'delivery' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <form onSubmit={handleAssignCourier} className="bg-white rounded-3xl p-6 border border-slate-200 shadow-card space-y-4 text-xs">
              <h2 className="font-heading font-black text-base text-navy-950">Assign Courier & Create Shipment</h2>
              <select
                required
                value={assignForm.orderId}
                onChange={(e) => setAssignForm({ ...assignForm, orderId: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200"
              >
                <option value="">Select Order to Dispatch...</option>
                {ordersPayments.orders.filter((o) => o.status !== 'cancelled').map((o) => (
                  <option key={o.id} value={o.id}>{o.id} — {o.customerName} ({o.shippingCity})</option>
                ))}
              </select>
              <select
                value={assignForm.courierPartnerId}
                onChange={(e) => setAssignForm({ ...assignForm, courierPartnerId: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200"
              >
                {couriersData.couriers.map((c) => (
                  <option key={c.id} value={c.id}>{c.name} ({c.providerType})</option>
                ))}
              </select>
              <input
                placeholder="Dispatch instructions / hub notes..."
                value={assignForm.notes}
                onChange={(e) => setAssignForm({ ...assignForm, notes: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200"
              />
              <button type="submit" className="px-4 py-2.5 rounded-xl bg-[#C92A2A] text-white font-bold">
                Assign Courier & Generate Waybill
              </button>
              {couriersData.capabilities?.setupNotice && (
                <p className="text-[11px] text-slate-500">{couriersData.capabilities.setupNotice}</p>
              )}
            </form>

            <form onSubmit={handleSaveShippingRules} className="bg-white rounded-3xl p-6 border border-slate-200 shadow-card space-y-4 text-xs">
              <h2 className="font-heading font-black text-base text-navy-950">Shipping Fee Configuration (BDT)</h2>
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="font-bold text-slate-600">Dhaka Courier Fee</span>
                  <input type="number" value={shippingForm.dhakaBaseFee} onChange={(e) => setShippingForm({ ...shippingForm, dhakaBaseFee: Number(e.target.value) })} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                </label>
                <label className="space-y-1">
                  <span className="font-bold text-slate-600">Outside Dhaka Fee</span>
                  <input type="number" value={shippingForm.outsideDhakaFee} onChange={(e) => setShippingForm({ ...shippingForm, outsideDhakaFee: Number(e.target.value) })} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                </label>
                <label className="space-y-1">
                  <span className="font-bold text-slate-600">Express Bus Terminal</span>
                  <input type="number" value={shippingForm.expressBusFee} onChange={(e) => setShippingForm({ ...shippingForm, expressBusFee: Number(e.target.value) })} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                </label>
                <label className="space-y-1">
                  <span className="font-bold text-slate-600">Free Threshold</span>
                  <input type="number" value={shippingForm.freeShippingThreshold} onChange={(e) => setShippingForm({ ...shippingForm, freeShippingThreshold: Number(e.target.value) })} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                </label>
              </div>
              <button type="submit" className="px-4 py-2.5 rounded-xl bg-navy-900 text-white font-bold">
                Save Shipping Fee Rules
              </button>
            </form>
          </div>

          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-card space-y-4 text-xs">
            <h2 className="font-heading font-black text-base text-navy-950">Active Shipments & Failed/Return Handling</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-slate-50 text-slate-500 uppercase font-bold">
                  <tr>
                    <th className="py-2.5 px-3">Waybill / Order</th>
                    <th className="py-2.5 px-3">Courier</th>
                    <th className="py-2.5 px-3">Destination</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3 text-right">Update Delivery</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {shipments.map((s) => (
                    <tr key={s.id}>
                      <td className="py-2.5 px-3 font-mono font-bold">{s.trackingNumber} / {s.orderId}</td>
                      <td className="py-2.5 px-3">{s.courierName} ({s.providerMode})</td>
                      <td className="py-2.5 px-3">{s.recipientCity} — {s.deliveryAddress}</td>
                      <td className="py-2.5 px-3 uppercase font-bold">{s.status} {s.returnStatus !== 'none' ? `(${s.returnStatus})` : ''}</td>
                      <td className="py-2.5 px-3 text-right space-x-1.5">
                        <button onClick={() => handleShipmentAdvance(s.id, 'in_transit')} className="px-2 py-1 rounded bg-sky-600 text-white font-bold">In Transit</button>
                        <button onClick={() => handleShipmentAdvance(s.id, 'delivered')} className="px-2 py-1 rounded bg-emerald-600 text-white font-bold">Delivered</button>
                        <button onClick={() => handleShipmentAdvance(s.id, 'failed_delivery')} className="px-2 py-1 rounded bg-rose-50 text-rose-600 font-bold">Failed</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <form onSubmit={handleCreateCourier} className="pt-4 border-t border-slate-100 flex flex-wrap gap-2 items-center">
              <input required placeholder="New Courier Name" value={courierForm.name} onChange={(e) => setCourierForm({ ...courierForm, name: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200" />
              <input required placeholder="Code (e.g. pathao)" value={courierForm.code} onChange={(e) => setCourierForm({ ...courierForm, code: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200" />
              <input placeholder="Coverage Area" value={courierForm.coverageArea} onChange={(e) => setCourierForm({ ...courierForm, coverageArea: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200" />
              <button type="submit" className="px-4 py-2 rounded-xl bg-navy-900 text-white font-bold">Add Courier Partner</button>
            </form>
          </div>
        </div>
      )}

      {/* TAB 6: TAXONOMIES & RARE PARTS */}
      {activeTab === 'taxonomies' && (
        <div className="space-y-6 text-xs">
          <form onSubmit={handleCreateTaxonomy} className="bg-white rounded-3xl p-6 border border-slate-200 shadow-card flex flex-wrap gap-3 items-center">
            <h2 className="font-heading font-black text-base text-navy-950 w-full">Categories, Machine Brands & Models Manager</h2>
            <select value={taxonomyForm.kind} onChange={(e) => setTaxonomyForm({ ...taxonomyForm, kind: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200">
              <option value="category">Part Subsystem Category</option>
              <option value="brand">Machine Brand</option>
              <option value="model">Machine Model</option>
            </select>
            {taxonomyForm.kind === 'brand' && (
              <select value={taxonomyForm.machineCategoryId} onChange={(e) => setTaxonomyForm({ ...taxonomyForm, machineCategoryId: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200">
                {taxonomies.machineCategories.map((mc) => (
                  <option key={mc.id} value={mc.id}>{mc.name}</option>
                ))}
              </select>
            )}
            {taxonomyForm.kind === 'model' && (
              <select value={taxonomyForm.brandId} onChange={(e) => setTaxonomyForm({ ...taxonomyForm, brandId: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200">
                <option value="">Select Brand...</option>
                {taxonomies.brands.map((b) => (
                  <option key={b.id} value={b.id}>{b.name} ({b.machine_category_id})</option>
                ))}
              </select>
            )}
            <input required placeholder="Name..." value={taxonomyForm.name} onChange={(e) => setTaxonomyForm({ ...taxonomyForm, name: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200" />
            <button type="submit" className="px-4 py-2 rounded-xl bg-[#C92A2A] text-white font-bold">Add Taxonomy</button>
          </form>

          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-card space-y-3">
            <h2 className="font-heading font-black text-base text-navy-950">Rare Parts Requests Oversight ({rareRequests.length})</h2>
            <div className="divide-y divide-slate-100">
              {rareRequests.map((r) => (
                <div key={r.id} className="py-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-bold text-navy-950">{r.partName}</span>
                    <span className="text-slate-500 ml-2">{r.brand} {r.model} • {r.offers?.length || 0} offers • Status: {r.status}</span>
                  </div>
                  <div className="space-x-2">
                    <button
                      onClick={async () => {
                        await marketplaceApi.updateRareRequestStatusAdmin(r.id, 'closed');
                        showToast('Request marked closed');
                        refreshRareRequests();
                      }}
                      className="px-2.5 py-1 rounded-lg border border-slate-200 font-bold"
                    >
                      Close Request
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 7: MODERATION (REVIEWS & COMPLAINTS) */}
      {activeTab === 'moderation' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-card space-y-3">
            <h2 className="font-heading font-black text-base text-navy-950">Reviews Moderation</h2>
            <div className="divide-y divide-slate-100">
              {moderation.reviews.map((rev) => (
                <div key={rev.id} className="py-3 space-y-1">
                  <div className="flex justify-between font-bold text-navy-950">
                    <span>{rev.author_name} on {rev.product_name}</span>
                    <span className="uppercase">{rev.status}</span>
                  </div>
                  <p className="text-slate-600">{rev.rating}★ — {rev.comment}</p>
                  <div className="flex gap-2 pt-1">
                    <button onClick={async () => { await marketplaceApi.moderateReview(rev.id, 'published'); showToast('Review published'); loadAdminWorkspace(); }} className="px-2.5 py-1 rounded bg-emerald-600 text-white font-bold">Publish</button>
                    <button onClick={async () => { await marketplaceApi.moderateReview(rev.id, 'hidden'); showToast('Review hidden'); loadAdminWorkspace(); }} className="px-2.5 py-1 rounded bg-rose-50 text-rose-600 font-bold">Hide</button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-card space-y-3">
            <h2 className="font-heading font-black text-base text-navy-950">Customer Complaints Queue</h2>
            <div className="divide-y divide-slate-100">
              {moderation.complaints.map((c) => (
                <div key={c.id} className="py-3 space-y-1">
                  <div className="flex justify-between font-bold text-navy-950">
                    <span>{c.id}: {c.subject}</span>
                    <span className="uppercase text-amber-700">{c.status}</span>
                  </div>
                  <p className="text-slate-600">{c.customer_name} • {c.description}</p>
                  <div className="flex gap-2 pt-1">
                    <button onClick={async () => { await marketplaceApi.resolveComplaint(c.id, { status: 'resolved', adminNotes: 'Resolved by Admin team' }); showToast('Complaint resolved'); loadAdminWorkspace(); }} className="px-2.5 py-1 rounded bg-emerald-600 text-white font-bold">Resolve</button>
                    <button onClick={async () => { await marketplaceApi.resolveComplaint(c.id, { status: 'dismissed', adminNotes: 'Reviewed and closed' }); showToast('Complaint dismissed'); loadAdminWorkspace(); }} className="px-2.5 py-1 rounded bg-slate-100 text-slate-700 font-bold">Dismiss</button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 8: BANNERS & ANNOUNCEMENTS */}
      {activeTab === 'banners' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-card space-y-4">
            <h2 className="font-heading font-black text-base text-navy-950">Promotional Banners ({banners.length})</h2>
            <form onSubmit={handleCreateBanner} className="space-y-3">
              <input required placeholder="Banner Headline *" value={bannerForm.title} onChange={(e) => setBannerForm({ ...bannerForm, title: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
              <input placeholder="Subtitle / Offer Details" value={bannerForm.subtitle} onChange={(e) => setBannerForm({ ...bannerForm, subtitle: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
              <div className="grid grid-cols-2 gap-2">
                <input placeholder="CTA Label" value={bannerForm.ctaLabel} onChange={(e) => setBannerForm({ ...bannerForm, ctaLabel: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200" />
                <select value={bannerForm.placement} onChange={(e) => setBannerForm({ ...bannerForm, placement: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200">
                  <option value="marketplace">Marketplace Banner</option>
                  <option value="hero">Hero Campaign</option>
                  <option value="announcement">Announcement</option>
                </select>
              </div>
              <button type="submit" className="px-4 py-2 rounded-xl bg-[#C92A2A] text-white font-bold">Publish Banner</button>
            </form>

            <div className="divide-y divide-slate-100">
              {banners.map((b) => (
                <div key={b.id} className="py-2.5 flex items-center justify-between">
                  <div>
                    <span className="font-bold text-navy-950 block">{b.title}</span>
                    <span className="text-slate-500">{b.placement} • {b.isActive ? 'Active' : 'Hidden'}</span>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={async () => { await marketplaceApi.updateAdminBanner(b.id, { isActive: !b.isActive }); loadAdminWorkspace(); }} className="px-2 py-1 rounded border border-slate-200 font-bold">
                      {b.isActive ? 'Disable' : 'Enable'}
                    </button>
                    <button onClick={async () => { await marketplaceApi.deleteAdminBanner(b.id); loadAdminWorkspace(); }} className="p-1 text-rose-500">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <form onSubmit={handleBroadcastAnnouncement} className="bg-white rounded-3xl p-6 border border-slate-200 shadow-card space-y-4">
            <h2 className="font-heading font-black text-base text-navy-950">Broadcast Platform Announcement (In-App Notification)</h2>
            <select value={announcementForm.targetRole} onChange={(e) => setAnnouncementForm({ ...announcementForm, targetRole: e.target.value })} className="w-full px-3 py-2.5 rounded-xl border border-slate-200">
              <option value="all">All Registered Users</option>
              <option value="customer">Customers Only</option>
              <option value="merchant">Merchants Only</option>
              <option value="individual_seller">Individual Sellers Only</option>
            </select>
            <input required placeholder="Announcement Title *" value={announcementForm.title} onChange={(e) => setAnnouncementForm({ ...announcementForm, title: e.target.value })} className="w-full px-3 py-2.5 rounded-xl border border-slate-200" />
            <textarea required rows={3} placeholder="Message sent directly to user notification bell..." value={announcementForm.message} onChange={(e) => setAnnouncementForm({ ...announcementForm, message: e.target.value })} className="w-full px-3 py-2.5 rounded-xl border border-slate-200" />
            <button type="submit" className="px-4 py-2.5 rounded-xl bg-navy-900 text-white font-bold">
              Send In-App Announcement
            </button>
          </form>
        </div>
      )}

      {/* TAB 10: GARAGES & MECHANICS VERIFICATION & BOOKINGS */}
      {activeTab === 'providers' && (
        <ProviderModerationPanel mode="admin" />
      )}

      {activeTab === 'repairs' && (
        <RepairOversightPanel mode="admin" />
      )}

      {/* TAB 9: AUDIT LOGS */}
      {activeTab === 'audit' && (
        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-card space-y-4 text-xs">
          <h2 className="font-heading font-black text-lg text-navy-950">Administrative Audit Trail ({auditLogs.length})</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-slate-50 text-slate-500 uppercase font-bold">
                <tr>
                  <th className="py-2.5 px-3">Time</th>
                  <th className="py-2.5 px-3">Actor</th>
                  <th className="py-2.5 px-3">Action</th>
                  <th className="py-2.5 px-3">Entity</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-2 px-3 text-slate-500">{log.created_at ? new Date(log.created_at).toLocaleString() : '-'}</td>
                    <td className="py-2 px-3 font-semibold">{log.actor_name || log.actor_user_id} ({log.actor_role})</td>
                    <td className="py-2 px-3 font-mono font-bold text-navy-950">{log.action}</td>
                    <td className="py-2 px-3 font-mono text-slate-600">{log.entity_type} #{log.entity_id}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
