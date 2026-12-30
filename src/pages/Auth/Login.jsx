import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff, Lock, Mail, ArrowRight, X, KeyRound } from 'lucide-react';
import Logo from '../../components/common/Logo';
import { useAuth } from '../../context/AuthContext';
import { marketplaceApi } from '../../services/marketplaceApi';

export default function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirect = searchParams.get('redirect') || '/';

  const { login, showToast } = useAuth();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [selectedRole, setSelectedRole] = useState('customer');
  const [submitting, setSubmitting] = useState(false);

  // Forgot / Reset Password Modal
  const [showResetModal, setShowResetModal] = useState(false);
  const [resetStep, setResetStep] = useState('request'); // 'request' | 'confirm'
  const [resetIdentifier, setResetIdentifier] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [resetStatusMsg, setResetStatusMsg] = useState('');
  const [resetBusy, setResetBusy] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const signedIn = await login(selectedRole, { identifier, password });
      const targetRole = signedIn?.role || selectedRole;
      if (targetRole === 'super_admin') navigate('/super-admin');
      else if (targetRole === 'admin') navigate('/admin-dashboard');
      else if (targetRole === 'garage_owner') navigate('/garage-dashboard');
      else if (targetRole === 'mechanic') navigate('/mechanic-dashboard');
      else if (targetRole === 'merchant') navigate('/merchant-dashboard');
      else if (targetRole === 'individual_seller') navigate('/seller-dashboard');
      else navigate(redirect === '/' ? '/customer-dashboard' : redirect);
    } catch {
      // toast displays auth error from API
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotSubmit = async (e) => {
    e.preventDefault();
    setResetBusy(true);
    setResetStatusMsg('');
    try {
      const res = await marketplaceApi.forgotPassword({ identifier: resetIdentifier });
      setResetStatusMsg(res?.message || 'Reset request processed.');
      setResetStep('confirm');
      showToast('Check your email or enter your reset token.');
    } catch (err) {
      showToast(err.message || 'Unable to initiate password reset.', 'error');
    } finally {
      setResetBusy(false);
    }
  };

  const handleResetConfirm = async (e) => {
    e.preventDefault();
    if (newPassword !== confirmNewPassword) {
      showToast('Passwords do not match.', 'error');
      return;
    }
    setResetBusy(true);
    try {
      await marketplaceApi.resetPassword({
        token: resetToken,
        newPassword,
        confirmPassword: confirmNewPassword,
      });
      showToast('Password updated! You can now sign in with your new password.');
      setShowResetModal(false);
      setResetStep('request');
      setResetToken('');
      setNewPassword('');
      setConfirmNewPassword('');
    } catch (err) {
      showToast(err.message || 'Invalid or expired reset token.', 'error');
    } finally {
      setResetBusy(false);
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8 bg-white p-8 sm:p-10 rounded-3xl border border-slate-200 shadow-card">
        {/* Header */}
        <div className="text-center space-y-2">
          <div className="flex justify-center mb-2">
            <Logo size="lg" light={false} />
          </div>
          <h1 className="font-heading font-black text-2xl text-navy-950">
            Sign In to PartsBondhu
          </h1>
          <p className="text-xs text-slate-500">
            Sign in with your email address or registered phone number
          </p>
        </div>

        {redirect && redirect !== '/' && redirect.startsWith('/') && !redirect.startsWith('//') && (
          <div
            role="status"
            className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2.5"
          >
            <Lock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              Please sign in to continue to{' '}
              <strong>
                {redirect.startsWith('/book-service')
                  ? 'Service Booking'
                  : redirect.startsWith('/checkout')
                  ? 'Checkout'
                  : redirect.startsWith('/customer-dashboard')
                  ? 'Customer Dashboard'
                  : redirect.startsWith('/merchant-dashboard')
                  ? 'Merchant Dashboard'
                  : redirect.startsWith('/seller-dashboard')
                  ? 'Seller Dashboard'
                  : redirect.startsWith('/garage-dashboard')
                  ? 'Garage Dashboard'
                  : redirect.startsWith('/mechanic-dashboard')
                  ? 'Mechanic Dashboard'
                  : redirect.startsWith('/super-admin')
                  ? 'Super Admin Portal'
                  : redirect.startsWith('/admin-dashboard')
                  ? 'Admin Portal'
                  : redirect.startsWith('/profile')
                  ? 'your Profile'
                  : redirect.startsWith('/repair-jobs')
                  ? 'Repair Job Details'
                  : redirect.startsWith('/vehicles')
                  ? 'Vehicle History'
                  : 'the requested page'}
              </strong>
              . You will be redirected back automatically after login.
            </span>
          </div>
        )}

        {/* Demo Persona Selector (Customer / Merchant / Individual Seller / Standard Admin only — never Super Admin) */}
        <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
            Quick Demo Login As:
          </span>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <button
              type="button"
              onClick={() => { setSelectedRole('customer'); setIdentifier('tarek@partsbondhu.com'); }}
              className={`p-2 rounded-xl text-left border transition-all ${
                selectedRole === 'customer'
                  ? 'bg-navy-900 text-white border-navy-900 font-bold'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
              }`}
            >
              Buyer / Customer
            </button>
            <button
              type="button"
              onClick={() => { setSelectedRole('merchant'); setIdentifier('rafiqul@bhaibhaimotors.com'); }}
              className={`p-2 rounded-xl text-left border transition-all ${
                selectedRole === 'merchant'
                  ? 'bg-navy-900 text-white border-navy-900 font-bold'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
              }`}
            >
              Shop Merchant
            </button>
            <button
              type="button"
              onClick={() => { setSelectedRole('individual_seller'); setIdentifier('shahed.spares@gmail.com'); }}
              className={`p-2 rounded-xl text-left border transition-all ${
                selectedRole === 'individual_seller'
                  ? 'bg-navy-900 text-white border-navy-900 font-bold'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
              }`}
            >
              Individual Seller
            </button>
            <button
              type="button"
              onClick={() => { setSelectedRole('garage_owner'); setIdentifier('garage@partsbondhu.com'); }}
              className={`p-2 rounded-xl text-left border transition-all ${
                selectedRole === 'garage_owner'
                  ? 'bg-navy-900 text-white border-navy-900 font-bold'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
              }`}
            >
              Garage Owner
            </button>
            <button
              type="button"
              onClick={() => { setSelectedRole('mechanic'); setIdentifier('karim.mechanic@partsbondhu.com'); }}
              className={`p-2 rounded-xl text-left border transition-all ${
                selectedRole === 'mechanic'
                  ? 'bg-navy-900 text-white border-navy-900 font-bold'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
              }`}
            >
              Mechanic
            </button>
            <button
              type="button"
              onClick={() => { setSelectedRole('admin'); setIdentifier('admin@partsbondhu.com'); }}
              className={`p-2 rounded-xl text-left border transition-all col-span-2 ${
                selectedRole === 'admin'
                  ? 'bg-navy-900 text-white border-navy-900 font-bold'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
              }`}
            >
              Platform Admin
            </button>
          </div>
        </div>

        {/* Login Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
              Email Address or Phone Number
            </label>
            <div className="relative">
              <input
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="you@domain.com or 017xxxxxxxx"
                className="w-full pl-10 pr-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-brand-orange"
              />
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5 pointer-events-none" />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                Password
              </label>
              <button
                type="button"
                onClick={() => { setResetIdentifier(identifier); setShowResetModal(true); }}
                className="text-xs text-brand-orange hover:underline font-semibold"
              >
                Forgot password?
              </button>
            </div>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-brand-orange"
              />
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5 pointer-events-none" />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3.5 top-3 text-slate-400 hover:text-slate-600"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 px-4 rounded-xl bg-brand-orange hover:bg-brand-orange-hover text-white font-bold text-sm shadow-glow-orange transition-all flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <span>{submitting ? 'Signing In...' : 'Sign In to Dashboard'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className="text-center pt-2 border-t border-slate-100 text-xs text-slate-500">
          Don't have an account yet?{' '}
          <Link to="/register" className="font-bold text-brand-orange hover:underline">
            Register as Customer or Seller
          </Link>
        </div>
      </div>

      {/* Password Reset Modal */}
      {showResetModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-navy-950/70 backdrop-blur-sm" onClick={() => setShowResetModal(false)} />
          <div className="relative w-full max-w-md bg-white rounded-3xl p-6 sm:p-8 shadow-2xl border border-slate-200 z-10 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <KeyRound className="w-5 h-5 text-brand-orange" />
                <h3 className="font-heading font-black text-lg text-navy-950">Reset Your Password</h3>
              </div>
              <button type="button" onClick={() => setShowResetModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            {resetStep === 'request' ? (
              <form onSubmit={handleForgotSubmit} className="space-y-4 text-xs">
                <p className="text-slate-500">
                  Enter your registered email address or phone number to generate a single-use password reset token.
                </p>
                <input
                  required
                  value={resetIdentifier}
                  onChange={(e) => setResetIdentifier(e.target.value)}
                  placeholder="Email or Phone Number"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
                <button
                  type="submit"
                  disabled={resetBusy}
                  className="w-full py-3 rounded-xl bg-navy-900 text-white font-bold disabled:opacity-50"
                >
                  {resetBusy ? 'Sending...' : 'Request Reset Token'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleResetConfirm} className="space-y-3 text-xs">
                {resetStatusMsg && (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900">
                    {resetStatusMsg}
                  </div>
                )}
                <input
                  required
                  value={resetToken}
                  onChange={(e) => setResetToken(e.target.value)}
                  placeholder="Paste single-use reset token *"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 font-mono"
                />
                <input
                  required
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="New Password (min 6 chars) *"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200"
                />
                <input
                  required
                  type="password"
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  placeholder="Confirm New Password *"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setResetStep('request')}
                    className="px-4 py-2.5 rounded-xl border border-slate-200 font-bold text-slate-600"
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    disabled={resetBusy}
                    className="flex-1 py-2.5 rounded-xl bg-brand-orange text-white font-bold disabled:opacity-50"
                  >
                    {resetBusy ? 'Updating...' : 'Reset Password'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
