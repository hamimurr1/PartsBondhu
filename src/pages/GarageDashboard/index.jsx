import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Building2, ShieldCheck, Wrench, Users, Calendar, FileText, Upload, Plus, Trash2, Check, X,
  MapPin, Navigation, RefreshCw, Eye, Clock,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useMarketplace } from '../../context/MarketplaceContext';
import { validateBangladeshiPhone } from '../../utils/phoneValidation';
import { marketplaceApi, fetchPrivateDocumentUrl } from '../../services/marketplaceApi';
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

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'profile', label: 'Garage Profile & Media' },
  { id: 'services', label: 'Services & Pricing' },
  { id: 'team', label: 'Mechanic Team' },
  { id: 'bookings', label: 'Service Bookings' },
  { id: 'repairs', label: 'Job Cards & Invoices' },
  { id: 'verification', label: 'Verification Docs' },
  { id: 'account', label: 'Account & Security' },
];

const STATUS_BADGE = {
  draft: 'bg-slate-100 text-slate-700 border-slate-200',
  pending: 'bg-amber-50 text-amber-700 border-amber-200',
  approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  rejected: 'bg-rose-50 text-rose-700 border-rose-200',
  suspended: 'bg-rose-100 text-rose-800 border-rose-300',
};

export default function GarageDashboardPage() {
  const { user, isLoggedIn, authSource, showToast } = useAuth();
  const { formatPrice } = useMarketplace();
  const navigate = useNavigate();
  const isApiOwner = Boolean(isLoggedIn && authSource === 'api' && user?.role === 'garage_owner');

  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get('tab');
  const [tab, setTabState] = useState(TABS.some((t) => t.id === initialTab) ? initialTab : 'overview');
  const setTab = (nextTab) => {
    setTabState(nextTab);
    setSearchParams({ tab: nextTab });
  };
  useEffect(() => {
    const qTab = searchParams.get('tab');
    if (qTab && TABS.some((t) => t.id === qTab) && qTab !== tab) {
      setTabState(qTab);
    }
  }, [searchParams]);
  const [workspace, setWorkspace] = useState({ garage: null, services: [], team: [], documents: [] });
  const [bookings, setBookings] = useState([]);
  const [jobCardsByBooking, setJobCardsByBooking] = useState({});
  const [meta, setMeta] = useState({ serviceAreas: [], serviceCategories: [], machineCategories: [] });
  const [loading, setLoading] = useState(false);

  const [garageForm, setGarageForm] = useState({
    name: '',
    description: '',
    contactPhone: user?.phone || '',
    contactEmail: user?.email || '',
    address: '',
    city: 'Dhaka',
    area: '',
    serviceAreaId: '',
    latitude: '',
    longitude: '',
    openingHours: '09:00 AM - 09:00 PM (Sat-Thu)',
    facilitiesText: '',
    supportedCategoriesText: 'motorcycles, cars',
    supportedBrandsText: 'Yamaha, Honda, Toyota',
  });

  const [serviceForm, setServiceForm] = useState({
    serviceName: '',
    categoryId: 'svc-periodic',
    machineCategoryId: 'motorcycles',
    description: '',
    pricingType: 'fixed',
    price: '',
    estimatedDurationMins: '60',
  });

  const [inviteForm, setInviteForm] = useState({
    mode: 'invite',
    identifier: '',
    fullName: '',
    email: '',
    phone: '',
    password: '',
    roleTitle: 'Service Mechanic',
    note: '',
  });

  const [docForm, setDocForm] = useState({ docType: 'trade_license', title: '' });
  const [docFile, setDocFile] = useState(null);
  const [rescheduleTarget, setRescheduleTarget] = useState({ bookingId: '', proposedDate: '', proposedTimeSlot: '03:00 PM', note: '' });
  const [rejectReschedTarget, setRejectReschedTarget] = useState({ bookingId: '', reason: '' });
  const [bookingSubmitting, setBookingSubmitting] = useState(false);

  const loadWorkspace = useCallback(async () => {
    if (!isApiOwner) return;
    setLoading(true);
    try {
      const [wsRes, bkRes, metaRes, jcRes] = await Promise.allSettled([
        marketplaceApi.getOwnedGarageWorkspace(),
        marketplaceApi.getGarageOwnerBookings(),
        marketplaceApi.getServiceNetworkMeta(),
        marketplaceApi.getRepairJobs(),
      ]);
      if (metaRes.status === 'fulfilled' && metaRes.value?.data) setMeta(metaRes.value.data);
      if (bkRes.status === 'fulfilled' && bkRes.value?.data?.bookings) setBookings(bkRes.value.data.bookings);
      if (jcRes.status === 'fulfilled' && jcRes.value?.data?.jobCards) {
        const map = {};
        for (const jc of jcRes.value.data.jobCards) {
          if (jc.bookingId) map[jc.bookingId] = jc;
        }
        setJobCardsByBooking(map);
      }
      if (wsRes.status === 'fulfilled' && wsRes.value?.data) {
        const ws = wsRes.value.data;
        setWorkspace(ws);
        if (ws.garage) {
          setGarageForm({
            name: ws.garage.name || '',
            description: ws.garage.description || '',
            contactPhone: ws.garage.contactPhone || '',
            contactEmail: ws.garage.contactEmail || '',
            address: ws.garage.address || '',
            city: ws.garage.city || 'Dhaka',
            area: ws.garage.area || '',
            serviceAreaId: ws.garage.serviceAreaId || '',
            latitude: ws.garage.latitude ?? '',
            longitude: ws.garage.longitude ?? '',
            openingHours: ws.garage.openingHours || '09:00 AM - 09:00 PM (Sat-Thu)',
            facilitiesText: (ws.garage.facilities || []).join(', '),
            supportedCategoriesText: (ws.garage.supportedCategories || []).join(', '),
            supportedBrandsText: (ws.garage.supportedBrands || []).join(', '),
          });
        }
      }
    } finally {
      setLoading(false);
    }
  }, [isApiOwner]);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  const handleSaveGarage = async (e, submitForReview = false) => {
    if (e) e.preventDefault();
    const phoneCheck = validateBangladeshiPhone(garageForm.contactPhone);
    if (!phoneCheck.valid) {
      showToast(phoneCheck.errorEn, 'error');
      return;
    }
    try {
      const res = await marketplaceApi.saveOwnedGarageProfile({
        name: garageForm.name,
        description: garageForm.description,
        contactPhone: garageForm.contactPhone,
        contactEmail: garageForm.contactEmail,
        address: garageForm.address,
        city: garageForm.city,
        area: garageForm.area,
        serviceAreaId: garageForm.serviceAreaId || null,
        latitude: garageForm.latitude,
        longitude: garageForm.longitude,
        openingHours: garageForm.openingHours,
        facilities: garageForm.facilitiesText,
        supportedCategories: garageForm.supportedCategoriesText,
        supportedBrands: garageForm.supportedBrandsText,
        submitForReview,
      });
      if (res?.data) setWorkspace(res.data);
      showToast(submitForReview ? 'Garage submitted for Admin verification!' : 'Garage profile saved cleanly.');
    } catch (err) {
      showToast(err.message || 'Unable to save garage profile.', 'error');
    }
  };

  const handleMediaUpload = async (field, file) => {
    if (!file) return;
    const fd = new FormData();
    fd.append(field, file);
    try {
      const res = await marketplaceApi.uploadGarageMedia(fd);
      if (res?.data) setWorkspace(res.data);
      showToast(`Garage ${field} updated!`);
    } catch (err) {
      showToast(err.message || 'Image upload failed.', 'error');
    }
  };

  const handleAddService = async (e) => {
    e.preventDefault();
    try {
      const res = await marketplaceApi.createGarageService({
        ...serviceForm,
        price: serviceForm.pricingType === 'quotation' ? null : Number(serviceForm.price),
        estimatedDurationMins: Number(serviceForm.estimatedDurationMins),
      });
      if (res?.data) setWorkspace(res.data);
      setServiceForm({ ...serviceForm, serviceName: '', description: '', price: '' });
      showToast('Garage service added cleanly.');
    } catch (err) {
      showToast(err.message || 'Failed to add service.', 'error');
    }
  };

  const handleToggleServiceAvail = async (svc) => {
    try {
      const res = await marketplaceApi.updateGarageService(svc.id, {
        ...svc,
        isAvailable: !svc.isAvailable,
      });
      if (res?.data) setWorkspace(res.data);
    } catch (err) {
      showToast(err.message || 'Update failed.', 'error');
    }
  };

  const handleDeleteService = async (id) => {
    try {
      const res = await marketplaceApi.deleteGarageService(id);
      if (res?.data) setWorkspace(res.data);
      showToast('Service removed.');
    } catch (err) {
      showToast(err.message || 'Unable to delete service.', 'error');
    }
  };

  const handleInviteMechanic = async (e) => {
    e.preventDefault();
    if (inviteForm.mode !== 'invite') {
      const phoneCheck = validateBangladeshiPhone(inviteForm.phone);
      if (!phoneCheck.valid) {
        showToast(phoneCheck.errorEn, 'error');
        return;
      }
    }
    try {
      const res = await marketplaceApi.inviteOrRegisterGarageMechanic(inviteForm);
      if (res?.data) setWorkspace(res.data);
      setInviteForm({ mode: 'invite', identifier: '', fullName: '', email: '', phone: '', password: '', roleTitle: 'Service Mechanic', note: '' });
      showToast('Mechanic invitation sent cleanly.');
    } catch (err) {
      showToast(err.message || 'Failed to invite mechanic.', 'error');
    }
  };

  const handleRemoveTeamMember = async (membershipId) => {
    try {
      const res = await marketplaceApi.removeGarageTeamMember(membershipId);
      if (res?.data) setWorkspace(res.data);
      showToast('Team member removed.');
    } catch (err) {
      showToast(err.message || 'Unable to remove member.', 'error');
    }
  };

  const handleUploadDoc = async (e) => {
    e.preventDefault();
    if (!docFile) {
      showToast('Select a document file first.', 'error');
      return;
    }
    const fd = new FormData();
    fd.append('docType', docForm.docType);
    fd.append('title', docForm.title || docForm.docType);
    fd.append('document', docFile);
    try {
      const res = await marketplaceApi.uploadGarageVerificationDoc(fd);
      if (res?.data) setWorkspace(res.data);
      setDocForm({ docType: 'trade_license', title: '' });
      setDocFile(null);
      showToast('Verification document submitted!');
    } catch (err) {
      showToast(err.message || 'Document upload failed.', 'error');
    }
  };

  const handlePreviewDoc = async (viewPath) => {
    try {
      const blobUrl = await fetchPrivateDocumentUrl(viewPath);
      window.open(blobUrl, '_blank', 'noopener,noreferrer');
    } catch (err) {
      showToast(err.message || 'Unable to open document.', 'error');
    }
  };

  const handleBookingAction = async (bookingId, payload) => {
    setBookingSubmitting(true);
    try {
      await marketplaceApi.transitionServiceBooking(bookingId, payload);
      showToast('Booking updated!');
      setRescheduleTarget({ bookingId: '', proposedDate: '', proposedTimeSlot: '03:00 PM', note: '' });
      setRejectReschedTarget({ bookingId: '', reason: '' });
      loadWorkspace();
    } catch (err) {
      showToast(err.message || 'Unable to update booking.', 'error');
    } finally {
      setBookingSubmitting(false);
    }
  };

  const handleCreateJobCardDirect = async (bk) => {
    setBookingSubmitting(true);
    try {
      const res = await marketplaceApi.createRepairJob({
        bookingId: bk.id,
        assignedMechanicId: bk.assignedMechanicId || bk.mechanicId || null,
      });
      const created = res?.data?.jobCard;
      showToast(`Digital job card ${created?.jobCardNumber || ''} created!`);
      if (created?.id) navigate(`/repair-jobs/${created.id}`);
      else loadWorkspace();
    } catch (err) {
      showToast(err.message || 'Unable to create job card.', 'error');
    } finally {
      setBookingSubmitting(false);
    }
  };

  const openGarageRescheduleForm = (bk) => {
    const today = getDhakaTodayDate();
    const curDate = formatShortDate(bk.scheduledDate || bk.preferredDate);
    const curSlot = bk.scheduledTimeSlot || bk.preferredTimeSlot || '';
    const altSlot = BOOKING_TIME_SLOTS.find((s) => s.toLowerCase() !== curSlot.toLowerCase()) || '03:00 PM';
    setRescheduleTarget({
      bookingId: bk.id,
      proposedDate: curDate && curDate >= today ? curDate : today,
      proposedTimeSlot: altSlot,
      note: '',
    });
  };

  if (!isLoggedIn || authSource !== 'api' || user?.role !== 'garage_owner') {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <Building2 className="w-12 h-12 text-[#C92A2A] mx-auto" />
        <h2 className="font-heading font-bold text-2xl text-[#14213D]">Garage Owner Command Portal</h2>
        <p className="text-xs text-slate-500">
          Please sign in with an authenticated <strong>garage_owner</strong> account (demo: <code>garage@partsbondhu.com</code> / <code>password123</code>) to register your garage, manage mechanics, and handle bookings.
        </p>
        <div className="flex justify-center gap-3">
          <Link to="/login?redirect=/garage-dashboard" className="px-5 py-2.5 rounded-xl bg-[#14213D] text-white text-xs font-bold">
            Sign In
          </Link>
          <Link to="/register?role=garage_owner" className="px-5 py-2.5 rounded-xl bg-[#C92A2A] text-white text-xs font-bold">
            Register Garage Account
          </Link>
        </div>
      </div>
    );
  }

  const garage = workspace.garage;
  const activeMechanics = (workspace.team || []).filter((t) => t.status === 'active');
  const incomingReschedules = bookings.filter(
    (bk) => bk.status === 'reschedule_requested' && bk.rescheduleInfo?.initiatorRole === 'customer'
  );

  return (
    <div className="bg-[#F3F5F8] min-h-screen py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Header */}
        <div className="bg-[#14213D] text-white rounded-3xl p-6 sm:p-8 border border-[#AEBBCB]/25 shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-[#C92A2A]/20 border border-[#C92A2A]/40 flex items-center justify-center shrink-0">
              <Building2 className="w-7 h-7 text-[#C92A2A]" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="font-heading font-bold text-xl sm:text-2xl !text-white">
                  {garage?.name || 'Register Your Garage Workshop'}
                </h1>
                {garage && (
                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border ${STATUS_BADGE[garage.verificationStatus] || STATUS_BADGE.draft}`}>
                    {garage.verificationStatus === 'pending' ? 'Pending Verification' : garage.verificationStatus}
                  </span>
                )}
              </div>
              <p className="text-xs text-[#AEBBCB] mt-0.5">
                {garage ? `${garage.area}, ${garage.city} • Owner: ${user.name}` : `Logged in as ${user.name} (${user.email})`}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {garage?.isVerified && (
              <Link
                to={`/garages/${garage.id}`}
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex items-center gap-1.5"
              >
                <Eye className="w-3.5 h-3.5" /> Public Garage Page
              </Link>
            )}
            <button
              type="button"
              onClick={loadWorkspace}
              className="px-4 py-2 rounded-xl bg-[#252D3A] hover:bg-[#323C4D] text-white text-xs font-bold flex items-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex gap-2 overflow-x-auto pb-1 text-xs font-bold">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-4 py-2.5 rounded-xl whitespace-nowrap transition-all ${
                tab === t.id ? 'bg-[#14213D] text-white shadow-sm' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              {t.label}
              {t.id === 'bookings' && bookings.length > 0 ? ` (${bookings.length})` : ''}
              {t.id === 'bookings' && incomingReschedules.length > 0 && (
                <span className="ml-1.5 px-1.5 py-0.5 rounded-full bg-amber-500 text-white text-[10px]">
                  {incomingReschedules.length} req
                </span>
              )}
            </button>
          ))}
        </div>

        {/* OVERVIEW */}
        {tab === 'overview' && (
          <div className="space-y-6">
            {(!garage || garage.verificationStatus !== 'approved') && (
              <div className={`border rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                garage && ['rejected', 'suspended'].includes(garage.verificationStatus)
                  ? 'bg-rose-50 border-rose-200'
                  : 'bg-amber-50 border-amber-200'
              }`}>
                <div className={`text-xs space-y-1 ${
                  garage && ['rejected', 'suspended'].includes(garage.verificationStatus)
                    ? 'text-rose-900'
                    : 'text-amber-900'
                }`}>
                  <p className="font-bold">
                    {!garage
                      ? 'Complete your garage registration to unlock bookings and public listing.'
                      : garage.verificationStatus === 'pending'
                        ? 'Verification status: "Pending Verification". Awaiting admin approval — unverified garages remain hidden from public discovery.'
                        : garage.verificationStatus === 'rejected'
                          ? 'Verification status: "Rejected". Review the admin note below, update your details, and resubmit.'
                          : garage.verificationStatus === 'suspended'
                            ? 'Verification status: "Suspended". Your garage is currently hidden from public discovery.'
                            : `Verification status: "${garage.verificationStatus}". Unverified garages remain hidden from public discovery.`}
                  </p>
                  {garage?.verificationNotes && <p><strong>Admin note:</strong> {garage.verificationNotes}</p>}
                </div>
                <div className="flex gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setTab('profile')}
                    className="px-3.5 py-2 rounded-xl bg-[#14213D] text-white text-xs font-bold"
                  >
                    Edit Profile
                  </button>
                  {garage && ['draft', 'rejected'].includes(garage.verificationStatus) && (
                    <button
                      type="button"
                      onClick={() => handleSaveGarage(null, true)}
                      className="px-3.5 py-2 rounded-xl bg-[#C92A2A] text-white text-xs font-bold"
                    >
                      Submit for Verification
                    </button>
                  )}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white p-5 rounded-3xl border border-slate-200">
                <span className="text-[11px] font-bold uppercase text-slate-400">Active Services</span>
                <div className="font-heading font-bold text-2xl text-[#14213D] mt-1">{workspace.services?.length || 0}</div>
              </div>
              <div className="bg-white p-5 rounded-3xl border border-slate-200">
                <span className="text-[11px] font-bold uppercase text-slate-400">Mechanic Roster</span>
                <div className="font-heading font-bold text-2xl text-[#14213D] mt-1">{activeMechanics.length} Active</div>
              </div>
              <div className="bg-white p-5 rounded-3xl border border-slate-200">
                <span className="text-[11px] font-bold uppercase text-slate-400">Total Bookings</span>
                <div className="font-heading font-bold text-2xl text-[#C92A2A] mt-1">{bookings.length}</div>
              </div>
              <div className="bg-white p-5 rounded-3xl border border-slate-200">
                <span className="text-[11px] font-bold uppercase text-slate-400">Verification Docs</span>
                <div className="font-heading font-bold text-2xl text-[#14213D] mt-1">{workspace.documents?.length || 0}</div>
              </div>
            </div>
          </div>
        )}

        {/* GARAGE PROFILE & MEDIA */}
        {tab === 'profile' && (
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 space-y-6">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <h2 className="font-heading font-bold text-lg text-[#14213D]">Garage Details &amp; Geolocation</h2>
              {garage && (
                <div className="flex flex-wrap gap-2 text-xs">
                  <label className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 font-bold text-[#14213D] cursor-pointer flex items-center gap-1.5">
                    <Upload className="w-3.5 h-3.5" /> Upload Logo
                    <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => handleMediaUpload('logo', e.target.files?.[0])} className="hidden" />
                  </label>
                  <label className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 font-bold text-[#14213D] cursor-pointer flex items-center gap-1.5">
                    <Upload className="w-3.5 h-3.5" /> Upload Cover
                    <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => handleMediaUpload('cover', e.target.files?.[0])} className="hidden" />
                  </label>
                </div>
              )}
            </div>

            <form onSubmit={(e) => handleSaveGarage(e, false)} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input required placeholder="Garage / Workshop Name *" value={garageForm.name} onChange={(e) => setGarageForm({ ...garageForm, name: e.target.value })} className="px-3.5 py-2.5 rounded-xl border border-slate-200" />
                <input required placeholder="Contact Phone *" value={garageForm.contactPhone} onChange={(e) => setGarageForm({ ...garageForm, contactPhone: e.target.value })} className="px-3.5 py-2.5 rounded-xl border border-slate-200" />
                <input placeholder="Workshop Email" value={garageForm.contactEmail} onChange={(e) => setGarageForm({ ...garageForm, contactEmail: e.target.value })} className="px-3.5 py-2.5 rounded-xl border border-slate-200" />
                <input placeholder="Opening Hours" value={garageForm.openingHours} onChange={(e) => setGarageForm({ ...garageForm, openingHours: e.target.value })} className="px-3.5 py-2.5 rounded-xl border border-slate-200" />
                <input required placeholder="City *" value={garageForm.city} onChange={(e) => setGarageForm({ ...garageForm, city: e.target.value })} className="px-3.5 py-2.5 rounded-xl border border-slate-200" />
                <input required placeholder="Area / Thana *" value={garageForm.area} onChange={(e) => setGarageForm({ ...garageForm, area: e.target.value })} className="px-3.5 py-2.5 rounded-xl border border-slate-200" />
                <input required placeholder="Full Street Address *" value={garageForm.address} onChange={(e) => setGarageForm({ ...garageForm, address: e.target.value })} className="px-3.5 py-2.5 rounded-xl border border-slate-200 sm:col-span-2" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
                <input placeholder="Latitude (e.g. 23.8069)" value={garageForm.latitude} onChange={(e) => setGarageForm({ ...garageForm, latitude: e.target.value })} className="px-3.5 py-2.5 rounded-xl border border-slate-200" />
                <input placeholder="Longitude (e.g. 90.3687)" value={garageForm.longitude} onChange={(e) => setGarageForm({ ...garageForm, longitude: e.target.value })} className="px-3.5 py-2.5 rounded-xl border border-slate-200" />
                <button
                  type="button"
                  onClick={() => navigator.geolocation?.getCurrentPosition((p) => setGarageForm((f) => ({ ...f, latitude: p.coords.latitude.toFixed(6), longitude: p.coords.longitude.toFixed(6) })))}
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 font-bold text-[#14213D] flex items-center justify-center gap-1.5"
                >
                  <Navigation className="w-3.5 h-3.5 text-[#C92A2A]" /> Detect Current GPS
                </button>
              </div>

              <textarea rows={3} placeholder="Workshop Description, Bays, Equipment..." value={garageForm.description} onChange={(e) => setGarageForm({ ...garageForm, description: e.target.value })} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200" />

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-bold text-slate-500 mb-1">Facilities (comma-separated)</label>
                  <input value={garageForm.facilitiesText} onChange={(e) => setGarageForm({ ...garageForm, facilitiesText: e.target.value })} placeholder="OBD Scanner, Hydraulic Lift, Lounge" className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200" />
                </div>
                <div>
                  <label className="block font-bold text-slate-500 mb-1">Vehicle Categories (IDs)</label>
                  <input value={garageForm.supportedCategoriesText} onChange={(e) => setGarageForm({ ...garageForm, supportedCategoriesText: e.target.value })} placeholder="motorcycles, cars, tractors" className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200" />
                </div>
                <div>
                  <label className="block font-bold text-slate-500 mb-1">Supported Brands</label>
                  <input value={garageForm.supportedBrandsText} onChange={(e) => setGarageForm({ ...garageForm, supportedBrandsText: e.target.value })} placeholder="Yamaha, Honda, Toyota" className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200" />
                </div>
              </div>

              <div className="flex flex-wrap gap-3 pt-2">
                <button type="submit" className="px-5 py-2.5 rounded-xl bg-[#14213D] text-white font-bold">
                  Save Draft / Changes
                </button>
                <button type="button" onClick={() => handleSaveGarage(null, true)} className="px-5 py-2.5 rounded-xl bg-[#C92A2A] text-white font-bold">
                  Save &amp; Submit for Verification
                </button>
              </div>
            </form>
          </div>
        )}

        {/* SERVICES & PRICING */}
        {tab === 'services' && (
          <div className="space-y-6">
            <form onSubmit={handleAddService} className="bg-white rounded-3xl p-6 border border-slate-200 space-y-4 text-xs">
              <h2 className="font-heading font-bold text-lg text-[#14213D] flex items-center gap-2">
                <Plus className="w-4 h-4 text-[#C92A2A]" /> Add Service to Workshop Menu
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <input required placeholder="Service Name *" value={serviceForm.serviceName} onChange={(e) => setServiceForm({ ...serviceForm, serviceName: e.target.value })} className="px-3.5 py-2.5 rounded-xl border border-slate-200" />
                <select value={serviceForm.categoryId} onChange={(e) => setServiceForm({ ...serviceForm, categoryId: e.target.value })} className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white">
                  {(meta.serviceCategories || []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <select value={serviceForm.machineCategoryId} onChange={(e) => setServiceForm({ ...serviceForm, machineCategoryId: e.target.value })} className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white">
                  {(meta.machineCategories || []).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                </select>
                <select value={serviceForm.pricingType} onChange={(e) => setServiceForm({ ...serviceForm, pricingType: e.target.value })} className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white">
                  <option value="fixed">Fixed Price (BDT)</option>
                  <option value="starting_from">Starting From (BDT)</option>
                  <option value="quotation">Quotation Based</option>
                </select>
                {serviceForm.pricingType !== 'quotation' && (
                  <input required type="number" min="50" placeholder="Price (BDT) *" value={serviceForm.price} onChange={(e) => setServiceForm({ ...serviceForm, price: e.target.value })} className="px-3.5 py-2.5 rounded-xl border border-slate-200" />
                )}
                <input type="number" min="15" placeholder="Duration (mins)" value={serviceForm.estimatedDurationMins} onChange={(e) => setServiceForm({ ...serviceForm, estimatedDurationMins: e.target.value })} className="px-3.5 py-2.5 rounded-xl border border-slate-200" />
              </div>
              <input placeholder="Short service scope description" value={serviceForm.description} onChange={(e) => setServiceForm({ ...serviceForm, description: e.target.value })} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200" />
              <button type="submit" className="px-5 py-2.5 rounded-xl bg-[#C92A2A] text-white font-bold">Add Service</button>
            </form>

            <div className="bg-white rounded-3xl p-6 border border-slate-200 space-y-3">
              <h3 className="font-heading font-bold text-base text-[#14213D]">Configured Services ({workspace.services?.length || 0})</h3>
              {(workspace.services || []).map((svc) => (
                <div key={svc.id} className="p-4 rounded-2xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-[#14213D]">{svc.serviceName}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${svc.isAvailable ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                        {svc.isAvailable ? 'Active' : 'Paused'}
                      </span>
                    </div>
                    <p className="text-slate-500 mt-0.5">{svc.description} • ~{svc.estimatedDurationMins} mins</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-bold text-[#C92A2A]">
                      {svc.pricingType === 'quotation' ? 'Quotation' : `${svc.pricingType === 'starting_from' ? 'From ' : ''}${formatPrice(svc.price)}`}
                    </span>
                    <button type="button" onClick={() => handleToggleServiceAvail(svc)} className="px-3 py-1 rounded-lg border border-slate-200 font-bold text-[#14213D]">
                      {svc.isAvailable ? 'Pause' : 'Enable'}
                    </button>
                    <button type="button" onClick={() => handleDeleteService(svc.id)} className="p-2 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* MECHANIC TEAM */}
        {tab === 'team' && (
          <div className="space-y-6">
            <form onSubmit={handleInviteMechanic} className="bg-white rounded-3xl p-6 border border-slate-200 space-y-4 text-xs">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h2 className="font-heading font-bold text-lg text-[#14213D] flex items-center gap-2">
                  <Users className="w-5 h-5 text-[#C92A2A]" /> Invite or Register Workshop Mechanic
                </h2>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setInviteForm({ ...inviteForm, mode: 'invite' })} className={`px-3 py-1 rounded-lg font-bold border ${inviteForm.mode === 'invite' ? 'bg-[#14213D] text-white' : 'border-slate-200'}`}>
                    Invite Existing Mechanic
                  </button>
                  <button type="button" onClick={() => setInviteForm({ ...inviteForm, mode: 'register' })} className={`px-3 py-1 rounded-lg font-bold border ${inviteForm.mode === 'register' ? 'bg-[#14213D] text-white' : 'border-slate-200'}`}>
                    Register &amp; Invite New Mechanic
                  </button>
                </div>
              </div>

              {inviteForm.mode === 'invite' ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input required placeholder="Mechanic Email, Phone or ID *" value={inviteForm.identifier} onChange={(e) => setInviteForm({ ...inviteForm, identifier: e.target.value })} className="px-3.5 py-2.5 rounded-xl border border-slate-200 sm:col-span-2" />
                  <input placeholder="Workshop Role Title" value={inviteForm.roleTitle} onChange={(e) => setInviteForm({ ...inviteForm, roleTitle: e.target.value })} className="px-3.5 py-2.5 rounded-xl border border-slate-200" />
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  <input required placeholder="Mechanic Full Name *" value={inviteForm.fullName} onChange={(e) => setInviteForm({ ...inviteForm, fullName: e.target.value })} className="px-3.5 py-2.5 rounded-xl border border-slate-200" />
                  <input required type="email" placeholder="Mechanic Email *" value={inviteForm.email} onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })} className="px-3.5 py-2.5 rounded-xl border border-slate-200" />
                  <input required placeholder="Phone (+8801...) *" value={inviteForm.phone} onChange={(e) => setInviteForm({ ...inviteForm, phone: e.target.value })} className="px-3.5 py-2.5 rounded-xl border border-slate-200" />
                  <input required type="password" placeholder="Temporary Password *" value={inviteForm.password} onChange={(e) => setInviteForm({ ...inviteForm, password: e.target.value })} className="px-3.5 py-2.5 rounded-xl border border-slate-200" />
                  <input placeholder="Workshop Role Title" value={inviteForm.roleTitle} onChange={(e) => setInviteForm({ ...inviteForm, roleTitle: e.target.value })} className="px-3.5 py-2.5 rounded-xl border border-slate-200 sm:col-span-2" />
                </div>
              )}

              <input placeholder="Optional invitation note" value={inviteForm.note} onChange={(e) => setInviteForm({ ...inviteForm, note: e.target.value })} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200" />
              <button type="submit" className="px-5 py-2.5 rounded-xl bg-[#C92A2A] text-white font-bold">
                {inviteForm.mode === 'register' ? 'Register Mechanic & Send Invitation' : 'Send Team Invitation'}
              </button>
            </form>

            <div className="bg-white rounded-3xl p-6 border border-slate-200 space-y-3">
              <h3 className="font-heading font-bold text-base text-[#14213D]">Garage Team Roster ({workspace.team?.length || 0})</h3>
              {(workspace.team || []).map((t) => (
                <div key={t.membershipId} className="p-4 rounded-2xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-sm text-[#14213D]">{t.fullName}</span>
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-bold">{t.roleTitle}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${t.status === 'active' ? 'bg-emerald-50 text-emerald-700' : t.status === 'invited' ? 'bg-amber-50 text-amber-700' : 'bg-rose-50 text-rose-700'}`}>
                        {t.status}
                      </span>
                    </div>
                    <p className="text-slate-500 mt-0.5">{t.email} • {t.phone} • Verification: {t.verificationStatus}</p>
                  </div>
                  <button type="button" onClick={() => handleRemoveTeamMember(t.membershipId)} className="px-3 py-1.5 rounded-lg border border-rose-200 text-rose-600 font-bold hover:bg-rose-50">
                    Remove
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* BOOKINGS */}
        {tab === 'bookings' && (
          <div className="bg-white rounded-3xl p-6 border border-slate-200 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-heading font-bold text-lg text-[#14213D] flex items-center gap-2">
                <Calendar className="w-5 h-5 text-[#C92A2A]" /> Workshop Service Bookings ({bookings.length})
              </h2>
              {incomingReschedules.length > 0 && (
                <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-xs font-bold">
                  {incomingReschedules.length} Incoming Reschedule Request{incomingReschedules.length > 1 ? 's' : ''}
                </span>
              )}
            </div>

            {rescheduleTarget.bookingId && (() => {
              const targetBooking = bookings.find((b) => b.id === rescheduleTarget.bookingId);
              if (!targetBooking) return null;
              return (
                <RescheduleRequestForm
                  title="Propose Alternative Date & Time"
                  booking={targetBooking}
                  formState={rescheduleTarget}
                  onChange={setRescheduleTarget}
                  submitting={bookingSubmitting}
                  submitLabel="Send Proposal"
                  onCancel={() => setRescheduleTarget({ bookingId: '', proposedDate: '', proposedTimeSlot: '03:00 PM', note: '' })}
                  onSubmit={() =>
                    handleBookingAction(rescheduleTarget.bookingId, {
                      status: 'reschedule_requested',
                      proposedDate: rescheduleTarget.proposedDate,
                      proposedTimeSlot: rescheduleTarget.proposedTimeSlot,
                      note: rescheduleTarget.note,
                    })
                  }
                />
              );
            })()}

            {rejectReschedTarget.bookingId && (
              <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 space-y-3 text-xs">
                <p className="font-bold text-rose-900">Reject Reschedule Request &amp; Retain Original Schedule</p>
                <input
                  type="text"
                  maxLength={250}
                  value={rejectReschedTarget.reason}
                  onChange={(e) => setRejectReschedTarget({ ...rejectReschedTarget, reason: e.target.value })}
                  placeholder="Optional reason (e.g. Requested bay/mechanic already booked)"
                  className="w-full px-3 py-2 rounded-xl border border-rose-300 bg-white"
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={bookingSubmitting}
                    onClick={() =>
                      handleBookingAction(rejectReschedTarget.bookingId, {
                        status: 'rejected',
                        keepOriginalSchedule: true,
                        note: rejectReschedTarget.reason || 'Requested slot unavailable; original schedule kept.',
                      })
                    }
                    className="px-3.5 py-1.5 rounded-lg bg-rose-600 text-white font-bold"
                  >
                    Confirm Reject Reschedule
                  </button>
                  <button
                    type="button"
                    onClick={() => setRejectReschedTarget({ bookingId: '', reason: '' })}
                    className="px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white font-bold"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {bookings.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">No customer booking requests received yet.</p>
            ) : (
              bookings.map((bk) => (
                <div key={bk.id} className="p-5 rounded-2xl border border-slate-200 space-y-3 text-xs">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono font-bold text-[#14213D]">#{bk.bookingCode}</span>
                        <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-[#14213D] font-bold uppercase text-[10px]">
                          {bk.status.replace(/_/g, ' ')}
                        </span>
                      </div>
                      <h4 className="font-bold text-sm text-[#14213D] mt-1">{bk.serviceName}</h4>
                      <p className="text-slate-500">
                        Customer: <strong>{bk.customerName}</strong> ({bk.customerPhone}) • Vehicle: <strong>{bk.vehicleBrand} {bk.vehicleModel}</strong>
                      </p>
                      <p className="text-slate-600 mt-1">{bk.problemDescription}</p>
                    </div>
                    <div className="text-right space-y-1">
                      <p className="font-bold text-[#14213D]">
                        <Clock className="w-3.5 h-3.5 inline mr-1 text-[#C92A2A]" />
                        {formatShortDate(bk.scheduledDate || bk.preferredDate)} ({bk.scheduledTimeSlot || bk.preferredTimeSlot})
                      </p>
                      {bk.assignedMechanicName && <p className="text-emerald-700 font-semibold">Assigned: {bk.assignedMechanicName}</p>}
                    </div>
                  </div>

                  <RescheduleStatusBanner booking={bk} viewerRole="garage_owner" />

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                    {activeMechanics.length > 0 && !['completed', 'cancelled', 'rejected'].includes(bk.status) && (
                      <select
                        value={bk.assignedMechanicId || ''}
                        onChange={(e) => handleBookingAction(bk.id, { assignedMechanicId: e.target.value || null })}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-semibold"
                      >
                        <option value="">Assign Team Mechanic...</option>
                        {activeMechanics.map((m) => <option key={m.mechanicId} value={m.mechanicId}>{m.fullName}</option>)}
                      </select>
                    )}

                    {bk.status === 'pending' && (
                      <>
                        <button type="button" disabled={bookingSubmitting} onClick={() => handleBookingAction(bk.id, { status: 'accepted' })} className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold">Accept</button>
                        <button type="button" disabled={bookingSubmitting} onClick={() => handleBookingAction(bk.id, { status: 'confirmed' })} className="px-3 py-1.5 rounded-lg bg-[#14213D] text-white font-bold">Confirm Slot</button>
                        <button type="button" onClick={() => openGarageRescheduleForm(bk)} className="px-3 py-1.5 rounded-lg bg-amber-500 text-white font-bold">Propose New Time</button>
                        <button type="button" disabled={bookingSubmitting} onClick={() => handleBookingAction(bk.id, { status: 'rejected', reason: 'Workshop bay unavailable' })} className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-bold">Reject</button>
                      </>
                    )}
                    {bk.status === 'reschedule_requested' && bk.rescheduleInfo?.initiatorRole === 'customer' && (
                      <>
                        <button
                          type="button"
                          disabled={bookingSubmitting}
                          onClick={() => handleBookingAction(bk.id, { status: 'confirmed', note: 'Garage approved requested reschedule.' })}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold"
                        >
                          Accept Reschedule
                        </button>
                        <button
                          type="button"
                          disabled={bookingSubmitting}
                          onClick={() => setRejectReschedTarget({ bookingId: bk.id, reason: '' })}
                          className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-bold"
                        >
                          Reject Reschedule
                        </button>
                      </>
                    )}
                    {bk.status === 'reschedule_requested' && bk.rescheduleInfo?.initiatorRole !== 'customer' && (
                      <span className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 font-semibold text-[11px]">
                        Awaiting Customer Confirmation
                      </span>
                    )}
                    {bk.status === 'accepted' && (
                      <>
                        <button type="button" disabled={bookingSubmitting} onClick={() => handleBookingAction(bk.id, { status: 'confirmed' })} className="px-3 py-1.5 rounded-lg bg-[#14213D] text-white font-bold">Confirm Appointment</button>
                        <button type="button" onClick={() => openGarageRescheduleForm(bk)} className="px-3 py-1.5 rounded-lg bg-amber-500 text-white font-bold">Propose New Time</button>
                      </>
                    )}
                    {bk.status === 'confirmed' && (
                      <>
                        <button type="button" disabled={bookingSubmitting} onClick={() => handleBookingAction(bk.id, { status: 'in_progress' })} className="px-3 py-1.5 rounded-lg bg-sky-600 text-white font-bold">Start Service</button>
                        <button type="button" onClick={() => openGarageRescheduleForm(bk)} className="px-3 py-1.5 rounded-lg bg-amber-500 text-white font-bold">Propose New Time</button>
                      </>
                    )}
                    {bk.status === 'in_progress' && (
                      <button type="button" disabled={bookingSubmitting} onClick={() => handleBookingAction(bk.id, { status: 'completed' })} className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white font-bold">Mark Completed</button>
                    )}
                    {['accepted', 'confirmed', 'in_progress', 'completed'].includes(bk.status) && (
                      jobCardsByBooking[bk.id] ? (
                        <Link
                          to={`/repair-jobs/${jobCardsByBooking[bk.id].id}`}
                          className="px-3 py-1.5 rounded-lg bg-[#14213D] hover:bg-[#252D3A] text-[#C5A46D] font-bold inline-flex items-center gap-1"
                        >
                          <Wrench className="w-3.5 h-3.5" />
                          <span>Open Job Card ({jobCardsByBooking[bk.id].jobCardNumber})</span>
                        </Link>
                      ) : (
                        <button
                          type="button"
                          disabled={bookingSubmitting}
                          onClick={() => handleCreateJobCardDirect(bk)}
                          className="px-3 py-1.5 rounded-lg bg-[#C92A2A] hover:bg-[#A91F1F] text-white font-bold inline-flex items-center gap-1"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Create Job Card</span>
                        </button>
                      )
                    )}
                  </div>

                  <BookingHistoryAccordion booking={bk} />
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'repairs' && (
          <RoleRepairWorkspace roleMode="garage_owner" bookings={bookings} />
        )}

        {/* VERIFICATION DOCUMENTS */}
        {tab === 'verification' && (
          <div className="space-y-6">
            <form onSubmit={handleUploadDoc} className="bg-white rounded-3xl p-6 border border-slate-200 space-y-4 text-xs">
              <h2 className="font-heading font-bold text-lg text-[#14213D] flex items-center gap-2">
                <FileText className="w-5 h-5 text-[#C92A2A]" /> Submit Private Verification Documents
              </h2>
              <p className="text-slate-500">
                Verification documents (Trade License, TIN, Owner NID, Workshop Photos) are stored privately and visible strictly to you and PartsBondhu Administrators.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select value={docForm.docType} onChange={(e) => setDocForm({ ...docForm, docType: e.target.value })} className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white">
                  <option value="trade_license">Trade License</option>
                  <option value="tin_certificate">TIN Certificate</option>
                  <option value="owner_nid">Owner NID</option>
                  <option value="workshop_photo">Workshop Interior Photo</option>
                </select>
                <input placeholder="Document Title (e.g. DNCC License 2026)" value={docForm.title} onChange={(e) => setDocForm({ ...docForm, title: e.target.value })} className="px-3.5 py-2.5 rounded-xl border border-slate-200" />
                <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={(e) => setDocFile(e.target.files?.[0] || null)} className="px-3 py-2 rounded-xl border border-slate-200" />
              </div>
              <button type="submit" className="px-5 py-2.5 rounded-xl bg-[#C92A2A] text-white font-bold">Upload Document</button>
            </form>

            <div className="bg-white rounded-3xl p-6 border border-slate-200 space-y-3">
              <h3 className="font-heading font-bold text-base text-[#14213D]">Submitted Documents ({workspace.documents?.length || 0})</h3>
              {(workspace.documents || []).map((d) => (
                <div key={d.id} className="p-3.5 rounded-2xl border border-slate-200 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-bold text-[#14213D]">{d.title} <span className="text-slate-400 font-normal">({d.docType})</span></p>
                    <p className="text-[11px] text-slate-500">Status: <strong className="uppercase">{d.status}</strong> {d.reviewNotes ? `• ${d.reviewNotes}` : ''}</p>
                  </div>
                  <button type="button" onClick={() => handlePreviewDoc(d.viewPath)} className="px-3 py-1.5 rounded-lg bg-[#14213D] text-white font-bold">
                    View Securely
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'account' && <ProfileManager />}
      </div>
    </div>
  );
}
