import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldAlert, LayoutDashboard, Users, ShoppingBag, Package, CreditCard,
  Truck, Activity, Database, Settings, Search, Menu, X, Bell, RefreshCw,
  Download, CheckCircle, AlertTriangle, Lock, Server, HardDrive, RotateCcw,
} from 'lucide-react';
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer,
} from 'recharts';
import { useAuth } from '../../context/AuthContext';
import { useMarketplace } from '../../context/MarketplaceContext';
import { marketplaceApi } from '../../services/marketplaceApi';
import { API_BASE_URL, getStoredToken } from '../../services/apiClient';
import ProviderModerationPanel from '../../components/admin/ProviderModerationPanel';
import RepairOversightPanel from '../../components/repairs/RepairOversightPanel';

const NAV_ITEMS = [
  { id: 'overview', label: 'Platform Overview', icon: LayoutDashboard },
  { id: 'users', label: 'Global Users', icon: Users },
  { id: 'providers', label: 'Garages & Mechanics', icon: Truck },
  { id: 'repairs', label: 'Repairs & Invoices', icon: Settings },
  { id: 'orders', label: 'Orders & CSV', icon: ShoppingBag },
  { id: 'products', label: 'Products & Inventory', icon: Package },
  { id: 'payments', label: 'Financials & Payments', icon: CreditCard },
  { id: 'delivery', label: 'Delivery & Couriers', icon: Truck },
  { id: 'audit', label: 'Security & Audit Logs', icon: Activity },
  { id: 'database', label: 'DB Health & Backups', icon: Database },
  { id: 'settings', label: 'System Settings', icon: Settings },
];

export default function SuperAdminDashboard() {
  const { user, authSource, isAuthenticated, showToast } = useAuth();
  const { formatPrice } = useMarketplace();
  const isAuthorizedSuperAdmin = Boolean(isAuthenticated && authSource === 'api' && user?.role === 'super_admin');

  const [activeTab, setActiveTab] = useState('overview');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [loading, setLoading] = useState(false);

  // Date & Global Filters
  const [dateRange, setDateRange] = useState('all');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [globalSearch, setGlobalSearch] = useState('');

  // Data States
  const [overview, setOverview] = useState(null);
  const [usersData, setUsersData] = useState({ items: [], pagination: { page: 1, totalPages: 1, total: 0 } });
  const [userPage, setUserPage] = useState(1);
  const [userRoleFilter, setUserRoleFilter] = useState('');
  const [userStatusFilter, setUserStatusFilter] = useState('');
  const [selectedUserDetail, setSelectedUserDetail] = useState(null);

  const [ordersData, setOrdersData] = useState({ items: [], pagination: { page: 1, totalPages: 1, total: 0 } });
  const [orderPage, setOrderPage] = useState(1);
  const [orderStatusFilter, setOrderStatusFilter] = useState('');
  const [selectedOrderDetail, setSelectedOrderDetail] = useState(null);

  const [productsData, setProductsData] = useState({ items: [], movements: [], pagination: { page: 1, totalPages: 1, total: 0 } });
  const [stockFilter, setStockFilter] = useState('');

  const [paymentsData, setPaymentsData] = useState({ items: [], summary: [], pagination: { page: 1, totalPages: 1, total: 0 } });
  const [shipmentsData, setShipmentsData] = useState({ items: [], couriers: [], shippingRules: null, pagination: { page: 1, totalPages: 1, total: 0 } });
  const [auditData, setAuditData] = useState({ items: [], pagination: { page: 1, totalPages: 1, total: 0 } });
  const [securityOnlyLogs, setSecurityOnlyLogs] = useState(false);

  const [dbHealth, setDbHealth] = useState(null);
  const [dbTables, setDbTables] = useState([]);
  const [dbBackups, setDbBackups] = useState([]);
  const [systemConfig, setSystemConfig] = useState(null);
  const [settingsForm, setSettingsForm] = useState({
    platformName: 'PartsBondhu',
    commissionRate: 5,
    maintenanceMode: false,
    maintenanceMessage: '',
    allowMerchantRegistration: true,
    allowSellerRegistration: true,
  });

  // Confirmation dialogs
  const [suspendTarget, setSuspendTarget] = useState(null);
  const [suspendReason, setSuspendReason] = useState('');
  const [restoreTarget, setRestoreTarget] = useState(null);
  const [restorePhrase, setRestorePhrase] = useState('');
  const [backupNotes, setBackupNotes] = useState('');
  const [busyAction, setBusyAction] = useState(false);

  const loadCommandCenter = useCallback(async () => {
    if (!isAuthorizedSuperAdmin) return;
    setLoading(true);
    try {
      const dateParams = {
        range: dateRange,
        startDate: dateRange === 'custom' ? customStart : undefined,
        endDate: dateRange === 'custom' ? customEnd : undefined,
      };

      const [ov, us, ords, prd, pay, shp, aud, dbh, dbt, dbb, sys] = await Promise.allSettled([
        marketplaceApi.getSuperAdminOverview(dateParams),
        marketplaceApi.getSuperAdminUsers({ page: userPage, limit: 15, search: globalSearch, role: userRoleFilter, status: userStatusFilter }),
        marketplaceApi.getSuperAdminOrders({ page: orderPage, limit: 15, search: globalSearch, status: orderStatusFilter, ...dateParams }),
        marketplaceApi.getSuperAdminProducts({ page: 1, limit: 25, search: globalSearch, stockFilter }),
        marketplaceApi.getSuperAdminPayments({ page: 1, limit: 25 }),
        marketplaceApi.getSuperAdminShipments({ page: 1, limit: 25 }),
        marketplaceApi.getSuperAdminAuditLogs({ page: 1, limit: 30, search: globalSearch, securityOnly: securityOnlyLogs }),
        marketplaceApi.getSuperAdminDbHealth(),
        marketplaceApi.getSuperAdminDbTables(),
        marketplaceApi.getSuperAdminDbBackups(),
        marketplaceApi.getSuperAdminSettings(),
      ]);

      if (ov.status === 'fulfilled' && ov.value?.data) setOverview(ov.value.data);
      if (us.status === 'fulfilled' && us.value?.data) setUsersData(us.value.data);
      if (ords.status === 'fulfilled' && ords.value?.data) setOrdersData(ords.value.data);
      if (prd.status === 'fulfilled' && prd.value?.data) setProductsData(prd.value.data);
      if (pay.status === 'fulfilled' && pay.value?.data) setPaymentsData(pay.value.data);
      if (shp.status === 'fulfilled' && shp.value?.data) setShipmentsData(shp.value.data);
      if (aud.status === 'fulfilled' && aud.value?.data) setAuditData(aud.value.data);
      if (dbh.status === 'fulfilled' && dbh.value?.data) setDbHealth(dbh.value.data);
      if (dbt.status === 'fulfilled' && dbt.value?.data?.tables) setDbTables(dbt.value.data.tables);
      if (dbb.status === 'fulfilled' && dbb.value?.data?.backups) setDbBackups(dbb.value.data.backups);
      if (sys.status === 'fulfilled' && sys.value?.data) {
        setSystemConfig(sys.value.data);
        if (sys.value.data.settings) setSettingsForm(sys.value.data.settings);
      }
    } catch {
      // handled per call
    } finally {
      setLoading(false);
    }
  }, [
    isAuthorizedSuperAdmin,
    dateRange,
    customStart,
    customEnd,
    globalSearch,
    userPage,
    userRoleFilter,
    userStatusFilter,
    orderPage,
    orderStatusFilter,
    stockFilter,
    securityOnlyLogs,
  ]);

  useEffect(() => {
    loadCommandCenter();
  }, [loadCommandCenter]);

  if (!isAuthorizedSuperAdmin) {
    return (
      <div className="min-h-[75vh] flex items-center justify-center p-6 bg-[#F3F5F8]">
        <div className="max-w-md w-full bg-white rounded-3xl p-8 border border-[#AEBBCB]/40 shadow-xl text-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-[#C92A2A]/10 text-[#C92A2A] flex items-center justify-center mx-auto">
            <ShieldAlert className="w-8 h-8" />
          </div>
          <h1 className="font-heading font-black text-2xl text-[#14213D]">
            Super Admin Clearance Required
          </h1>
          <p className="text-xs text-slate-600 leading-relaxed">
            Access to the PartsBondhu Super Admin Command Center is strictly limited to authenticated owner-level Super Admin sessions.
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <Link to="/" className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-[#14213D]">
              Return Home
            </Link>
            <Link to="/login" className="px-4 py-2.5 rounded-xl bg-[#14213D] text-white text-xs font-bold">
              Sign In
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const handleInspectUser = async (id) => {
    try {
      const res = await marketplaceApi.getSuperAdminUserDetail(id);
      if (res?.data) setSelectedUserDetail(res.data);
    } catch (err) {
      showToast(err.message || 'Unable to load user detail.', 'error');
    }
  };

  const handleInspectOrder = async (id) => {
    try {
      const res = await marketplaceApi.getSuperAdminOrderDetail(id);
      if (res?.data) setSelectedOrderDetail(res.data);
    } catch (err) {
      showToast(err.message || 'Unable to load order detail.', 'error');
    }
  };

  const handleConfirmSuspendToggle = async () => {
    if (!suspendTarget) return;
    setBusyAction(true);
    try {
      const nextActive = !suspendTarget.isActive;
      await marketplaceApi.updateSuperAdminUserStatus(suspendTarget.id, {
        isActive: nextActive,
        reason: nextActive ? '' : suspendReason || 'Suspended by Super Admin policy enforcement',
      });
      showToast(`User ${suspendTarget.name} ${nextActive ? 'reactivated' : 'suspended'} cleanly.`);
      setSuspendTarget(null);
      setSuspendReason('');
      loadCommandCenter();
    } catch (err) {
      showToast(err.message || 'Failed to update account status.', 'error');
    } finally {
      setBusyAction(false);
    }
  };

  const handleExportOrdersCsv = async () => {
    try {
      const token = getStoredToken();
      const params = new URLSearchParams({
        export: 'csv',
        range: dateRange,
        status: orderStatusFilter,
        search: globalSearch,
      });
      const res = await fetch(`${API_BASE_URL}/super-admin/orders?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('CSV export failed');
      const csvText = await res.text();
      const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `partsbondhu-orders-${dateRange}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Orders CSV exported cleanly.');
    } catch (err) {
      showToast(err.message || 'CSV export failed.', 'error');
    }
  };

  const handleCreateBackup = async () => {
    setBusyAction(true);
    try {
      await marketplaceApi.createSuperAdminDbBackup({
        confirm: true,
        notes: backupNotes || 'Manual verified backup from Super Admin Command Center',
      });
      setBackupNotes('');
      showToast('Verified SQL backup created and checksum stored!');
      loadCommandCenter();
    } catch (err) {
      showToast(err.message || 'Database backup failed.', 'error');
    } finally {
      setBusyAction(false);
    }
  };

  const handleConfirmRestore = async () => {
    if (!restoreTarget) return;
    setBusyAction(true);
    try {
      await marketplaceApi.restoreSuperAdminDbBackup({
        backupId: restoreTarget.id,
        confirmPhrase: restorePhrase,
      });
      showToast('Database restored cleanly (automatic safety backup captured).');
      setRestoreTarget(null);
      setRestorePhrase('');
      loadCommandCenter();
    } catch (err) {
      showToast(err.message || 'Restore aborted.', 'error');
    } finally {
      setBusyAction(false);
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setBusyAction(true);
    try {
      await marketplaceApi.updateSuperAdminSettings(settingsForm);
      showToast('Platform settings saved cleanly.');
      loadCommandCenter();
    } catch (err) {
      showToast(err.message || 'Settings update failed.', 'error');
    } finally {
      setBusyAction(false);
    }
  };

  const kpis = overview?.kpis;

  return (
    <div className="min-h-screen bg-[#F3F5F8] text-[#182235] flex flex-col lg:flex-row font-sans">
      {/* Collapsible Midnight Navy Sidebar */}
      <aside
        className={`bg-[#14213D] text-white border-r border-[#AEBBCB]/20 shrink-0 transition-all duration-200 ${
          sidebarOpen ? 'w-full lg:w-64' : 'w-full lg:w-20'
        }`}
      >
        <div className="p-4 flex items-center justify-between border-b border-[#AEBBCB]/15">
          {sidebarOpen && (
            <div>
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#C5A46D] block">
                Owner Authority
              </span>
              <span className="font-heading font-black text-base tracking-tight text-white">
                Super Admin HQ
              </span>
            </div>
          )}
          <button
            type="button"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="p-2 rounded-xl bg-[#252D3A] hover:bg-[#C92A2A] text-white transition-colors"
            title="Toggle Sidebar"
          >
            {sidebarOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>

        <nav className="p-3 flex lg:flex-col gap-1.5 overflow-x-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                  active
                    ? 'bg-[#C92A2A] text-white shadow-md'
                    : 'text-[#AEBBCB] hover:text-white hover:bg-[#252D3A]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {sidebarOpen && <span>{item.label}</span>}
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Main Command Workspace */}
      <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6 overflow-x-hidden">
        {/* Top Command Header */}
        <div className="bg-white rounded-3xl p-5 border border-[#AEBBCB]/35 shadow-sm flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <input
                type="text"
                placeholder="Global search (users, orders, parts, audit logs)..."
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#AEBBCB]/50 bg-[#F3F5F8] text-xs focus:outline-none focus:border-[#C92A2A]"
              />
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
            </div>

            {/* Date Filter Pills */}
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
              {[
                ['today', 'Today'],
                ['7d', '7D'],
                ['30d', '30D'],
                ['90d', '90D'],
                ['all', 'All Time'],
                ['custom', 'Custom'],
              ].map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setDateRange(key)}
                  className={`px-3 py-1.5 rounded-lg border transition-colors ${
                    dateRange === key
                      ? 'bg-[#14213D] text-white border-[#14213D]'
                      : 'bg-white text-slate-600 border-[#AEBBCB]/40 hover:border-[#14213D]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {dateRange === 'custom' && (
              <div className="flex items-center gap-2 text-xs">
                <input type="date" value={customStart} onChange={(e) => setCustomStart(e.target.value)} className="px-2 py-1 rounded-lg border border-slate-200" />
                <span>to</span>
                <input type="date" value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} className="px-2 py-1 rounded-lg border border-slate-200" />
              </div>
            )}
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={loadCommandCenter}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#14213D] hover:bg-[#252D3A] text-white text-xs font-bold"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Sync DB</span>
            </button>
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#F3F5F8] border border-[#AEBBCB]/40 text-xs">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              <span className="font-bold text-[#14213D]">{user.name}</span>
              <span className="px-1.5 py-0.5 rounded bg-[#C5A46D]/20 text-[#80643A] font-bold text-[10px] uppercase">
                Super Admin
              </span>
            </div>
          </div>
        </div>

        {/* TAB 1: PLATFORM OVERVIEW */}
        {activeTab === 'overview' && kpis && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
              <div className="bg-white p-4 rounded-2xl border border-[#AEBBCB]/35 shadow-sm">
                <span className="text-[10px] font-bold uppercase text-slate-500">Registered Users</span>
                <div className="font-heading font-black text-2xl text-[#14213D] mt-1">{kpis.totalUsers}</div>
                <span className="text-[11px] text-slate-500">{kpis.activeAccounts} active • {kpis.suspendedAccounts} suspended</span>
              </div>
              <div className="bg-white p-4 rounded-2xl border border-[#AEBBCB]/35 shadow-sm">
                <span className="text-[10px] font-bold uppercase text-slate-500">Accounts Breakdown</span>
                <div className="font-heading font-black text-lg text-[#14213D] mt-1">
                  {kpis.totalCustomers}C / {kpis.totalMerchants}M / {kpis.totalSellers}S
                </div>
                <span className="text-[11px] text-slate-500">{kpis.totalAdmins} admin(s)</span>
              </div>
              <div className="bg-white p-4 rounded-2xl border border-[#AEBBCB]/35 shadow-sm">
                <span className="text-[10px] font-bold uppercase text-slate-500">Catalog & Approvals</span>
                <div className="font-heading font-black text-2xl text-[#C92A2A] mt-1">{kpis.totalProducts}</div>
                <span className="text-[11px] text-amber-700 font-semibold">{kpis.pendingProductApprovals} pending review</span>
              </div>
              <div className="bg-white p-4 rounded-2xl border border-[#AEBBCB]/35 shadow-sm">
                <span className="text-[10px] font-bold uppercase text-slate-500">Gross Sales</span>
                <div className="font-heading font-black text-2xl text-[#14213D] mt-1">{formatPrice(kpis.grossSales)}</div>
                <span className="text-[11px] text-emerald-700 font-semibold">Verified Paid: {formatPrice(kpis.actualPlatformRevenue)}</span>
              </div>
              <div className="bg-white p-4 rounded-2xl border border-[#AEBBCB]/35 shadow-sm">
                <span className="text-[10px] font-bold uppercase text-slate-500">Orders & Operations</span>
                <div className="font-heading font-black text-2xl text-[#14213D] mt-1">{kpis.totalOrders}</div>
                <span className="text-[11px] text-slate-500">{kpis.activeShipments} active shipments • {kpis.openComplaints} complaints</span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-6 gap-3 text-center text-xs">
              {Object.entries(kpis.ordersByStatus).map(([st, val]) => (
                <div key={st} className="bg-white p-3 rounded-2xl border border-[#AEBBCB]/30">
                  <span className="uppercase text-[10px] font-bold text-slate-400 block">{st}</span>
                  <span className="font-heading font-black text-lg text-[#14213D]">{val}</span>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-8 bg-white rounded-3xl p-6 border border-[#AEBBCB]/35 shadow-sm space-y-4">
                <h3 className="font-heading font-bold text-base text-[#14213D]">Gross Sales Trend</h3>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={overview.charts.dailyTrend}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="day" fontSize={11} stroke="#64748b" />
                      <YAxis fontSize={11} stroke="#64748b" />
                      <Tooltip formatter={(val, k) => [k === 'sales' ? formatPrice(val) : val, k]} />
                      <Area type="monotone" dataKey="sales" stroke="#C92A2A" fill="#C92A2A" fillOpacity={0.18} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="lg:col-span-4 bg-white rounded-3xl p-6 border border-[#AEBBCB]/35 shadow-sm space-y-4">
                <h3 className="font-heading font-bold text-base text-[#14213D]">Payments & Escrow Summary</h3>
                <div className="space-y-3 text-xs">
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex justify-between">
                    <span className="font-semibold text-emerald-900">Verified Payments</span>
                    <span className="font-bold text-emerald-800">{formatPrice(kpis.successfulPayments)}</span>
                  </div>
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 flex justify-between">
                    <span className="font-semibold text-amber-900">Pending Verification</span>
                    <span className="font-bold text-amber-800">{formatPrice(kpis.pendingPayments)}</span>
                  </div>
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 flex justify-between">
                    <span className="font-semibold text-rose-900">Refunds Issued</span>
                    <span className="font-bold text-rose-800">{formatPrice(kpis.refundTotals)}</span>
                  </div>
                  <div className="p-3 rounded-xl bg-[#F3F5F8] border border-[#AEBBCB]/40 flex justify-between">
                    <span className="font-semibold text-slate-700">Rare-Part Requests</span>
                    <span className="font-bold text-[#14213D]">{kpis.rarePartsRequests}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: GLOBAL USERS */}
        {activeTab === 'users' && (
          <div className="bg-white rounded-3xl p-6 border border-[#AEBBCB]/35 shadow-sm space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-heading font-black text-lg text-[#14213D]">
                Global User Directory ({usersData.pagination.total})
              </h2>
              <div className="flex flex-wrap gap-2">
                <select value={userRoleFilter} onChange={(e) => { setUserRoleFilter(e.target.value); setUserPage(1); }} className="px-3 py-2 rounded-xl border border-slate-200">
                  <option value="">All Roles</option>
                  <option value="customer">Customer</option>
                  <option value="merchant">Merchant</option>
                  <option value="individual_seller">Individual Seller</option>
                  <option value="admin">Admin</option>
                  <option value="super_admin">Super Admin</option>
                </select>
                <select value={userStatusFilter} onChange={(e) => { setUserStatusFilter(e.target.value); setUserPage(1); }} className="px-3 py-2 rounded-xl border border-slate-200">
                  <option value="">All Statuses</option>
                  <option value="active">Active</option>
                  <option value="suspended">Suspended</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-[#F3F5F8] text-slate-500 uppercase font-bold">
                  <tr>
                    <th className="py-2.5 px-3">User</th>
                    <th className="py-2.5 px-3">Contact</th>
                    <th className="py-2.5 px-3">Role</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Joined</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {usersData.items.map((u) => (
                    <tr key={u.id}>
                      <td className="py-2.5 px-3">
                        <span className="font-bold text-[#14213D] block">{u.name}</span>
                        <span className="font-mono text-[11px] text-slate-400">{u.id}</span>
                      </td>
                      <td className="py-2.5 px-3">{u.email}<br /><span className="text-slate-400">{u.phone || '-'}</span></td>
                      <td className="py-2.5 px-3 uppercase font-mono font-bold">{u.role}</td>
                      <td className="py-2.5 px-3">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${u.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-700'}`}>
                          {u.isActive ? 'Active' : 'Suspended'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-500">{u.createdAt ? new Date(u.createdAt).toLocaleDateString() : '-'}</td>
                      <td className="py-2.5 px-3 text-right space-x-2">
                        <button onClick={() => handleInspectUser(u.id)} className="px-2.5 py-1 rounded-lg border border-slate-200 font-bold text-[#14213D]">Inspect</button>
                        {u.id !== user.id && (
                          <button
                            onClick={() => setSuspendTarget(u)}
                            className={`px-2.5 py-1 rounded-lg font-bold ${u.isActive ? 'bg-rose-50 text-rose-700' : 'bg-emerald-600 text-white'}`}
                          >
                            {u.isActive ? 'Suspend' : 'Reactivate'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {usersData.pagination.totalPages > 1 && (
              <div className="flex justify-end gap-2 pt-2">
                <button disabled={userPage <= 1} onClick={() => setUserPage((p) => p - 1)} className="px-3 py-1 rounded-lg border border-slate-200 disabled:opacity-40">Prev</button>
                <span className="px-2 py-1">Page {userPage} / {usersData.pagination.totalPages}</span>
                <button disabled={userPage >= usersData.pagination.totalPages} onClick={() => setUserPage((p) => p + 1)} className="px-3 py-1 rounded-lg border border-slate-200 disabled:opacity-40">Next</button>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: GLOBAL ORDERS & CSV EXPORT */}
        {activeTab === 'orders' && (
          <div className="bg-white rounded-3xl p-6 border border-[#AEBBCB]/35 shadow-sm space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-heading font-black text-lg text-[#14213D]">
                Global Order Monitoring ({ordersData.pagination.total})
              </h2>
              <div className="flex gap-2">
                <select value={orderStatusFilter} onChange={(e) => { setOrderStatusFilter(e.target.value); setOrderPage(1); }} className="px-3 py-2 rounded-xl border border-slate-200">
                  <option value="">All Statuses</option>
                  {['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'].map((s) => (
                    <option key={s} value={s}>{s.toUpperCase()}</option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleExportOrdersCsv}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#14213D] text-white font-bold"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export CSV</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-[#F3F5F8] text-slate-500 uppercase font-bold">
                  <tr>
                    <th className="py-2.5 px-3">Order ID</th>
                    <th className="py-2.5 px-3">Customer</th>
                    <th className="py-2.5 px-3">Total / Shipping</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Payment</th>
                    <th className="py-2.5 px-3">Courier</th>
                    <th className="py-2.5 px-3 text-right">Inspect</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {ordersData.items.map((o) => (
                    <tr key={o.id}>
                      <td className="py-2.5 px-3 font-mono font-bold text-[#14213D]">{o.id}</td>
                      <td className="py-2.5 px-3">{o.customerName}<br /><span className="text-slate-400">{o.shippingCity}</span></td>
                      <td className="py-2.5 px-3 font-bold">{formatPrice(o.total)} <span className="text-slate-400 font-normal">(+{formatPrice(o.deliveryFee)})</span></td>
                      <td className="py-2.5 px-3 uppercase font-bold">{o.status}</td>
                      <td className="py-2.5 px-3 uppercase">{o.paymentMethod} • {o.paymentStatus}</td>
                      <td className="py-2.5 px-3">{o.courierName || 'Unassigned'}<br /><span className="font-mono text-[10px] text-slate-400">{o.trackingNumber}</span></td>
                      <td className="py-2.5 px-3 text-right">
                        <button onClick={() => handleInspectOrder(o.id)} className="px-2.5 py-1 rounded-lg border border-slate-200 font-bold">Details</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 4: PRODUCTS & INVENTORY */}
        {activeTab === 'products' && (
          <div className="space-y-6 text-xs">
            <div className="bg-white rounded-3xl p-6 border border-[#AEBBCB]/35 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-heading font-black text-lg text-[#14213D]">Global Products & Inventory ({productsData.pagination.total})</h2>
                <select value={stockFilter} onChange={(e) => setStockFilter(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200">
                  <option value="">All Stock States</option>
                  <option value="low">Low Stock</option>
                  <option value="out">Out of Stock</option>
                  <option value="archived">Archived</option>
                </select>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="bg-[#F3F5F8] text-slate-500 uppercase font-bold">
                    <tr>
                      <th className="py-2.5 px-3">Part</th>
                      <th className="py-2.5 px-3">Owner</th>
                      <th className="py-2.5 px-3">Price / Cond</th>
                      <th className="py-2.5 px-3">Stock</th>
                      <th className="py-2.5 px-3">Sold</th>
                      <th className="py-2.5 px-3">Approval</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {productsData.items.map((p) => (
                      <tr key={p.id}>
                        <td className="py-2.5 px-3 font-bold text-[#14213D]">{p.name}<br /><span className="font-mono text-[10px] text-slate-400">{p.partNumber}</span></td>
                        <td className="py-2.5 px-3">{p.ownerName} ({p.listingType})</td>
                        <td className="py-2.5 px-3 font-bold">{formatPrice(p.price)} • {p.condition}</td>
                        <td className={`py-2.5 px-3 font-bold ${p.isLowStock ? 'text-[#C92A2A]' : 'text-slate-700'}`}>{p.stockCount} pcs</td>
                        <td className="py-2.5 px-3">{p.unitsSold}</td>
                        <td className="py-2.5 px-3 uppercase font-bold">{p.approvalStatus} / {p.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: PAYMENTS */}
        {activeTab === 'payments' && (
          <div className="bg-white rounded-3xl p-6 border border-[#AEBBCB]/35 shadow-sm space-y-4 text-xs">
            <h2 className="font-heading font-black text-lg text-[#14213D]">Payment Transactions (Credentials Masked)</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {paymentsData.summary.map((s, idx) => (
                <div key={idx} className="p-3 rounded-xl bg-[#F3F5F8] border border-slate-200">
                  <span className="uppercase font-bold text-[10px] text-slate-500 block">{s.method} • {s.status}</span>
                  <span className="font-heading font-black text-base text-[#14213D]">{formatPrice(s.totalAmount)} ({s.txCount})</span>
                </div>
              ))}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-[#F3F5F8] text-slate-500 uppercase font-bold">
                  <tr>
                    <th className="py-2.5 px-3">Tx ID</th>
                    <th className="py-2.5 px-3">Order / Customer</th>
                    <th className="py-2.5 px-3">Method / Mode</th>
                    <th className="py-2.5 px-3">Ref / Masked Acct</th>
                    <th className="py-2.5 px-3">Amount</th>
                    <th className="py-2.5 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paymentsData.items.map((p) => (
                    <tr key={p.id}>
                      <td className="py-2.5 px-3 font-mono font-bold">{p.id}</td>
                      <td className="py-2.5 px-3">{p.orderId} • {p.customerName}</td>
                      <td className="py-2.5 px-3 uppercase">{p.method} ({p.providerMode})</td>
                      <td className="py-2.5 px-3 font-mono">{p.gatewayRef || '-'} • {p.accountMasked || '-'}</td>
                      <td className="py-2.5 px-3 font-bold">{formatPrice(p.amount)}</td>
                      <td className="py-2.5 px-3 uppercase font-bold">{p.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 6: DELIVERY & COURIERS */}
        {activeTab === 'delivery' && (
          <div className="bg-white rounded-3xl p-6 border border-[#AEBBCB]/35 shadow-sm space-y-4 text-xs">
            <h2 className="font-heading font-black text-lg text-[#14213D]">Courier Partners & Shipments ({shipmentsData.pagination.total})</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-[#F3F5F8] text-slate-500 uppercase font-bold">
                  <tr>
                    <th className="py-2.5 px-3">Tracking / Order</th>
                    <th className="py-2.5 px-3">Courier</th>
                    <th className="py-2.5 px-3">City / Recipient</th>
                    <th className="py-2.5 px-3">Status / Return</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {shipmentsData.items.map((s) => (
                    <tr key={s.id}>
                      <td className="py-2.5 px-3 font-mono font-bold">{s.trackingNumber} / {s.orderId}</td>
                      <td className="py-2.5 px-3">{s.courierName} ({s.providerMode})</td>
                      <td className="py-2.5 px-3">{s.recipientCity} — {s.recipientName}</td>
                      <td className="py-2.5 px-3 uppercase font-bold">{s.status} {s.returnStatus !== 'none' ? `(${s.returnStatus})` : ''}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 7: SECURITY & AUDIT LOGS */}
        {activeTab === 'audit' && (
          <div className="bg-white rounded-3xl p-6 border border-[#AEBBCB]/35 shadow-sm space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-heading font-black text-lg text-[#14213D]">Immutable Activity & Security Audit Logs</h2>
              <label className="flex items-center gap-2 font-bold text-slate-700 cursor-pointer">
                <input type="checkbox" checked={securityOnlyLogs} onChange={(e) => setSecurityOnlyLogs(e.target.checked)} />
                <span>Security & Auth Events Only</span>
              </label>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-[#F3F5F8] text-slate-500 uppercase font-bold">
                  <tr>
                    <th className="py-2.5 px-3">Timestamp</th>
                    <th className="py-2.5 px-3">Actor</th>
                    <th className="py-2.5 px-3">Action</th>
                    <th className="py-2.5 px-3">Target Entity</th>
                    <th className="py-2.5 px-3">IP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {auditData.items.map((l) => (
                    <tr key={l.id}>
                      <td className="py-2 px-3 text-slate-500">{l.createdAt ? new Date(l.createdAt).toLocaleString() : '-'}</td>
                      <td className="py-2 px-3 font-semibold">{l.actorName || l.actorUserId || 'System'} ({l.actorRole})</td>
                      <td className="py-2 px-3 font-mono font-bold text-[#14213D]">{l.action}</td>
                      <td className="py-2 px-3 font-mono">{l.entityType} #{l.entityId}</td>
                      <td className="py-2 px-3 font-mono text-slate-400">{l.ipAddress || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 8: DATABASE HEALTH & BACKUPS */}
        {activeTab === 'database' && (
          <div className="space-y-6 text-xs">
            {dbHealth && (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white p-4 rounded-2xl border border-[#AEBBCB]/35">
                  <span className="text-[10px] font-bold uppercase text-slate-400">MariaDB Connection</span>
                  <div className="font-heading font-black text-lg text-emerald-700 mt-1">
                    {dbHealth.connected ? 'CONNECTED' : 'OFFLINE'} ({dbHealth.latencyMs}ms)
                  </div>
                  <span className="text-[11px] text-slate-500">{dbHealth.serverVersion}</span>
                </div>
                <div className="bg-white p-4 rounded-2xl border border-[#AEBBCB]/35">
                  <span className="text-[10px] font-bold uppercase text-slate-400">Schema & Storage</span>
                  <div className="font-heading font-black text-lg text-[#14213D] mt-1">
                    {dbHealth.tableCount} Tables • {dbHealth.databaseSizeMb} MB
                  </div>
                  <span className="text-[11px] text-slate-500">{dbHealth.migrationsApplied?.length} migrations applied</span>
                </div>
                <div className="bg-white p-4 rounded-2xl border border-[#AEBBCB]/35">
                  <span className="text-[10px] font-bold uppercase text-slate-400">Last Verified Backup</span>
                  <div className="font-heading font-black text-sm text-[#14213D] mt-1">
                    {dbHealth.lastSuccessfulBackupAt ? new Date(dbHealth.lastSuccessfulBackupAt).toLocaleString() : 'None yet'}
                  </div>
                  <span className="text-[11px] text-slate-500">{dbHealth.backupStorageMb} MB stored</span>
                </div>
                <div className="bg-white p-4 rounded-2xl border border-[#AEBBCB]/35 flex flex-col justify-between gap-2">
                  <input
                    placeholder="Backup note (optional)"
                    value={backupNotes}
                    onChange={(e) => setBackupNotes(e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200"
                  />
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={handleCreateBackup}
                    className="w-full py-2 rounded-xl bg-[#C92A2A] hover:bg-[#A91F1F] text-white font-bold disabled:opacity-50"
                  >
                    Create Verified SQL Backup
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white rounded-3xl p-6 border border-[#AEBBCB]/35 shadow-sm space-y-3">
                <h3 className="font-heading font-bold text-base text-[#14213D]">Backup History & Restore</h3>
                <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
                  {dbBackups.map((b) => (
                    <div key={b.id} className="py-3 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <span className="font-mono font-bold text-[#14213D] block truncate">{b.filename}</span>
                        <span className="text-[11px] text-slate-500">
                          {b.fileSizeKb} KB • {b.tableCount} tables • {b.totalRows} rows • {b.status.toUpperCase()}
                        </span>
                      </div>
                      {b.existsOnDisk && (
                        <button
                          type="button"
                          onClick={() => setRestoreTarget(b)}
                          className="px-3 py-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold shrink-0"
                        >
                          Restore
                        </button>
                      )}
                    </div>
                  ))}
                  {dbBackups.length === 0 && (
                    <p className="py-4 text-slate-400">No backups recorded yet. Click "Create Verified SQL Backup" above.</p>
                  )}
                </div>
              </div>

              <div className="bg-white rounded-3xl p-6 border border-[#AEBBCB]/35 shadow-sm space-y-3">
                <h3 className="font-heading font-bold text-base text-[#14213D]">Database Tables ({dbTables.length})</h3>
                <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                  {dbTables.map((t) => (
                    <div key={t.name} className="py-2 flex items-center justify-between">
                      <span className="font-mono font-semibold text-[#14213D]">{t.name}</span>
                      <span className="text-slate-500">{t.exactRows} rows • {t.sizeKb} KB</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 9: SYSTEM SETTINGS & PROVIDERS */}
        {activeTab === 'settings' && systemConfig && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 text-xs">
            <form onSubmit={handleSaveSettings} className="lg:col-span-6 bg-white rounded-3xl p-6 border border-[#AEBBCB]/35 shadow-sm space-y-4">
              <h2 className="font-heading font-black text-lg text-[#14213D]">Platform Policy & Commission Settings</h2>
              <label className="block space-y-1">
                <span className="font-bold text-slate-600">Platform Name</span>
                <input value={settingsForm.platformName} onChange={(e) => setSettingsForm({ ...settingsForm, platformName: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
              </label>
              <label className="block space-y-1">
                <span className="font-bold text-slate-600">Marketplace Commission Rate (%)</span>
                <input type="number" step="0.5" min="0" max="50" value={settingsForm.commissionRate} onChange={(e) => setSettingsForm({ ...settingsForm, commissionRate: Number(e.target.value) })} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
              </label>
              <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200">
                <span className="font-bold text-[#14213D]">Maintenance Mode</span>
                <input type="checkbox" checked={settingsForm.maintenanceMode} onChange={(e) => setSettingsForm({ ...settingsForm, maintenanceMode: e.target.checked })} />
              </label>
              <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200">
                <span className="font-bold text-[#14213D]">Allow Merchant Registration</span>
                <input type="checkbox" checked={settingsForm.allowMerchantRegistration} onChange={(e) => setSettingsForm({ ...settingsForm, allowMerchantRegistration: e.target.checked })} />
              </label>
              <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200">
                <span className="font-bold text-[#14213D]">Allow Individual Seller Registration</span>
                <input type="checkbox" checked={settingsForm.allowSellerRegistration} onChange={(e) => setSettingsForm({ ...settingsForm, allowSellerRegistration: e.target.checked })} />
              </label>
              <button type="submit" disabled={busyAction} className="px-5 py-2.5 rounded-xl bg-[#14213D] text-white font-bold">
                Save Platform Settings
              </button>
            </form>

            <div className="lg:col-span-6 bg-white rounded-3xl p-6 border border-[#AEBBCB]/35 shadow-sm space-y-3">
              <h2 className="font-heading font-black text-lg text-[#14213D]">External Integration Status (Secrets Hidden)</h2>
              {[
                ['Firebase FCM Push', systemConfig.providers.notifications.fcmPush.configured, systemConfig.providers.notifications.fcmPush.provider],
                ['SMTP Email Relay', systemConfig.providers.notifications.email.configured, systemConfig.providers.notifications.email.provider],
                ['Steadfast / RedX Courier Live API', systemConfig.providers.courier.mode !== 'sandbox_mock', systemConfig.providers.courier.mode],
                ['AI Vision Provider', systemConfig.providers.ai.visionConfigured, systemConfig.providers.ai.visionProvider],
                ['Cloudinary Media Storage', systemConfig.providers.storage.cloudinaryConfigured, systemConfig.providers.storage.provider],
                ['Owner Super Admin Bootstrap Env', systemConfig.providers.bootstrapConfigured, systemConfig.providers.bootstrapConfigured ? 'configured' : 'cli-on-demand'],
              ].map(([label, ok, detail]) => (
                <div key={label} className="p-3 rounded-xl bg-[#F3F5F8] border border-slate-200 flex items-center justify-between">
                  <div>
                    <span className="font-bold text-[#14213D] block">{label}</span>
                    <span className="text-[11px] font-mono text-slate-500">{detail}</span>
                  </div>
                  <span className={`px-2.5 py-0.5 rounded-full font-bold text-[10px] uppercase ${ok ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                    {ok ? 'Configured' : 'Awaiting Credentials'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'providers' && (
          <ProviderModerationPanel mode="super_admin" />
        )}

        {activeTab === 'repairs' && (
          <RepairOversightPanel mode="super_admin" />
        )}
      </main>

      {/* Suspend / Reactivate Confirmation Modal */}
      {suspendTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#14213D]/70 backdrop-blur-sm">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full space-y-4 text-xs shadow-2xl">
            <h3 className="font-heading font-black text-lg text-[#14213D]">
              {suspendTarget.isActive ? `Suspend ${suspendTarget.name}?` : `Reactivate ${suspendTarget.name}?`}
            </h3>
            {suspendTarget.isActive && (
              <input
                placeholder="Reason for suspension (audit logged)..."
                value={suspendReason}
                onChange={(e) => setSuspendReason(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200"
              />
            )}
            <div className="flex justify-end gap-2">
              <button onClick={() => setSuspendTarget(null)} className="px-4 py-2 rounded-xl border border-slate-200 font-bold">Cancel</button>
              <button disabled={busyAction} onClick={handleConfirmSuspendToggle} className="px-4 py-2 rounded-xl bg-[#C92A2A] text-white font-bold">
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Database Restore Confirmation Modal */}
      {restoreTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#14213D]/80 backdrop-blur-sm">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full space-y-4 text-xs shadow-2xl">
            <h3 className="font-heading font-black text-lg text-[#C92A2A]">Confirm Live Database Restore</h3>
            <p className="text-slate-600">
              Restoring <strong>{restoreTarget.filename}</strong> will replace live tables after automatically capturing a pre-restore safety backup. Type <code>RESTORE_LIVE_DATABASE</code> to confirm.
            </p>
            <input
              placeholder="RESTORE_LIVE_DATABASE"
              value={restorePhrase}
              onChange={(e) => setRestorePhrase(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-rose-300 font-mono"
            />
            <div className="flex justify-end gap-2">
              <button onClick={() => { setRestoreTarget(null); setRestorePhrase(''); }} className="px-4 py-2 rounded-xl border border-slate-200 font-bold">Cancel</button>
              <button disabled={busyAction || restorePhrase !== 'RESTORE_LIVE_DATABASE'} onClick={handleConfirmRestore} className="px-4 py-2 rounded-xl bg-[#C92A2A] text-white font-bold disabled:opacity-40">
                Execute Verified Restore
              </button>
            </div>
          </div>
        </div>
      )}

      {/* User Inspection Modal */}
      {selectedUserDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#14213D]/70 backdrop-blur-sm">
          <div className="bg-white rounded-3xl p-6 max-w-lg w-full space-y-4 text-xs shadow-2xl max-h-[85vh] overflow-y-auto">
            <div className="flex justify-between items-center pb-2 border-b border-slate-100">
              <h3 className="font-heading font-black text-lg text-[#14213D]">{selectedUserDetail.user.name}</h3>
              <button onClick={() => setSelectedUserDetail(null)}><X className="w-5 h-5" /></button>
            </div>
            <p><strong>Email:</strong> {selectedUserDetail.user.email} • <strong>Phone:</strong> {selectedUserDetail.user.phone || '-'}</p>
            <p><strong>Role:</strong> {selectedUserDetail.user.role} • <strong>Joined:</strong> {new Date(selectedUserDetail.user.createdAt).toLocaleString()}</p>
            <p><strong>Recent Orders:</strong> {selectedUserDetail.orders.length} • <strong>Activity Logs:</strong> {selectedUserDetail.recentActivity.length}</p>
          </div>
        </div>
      )}

      {/* Order Inspection Modal */}
      {selectedOrderDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#14213D]/70 backdrop-blur-sm">
          <div className="bg-white rounded-3xl p-6 max-w-lg w-full space-y-3 text-xs shadow-2xl max-h-[85vh] overflow-y-auto">
            <div className="flex justify-between items-center pb-2 border-b border-slate-100">
              <h3 className="font-heading font-black text-lg text-[#14213D]">Order #{selectedOrderDetail.order.id}</h3>
              <button onClick={() => setSelectedOrderDetail(null)}><X className="w-5 h-5" /></button>
            </div>
            <p><strong>Customer:</strong> {selectedOrderDetail.order.customer.name} ({selectedOrderDetail.order.customer.email})</p>
            <p><strong>Delivery:</strong> {selectedOrderDetail.order.deliveryAddress}</p>
            <div className="divide-y divide-slate-100">
              {selectedOrderDetail.items.map((it) => (
                <div key={it.id} className="py-1.5 flex justify-between">
                  <span>{it.product_name} × {it.quantity}</span>
                  <span className="font-mono font-bold">{formatPrice(it.unitPrice * it.quantity)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
