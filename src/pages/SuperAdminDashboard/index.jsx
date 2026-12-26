import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldAlert, LayoutDashboard, Users, ShoppingBag, Package, CreditCard,
  Truck, Activity, Database, Settings, Search, Menu, X, RefreshCw,
  Building2, Wrench, Store, Calendar, Layers, Lock,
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
import DbFilterToolbar from '../../components/superAdmin/DbFilterToolbar';
import AuditHistoryFeed from '../../components/superAdmin/AuditHistoryFeed';
import { RecordDetailModal, RecordEditModal } from '../../components/superAdmin/RecordModalPanels';
import {
  AllRecordsFeed,
  ProductRecordCards,
  GarageRecordCards,
  MechanicRecordCards,
  UserRecordCards,
  MerchantRecordCards,
  BookingAndOrderCards,
} from '../../components/superAdmin/DbRecordCards';

const DB_MANAGEMENT_TABS = [
  { id: 'all', label: 'All Records', icon: Layers },
  { id: 'products', label: 'Products', icon: Package },
  { id: 'garages', label: 'Garages', icon: Building2 },
  { id: 'mechanics', label: 'Mechanics', icon: Wrench },
  { id: 'users', label: 'Users', icon: Users },
  { id: 'merchants', label: 'Merchants', icon: Store },
  { id: 'bookings', label: 'Bookings', icon: Calendar },
  { id: 'orders', label: 'Orders', icon: ShoppingBag },
  { id: 'audit', label: 'Audit History', icon: Lock },
];

const OPS_TABS = [
  { id: 'overview', label: 'Analytics Summary', icon: LayoutDashboard },
  { id: 'providers', label: 'Verification Queue', icon: Truck },
  { id: 'repairs', label: 'Repairs & Invoices', icon: Settings },
  { id: 'payments', label: 'Payments & Escrow', icon: CreditCard },
  { id: 'delivery', label: 'Delivery & Couriers', icon: Truck },
  { id: 'database', label: 'DB Health & Backups', icon: Database },
  { id: 'settings', label: 'System Settings', icon: Settings },
];

export default function SuperAdminDashboard() {
  const { user, authSource, isAuthenticated, showToast } = useAuth();
  const { formatPrice } = useMarketplace();
  const isAuthorizedSuperAdmin = Boolean(isAuthenticated && authSource === 'api' && user?.role === 'super_admin');

  const [activeTab, setActiveTab] = useState('all');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [loading, setLoading] = useState(false);

  // Global search & date filters
  const [globalSearch, setGlobalSearch] = useState('');
  const [dateRange, setDateRange] = useState('all');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');

  // Metadata + Datasets
  const [dbMeta, setDbMeta] = useState({ categories: [], brands: [], merchants: [], garages: [], admins: [], serviceCategories: [] });
  const [allRecordsData, setAllRecordsData] = useState({ items: [], counts: {} });
  const [overview, setOverview] = useState(null);

  // Products filters & data
  const [productsData, setProductsData] = useState({ items: [], movements: [], pagination: { page: 1, totalPages: 1, total: 0 } });
  const [prodFilters, setProdFilters] = useState({
    category: '',
    brand: '',
    merchantId: '',
    minPrice: '',
    maxPrice: '',
    stockFilter: '',
    approvalStatus: '',
    sortBy: 'updated_at',
    sortDir: 'desc',
  });
  const [prodPage, setProdPage] = useState(1);

  // Garages filters & data
  const [garagesData, setGaragesData] = useState({ items: [], pagination: { page: 1, totalPages: 1, total: 0 } });
  const [garFilters, setGarFilters] = useState({
    location: '',
    verificationStatus: '',
    activeFilter: '',
    serviceCategory: '',
    sortBy: 'updated_at',
    sortDir: 'desc',
  });
  const [garPage, setGarPage] = useState(1);

  // Mechanics filters & data
  const [mechanicsData, setMechanicsData] = useState({ items: [], pagination: { page: 1, totalPages: 1, total: 0 } });
  const [mechFilters, setMechFilters] = useState({
    location: '',
    garageId: '',
    skill: '',
    minExperience: '',
    availability: '',
    verificationStatus: '',
    sortBy: 'updated_at',
    sortDir: 'desc',
  });
  const [mechPage, setMechPage] = useState(1);

  // Users, Merchants, Bookings, Orders
  const [usersData, setUsersData] = useState({ items: [], pagination: { page: 1, totalPages: 1, total: 0 } });
  const [userPage, setUserPage] = useState(1);
  const [userRoleFilter, setUserRoleFilter] = useState('');
  const [userStatusFilter, setUserStatusFilter] = useState('');

  const [merchantsData, setMerchantsData] = useState({ items: [], pagination: { page: 1, totalPages: 1, total: 0 } });
  const [merchantPage, setMerchantPage] = useState(1);
  const [merchantStatusFilter, setMerchantStatusFilter] = useState('');

  const [bookingsList, setBookingsList] = useState([]);
  const [bookingStatusFilter, setBookingStatusFilter] = useState('');

  const [ordersData, setOrdersData] = useState({ items: [], pagination: { page: 1, totalPages: 1, total: 0 } });
  const [orderPage, setOrderPage] = useState(1);
  const [orderStatusFilter, setOrderStatusFilter] = useState('');

  // Audit History
  const [auditData, setAuditData] = useState({ items: [], pagination: { page: 1, totalPages: 1, total: 0 } });
  const [auditFilters, setAuditFilters] = useState({
    actorUserId: '',
    entityType: '',
    action: '',
    recordId: '',
    securityOnly: false,
    sortDir: 'desc',
  });
  const [auditPage, setAuditPage] = useState(1);

  // Secondary Ops tabs state
  const [paymentsData, setPaymentsData] = useState({ items: [], summary: [], pagination: { page: 1, totalPages: 1, total: 0 } });
  const [shipmentsData, setShipmentsData] = useState({ items: [], couriers: [], shippingRules: null, pagination: { page: 1, totalPages: 1, total: 0 } });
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

  // Details & Edit Modals
  const [detailState, setDetailState] = useState(null);
  const [editState, setEditState] = useState(null);
  const [selectedUserDetail, setSelectedUserDetail] = useState(null);
  const [selectedOrderDetail, setSelectedOrderDetail] = useState(null);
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

      const [
        metaRes,
        allRes,
        prdRes,
        garRes,
        mechRes,
        usrRes,
        merchRes,
        bkRes,
        ordRes,
        audRes,
        ovRes,
        payRes,
        shpRes,
        dbhRes,
        dbtRes,
        dbbRes,
        sysRes,
      ] = await Promise.allSettled([
        marketplaceApi.getSuperAdminDbMeta(),
        marketplaceApi.getSuperAdminAllRecords({ search: globalSearch, limit: 8 }),
        marketplaceApi.getSuperAdminProducts({
          page: prodPage,
          limit: 12,
          search: globalSearch,
          ...prodFilters,
          ...dateParams,
        }),
        marketplaceApi.getSuperAdminGarages({
          page: garPage,
          limit: 12,
          search: globalSearch,
          ...garFilters,
          ...dateParams,
        }),
        marketplaceApi.getSuperAdminMechanics({
          page: mechPage,
          limit: 12,
          search: globalSearch,
          ...mechFilters,
          ...dateParams,
        }),
        marketplaceApi.getSuperAdminUsers({
          page: userPage,
          limit: 14,
          search: globalSearch,
          role: userRoleFilter,
          status: userStatusFilter,
        }),
        marketplaceApi.getSuperAdminMerchants({
          page: merchantPage,
          limit: 12,
          search: globalSearch,
          approvalStatus: merchantStatusFilter,
        }),
        marketplaceApi.getSuperAdminServiceBookings({
          search: globalSearch,
          status: bookingStatusFilter,
          limit: 50,
        }),
        marketplaceApi.getSuperAdminOrders({
          page: orderPage,
          limit: 14,
          search: globalSearch,
          status: orderStatusFilter,
          ...dateParams,
        }),
        marketplaceApi.getSuperAdminAuditLogs({
          page: auditPage,
          limit: 20,
          search: globalSearch,
          ...auditFilters,
          ...dateParams,
        }),
        marketplaceApi.getSuperAdminOverview(dateParams),
        marketplaceApi.getSuperAdminPayments({ page: 1, limit: 25 }),
        marketplaceApi.getSuperAdminShipments({ page: 1, limit: 25 }),
        marketplaceApi.getSuperAdminDbHealth(),
        marketplaceApi.getSuperAdminDbTables(),
        marketplaceApi.getSuperAdminDbBackups(),
        marketplaceApi.getSuperAdminSettings(),
      ]);

      if (metaRes.status === 'fulfilled' && metaRes.value?.data) setDbMeta(metaRes.value.data);
      if (allRes.status === 'fulfilled' && allRes.value?.data) setAllRecordsData(allRes.value.data);
      if (prdRes.status === 'fulfilled' && prdRes.value?.data) setProductsData(prdRes.value.data);
      if (garRes.status === 'fulfilled' && garRes.value?.data) setGaragesData(garRes.value.data);
      if (mechRes.status === 'fulfilled' && mechRes.value?.data) setMechanicsData(mechRes.value.data);
      if (usrRes.status === 'fulfilled' && usrRes.value?.data) setUsersData(usrRes.value.data);
      if (merchRes.status === 'fulfilled' && merchRes.value?.data) setMerchantsData(merchRes.value.data);
      if (bkRes.status === 'fulfilled' && bkRes.value?.data?.bookings) setBookingsList(bkRes.value.data.bookings);
      if (ordRes.status === 'fulfilled' && ordRes.value?.data) setOrdersData(ordRes.value.data);
      if (audRes.status === 'fulfilled' && audRes.value?.data) setAuditData(audRes.value.data);
      if (ovRes.status === 'fulfilled' && ovRes.value?.data) setOverview(ovRes.value.data);
      if (payRes.status === 'fulfilled' && payRes.value?.data) setPaymentsData(payRes.value.data);
      if (shpRes.status === 'fulfilled' && shpRes.value?.data) setShipmentsData(shpRes.value.data);
      if (dbhRes.status === 'fulfilled' && dbhRes.value?.data) setDbHealth(dbhRes.value.data);
      if (dbtRes.status === 'fulfilled' && dbtRes.value?.data?.tables) setDbTables(dbtRes.value.data.tables);
      if (dbbRes.status === 'fulfilled' && dbbRes.value?.data?.backups) setDbBackups(dbbRes.value.data.backups);
      if (sysRes.status === 'fulfilled' && sysRes.value?.data) {
        setSystemConfig(sysRes.value.data);
        setSettingsForm(sysRes.value.data.settings);
      }
    } catch {
      showToast('Failed to synchronize Database Management records.', 'error');
    } finally {
      setLoading(false);
    }
  }, [
    isAuthorizedSuperAdmin,
    dateRange,
    customStart,
    customEnd,
    globalSearch,
    prodPage,
    prodFilters,
    garPage,
    garFilters,
    mechPage,
    mechFilters,
    userPage,
    userRoleFilter,
    userStatusFilter,
    merchantPage,
    merchantStatusFilter,
    bookingStatusFilter,
    orderPage,
    orderStatusFilter,
    auditPage,
    auditFilters,
  ]);

  useEffect(() => {
    loadCommandCenter();
  }, [loadCommandCenter]);

  if (!isAuthorizedSuperAdmin) {
    return (
      <div className="min-h-[75vh] bg-[#F3F5F8] flex items-center justify-center p-6">
        <div className="bg-white rounded-3xl p-8 max-w-md w-full border border-[#AEBBCB]/40 shadow-xl text-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-[#14213D] text-[#C5A46D] flex items-center justify-center mx-auto shadow-lg">
            <ShieldAlert className="w-8 h-8" />
          </div>
          <h1 className="font-heading font-black text-2xl text-[#14213D]">
            Super Admin Clearance Required
          </h1>
          <p className="text-xs text-slate-600 leading-relaxed">
            Access to the PartsBondhu Super Admin Database Management workspace is strictly limited to authenticated owner-level Super Admin sessions.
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

  const handleOpenRecordDetail = async (type, id) => {
    try {
      if (type === 'product') {
        const res = await marketplaceApi.getSuperAdminProductDetail(id);
        setDetailState({ type: 'product', data: res.data.product, audit: res.data.recentAudit });
      } else if (type === 'garage') {
        const res = await marketplaceApi.getSuperAdminGarageDetail(id);
        setDetailState({ type: 'garage', data: res.data.garage, audit: res.data.recentAudit });
      } else if (type === 'mechanic') {
        const res = await marketplaceApi.getSuperAdminMechanicDetail(id);
        setDetailState({ type: 'mechanic', data: res.data.mechanic, audit: res.data.recentAudit });
      } else if (type === 'user') {
        const res = await marketplaceApi.getSuperAdminUserDetail(id);
        if (res?.data) setSelectedUserDetail(res.data);
      } else if (type === 'order') {
        const res = await marketplaceApi.getSuperAdminOrderDetail(id);
        if (res?.data) setSelectedOrderDetail(res.data);
      }
    } catch (err) {
      showToast(err.message || 'Unable to load record details.', 'error');
    }
  };

  const handleSaveRecordEdit = async (type, id, payload) => {
    setBusyAction(true);
    try {
      if (type === 'product') await marketplaceApi.updateSuperAdminProduct(id, payload);
      else if (type === 'garage') await marketplaceApi.updateSuperAdminGarage(id, payload);
      else if (type === 'mechanic') await marketplaceApi.updateSuperAdminMechanic(id, payload);
      else if (type === 'merchant') await marketplaceApi.updateSuperAdminMerchant(id, payload);

      showToast(`${type.charAt(0).toUpperCase() + type.slice(1)} updated and audit-logged cleanly.`);
      setEditState(null);
      setDetailState(null);
      loadCommandCenter();
    } catch (err) {
      showToast(err.message || `Failed to save ${type} changes.`, 'error');
    } finally {
      setBusyAction(false);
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
        notes: backupNotes || 'Manual verified backup from Super Admin Database Management',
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
      showToast('Database restored cleanly.');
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
      {/* Left Navigation Sidebar */}
      <aside
        className={`bg-[#14213D] text-white border-r border-[#AEBBCB]/20 shrink-0 transition-all duration-200 ${
          sidebarOpen ? 'w-full lg:w-64' : 'w-full lg:w-20'
        }`}
      >
        <div className="p-4 flex items-center justify-between border-b border-[#AEBBCB]/15">
          {sidebarOpen && (
            <div>
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#C5A46D] block">
                Database Management
              </span>
              <span className="font-heading font-black text-base tracking-tight text-white">
                Super Admin CRM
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

        <nav className="p-3 space-y-4 overflow-x-auto lg:overflow-x-visible">
          <div>
            {sidebarOpen && (
              <span className="px-3 text-[10px] font-bold uppercase tracking-wider text-[#AEBBCB]/70 block mb-1.5">
                Database Management
              </span>
            )}
            <div className="flex lg:flex-col gap-1 overflow-x-auto pb-1">
              {DB_MANAGEMENT_TABS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`flex items-center gap-3 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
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
            </div>
          </div>

          <div className="pt-2 border-t border-[#AEBBCB]/15">
            {sidebarOpen && (
              <span className="px-3 text-[10px] font-bold uppercase tracking-wider text-[#AEBBCB]/70 block mb-1.5">
                Platform Operations
              </span>
            )}
            <div className="flex lg:flex-col gap-1 overflow-x-auto pb-1">
              {OPS_TABS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`flex items-center gap-3 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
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
            </div>
          </div>
        </nav>
      </aside>

      {/* Main Database Management Workspace */}
      <main className="flex-1 p-4 sm:p-6 lg:p-7 space-y-5 overflow-x-hidden">
        {/* Top Global Search + Date Range + Active Admin Bar */}
        <div className="bg-white rounded-3xl p-4 sm:p-5 border border-[#AEBBCB]/35 shadow-sm flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 flex-1">
            <div className="relative flex-1 min-w-[230px]">
              <input
                type="text"
                placeholder="Search products, garages, mechanics, owners, email, phone, or ID..."
                value={globalSearch}
                onChange={(e) => {
                  setGlobalSearch(e.target.value);
                  setProdPage(1);
                  setGarPage(1);
                  setMechPage(1);
                  setUserPage(1);
                  setMerchantPage(1);
                  setOrderPage(1);
                  setAuditPage(1);
                }}
                className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#AEBBCB]/50 bg-[#F3F5F8] text-xs focus:outline-none focus:border-[#C92A2A]"
              />
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
            </div>

            <div className="flex flex-wrap items-center gap-1 text-[11px] font-bold">
              {[
                ['all', 'All Time'],
                ['today', 'Today'],
                ['7d', '7D'],
                ['30d', '30D'],
                ['custom', 'Custom'],
              ].map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setDateRange(key)}
                  className={`px-2.5 py-1.5 rounded-lg border transition-colors ${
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
              <div className="flex items-center gap-1.5 text-xs">
                <input type="date" value={customStart} onChange={(e) => setCustomStart(e.target.value)} className="px-2 py-1.5 rounded-lg border border-slate-200" />
                <span>to</span>
                <input type="date" value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} className="px-2 py-1.5 rounded-lg border border-slate-200" />
              </div>
            )}
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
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

        {/* 1. ALL RECORDS */}
        {activeTab === 'all' && (
          <div className="space-y-4">
            <DbFilterToolbar
              title="Database Management — All Records"
              totalCount={allRecordsData.items?.length || 0}
              onClearFilters={() => {
                setGlobalSearch('');
                setDateRange('all');
              }}
            />
            <AllRecordsFeed
              recordsData={allRecordsData}
              onSelectCategory={setActiveTab}
              onViewDetail={handleOpenRecordDetail}
              formatPrice={formatPrice}
            />
          </div>
        )}

        {/* 2. PRODUCTS */}
        {activeTab === 'products' && (
          <div className="space-y-4">
            <DbFilterToolbar
              title="Products & Inventory Records"
              totalCount={productsData.pagination?.total || 0}
              sortOptions={[
                ['updated_at', 'Updated At'],
                ['created_at', 'Created At'],
                ['price', 'Price'],
                ['stock_quantity', 'Stock'],
                ['name', 'Product Name'],
                ['approval_status', 'Status'],
              ]}
              sortBy={prodFilters.sortBy}
              sortDir={prodFilters.sortDir}
              onSortByChange={(v) => { setProdFilters({ ...prodFilters, sortBy: v }); setProdPage(1); }}
              onSortDirToggle={() => setProdFilters({ ...prodFilters, sortDir: prodFilters.sortDir === 'asc' ? 'desc' : 'asc' })}
              onClearFilters={() => {
                setProdFilters({ category: '', brand: '', merchantId: '', minPrice: '', maxPrice: '', stockFilter: '', approvalStatus: '', sortBy: 'updated_at', sortDir: 'desc' });
                setGlobalSearch('');
                setDateRange('all');
                setProdPage(1);
              }}
            >
              <select value={prodFilters.category} onChange={(e) => { setProdFilters({ ...prodFilters, category: e.target.value }); setProdPage(1); }} className="px-3 py-2 rounded-xl border border-slate-200 bg-white">
                <option value="">All Categories</option>
                {(dbMeta.categories || []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <select value={prodFilters.brand} onChange={(e) => { setProdFilters({ ...prodFilters, brand: e.target.value }); setProdPage(1); }} className="px-3 py-2 rounded-xl border border-slate-200 bg-white">
                <option value="">All Brands</option>
                {(dbMeta.brands || []).map((b) => <option key={b.id} value={b.id}>{b.name} ({b.machineCategoryId})</option>)}
              </select>
              <select value={prodFilters.merchantId} onChange={(e) => { setProdFilters({ ...prodFilters, merchantId: e.target.value }); setProdPage(1); }} className="px-3 py-2 rounded-xl border border-slate-200 bg-white">
                <option value="">All Merchants</option>
                {(dbMeta.merchants || []).map((m) => <option key={m.id} value={m.id}>{m.shopName}</option>)}
              </select>
              <select value={prodFilters.approvalStatus} onChange={(e) => { setProdFilters({ ...prodFilters, approvalStatus: e.target.value }); setProdPage(1); }} className="px-3 py-2 rounded-xl border border-slate-200 bg-white">
                <option value="">All Approval States</option>
                <option value="approved">Approved</option>
                <option value="pending">Pending</option>
                <option value="rejected">Rejected</option>
              </select>
              <select value={prodFilters.stockFilter} onChange={(e) => { setProdFilters({ ...prodFilters, stockFilter: e.target.value }); setProdPage(1); }} className="px-3 py-2 rounded-xl border border-slate-200 bg-white">
                <option value="">All Stock States</option>
                <option value="in_stock">In Stock</option>
                <option value="low">Low Stock</option>
                <option value="out">Out of Stock</option>
                <option value="archived">Archived</option>
              </select>
              <div className="flex gap-1.5">
                <input type="number" placeholder="Min ৳" value={prodFilters.minPrice} onChange={(e) => { setProdFilters({ ...prodFilters, minPrice: e.target.value }); setProdPage(1); }} className="w-1/2 px-2.5 py-2 rounded-xl border border-slate-200 bg-white" />
                <input type="number" placeholder="Max ৳" value={prodFilters.maxPrice} onChange={(e) => { setProdFilters({ ...prodFilters, maxPrice: e.target.value }); setProdPage(1); }} className="w-1/2 px-2.5 py-2 rounded-xl border border-slate-200 bg-white" />
              </div>
            </DbFilterToolbar>

            <ProductRecordCards
              items={productsData.items}
              pagination={productsData.pagination}
              page={prodPage}
              onPageChange={setProdPage}
              onView={(id) => handleOpenRecordDetail('product', id)}
              onEdit={(prod) => setEditState({ type: 'product', data: prod })}
              formatPrice={formatPrice}
            />
          </div>
        )}

        {/* 3. GARAGES */}
        {activeTab === 'garages' && (
          <div className="space-y-4">
            <DbFilterToolbar
              title="Garage Workshop Records"
              totalCount={garagesData.pagination?.total || 0}
              sortOptions={[
                ['updated_at', 'Updated At'],
                ['name', 'Garage Name'],
                ['city', 'Location'],
                ['verification_status', 'Verification'],
              ]}
              sortBy={garFilters.sortBy}
              sortDir={garFilters.sortDir}
              onSortByChange={(v) => { setGarFilters({ ...garFilters, sortBy: v }); setGarPage(1); }}
              onSortDirToggle={() => setGarFilters({ ...garFilters, sortDir: garFilters.sortDir === 'asc' ? 'desc' : 'asc' })}
              onClearFilters={() => {
                setGarFilters({ location: '', verificationStatus: '', activeFilter: '', serviceCategory: '', sortBy: 'updated_at', sortDir: 'desc' });
                setGlobalSearch('');
                setDateRange('all');
                setGarPage(1);
              }}
            >
              <input type="text" placeholder="Filter location (city/area)..." value={garFilters.location} onChange={(e) => { setGarFilters({ ...garFilters, location: e.target.value }); setGarPage(1); }} className="px-3 py-2 rounded-xl border border-slate-200 bg-white" />
              <select value={garFilters.verificationStatus} onChange={(e) => { setGarFilters({ ...garFilters, verificationStatus: e.target.value }); setGarPage(1); }} className="px-3 py-2 rounded-xl border border-slate-200 bg-white">
                <option value="">All Verification States</option>
                <option value="approved">Verified</option>
                <option value="pending">Pending</option>
                <option value="rejected">Rejected</option>
                <option value="suspended">Suspended</option>
              </select>
              <select value={garFilters.activeFilter} onChange={(e) => { setGarFilters({ ...garFilters, activeFilter: e.target.value }); setGarPage(1); }} className="px-3 py-2 rounded-xl border border-slate-200 bg-white">
                <option value="">All Active States</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
              <select value={garFilters.serviceCategory} onChange={(e) => { setGarFilters({ ...garFilters, serviceCategory: e.target.value }); setGarPage(1); }} className="px-3 py-2 rounded-xl border border-slate-200 bg-white">
                <option value="">All Service Categories</option>
                {(dbMeta.serviceCategories || []).map((sc) => <option key={sc.id} value={sc.id}>{sc.name}</option>)}
              </select>
            </DbFilterToolbar>

            <GarageRecordCards
              items={garagesData.items}
              pagination={garagesData.pagination}
              page={garPage}
              onPageChange={setGarPage}
              onView={(id) => handleOpenRecordDetail('garage', id)}
              onEdit={(gar) => setEditState({ type: 'garage', data: gar })}
            />
          </div>
        )}

        {/* 4. MECHANICS */}
        {activeTab === 'mechanics' && (
          <div className="space-y-4">
            <DbFilterToolbar
              title="Mechanic Specialist Records"
              totalCount={mechanicsData.pagination?.total || 0}
              sortOptions={[
                ['updated_at', 'Updated At'],
                ['full_name', 'Mechanic Name'],
                ['experience_years', 'Experience'],
                ['verification_status', 'Verification'],
              ]}
              sortBy={mechFilters.sortBy}
              sortDir={mechFilters.sortDir}
              onSortByChange={(v) => { setMechFilters({ ...mechFilters, sortBy: v }); setMechPage(1); }}
              onSortDirToggle={() => setMechFilters({ ...mechFilters, sortDir: mechFilters.sortDir === 'asc' ? 'desc' : 'asc' })}
              onClearFilters={() => {
                setMechFilters({ location: '', garageId: '', skill: '', minExperience: '', availability: '', verificationStatus: '', sortBy: 'updated_at', sortDir: 'desc' });
                setGlobalSearch('');
                setDateRange('all');
                setMechPage(1);
              }}
            >
              <input type="text" placeholder="Filter location..." value={mechFilters.location} onChange={(e) => { setMechFilters({ ...mechFilters, location: e.target.value }); setMechPage(1); }} className="px-3 py-2 rounded-xl border border-slate-200 bg-white" />
              <select value={mechFilters.garageId} onChange={(e) => { setMechFilters({ ...mechFilters, garageId: e.target.value }); setMechPage(1); }} className="px-3 py-2 rounded-xl border border-slate-200 bg-white">
                <option value="">All Associated Garages</option>
                {(dbMeta.garages || []).map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
              </select>
              <input type="text" placeholder="Filter skill (e.g. Hybrid, EFI)..." value={mechFilters.skill} onChange={(e) => { setMechFilters({ ...mechFilters, skill: e.target.value }); setMechPage(1); }} className="px-3 py-2 rounded-xl border border-slate-200 bg-white" />
              <input type="number" min="0" placeholder="Min Years Exp" value={mechFilters.minExperience} onChange={(e) => { setMechFilters({ ...mechFilters, minExperience: e.target.value }); setMechPage(1); }} className="px-3 py-2 rounded-xl border border-slate-200 bg-white" />
              <select value={mechFilters.availability} onChange={(e) => { setMechFilters({ ...mechFilters, availability: e.target.value }); setMechPage(1); }} className="px-3 py-2 rounded-xl border border-slate-200 bg-white">
                <option value="">All Availability</option>
                <option value="available">Available</option>
                <option value="unavailable">Unavailable</option>
              </select>
              <select value={mechFilters.verificationStatus} onChange={(e) => { setMechFilters({ ...mechFilters, verificationStatus: e.target.value }); setMechPage(1); }} className="px-3 py-2 rounded-xl border border-slate-200 bg-white">
                <option value="">All Verification States</option>
                <option value="approved">Verified</option>
                <option value="pending">Pending</option>
                <option value="rejected">Rejected</option>
              </select>
            </DbFilterToolbar>

            <MechanicRecordCards
              items={mechanicsData.items}
              pagination={mechanicsData.pagination}
              page={mechPage}
              onPageChange={setMechPage}
              onView={(id) => handleOpenRecordDetail('mechanic', id)}
              onEdit={(mech) => setEditState({ type: 'mechanic', data: mech })}
            />
          </div>
        )}

        {/* 5. USERS */}
        {activeTab === 'users' && (
          <div className="space-y-4">
            <DbFilterToolbar
              title="User Account Records"
              totalCount={usersData.pagination?.total || 0}
              onClearFilters={() => { setUserRoleFilter(''); setUserStatusFilter(''); setGlobalSearch(''); setUserPage(1); }}
            >
              <select value={userRoleFilter} onChange={(e) => { setUserRoleFilter(e.target.value); setUserPage(1); }} className="px-3 py-2 rounded-xl border border-slate-200 bg-white">
                <option value="">All Roles</option>
                <option value="customer">Customer</option>
                <option value="merchant">Merchant</option>
                <option value="individual_seller">Individual Seller</option>
                <option value="garage_owner">Garage Owner</option>
                <option value="mechanic">Mechanic</option>
                <option value="admin">Admin</option>
                <option value="super_admin">Super Admin</option>
              </select>
              <select value={userStatusFilter} onChange={(e) => { setUserStatusFilter(e.target.value); setUserPage(1); }} className="px-3 py-2 rounded-xl border border-slate-200 bg-white">
                <option value="">All Statuses</option>
                <option value="active">Active</option>
                <option value="suspended">Suspended</option>
              </select>
            </DbFilterToolbar>
            <UserRecordCards
              items={usersData.items}
              pagination={usersData.pagination}
              page={userPage}
              onPageChange={setUserPage}
              currentUserId={user.id}
              onInspect={(id) => handleOpenRecordDetail('user', id)}
              onToggleSuspend={(u) => setSuspendTarget(u)}
            />
          </div>
        )}

        {/* 6. MERCHANTS */}
        {activeTab === 'merchants' && (
          <div className="space-y-4">
            <DbFilterToolbar
              title="Merchant Store Records"
              totalCount={merchantsData.pagination?.total || 0}
              onClearFilters={() => { setMerchantStatusFilter(''); setGlobalSearch(''); setMerchantPage(1); }}
            >
              <select value={merchantStatusFilter} onChange={(e) => { setMerchantStatusFilter(e.target.value); setMerchantPage(1); }} className="px-3 py-2 rounded-xl border border-slate-200 bg-white">
                <option value="">All Approval States</option>
                <option value="approved">Approved</option>
                <option value="pending">Pending</option>
                <option value="rejected">Rejected</option>
              </select>
            </DbFilterToolbar>
            <MerchantRecordCards
              items={merchantsData.items}
              pagination={merchantsData.pagination}
              page={merchantPage}
              onPageChange={setMerchantPage}
              onEdit={(m) => setEditState({ type: 'merchant', data: m })}
            />
          </div>
        )}

        {/* 7. BOOKINGS */}
        {activeTab === 'bookings' && (
          <div className="space-y-4">
            <DbFilterToolbar
              title="Service Booking Records"
              totalCount={bookingsList.length}
              onClearFilters={() => { setBookingStatusFilter(''); setGlobalSearch(''); }}
            >
              <select value={bookingStatusFilter} onChange={(e) => setBookingStatusFilter(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 bg-white">
                <option value="">All Booking Statuses</option>
                {['pending', 'accepted', 'reschedule_requested', 'confirmed', 'in_progress', 'completed', 'cancelled', 'rejected'].map((s) => (
                  <option key={s} value={s}>{s.replace(/_/g, ' ').toUpperCase()}</option>
                ))}
              </select>
            </DbFilterToolbar>
            <BookingAndOrderCards mode="bookings" items={bookingsList} formatPrice={formatPrice} />
          </div>
        )}

        {/* 8. ORDERS */}
        {activeTab === 'orders' && (
          <div className="space-y-4">
            <DbFilterToolbar
              title="Customer Order Records"
              totalCount={ordersData.pagination?.total || 0}
              onClearFilters={() => { setOrderStatusFilter(''); setGlobalSearch(''); setOrderPage(1); }}
            >
              <select value={orderStatusFilter} onChange={(e) => { setOrderStatusFilter(e.target.value); setOrderPage(1); }} className="px-3 py-2 rounded-xl border border-slate-200 bg-white">
                <option value="">All Order Statuses</option>
                {['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'].map((s) => (
                  <option key={s} value={s}>{s.toUpperCase()}</option>
                ))}
              </select>
            </DbFilterToolbar>
            <BookingAndOrderCards
              mode="orders"
              items={ordersData.items}
              pagination={ordersData.pagination}
              page={orderPage}
              onPageChange={setOrderPage}
              onInspectOrder={(id) => handleOpenRecordDetail('order', id)}
              onExportCsv={handleExportOrdersCsv}
              formatPrice={formatPrice}
            />
          </div>
        )}

        {/* 9. AUDIT HISTORY (IMMUTABLE CHRONOLOGICAL FEED) */}
        {activeTab === 'audit' && (
          <AuditHistoryFeed
            auditData={auditData}
            admins={dbMeta.admins}
            filters={auditFilters}
            onChangeFilters={setAuditFilters}
            onClearFilters={() => {
              setAuditFilters({ actorUserId: '', entityType: '', action: '', recordId: '', securityOnly: false, sortDir: 'desc' });
              setGlobalSearch('');
              setDateRange('all');
              setAuditPage(1);
            }}
            page={auditPage}
            onPageChange={setAuditPage}
          />
        )}

        {/* SECONDARY OPS: ANALYTICS SUMMARY */}
        {activeTab === 'overview' && kpis && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="bg-white p-4 rounded-2xl border border-[#AEBBCB]/35 shadow-sm">
                <span className="text-[10px] font-bold uppercase text-slate-500">Registered Users</span>
                <div className="font-heading font-black text-2xl text-[#14213D] mt-1">{kpis.totalUsers}</div>
              </div>
              <div className="bg-white p-4 rounded-2xl border border-[#AEBBCB]/35 shadow-sm">
                <span className="text-[10px] font-bold uppercase text-slate-500">Products</span>
                <div className="font-heading font-black text-2xl text-[#C92A2A] mt-1">{kpis.totalProducts}</div>
              </div>
              <div className="bg-white p-4 rounded-2xl border border-[#AEBBCB]/35 shadow-sm">
                <span className="text-[10px] font-bold uppercase text-slate-500">Garages &amp; Mechanics</span>
                <div className="font-heading font-black text-2xl text-[#14213D] mt-1">{kpis.totalGarages} / {kpis.totalMechanics}</div>
              </div>
              <div className="bg-white p-4 rounded-2xl border border-[#AEBBCB]/35 shadow-sm">
                <span className="text-[10px] font-bold uppercase text-slate-500">Gross Sales</span>
                <div className="font-heading font-black text-2xl text-emerald-700 mt-1">{formatPrice(kpis.grossSales)}</div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 bg-white rounded-3xl p-6 border border-[#AEBBCB]/35 shadow-sm space-y-3">
                <h3 className="font-heading font-bold text-base text-[#14213D]">Gross Sales Trend</h3>
                <div className="h-56 w-full">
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
              <div className="lg:col-span-5 bg-white rounded-3xl p-6 border border-[#AEBBCB]/35 shadow-sm space-y-3">
                <h3 className="font-heading font-bold text-base text-[#14213D]">Accounts by Role</h3>
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={overview.charts.roleDistribution}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="role" fontSize={10} stroke="#64748b" />
                      <YAxis fontSize={11} stroke="#64748b" />
                      <Tooltip />
                      <Bar dataKey="count" fill="#14213D" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* SECONDARY OPS: PAYMENTS */}
        {activeTab === 'payments' && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {paymentsData.summary.map((s, idx) => (
                <div key={idx} className="p-3 rounded-2xl bg-white border border-slate-200">
                  <span className="uppercase font-bold text-[10px] text-slate-500 block">{s.method} • {s.status}</span>
                  <span className="font-heading font-black text-base text-[#14213D]">{formatPrice(s.totalAmount)} ({s.txCount})</span>
                </div>
              ))}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {paymentsData.items.map((p) => (
                <div key={p.id} className="bg-white rounded-2xl p-4 border border-slate-200 flex justify-between items-center gap-3">
                  <div>
                    <span className="font-mono font-bold text-[#14213D]">{p.id}</span>
                    <p className="text-slate-600">{p.orderId} • {p.customerName}</p>
                    <span className="text-[11px] text-slate-400">{p.method} ({p.providerMode}) • {p.accountMasked || '-'}</span>
                  </div>
                  <div className="text-right">
                    <span className="font-bold text-[#14213D] block">{formatPrice(p.amount)}</span>
                    <span className="uppercase text-[10px] font-bold text-emerald-700">{p.status}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* SECONDARY OPS: DELIVERY */}
        {activeTab === 'delivery' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {shipmentsData.items.map((s) => (
              <div key={s.id} className="bg-white rounded-2xl p-4 border border-slate-200 flex justify-between items-center gap-3">
                <div>
                  <span className="font-mono font-bold text-[#14213D]">{s.trackingNumber} / {s.orderId}</span>
                  <p className="text-slate-600">{s.recipientCity} — {s.recipientName}</p>
                  <span className="text-[11px] text-slate-400">{s.courierName} ({s.providerMode})</span>
                </div>
                <span className="uppercase font-bold text-[10px] px-2.5 py-1 rounded-full bg-slate-100 text-[#14213D]">{s.status}</span>
              </div>
            ))}
          </div>
        )}

        {/* SECONDARY OPS: DB HEALTH & BACKUPS */}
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
                  <span className="text-[10px] font-bold uppercase text-slate-400">Schema &amp; Storage</span>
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
                <h3 className="font-heading font-bold text-base text-[#14213D]">Backup History &amp; Restore</h3>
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
                    <p className="py-4 text-slate-400">No backups recorded yet.</p>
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

        {/* SECONDARY OPS: SYSTEM SETTINGS */}
        {activeTab === 'settings' && systemConfig && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 text-xs">
            <form onSubmit={handleSaveSettings} className="lg:col-span-6 bg-white rounded-3xl p-6 border border-[#AEBBCB]/35 shadow-sm space-y-4">
              <h2 className="font-heading font-black text-lg text-[#14213D]">Platform Policy &amp; Commission Settings</h2>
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

        {activeTab === 'providers' && <ProviderModerationPanel mode="super_admin" />}
        {activeTab === 'repairs' && <RepairOversightPanel mode="super_admin" />}
      </main>

      {/* Record Details Modal */}
      <RecordDetailModal
        detailState={detailState}
        onClose={() => setDetailState(null)}
        onStartEdit={
          detailState
            ? () => {
                setEditState({ type: detailState.type, data: detailState.data });
                setDetailState(null);
              }
            : null
        }
        formatPrice={formatPrice}
      />

      {/* Record Edit Modal */}
      <RecordEditModal
        editState={editState}
        meta={dbMeta}
        onClose={() => setEditState(null)}
        onSave={handleSaveRecordEdit}
        saving={busyAction}
      />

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
              <button type="button" onClick={() => setSuspendTarget(null)} className="px-4 py-2 rounded-xl border border-slate-200 font-bold">Cancel</button>
              <button type="button" disabled={busyAction} onClick={handleConfirmSuspendToggle} className="px-4 py-2 rounded-xl bg-[#C92A2A] text-white font-bold">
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
              <button type="button" onClick={() => { setRestoreTarget(null); setRestorePhrase(''); }} className="px-4 py-2 rounded-xl border border-slate-200 font-bold">Cancel</button>
              <button type="button" disabled={busyAction || restorePhrase !== 'RESTORE_LIVE_DATABASE'} onClick={handleConfirmRestore} className="px-4 py-2 rounded-xl bg-[#C92A2A] text-white font-bold disabled:opacity-40">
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
              <button type="button" onClick={() => setSelectedUserDetail(null)}><X className="w-5 h-5" /></button>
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
              <button type="button" onClick={() => setSelectedOrderDetail(null)}><X className="w-5 h-5" /></button>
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
