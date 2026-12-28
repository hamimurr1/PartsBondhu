import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Wrench, ShieldCheck, Calendar, FileText, Upload, Plus, Trash2, Check, X,
  Clock, RefreshCw, Eye, Building2, Navigation,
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
  { id: 'profile', label: 'Mechanic Profile' },
  { id: 'skills', label: 'Skills & Availability' },
  { id: 'invitations', label: 'Garage Invitations' },
  { id: 'bookings', label: 'Assigned Bookings' },
  { id: 'repairs', label: 'Repair Job Cards' },
  { id: 'verification', label: 'Verification Docs' },
  { id: 'account', label: 'Account & Security' },
];

const DEFAULT_DAYS = [
  { dayOfWeek: 0, dayName: 'Sunday', startTime: '09:00', endTime: '20:00', isAvailable: true },
  { dayOfWeek: 1, dayName: 'Monday', startTime: '09:00', endTime: '20:00', isAvailable: true },
  { dayOfWeek: 2, dayName: 'Tuesday', startTime: '09:00', endTime: '20:00', isAvailable: true },
  { dayOfWeek: 3, dayName: 'Wednesday', startTime: '09:00', endTime: '20:00', isAvailable: true },
  { dayOfWeek: 4, dayName: 'Thursday', startTime: '09:00', endTime: '20:00', isAvailable: true },
  { dayOfWeek: 5, dayName: 'Friday', startTime: '15:00', endTime: '20:00', isAvailable: false },
  { dayOfWeek: 6, dayName: 'Saturday', startTime: '09:00', endTime: '20:00', isAvailable: true },
];

export default function MechanicDashboardPage() {
  const { user, isLoggedIn, authSource, showToast } = useAuth();
  const { formatPrice } = useMarketplace();
  const navigate = useNavigate();
  const isApiMechanic = Boolean(isLoggedIn && authSource === 'api' && user?.role === 'mechanic');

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
  const [ws, setWs] = useState({ mechanic: null, skills: [], availability: [], invitations: [], documents: [] });
  const [bookings, setBookings] = useState([]);
  const [jobCardsByBooking, setJobCardsByBooking] = useState({});
  const [meta, setMeta] = useState({ serviceCategories: [] });
  const [loading, setLoading] = useState(false);

  const [profileForm, setProfileForm] = useState({
    fullName: user?.name || '',
    headline: '',
    bio: '',
    experienceYears: '3',
    phone: user?.phone || '',
    city: 'Dhaka',
    area: '',
    latitude: '',
    longitude: '',
    supportedCategoriesText: 'motorcycles',
    supportedBrandsText: 'Yamaha, Honda, Bajaj',
    qualificationsText: '',
    isIndependent: true,
    isAvailable: true,
  });

  const [skillForm, setSkillForm] = useState({
    skillName: '',
    categoryId: 'svc-engine-diag',
    proficiencyLevel: 'senior',
    yearsExperience: '3',
    pricingType: 'fixed',
    baseFee: '',
  });
  const [schedule, setSchedule] = useState(DEFAULT_DAYS);
  const [docForm, setDocForm] = useState({ docType: 'technical_certificate', title: '' });
  const [docFile, setDocFile] = useState(null);
  const [rescheduleTarget, setRescheduleTarget] = useState({ bookingId: '', proposedDate: '', proposedTimeSlot: '03:00 PM', note: '' });
  const [bookingSubmitting, setBookingSubmitting] = useState(false);

  const loadWorkspace = useCallback(async () => {
    if (!isApiMechanic) return;
    setLoading(true);
    try {
      const [wsRes, bkRes, metaRes, jcRes] = await Promise.allSettled([
        marketplaceApi.getMechanicWorkspace(),
        marketplaceApi.getMechanicBookings(),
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
        const d = wsRes.value.data;
        setWs(d);
        if (d.mechanic) {
          setProfileForm({
            fullName: d.mechanic.fullName || '',
            headline: d.mechanic.headline || '',
            bio: d.mechanic.bio || '',
            experienceYears: String(d.mechanic.experienceYears ?? 0),
            phone: d.mechanic.phone || '',
            city: d.mechanic.city || 'Dhaka',
            area: d.mechanic.area || '',
            latitude: d.mechanic.latitude ?? '',
            longitude: d.mechanic.longitude ?? '',
            supportedCategoriesText: (d.mechanic.supportedCategories || []).join(', '),
            supportedBrandsText: (d.mechanic.supportedBrands || []).join(', '),
            qualificationsText: (d.mechanic.qualifications || []).join(', '),
            isIndependent: Boolean(d.mechanic.isIndependent),
            isAvailable: Boolean(d.mechanic.isAvailable),
          });
        }
        if (d.availability?.length > 0) {
          setSchedule(
            DEFAULT_DAYS.map((def) => {
              const found = d.availability.find((a) => a.dayOfWeek === def.dayOfWeek);
              return found || def;
            })
          );
        }
      }
    } finally {
      setLoading(false);
    }
  }, [isApiMechanic]);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  const handleSaveProfile = async (e, submitForReview = false) => {
    if (e) e.preventDefault();
    const phoneCheck = validateBangladeshiPhone(profileForm.phone);
    if (!phoneCheck.valid) {
      showToast(phoneCheck.errorEn, 'error');
      return;
    }
    try {
      const res = await marketplaceApi.saveMechanicProfile({
        fullName: profileForm.fullName,
        headline: profileForm.headline,
        bio: profileForm.bio,
        experienceYears: Number(profileForm.experienceYears) || 0,
        phone: profileForm.phone,
        city: profileForm.city,
        area: profileForm.area,
        latitude: profileForm.latitude,
        longitude: profileForm.longitude,
        supportedCategories: profileForm.supportedCategoriesText,
        supportedBrands: profileForm.supportedBrandsText,
        qualifications: profileForm.qualificationsText,
        isIndependent: profileForm.isIndependent,
        isAvailable: profileForm.isAvailable,
        submitForReview,
      });
      if (res?.data) setWs(res.data);
      showToast(submitForReview ? 'Profile submitted for Admin verification!' : 'Mechanic profile saved.');
    } catch (err) {
      showToast(err.message || 'Unable to save profile.', 'error');
    }
  };

  const handlePhotoUpload = async (file) => {
    if (!file) return;
    const fd = new FormData();
    fd.append('photo', file);
    try {
      const res = await marketplaceApi.uploadMechanicPhoto(fd);
      if (res?.data) setWs(res.data);
      showToast('Profile photo updated!');
    } catch (err) {
      showToast(err.message || 'Photo upload failed.', 'error');
    }
  };

  const handleAddSkill = async (e) => {
    e.preventDefault();
    try {
      const res = await marketplaceApi.createMechanicSkill({
        ...skillForm,
        yearsExperience: Number(skillForm.yearsExperience),
        baseFee: skillForm.pricingType === 'quotation' ? null : Number(skillForm.baseFee),
      });
      if (res?.data) setWs(res.data);
      setSkillForm({ ...skillForm, skillName: '', baseFee: '' });
      showToast('Skill saved!');
    } catch (err) {
      showToast(err.message || 'Failed to add skill.', 'error');
    }
  };

  const handleDeleteSkill = async (id) => {
    try {
      const res = await marketplaceApi.deleteMechanicSkill(id);
      if (res?.data) setWs(res.data);
      showToast('Skill removed.');
    } catch (err) {
      showToast(err.message || 'Failed to delete skill.', 'error');
    }
  };

  const handleSaveSchedule = async () => {
    try {
      const res = await marketplaceApi.updateMechanicAvailability(schedule);
      if (res?.data) setWs(res.data);
      showToast('Weekly availability saved!');
    } catch (err) {
      showToast(err.message || 'Unable to save schedule.', 'error');
    }
  };

  const handleInvitationResponse = async (membershipId, decision) => {
    try {
      const res = await marketplaceApi.respondMechanicInvitation(membershipId, decision);
      if (res?.data) setWs(res.data);
      showToast(`Invitation ${decision === 'accept' ? 'accepted' : 'declined'}!`);
    } catch (err) {
      showToast(err.message || 'Response failed.', 'error');
    }
  };

  const handleUploadDoc = async (e) => {
    e.preventDefault();
    if (!docFile) return showToast('Please choose a document file.', 'error');
    const fd = new FormData();
    fd.append('docType', docForm.docType);
    fd.append('title', docForm.title || docForm.docType);
    fd.append('document', docFile);
    try {
      const res = await marketplaceApi.uploadMechanicVerificationDoc(fd);
      if (res?.data) setWs(res.data);
      setDocForm({ docType: 'technical_certificate', title: '' });
      setDocFile(null);
      showToast('Verification document submitted!');
    } catch (err) {
      showToast(err.message || 'Document upload failed.', 'error');
    }
  };

  const handleBookingAction = async (bookingId, payload) => {
    setBookingSubmitting(true);
    try {
      await marketplaceApi.transitionServiceBooking(bookingId, payload);
      showToast('Booking status updated!');
      setRescheduleTarget({ bookingId: '', proposedDate: '', proposedTimeSlot: '03:00 PM', note: '' });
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

  const openMechanicRescheduleForm = (bk) => {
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

  if (!isLoggedIn || authSource !== 'api' || user?.role !== 'mechanic') {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <Wrench className="w-12 h-12 text-[#C92A2A] mx-auto" />
        <h2 className="font-heading font-bold text-2xl text-[#14213D]">Mechanic Technician Workspace</h2>
        <p className="text-xs text-slate-500">
          Sign in with a <strong>mechanic</strong> account (demo: <code>karim.mechanic@partsbondhu.com</code> / <code>password123</code>) to manage skills, availability, garage invitations, and bookings.
        </p>
        <div className="flex justify-center gap-3">
          <Link to="/login?redirect=/mechanic-dashboard" className="px-5 py-2.5 rounded-xl bg-[#14213D] text-white text-xs font-bold">Sign In</Link>
          <Link to="/register?role=mechanic" className="px-5 py-2.5 rounded-xl bg-[#C92A2A] text-white text-xs font-bold">Register as Mechanic</Link>
        </div>
      </div>
    );
  }

  const mech = ws.mechanic;
  const pendingInvites = (ws.invitations || []).filter((i) => i.status === 'invited');
  const pendingScheduleChanges = bookings.filter((b) => b.status === 'reschedule_requested').length;
  const confirmedScheduleUpdates = bookings.filter(
    (b) => b.rescheduleInfo?.state === 'accepted' && ['confirmed', 'in_progress', 'completed'].includes(b.status)
  ).length;

  return (
    <div className="bg-[#F3F5F8] min-h-screen py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="bg-[#14213D] text-white rounded-3xl p-6 sm:p-8 border border-[#AEBBCB]/25 shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <img
              src={mech?.profilePhotoUrl || user.avatar}
              alt={user.name}
              className="w-14 h-14 rounded-2xl object-cover border-2 border-[#C5A46D]"
            />
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="font-heading font-bold text-xl sm:text-2xl !text-white">{mech?.fullName || user.name}</h1>
                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                  mech?.verificationStatus === 'approved'
                    ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40'
                    : ['rejected', 'suspended'].includes(mech?.verificationStatus)
                      ? 'bg-rose-500/20 text-rose-200 border-rose-400/40'
                      : 'bg-amber-500/20 text-amber-200 border-amber-400/40'
                }`}>
                  {mech?.verificationStatus === 'pending' ? 'Pending Verification' : (mech?.verificationStatus || 'draft')}
                </span>
              </div>
              <p className="text-xs text-[#AEBBCB] mt-0.5">
                {mech?.headline || 'Automotive Technician'} • {mech ? `${mech.area}, ${mech.city}` : user.location}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {mech?.isVerified && (
              <Link to={`/mechanics/${mech.id}`} className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex items-center gap-1.5">
                <Eye className="w-3.5 h-3.5" /> Public Profile
              </Link>
            )}
            <button type="button" onClick={loadWorkspace} className="px-4 py-2 rounded-xl bg-[#252D3A] text-white text-xs font-bold flex items-center gap-1.5">
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
            </button>
          </div>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1 text-xs font-bold">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-4 py-2.5 rounded-xl whitespace-nowrap transition-all ${
                tab === t.id ? 'bg-[#14213D] text-white shadow-sm' : 'bg-white text-slate-600 border border-slate-200'
              }`}
            >
              {t.label}
              {t.id === 'invitations' && pendingInvites.length > 0 ? ` (${pendingInvites.length})` : ''}
              {t.id === 'bookings' && bookings.length > 0 ? ` (${bookings.length})` : ''}
              {t.id === 'bookings' && pendingScheduleChanges > 0 && (
                <span className="ml-1.5 px-1.5 py-0.5 rounded-full bg-amber-500 text-white text-[10px]">
                  {pendingScheduleChanges} pending
                </span>
              )}
            </button>
          ))}
        </div>

        {tab === 'overview' && (
          <div className="space-y-6">
            {mech?.verificationStatus !== 'approved' && (
              <div className={`border rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${
                ['rejected', 'suspended'].includes(mech?.verificationStatus)
                  ? 'bg-rose-50 border-rose-200 text-rose-900'
                  : 'bg-amber-50 border-amber-200 text-amber-900'
              }`}>
                <div className="space-y-1">
                  <p>
                    <strong>Verification Status:</strong>{' '}
                    {mech?.verificationStatus === 'pending'
                      ? 'Pending Verification — awaiting admin review before appearing in public discovery.'
                      : mech?.verificationStatus === 'rejected'
                        ? 'Rejected — please review the note below, update your profile, and resubmit.'
                        : mech?.verificationStatus === 'suspended'
                          ? 'Suspended — your profile is currently hidden from public discovery.'
                          : `${mech?.verificationStatus || 'draft'}. Complete your profile and upload a technical certificate / NID to appear as a verified mechanic.`}
                  </p>
                  {mech?.verificationNotes && (
                    <p><strong>Admin note:</strong> {mech.verificationNotes}</p>
                  )}
                </div>
                <div className="flex gap-2 shrink-0">
                  <button type="button" onClick={() => setTab('profile')} className="px-3.5 py-2 rounded-xl bg-[#14213D] text-white font-bold">
                    Edit Profile
                  </button>
                  {(!mech || ['draft', 'rejected'].includes(mech.verificationStatus)) && (
                    <button type="button" onClick={() => handleSaveProfile(null, true)} className="px-4 py-2 rounded-xl bg-[#C92A2A] text-white font-bold">
                      Submit for Verification
                    </button>
                  )}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white p-5 rounded-3xl border border-slate-200">
                <span className="text-[11px] font-bold uppercase text-slate-400">Skills Listed</span>
                <div className="font-heading font-bold text-2xl text-[#14213D] mt-1">{ws.skills?.length || 0}</div>
              </div>
              <div className="bg-white p-5 rounded-3xl border border-slate-200">
                <span className="text-[11px] font-bold uppercase text-slate-400">Pending Invites</span>
                <div className="font-heading font-bold text-2xl text-[#C92A2A] mt-1">{pendingInvites.length}</div>
              </div>
              <div className="bg-white p-5 rounded-3xl border border-slate-200">
                <span className="text-[11px] font-bold uppercase text-slate-400">Assigned Bookings</span>
                <div className="font-heading font-bold text-2xl text-[#14213D] mt-1">{bookings.length}</div>
                {(pendingScheduleChanges > 0 || confirmedScheduleUpdates > 0) && (
                  <p className="text-[11px] text-amber-700 font-semibold mt-1">
                    {pendingScheduleChanges} pending change • {confirmedScheduleUpdates} confirmed update
                  </p>
                )}
              </div>
              <div className="bg-white p-5 rounded-3xl border border-slate-200">
                <span className="text-[11px] font-bold uppercase text-slate-400">Availability</span>
                <div className="font-heading font-bold text-2xl text-emerald-700 mt-1">{mech?.isAvailable ? 'Available' : 'Paused'}</div>
              </div>
            </div>
          </div>
        )}

        {tab === 'profile' && (
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 space-y-5 text-xs">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <h2 className="font-heading font-bold text-lg text-[#14213D]">Professional Mechanic Profile</h2>
              <label className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 font-bold text-[#14213D] cursor-pointer flex items-center gap-1.5">
                <Upload className="w-3.5 h-3.5" /> Update Profile Photo
                <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => handlePhotoUpload(e.target.files?.[0])} className="hidden" />
              </label>
            </div>

            <form onSubmit={(e) => handleSaveProfile(e, false)} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <input required placeholder="Full Name *" value={profileForm.fullName} onChange={(e) => setProfileForm({ ...profileForm, fullName: e.target.value })} className="px-3.5 py-2.5 rounded-xl border border-slate-200" />
                <input placeholder="Headline (e.g. Master EFI Technician)" value={profileForm.headline} onChange={(e) => setProfileForm({ ...profileForm, headline: e.target.value })} className="px-3.5 py-2.5 rounded-xl border border-slate-200" />
                <input type="number" min="0" placeholder="Years Experience" value={profileForm.experienceYears} onChange={(e) => setProfileForm({ ...profileForm, experienceYears: e.target.value })} className="px-3.5 py-2.5 rounded-xl border border-slate-200" />
                <input required placeholder="Phone *" value={profileForm.phone} onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })} className="px-3.5 py-2.5 rounded-xl border border-slate-200" />
                <input required placeholder="City *" value={profileForm.city} onChange={(e) => setProfileForm({ ...profileForm, city: e.target.value })} className="px-3.5 py-2.5 rounded-xl border border-slate-200" />
                <input required placeholder="Service Area *" value={profileForm.area} onChange={(e) => setProfileForm({ ...profileForm, area: e.target.value })} className="px-3.5 py-2.5 rounded-xl border border-slate-200" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input placeholder="Latitude" value={profileForm.latitude} onChange={(e) => setProfileForm({ ...profileForm, latitude: e.target.value })} className="px-3.5 py-2.5 rounded-xl border border-slate-200" />
                <input placeholder="Longitude" value={profileForm.longitude} onChange={(e) => setProfileForm({ ...profileForm, longitude: e.target.value })} className="px-3.5 py-2.5 rounded-xl border border-slate-200" />
                <button type="button" onClick={() => navigator.geolocation?.getCurrentPosition((p) => setProfileForm((f) => ({ ...f, latitude: p.coords.latitude.toFixed(6), longitude: p.coords.longitude.toFixed(6) })))} className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 font-bold text-[#14213D] flex items-center justify-center gap-1.5">
                  <Navigation className="w-3.5 h-3.5 text-[#C92A2A]" /> Detect GPS
                </button>
              </div>

              <textarea rows={3} placeholder="Experience summary & diagnostics background..." value={profileForm.bio} onChange={(e) => setProfileForm({ ...profileForm, bio: e.target.value })} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200" />

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input placeholder="Vehicle Categories (motorcycles, cars)" value={profileForm.supportedCategoriesText} onChange={(e) => setProfileForm({ ...profileForm, supportedCategoriesText: e.target.value })} className="px-3.5 py-2.5 rounded-xl border border-slate-200" />
                <input placeholder="Supported Brands (Yamaha, Toyota)" value={profileForm.supportedBrandsText} onChange={(e) => setProfileForm({ ...profileForm, supportedBrandsText: e.target.value })} className="px-3.5 py-2.5 rounded-xl border border-slate-200" />
                <input placeholder="Certificates / Qualifications (comma-sep)" value={profileForm.qualificationsText} onChange={(e) => setProfileForm({ ...profileForm, qualificationsText: e.target.value })} className="px-3.5 py-2.5 rounded-xl border border-slate-200" />
              </div>

              <div className="flex flex-wrap gap-6">
                <label className="flex items-center gap-2 font-bold text-[#14213D] cursor-pointer">
                  <input type="checkbox" checked={profileForm.isIndependent} onChange={(e) => setProfileForm({ ...profileForm, isIndependent: e.target.checked })} />
                  <span>Available for Independent Direct Bookings</span>
                </label>
                <label className="flex items-center gap-2 font-bold text-[#14213D] cursor-pointer">
                  <input type="checkbox" checked={profileForm.isAvailable} onChange={(e) => setProfileForm({ ...profileForm, isAvailable: e.target.checked })} />
                  <span>Currently Accepting Jobs</span>
                </label>
              </div>

              <div className="flex gap-3">
                <button type="submit" className="px-5 py-2.5 rounded-xl bg-[#14213D] text-white font-bold">Save Profile</button>
                <button type="button" onClick={() => handleSaveProfile(null, true)} className="px-5 py-2.5 rounded-xl bg-[#C92A2A] text-white font-bold">Save &amp; Submit for Verification</button>
              </div>
            </form>
          </div>
        )}

        {tab === 'skills' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
            <div className="bg-white rounded-3xl p-6 border border-slate-200 space-y-4">
              <h2 className="font-heading font-bold text-lg text-[#14213D]">Skills &amp; Service Fees</h2>
              <form onSubmit={handleAddSkill} className="space-y-3">
                <input required placeholder="Skill / Service Name *" value={skillForm.skillName} onChange={(e) => setSkillForm({ ...skillForm, skillName: e.target.value })} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200" />
                <div className="grid grid-cols-2 gap-2">
                  <select value={skillForm.categoryId} onChange={(e) => setSkillForm({ ...skillForm, categoryId: e.target.value })} className="px-3 py-2.5 rounded-xl border border-slate-200 bg-white">
                    {(meta.serviceCategories || []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                  <select value={skillForm.proficiencyLevel} onChange={(e) => setSkillForm({ ...skillForm, proficiencyLevel: e.target.value })} className="px-3 py-2.5 rounded-xl border border-slate-200 bg-white">
                    <option value="intermediate">Intermediate</option>
                    <option value="senior">Senior</option>
                    <option value="master">Master</option>
                  </select>
                  <select value={skillForm.pricingType} onChange={(e) => setSkillForm({ ...skillForm, pricingType: e.target.value })} className="px-3 py-2.5 rounded-xl border border-slate-200 bg-white">
                    <option value="fixed">Fixed Fee</option>
                    <option value="hourly">Hourly</option>
                    <option value="quotation">Quotation</option>
                  </select>
                  {skillForm.pricingType !== 'quotation' && (
                    <input required type="number" min="50" placeholder="Fee (BDT)" value={skillForm.baseFee} onChange={(e) => setSkillForm({ ...skillForm, baseFee: e.target.value })} className="px-3 py-2.5 rounded-xl border border-slate-200" />
                  )}
                </div>
                <button type="submit" className="px-4 py-2 rounded-xl bg-[#C92A2A] text-white font-bold flex items-center gap-1.5">
                  <Plus className="w-3.5 h-3.5" /> Add Skill
                </button>
              </form>

              <div className="space-y-2 pt-2 border-t border-slate-100">
                {(ws.skills || []).map((sk) => (
                  <div key={sk.id} className="p-3 rounded-xl border border-slate-200 flex items-center justify-between">
                    <div>
                      <p className="font-bold text-[#14213D]">{sk.skillName}</p>
                      <p className="text-[11px] text-slate-500 capitalize">{sk.proficiencyLevel} • {sk.pricingType === 'quotation' ? 'Quotation' : formatPrice(sk.baseFee)}</p>
                    </div>
                    <button type="button" onClick={() => handleDeleteSkill(sk.id)} className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-3xl p-6 border border-slate-200 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-heading font-bold text-lg text-[#14213D]">Weekly Availability</h2>
                <button type="button" onClick={handleSaveSchedule} className="px-4 py-2 rounded-xl bg-[#14213D] text-white font-bold">
                  Save Schedule
                </button>
              </div>
              <div className="space-y-2">
                {schedule.map((slot, idx) => (
                  <div key={slot.dayOfWeek} className="p-3 rounded-xl border border-slate-200 flex items-center justify-between gap-2">
                    <label className="flex items-center gap-2 font-bold text-[#14213D] w-28 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={slot.isAvailable}
                        onChange={(e) => setSchedule((s) => s.map((item, i) => (i === idx ? { ...item, isAvailable: e.target.checked } : item)))}
                      />
                      <span>{slot.dayName}</span>
                    </label>
                    <input
                      type="time"
                      value={slot.startTime}
                      disabled={!slot.isAvailable}
                      onChange={(e) => setSchedule((s) => s.map((item, i) => (i === idx ? { ...item, startTime: e.target.value } : item)))}
                      className="px-2 py-1 rounded border border-slate-200"
                    />
                    <span className="text-slate-400">to</span>
                    <input
                      type="time"
                      value={slot.endTime}
                      disabled={!slot.isAvailable}
                      onChange={(e) => setSchedule((s) => s.map((item, i) => (i === idx ? { ...item, endTime: e.target.value } : item)))}
                      className="px-2 py-1 rounded border border-slate-200"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'invitations' && (
          <div className="bg-white rounded-3xl p-6 border border-slate-200 space-y-4">
            <h2 className="font-heading font-bold text-lg text-[#14213D] flex items-center gap-2">
              <Building2 className="w-5 h-5 text-[#C92A2A]" /> Garage Team Invitations &amp; Memberships ({ws.invitations?.length || 0})
            </h2>
            {(ws.invitations || []).length === 0 ? (
              <p className="text-xs text-slate-500">No garage invitations received yet.</p>
            ) : (
              ws.invitations.map((inv) => (
                <div key={inv.id} className="p-4 rounded-2xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-[#14213D]">{inv.garageName}</span>
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 text-[#14213D] font-bold uppercase text-[10px]">{inv.status}</span>
                    </div>
                    <p className="text-slate-500 mt-0.5">Role: {inv.roleTitle} • {inv.garageArea}, {inv.garageCity}</p>
                    {inv.invitationNote && <p className="text-slate-600 mt-1 italic">"{inv.invitationNote}"</p>}
                  </div>
                  {inv.status === 'invited' && (
                    <div className="flex gap-2">
                      <button type="button" onClick={() => handleInvitationResponse(inv.id, 'accept')} className="px-3.5 py-2 rounded-xl bg-emerald-600 text-white font-bold flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" /> Accept
                      </button>
                      <button type="button" onClick={() => handleInvitationResponse(inv.id, 'reject')} className="px-3.5 py-2 rounded-xl bg-rose-600 text-white font-bold flex items-center gap-1">
                        <X className="w-3.5 h-3.5" /> Decline
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'bookings' && (
          <div className="bg-white rounded-3xl p-6 border border-slate-200 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-heading font-bold text-lg text-[#14213D] flex items-center gap-2">
                <Calendar className="w-5 h-5 text-[#C92A2A]" /> Assigned &amp; Direct Bookings ({bookings.length})
              </h2>
              <div className="flex flex-wrap gap-2 text-[11px] font-bold">
                <span className="px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                  Pending Schedule Changes: {pendingScheduleChanges}
                </span>
                <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                  Confirmed Schedule Updates: {confirmedScheduleUpdates}
                </span>
              </div>
            </div>

            {rescheduleTarget.bookingId && (() => {
              const targetBooking = bookings.find((b) => b.id === rescheduleTarget.bookingId);
              if (!targetBooking) return null;
              return (
                <RescheduleRequestForm
                  title="Propose Alternative Appointment Slot"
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

            {bookings.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-8">No bookings assigned yet.</p>
            ) : (
              bookings.map((bk) => (
                <div key={bk.id} className="p-4 rounded-2xl border border-slate-200 space-y-3 text-xs">
                  <div className="flex flex-wrap justify-between gap-2">
                    <div>
                      <span className="font-mono font-bold text-[#14213D]">#{bk.bookingCode}</span>
                      <span className="ml-2 px-2 py-0.5 rounded-full bg-slate-100 text-[#14213D] font-bold uppercase text-[10px]">
                        {bk.status.replace(/_/g, ' ')}
                      </span>
                      {bk.status === 'reschedule_requested' && (
                        <span className="ml-2 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300 font-bold uppercase text-[10px]">
                          Pending Schedule Change
                        </span>
                      )}
                      {bk.status !== 'reschedule_requested' && bk.rescheduleInfo?.state === 'accepted' && (
                        <span className="ml-2 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 font-bold uppercase text-[10px]">
                          Confirmed Schedule Update
                        </span>
                      )}
                      <h4 className="font-bold text-sm text-[#14213D] mt-1">{bk.serviceName}</h4>
                      <p className="text-slate-500">Customer: {bk.customerName} ({bk.customerPhone}) • {bk.vehicleBrand} {bk.vehicleModel}</p>
                      <p className="text-slate-600 mt-1">{bk.problemDescription}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-[#14213D]">
                        <Clock className="w-3.5 h-3.5 inline mr-1 text-[#C92A2A]" />
                        {formatShortDate(bk.scheduledDate || bk.preferredDate)} ({bk.scheduledTimeSlot || bk.preferredTimeSlot})
                      </p>
                      <span className="text-[11px] text-slate-400">
                        {bk.status === 'reschedule_requested' ? 'Active prior schedule' : 'Confirmed bay slot'}
                      </span>
                    </div>
                  </div>

                  <RescheduleStatusBanner booking={bk} viewerRole="mechanic" />

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                    {bk.status === 'pending' && (
                      <>
                        <button type="button" disabled={bookingSubmitting} onClick={() => handleBookingAction(bk.id, { status: 'accepted' })} className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold">Accept</button>
                        <button type="button" onClick={() => openMechanicRescheduleForm(bk)} className="px-3 py-1.5 rounded-lg bg-amber-500 text-white font-bold">Reschedule</button>
                        <button type="button" disabled={bookingSubmitting} onClick={() => handleBookingAction(bk.id, { status: 'rejected', reason: 'Schedule conflict' })} className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-bold">Reject</button>
                      </>
                    )}
                    {bk.status === 'reschedule_requested' && bk.providerType === 'mechanic' && bk.rescheduleInfo?.initiatorRole === 'customer' && (
                      <>
                        <button
                          type="button"
                          disabled={bookingSubmitting}
                          onClick={() => handleBookingAction(bk.id, { status: 'confirmed', note: 'Mechanic approved requested reschedule.' })}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold"
                        >
                          Accept Reschedule
                        </button>
                        <button
                          type="button"
                          disabled={bookingSubmitting}
                          onClick={() => handleBookingAction(bk.id, { status: 'rejected', keepOriginalSchedule: true, note: 'Requested slot unavailable; original slot kept.' })}
                          className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-bold"
                        >
                          Reject Reschedule
                        </button>
                      </>
                    )}
                    {bk.status === 'reschedule_requested' && bk.providerType === 'garage' && (
                      <span className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 font-semibold text-[11px]">
                        Awaiting Garage &amp; Customer Confirmation
                      </span>
                    )}
                    {bk.status === 'accepted' && (
                      <>
                        <button type="button" disabled={bookingSubmitting} onClick={() => handleBookingAction(bk.id, { status: 'confirmed' })} className="px-3 py-1.5 rounded-lg bg-[#14213D] text-white font-bold">Confirm Appointment</button>
                        <button type="button" onClick={() => openMechanicRescheduleForm(bk)} className="px-3 py-1.5 rounded-lg bg-amber-500 text-white font-bold">Reschedule</button>
                      </>
                    )}
                    {bk.status === 'confirmed' && (
                      <>
                        <button type="button" disabled={bookingSubmitting} onClick={() => handleBookingAction(bk.id, { status: 'in_progress' })} className="px-3 py-1.5 rounded-lg bg-sky-600 text-white font-bold">Start Repair</button>
                        <button type="button" onClick={() => openMechanicRescheduleForm(bk)} className="px-3 py-1.5 rounded-lg bg-amber-500 text-white font-bold">Reschedule</button>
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
          <RoleRepairWorkspace roleMode="mechanic" bookings={bookings} />
        )}

        {tab === 'verification' && (
          <div className="space-y-6">
            <form onSubmit={handleUploadDoc} className="bg-white rounded-3xl p-6 border border-slate-200 space-y-4 text-xs">
              <h2 className="font-heading font-bold text-lg text-[#14213D] flex items-center gap-2">
                <FileText className="w-5 h-5 text-[#C92A2A]" /> Private Credentials &amp; Certificates
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select value={docForm.docType} onChange={(e) => setDocForm({ ...docForm, docType: e.target.value })} className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white">
                  <option value="technical_certificate">Technical Certificate (BTEB/BITAC)</option>
                  <option value="nid">National ID (NID)</option>
                  <option value="workshop_letter">Workshop Experience Letter</option>
                </select>
                <input placeholder="Document Title" value={docForm.title} onChange={(e) => setDocForm({ ...docForm, title: e.target.value })} className="px-3.5 py-2.5 rounded-xl border border-slate-200" />
                <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={(e) => setDocFile(e.target.files?.[0] || null)} className="px-3 py-2 rounded-xl border border-slate-200" />
              </div>
              <button type="submit" className="px-5 py-2.5 rounded-xl bg-[#C92A2A] text-white font-bold">Upload Document</button>
            </form>

            <div className="bg-white rounded-3xl p-6 border border-slate-200 space-y-3">
              {(ws.documents || []).map((d) => (
                <div key={d.id} className="p-3.5 rounded-2xl border border-slate-200 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-bold text-[#14213D]">{d.title} ({d.docType})</p>
                    <p className="text-[11px] text-slate-500 uppercase">{d.status}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => fetchPrivateDocumentUrl(d.viewPath).then((u) => window.open(u, '_blank', 'noopener,noreferrer')).catch((e) => showToast(e.message, 'error'))}
                    className="px-3 py-1.5 rounded-lg bg-[#14213D] text-white font-bold"
                  >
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
