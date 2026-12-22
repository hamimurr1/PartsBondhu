import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Camera, ShieldCheck, KeyRound, Save, User, CheckCircle, AlertCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { marketplaceApi } from '../../services/marketplaceApi';

const ALLOWED_MIMES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

export default function ProfileManager() {
  const { user, authSource, updateUserState, refreshUser, showToast } = useAuth();
  const isApi = authSource === 'api';
  const fileRef = useRef(null);

  const [profileData, setProfileData] = useState(null);
  const [form, setForm] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    location: user?.location || '',
    bio: '',
    preferredLanguage: user?.preferredLanguage || 'bn',
    defaultVehicleBrand: '',
    defaultVehicleModel: '',
  });
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const [pwForm, setPwForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [changingPw, setChangingPw] = useState(false);

  const loadProfile = useCallback(async () => {
    if (!isApi) return;
    try {
      const res = await marketplaceApi.getProfile();
      if (res?.data) {
        setProfileData(res.data);
        setForm({
          name: res.data.user.name || '',
          phone: res.data.user.phone || '',
          location: res.data.user.location || '',
          bio: res.data.profile?.bio || '',
          preferredLanguage: res.data.profile?.preferredLanguage || 'bn',
          defaultVehicleBrand: res.data.profile?.defaultVehicleBrand || '',
          defaultVehicleModel: res.data.profile?.defaultVehicleModel || '',
        });
      }
    } catch {
      // graceful offline demo state
    }
  }, [isApi]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (isApi) {
        const res = await marketplaceApi.updateProfile(form);
        if (res?.data?.user) {
          updateUserState(res.data.user);
          setProfileData(res.data);
        }
        showToast('Profile details saved cleanly.');
      } else {
        updateUserState({ name: form.name, phone: form.phone, location: form.location });
        showToast('Profile saved in offline demo state.');
      }
    } catch (err) {
      showToast(err.message || 'Unable to update profile.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!ALLOWED_MIMES.includes((file.type || '').toLowerCase())) {
      showToast('Profile picture must be JPG, JPEG, PNG, or WebP.', 'error');
      e.target.value = '';
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      showToast('Profile picture must be 2MB or smaller.', 'error');
      e.target.value = '';
      return;
    }

    if (!isApi) {
      updateUserState({ avatar: URL.createObjectURL(file) });
      showToast('Avatar preview updated (demo mode).');
      return;
    }

    setUploadingAvatar(true);
    try {
      const fd = new FormData();
      fd.append('avatar', file);
      const res = await marketplaceApi.uploadProfileAvatar(fd);
      if (res?.data?.user) {
        updateUserState(res.data.user);
        setProfileData(res.data);
        await refreshUser();
        showToast('Profile picture replaced cleanly.');
      }
    } catch (err) {
      showToast(err.message || 'Failed to upload profile image.', 'error');
    } finally {
      setUploadingAvatar(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      showToast('New password and confirmation do not match.', 'error');
      return;
    }
    if (!isApi) {
      showToast('Sign in with an active database account to change password.', 'info');
      return;
    }
    setChangingPw(true);
    try {
      await marketplaceApi.changePassword(pwForm);
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      showToast('Password updated cleanly!');
      loadProfile();
    } catch (err) {
      showToast(err.message || 'Could not update password.', 'error');
    } finally {
      setChangingPw(false);
    }
  };

  const u = profileData?.user || user;

  return (
    <div className="space-y-6">
      {/* Header Card with Avatar Upload */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-card flex flex-col sm:flex-row items-center gap-6">
        <div className="relative">
          <img
            src={u?.avatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80'}
            alt={u?.name}
            className="w-24 h-24 rounded-3xl object-cover ring-4 ring-slate-100"
          />
          <label className="absolute -bottom-2 -right-2 w-9 h-9 rounded-xl bg-brand-orange hover:bg-brand-orange-hover text-white flex items-center justify-center shadow-lg cursor-pointer">
            <Camera className="w-4 h-4" />
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/jpg,image/png,image/webp"
              onChange={handleAvatarChange}
              disabled={uploadingAvatar}
              className="hidden"
            />
          </label>
        </div>

        <div className="flex-1 text-center sm:text-left space-y-1">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
            <h2 className="font-heading font-black text-xl text-navy-950">{u?.name}</h2>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-navy-900 text-white">
              {u?.role?.replace('_', ' ')}
            </span>
            {u?.isVerified && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                <CheckCircle className="w-3 h-3" /> Verified
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500">{u?.email} • {u?.phone || 'No phone on file'}</p>
          <p className="text-[11px] text-slate-400">
            Member since {u?.createdAt ? new Date(u.createdAt).toLocaleDateString() : 'Active Account'} • Click camera icon to upload JPG/PNG/WebP (max 2MB)
          </p>
        </div>

        {profileData?.summaries && (
          <div className="flex gap-3 text-center">
            <div className="px-4 py-2 rounded-2xl bg-slate-50 border border-slate-200">
              <span className="block font-heading font-black text-lg text-navy-950">{profileData.summaries.ordersCount}</span>
              <span className="text-[10px] uppercase font-bold text-slate-400">Orders</span>
            </div>
            <div className="px-4 py-2 rounded-2xl bg-slate-50 border border-slate-200">
              <span className="block font-heading font-black text-lg text-brand-orange">{profileData.summaries.wishlistCount}</span>
              <span className="text-[10px] uppercase font-bold text-slate-400">Wishlist</span>
            </div>
          </div>
        )}
      </div>

      {/* Role-Specific Verification Summary */}
      {profileData?.merchant && (
        <div className="p-5 rounded-3xl bg-navy-950 text-white border border-navy-800 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div>
            <span className="text-[10px] font-bold uppercase text-brand-orange block">Linked Merchant Shop</span>
            <h3 className="font-heading font-bold text-base">{profileData.merchant.shopName}</h3>
            <p className="text-slate-300 mt-0.5">{profileData.merchant.address} • License: {profileData.merchant.tradeLicense || 'On file'}</p>
          </div>
          <span className={`px-3 py-1 rounded-full font-bold uppercase text-[11px] ${
            profileData.merchant.approvalStatus === 'approved' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'
          }`}>
            Verification: {profileData.merchant.approvalStatus}
          </span>
        </div>
      )}

      {profileData?.individualSeller && (
        <div className="p-5 rounded-3xl bg-navy-900 text-white border border-navy-800 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div>
            <span className="text-[10px] font-bold uppercase text-amber-400 block">Individual Seller Identity</span>
            <h3 className="font-heading font-bold text-base">{profileData.individualSeller.displayName}</h3>
            <p className="text-slate-300 mt-0.5">{profileData.individualSeller.area}, {profileData.individualSeller.city}</p>
          </div>
          <span className={`px-3 py-1 rounded-full font-bold uppercase text-[11px] ${
            profileData.individualSeller.approvalStatus === 'approved' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'
          }`}>
            Status: {profileData.individualSeller.approvalStatus}
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Edit Profile Details */}
        <form onSubmit={handleSaveProfile} className="lg:col-span-7 bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-card space-y-4 text-xs">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <User className="w-4 h-4 text-brand-orange" />
            <h3 className="font-heading font-black text-base text-navy-950">Personal & Vehicle Information</h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-bold text-slate-600 mb-1">Full Name *</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-600 mb-1">Phone Number</label>
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 font-mono"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-600 mb-1">City / Location</label>
              <input
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-600 mb-1">Preferred Assistant Language</label>
              <select
                value={form.preferredLanguage}
                onChange={(e) => setForm({ ...form, preferredLanguage: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200"
              >
                <option value="bn">Bangla (বাংলা)</option>
                <option value="en">English</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-600 mb-1">Primary Vehicle Brand</label>
              <input
                placeholder="e.g. Yamaha, Toyota"
                value={form.defaultVehicleBrand}
                onChange={(e) => setForm({ ...form, defaultVehicleBrand: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-600 mb-1">Primary Vehicle Model</label>
              <input
                placeholder="e.g. FZ-S V2, Axio 2015"
                value={form.defaultVehicleModel}
                onChange={(e) => setForm({ ...form, defaultVehicleModel: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-600 mb-1">Garage / Bio Note</label>
            <textarea
              rows={2}
              value={form.bio}
              onChange={(e) => setForm({ ...form, bio: e.target.value })}
              placeholder="Workshop specialization or delivery instructions..."
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-navy-900 hover:bg-navy-800 text-white font-bold disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save Profile Changes'}</span>
          </button>
        </form>

        {/* Security & Password Change */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-card space-y-3 text-xs">
            <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <h3 className="font-heading font-black text-base text-navy-950">Account Security</h3>
            </div>
            <div className="space-y-1.5 text-slate-600">
              <p><strong>Account ID:</strong> <span className="font-mono">{u?.id}</span></p>
              <p><strong>Status:</strong> <span className="text-emerald-700 font-bold">Active</span></p>
              <p><strong>Last Sign-In:</strong> {u?.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString() : 'Current session'}</p>
              <p><strong>Password Updated:</strong> {u?.passwordChangedAt ? new Date(u.passwordChangedAt).toLocaleDateString() : 'Initial setup'}</p>
            </div>
          </div>

          <form onSubmit={handlePasswordSubmit} className="bg-white rounded-3xl p-6 border border-slate-200 shadow-card space-y-3 text-xs">
            <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
              <KeyRound className="w-4 h-4 text-brand-orange" />
              <h3 className="font-heading font-black text-base text-navy-950">Change Password</h3>
            </div>
            <input
              required
              type="password"
              placeholder="Current Password *"
              value={pwForm.currentPassword}
              onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200"
            />
            <input
              required
              type="password"
              placeholder="New Password (min 6 chars) *"
              value={pwForm.newPassword}
              onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200"
            />
            <input
              required
              type="password"
              placeholder="Confirm New Password *"
              value={pwForm.confirmPassword}
              onChange={(e) => setPwForm({ ...pwForm, confirmPassword: e.target.value })}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200"
            />
            <button
              type="submit"
              disabled={changingPw}
              className="w-full py-2.5 rounded-xl bg-brand-orange hover:bg-brand-orange-hover text-white font-bold disabled:opacity-50"
            >
              {changingPw ? 'Updating Password...' : 'Update Password'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
