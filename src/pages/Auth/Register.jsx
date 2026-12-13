import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { 
  User, Store, Wrench, ShieldCheck, Mail, Lock, 
  Phone, MapPin, Eye, EyeOff, ArrowRight 
} from 'lucide-react';
import Logo from '../../components/common/Logo';
import { useAuth } from '../../context/AuthContext';

export default function RegisterPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const roleParam = searchParams.get('role');

  const { register } = useAuth();
  const [selectedRole, setSelectedRole] = useState(roleParam || 'customer'); // 'customer' | 'merchant' | 'individual_seller'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [shopName, setShopName] = useState('');
  const [location, setLocation] = useState('Dhaka');

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const newUser = await register({
        name,
        email,
        phone,
        password,
        role: selectedRole,
        shopName: selectedRole === 'merchant' ? shopName : undefined,
        location
      });

      const targetRole = newUser?.role || selectedRole;
      if (targetRole === 'merchant') navigate('/merchant-dashboard');
      else if (targetRole === 'individual_seller') navigate('/seller-dashboard');
      else navigate('/customer-dashboard');
    } catch {
      // toast handles validation / duplicate email message
    }
  };

  return (
    <div className="min-h-[85vh] flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-xl w-full space-y-8 bg-white p-8 sm:p-10 rounded-3xl border border-slate-200 shadow-card">
        
        {/* Header */}
        <div className="text-center space-y-2">
          <div className="flex justify-center mb-2">
            <Logo size="lg" />
          </div>
          <h2 className="font-heading font-black text-2xl sm:text-3xl text-navy-950">
            Create Your PartsBondhu Account
          </h2>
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
            
            {/* Role 1: Customer */}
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

            {/* Role 2: Shop Merchant */}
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

            {/* Role 3: Individual Seller */}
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

          </div>
        </div>

        {/* Registration Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Full Name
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
                Phone Number (Bangladesh)
              </label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+880 1700-000000"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-brand-orange"
              />
            </div>
          </div>

          {selectedRole === 'merchant' && (
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Shop / Enterprise Name
              </label>
              <input
                type="text"
                required
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
                placeholder="e.g. Bangshal Auto Hub & Spares"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-brand-orange"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
              Email Address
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
                <option value="Dhaka">Dhaka (Bangshal / Dholairkhal / Mirpur)</option>
                <option value="Chattogram">Chattogram (Kadamtali / Agrabad)</option>
                <option value="Gazipur">Gazipur Industrial Hub</option>
                <option value="Narsingdi">Narsingdi</option>
                <option value="Bogura">Bogura</option>
                <option value="Sylhet">Sylhet</option>
                <option value="Rajshahi">Rajshahi</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Create Password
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
          </div>

          <div className="text-[11px] text-slate-500 leading-normal">
            By creating an account, you agree to PartsBondhu's{' '}
            <a href="#" className="text-brand-orange underline">Terms of Service</a> and{' '}
            <a href="#" className="text-brand-orange underline">Merchant Verification Policy</a>.
          </div>

          <button
            type="submit"
            className="w-full py-3.5 px-4 rounded-xl bg-brand-orange hover:bg-brand-orange-hover text-white font-bold text-sm shadow-glow-orange transition-all flex items-center justify-center gap-2"
          >
            <span>Complete Registration</span>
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
