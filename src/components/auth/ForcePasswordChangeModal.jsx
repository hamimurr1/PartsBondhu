import React, { useState } from 'react';
import { ShieldAlert, KeyRound, Eye, EyeOff, Lock, LogOut } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { marketplaceApi } from '../../services/marketplaceApi';

export default function ForcePasswordChangeModal() {
  const { user, isLoggedIn, authSource, refreshUser, updateUserState, logout, showToast } = useAuth();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!isLoggedIn || authSource !== 'api' || !user?.mustChangePassword) {
    return null;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (newPassword.length < 8) {
      setErrorMsg('Please choose a new password of at least 8 characters.');
      return;
    }
    if (newPassword === currentPassword) {
      setErrorMsg('New password must be different from your temporary password.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('New password and confirmation do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await marketplaceApi.changePassword({
        currentPassword,
        newPassword,
        confirmPassword,
      });
      if (res?.data?.user) {
        updateUserState(res.data.user);
      } else {
        updateUserState({ mustChangePassword: false });
      }
      await refreshUser();
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      showToast('Password updated cleanly! Full account access unlocked.');
    } catch (err) {
      setErrorMsg(err.message || 'Unable to update password. Please verify your temporary password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#14213D]/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white max-w-md w-full rounded-3xl border border-slate-200 shadow-2xl p-6 sm:p-8 space-y-5">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#C92A2A]/10 border border-[#C92A2A]/25 flex items-center justify-center shrink-0">
            <ShieldAlert className="w-6 h-6 text-[#C92A2A]" />
          </div>
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#C92A2A]">
              First-Login Security Action Required
            </span>
            <h2 className="font-heading font-bold text-lg text-[#14213D] mt-0.5">
              Change Your Temporary Password
            </h2>
            <p className="text-xs text-slate-600 mt-1">
              Signed in as <strong>{user.name}</strong> ({user.email}). Set a strong personal password before accessing administrative controls.
            </p>
          </div>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          <div>
            <label className="block font-bold text-[#14213D] mb-1">Current Temporary Password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type={showPw ? 'text' : 'password'}
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Enter your temporary password"
                className="w-full pl-9 pr-10 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-[#14213D]"
              />
              <button
                type="button"
                onClick={() => setShowPw((v) => !v)}
                className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-700"
                aria-label="Toggle password visibility"
              >
                {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="block font-bold text-[#14213D] mb-1">New Strong Password (min 8 chars)</label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type={showPw ? 'text' : 'password'}
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Enter a strong new password"
                className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-[#14213D]"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-[#14213D] mb-1">Confirm New Password</label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type={showPw ? 'text' : 'password'}
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter your new password"
                className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-[#14213D]"
              />
            </div>
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={logout}
              className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-slate-600 font-bold inline-flex items-center gap-1.5 hover:bg-slate-50"
            >
              <LogOut className="w-3.5 h-3.5" /> Sign Out
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 px-4 py-2.5 rounded-xl bg-[#C92A2A] hover:bg-[#A91F1F] text-white font-bold disabled:opacity-60"
            >
              {submitting ? 'Updating Password...' : 'Update Password & Continue'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
