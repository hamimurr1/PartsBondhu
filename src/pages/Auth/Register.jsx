import React, { useState, useRef } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  User, Store, Wrench, Eye, EyeOff, ArrowRight, Camera, Trash2, RefreshCw, MapPin,
} from 'lucide-react';
import Logo from '../../components/common/Logo';
import { useAuth } from '../../context/AuthContext';
import { validateBangladeshiPhone } from '../../utils/phoneValidation';

const ALLOWED_AVATAR_MIMES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
const MAX_AVATAR_BYTES = 2 * 1024 * 1024;

export default function RegisterPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const roleParam = searchParams.get('role');
  const initialRole = ['customer', 'merchant', 'individual_seller', 'garage_owner', 'mechanic'].includes(roleParam)
    ? roleParam
    : 'customer';

  const { register, showToast } = useAuth();
  const [selectedRole, setSelectedRole] = useState(initialRole);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [phoneError, setPhoneError] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [shopName, setShopName] = useState('');
  const [location, setLocation] = useState('Dhaka');
  const [address, setAddress] = useState('');
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef(null);

  const handleAvatarSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_AVATAR_MIMES.includes((file.type || '').toLowerCase())) {
      showToast('Profile image must be JPG, JPEG, PNG, or WebP.', 'error');
      e.target.value = '';
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      showToast('Profile image size must be 2MB or smaller.', 'error');
      e.target.value = '';
      return;
    }

    if (avatarPreview) URL.revokeObjectURL(avatarPreview);
    setAvatarFile(file);
    setAvatarPreview(URL.createObjectURL(file));
  };

  const handleRemoveAvatar = () => {
    if (avatarPreview) URL.revokeObjectURL(avatarPreview);
    setAvatarFile(null);
    setAvatarPreview('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const phoneCheck = validateBangladeshiPhone(phone);
    if (!phoneCheck.valid) {
      setPhoneError(phoneCheck.error);
      showToast(phoneCheck.errorEn, 'error');
      return;
    }
    setPhoneError('');
    if (password.length < 6) {
      showToast('Password must be at least 6 characters long.', 'error');
      return;
    }
    if (password !== confirmPassword) {
      showToast('Password and confirm password do not match.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const newUser = await register({
        name,
        email,
        phone,
        password,
        confirmPassword,
        role: selectedRole,
        shopName: ['merchant', 'garage_owner'].includes(selectedRole) ? shopName : undefined,
        location,
        address,
        avatarFile,
      });

      const targetRole = newUser?.role || selectedRole;
      if (targetRole === 'merchant') navigate('/merchant-dashboard');
      else if (targetRole === 'individual_seller') navigate('/seller-dashboard');
      else if (targetRole === 'garage_owner') navigate('/garage-dashboard');
      else if (targetRole === 'mechanic') navigate('/mechanic-dashboard');
      else navigate('/customer-dashboard');
    } catch {
      // toast handles backend validation / duplicate email or phone error
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[85vh] flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-xl w-full space-y-7 bg-white p-6 sm:p-10 rounded-3xl border border-slate-200 shadow-card">
        {/* Header */}
        <div className="text-center space-y-2">
          <div className="flex justify-center mb-2">
            <Logo size="lg" light={false} />
          </div>
          <h1 className="font-heading font-black text-2xl sm:text-3xl text-navy-950">
            Create Your PartsBondhu Account
          </h1>
          <p className="text-xs text-slate-500">
            Join thousands of garages, vehicle owners and certified merchants across Bangladesh
          </p>
        </div>

        {/* Role Selection Cards */}
        <div className="space-y-2">
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
            Select Your Account Type
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => setSelectedRole('customer')}
              className={`p-3.5 rounded-2xl border text-left transition-all flex flex-col justify-between ${
                selectedRole === 'customer'
                  ? 'border-brand-orange bg-orange-50/50 ring-2 ring-brand-orange/30'
                  : 'border-slate-200 hover:border-slate-300 bg-white'
              }`}
            >
              <div className="w-8 h-8 rounded-lg bg-orange-100 text-brand-orange flex items-center justify-center mb-2">
                <User className="w-4 h-4" />
              </div>
              <div>
                <h4 className="font-bold text-xs text-navy-950">Buyer / Garage</h4>
                <p className="text-[11px] text-slate-500 mt-0.5">Order parts & track deliveries</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setSelectedRole('merchant')}
              className={`p-3.5 rounded-2xl border text-left transition-all flex flex-col justify-between ${
                selectedRole === 'merchant'
                  ? 'border-brand-cyan bg-cyan-50/50 ring-2 ring-brand-cyan/30'
                  : 'border-slate-200 hover:border-slate-300 bg-white'
              }`}
            >
              <div className="w-8 h-8 rounded-lg bg-cyan-100 text-brand-cyan flex items-center justify-center mb-2">
                <Store className="w-4 h-4" />
              </div>
              <div>
                <h4 className="font-bold text-xs text-navy-950">Shop Merchant</h4>
                <p className="text-[11px] text-slate-500 mt-0.5">Physical store & bulk listings</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setSelectedRole('individual_seller')}
              className={`p-3.5 rounded-2xl border text-left transition-all flex flex-col justify-between ${
                selectedRole === 'individual_seller'
                  ? 'border-amber-500 bg-amber-50/50 ring-2 ring-amber-500/30'
                  : 'border-slate-200 hover:border-slate-300 bg-white'
              }`}
            >
              <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-600 flex items-center justify-center mb-2">
                <Wrench className="w-4 h-4" />
              </div>
              <div>
                <h4 className="font-bold text-xs text-navy-950">Used Parts Seller</h4>
                <p className="text-[11px] text-slate-500 mt-0.5">Sell reconditioned spares</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setSelectedRole('garage_owner')}
              className={`p-3.5 rounded-2xl border text-left transition-all flex flex-col justify-between ${
                selectedRole === 'garage_owner'
                  ? 'border-[#C92A2A] bg-red-50/50 ring-2 ring-[#C92A2A]/30'
                  : 'border-slate-200 hover:border-slate-300 bg-white'
              }`}
            >
              <div className="w-8 h-8 rounded-lg bg-red-100 text-[#C92A2A] flex items-center justify-center mb-2">
                <Store className="w-4 h-4" />
              </div>
              <div>
                <h4 className="font-bold text-xs text-navy-950">Garage Owner</h4>
                <p className="text-[11px] text-slate-500 mt-0.5">Register workshop & team</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setSelectedRole('mechanic')}
              className={`p-3.5 rounded-2xl border text-left transition-all flex flex-col justify-between sm:col-span-2 ${
                selectedRole === 'mechanic'
                  ? 'border-emerald-600 bg-emerald-50/50 ring-2 ring-emerald-500/30'
                  : 'border-slate-200 hover:border-slate-300 bg-white'
              }`}
            >
              <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center mb-2">
                <Wrench className="w-4 h-4" />
              </div>
              <div>
                <h4 className="font-bold text-xs text-navy-950">Certified / Independent Mechanic</h4>
                <p className="text-[11px] text-slate-500 mt-0.5">Create profile, accept bookings & join garages (verification required)</p>
              </div>
            </button>
          </div>
        </div>

        {/* Registration Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Profile Picture Upload */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-white border border-slate-200 overflow-hidden flex items-center justify-center shrink-0">
              {avatarPreview ? (
                <img src={avatarPreview} alt="Avatar preview" className="w-full h-full object-cover" />
              ) : (
                <Camera className="w-6 h-6 text-slate-400" />
              )}
            </div>
            <div className="flex-1 text-center sm:text-left">
              <p className="text-xs font-bold text-navy-950">
                Profile Picture <span className="text-slate-400 font-normal">(Optional)</span>
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                JPG, JPEG, PNG or WebP up to 2MB. Default avatar used if skipped.
              </p>
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 mt-2">
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-navy-900 hover:bg-navy-800 text-white text-[11px] font-bold cursor-pointer">
                  <RefreshCw className="w-3 h-3" />
                  <span>{avatarFile ? 'Replace Photo' : 'Upload Photo'}</span>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/jpg,image/png,image/webp"
                    onChange={handleAvatarSelect}
                    className="hidden"
                  />
                </label>
                {avatarFile && (
                  <button
                    type="button"
                    onClick={handleRemoveAvatar}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 text-[11px] font-bold"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Remove</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Mahbub Alam"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-brand-orange"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Phone Number (Bangladesh) *
              </label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => {
                  const val = e.target.value;
                  setPhone(val);
                  if (!val.trim()) {
                    setPhoneError('');
                  } else {
                    const check = validateBangladeshiPhone(val);
                    setPhoneError(check.valid ? '' : check.error);
                  }
                }}
                placeholder="01712345678 or +8801712345678"
                aria-invalid={Boolean(phoneError)}
                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none ${
                  phoneError
                    ? 'border-rose-400 focus:border-rose-500 bg-rose-50/30'
                    : 'border-slate-200 focus:border-brand-orange'
                }`}
              />
              {phoneError ? (
                <p className="mt-1 text-[11px] text-rose-600 font-medium leading-snug">{phoneError}</p>
              ) : (
                <p className="mt-1 text-[11px] text-slate-400">
                  Format: 01XXXXXXXXX, +8801XXXXXXXXX, or 8801XXXXXXXXX
                </p>
              )}
            </div>
          </div>

          {(selectedRole === 'merchant' || selectedRole === 'garage_owner') && (
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                {selectedRole === 'garage_owner' ? 'Garage / Workshop Name *' : 'Shop / Enterprise Name *'}
              </label>
              <input
                type="text"
                required
                autoComplete="organization"
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
                placeholder={selectedRole === 'garage_owner' ? 'e.g. Apex Auto Care & Diagnostics' : 'e.g. Bangshal Auto Hub & Spares'}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-brand-orange"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
              Email Address *
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="mahbub@example.com"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-brand-orange"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Primary City / District
              </label>
              <select
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-brand-orange"
              >
                <option value="Dhaka">Dhaka (Bangshal / Dholairkhal / Mirpur / Gulistan)</option>
                <option value="Gazipur">Gazipur Industrial Hub</option>
                <option value="Narayanganj">Narayanganj (Chashara)</option>
                <option value="Narsingdi">Narsingdi</option>
                <option value="Cumilla">Cumilla (Kandirpar)</option>
                <option value="Chattogram">Chattogram (Kadamtali / Agrabad)</option>
                <option value="Sylhet">Sylhet</option>
                <option value="Rajshahi">Rajshahi</option>
                <option value="Bogura">Bogura</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Street Address (Optional)
              </label>
              <div className="relative">
                <input
                  type="text"
                  name="streetAddress"
                  autoComplete="street-address"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="House, Road, Workshop / Area"
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-brand-orange"
                />
                <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Password *
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min. 6 characters"
                  className="w-full px-3.5 pr-10 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-brand-orange"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-3 text-slate-400 hover:text-slate-600"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Confirm Password *
              </label>
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none ${
                  confirmPassword && confirmPassword !== password
                    ? 'border-rose-400 focus:border-rose-500'
                    : 'border-slate-200 focus:border-brand-orange'
                }`}
              />
            </div>
          </div>

          <div className="text-[11px] text-slate-500 leading-normal">
            By creating an account, you agree to PartsBondhu's Terms of Service. Merchant, Individual Seller, Garage, and Mechanic accounts undergo admin verification (status: Pending Verification) before appearing in public listings.
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 px-4 rounded-xl bg-brand-orange hover:bg-brand-orange-hover text-white font-bold text-sm shadow-glow-orange transition-all flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <span>{submitting ? 'Creating Account...' : 'Complete Registration'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className="text-center pt-2 border-t border-slate-100 text-xs text-slate-500">
          Already registered?{' '}
          <Link to="/login" className="font-bold text-brand-orange hover:underline">
            Sign In Here
          </Link>
        </div>
      </div>
    </div>
  );
}
