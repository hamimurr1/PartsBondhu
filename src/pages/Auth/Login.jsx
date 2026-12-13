import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff, Lock, Mail, ArrowRight, ShieldCheck, UserCheck } from 'lucide-react';
import Logo from '../../components/common/Logo';
import { useAuth } from '../../context/AuthContext';

export default function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirect = searchParams.get('redirect') || '/';

  const { login } = useAuth();
  const [email, setEmail] = useState('tarek@partsbondhu.com');
  const [password, setPassword] = useState('password123');
  const [showPassword, setShowPassword] = useState(false);
  const [selectedRole, setSelectedRole] = useState('customer');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const signedIn = await login(selectedRole, { email, password });
      const targetRole = signedIn?.role || selectedRole;
      if (targetRole === 'admin') navigate('/admin-dashboard');
      else if (targetRole === 'merchant') navigate('/merchant-dashboard');
      else if (targetRole === 'individual_seller') navigate('/seller-dashboard');
      else navigate(redirect === '/' ? '/customer-dashboard' : redirect);
    } catch {
      // toast displays auth error from API
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8 bg-white p-8 sm:p-10 rounded-3xl border border-slate-200 shadow-card">
        
        {/* Header */}
        <div className="text-center space-y-2">
          <div className="flex justify-center mb-2">
            <Logo size="lg" />
          </div>
          <h2 className="font-heading font-black text-2xl text-navy-950">
            Sign In to PartsBondhu
          </h2>
          <p className="text-xs text-slate-500">
            Enter your credentials to access your orders, inventory or shop portal
          </p>
        </div>

        {/* Demo Persona Selector for Convenient Review */}
        <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
            Quick Demo Login As:
          </span>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <button
              type="button"
              onClick={() => { setSelectedRole('customer'); setEmail('tarek@partsbondhu.com'); }}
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
              onClick={() => { setSelectedRole('merchant'); setEmail('rafiqul@bhaibhaimotors.com'); }}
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
              onClick={() => { setSelectedRole('individual_seller'); setEmail('shahed.spares@gmail.com'); }}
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
              onClick={() => { setSelectedRole('admin'); setEmail('admin@partsbondhu.com'); }}
              className={`p-2 rounded-xl text-left border transition-all ${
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
              Email Address / Phone Number
            </label>
            <div className="relative">
              <input
                type="text"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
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
              <a href="#" className="text-xs text-brand-orange hover:underline font-semibold">
                Forgot password?
              </a>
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

          <div className="flex items-center">
            <input
              id="remember"
              type="checkbox"
              defaultChecked
              className="w-4 h-4 text-brand-orange border-slate-300 rounded focus:ring-brand-orange"
            />
            <label htmlFor="remember" className="ml-2 text-xs text-slate-600">
              Remember me on this browser
            </label>
          </div>

          <button
            type="submit"
            className="w-full py-3 px-4 rounded-xl bg-brand-orange hover:bg-brand-orange-hover text-white font-bold text-sm shadow-glow-orange transition-all flex items-center justify-center gap-2"
          >
            <span>Sign In to Dashboard</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        {/* Footer Link */}
        <div className="text-center pt-2 border-t border-slate-100 text-xs text-slate-500">
          Don't have an account yet?{' '}
          <Link to="/register" className="font-bold text-brand-orange hover:underline">
            Register as Customer or Seller
          </Link>
        </div>

      </div>
    </div>
  );
}
