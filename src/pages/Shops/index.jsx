import React, { useState } from 'react';
import { Search, MapPin, Filter, Star, ShieldCheck, Phone, ArrowRight, Layers } from 'lucide-react';
import Breadcrumbs from '../../components/common/Breadcrumbs';
import SellerCard from '../../components/common/SellerCard';
import { SHOPS } from '../../data/mockData';

export default function ShopsPage() {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCity, setSelectedCity] = useState('');

  const cities = ['All Bangladesh', 'Dhaka', 'Gazipur', 'Narsingdi', 'Chattogram'];

  const filteredShops = SHOPS.filter((shop) => {
    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      if (!shop.name.toLowerCase().includes(q) && !shop.specialty.toLowerCase().includes(q) && !shop.location.toLowerCase().includes(q)) {
        return false;
      }
    }
    if (selectedCity && selectedCity !== 'All Bangladesh' && shop.city !== selectedCity) {
      return false;
    }
    return true;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Breadcrumbs */}
      <Breadcrumbs items={[{ label: 'Find a Shop & Hubs' }]} />

      {/* Header */}
      <div className="bg-navy-900 text-white rounded-3xl p-6 sm:p-8 border border-navy-800 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-navy-800 border border-brand-cyan/40 text-brand-cyan text-xs font-bold uppercase tracking-wider">
            <MapPin className="w-3.5 h-3.5 text-brand-orange" />
            <span>Nationwide Merchant Network</span>
          </div>
          <h1 className="font-heading font-black text-2xl sm:text-3xl text-white">
            Find Nearby Spare Parts Shops & Workshops
          </h1>
          <p className="text-xs sm:text-sm text-slate-300">
            Discover verified wholesale parts merchants and specialized machine hubs in Dholairkhal, Bangshal, Mirpur, Gazipur, Narsingdi and Chattogram.
          </p>
        </div>

        {/* Search controls */}
        <div className="flex flex-col sm:flex-row items-center gap-3 w-full md:w-auto">
          <div className="relative w-full sm:w-64">
            <input
              type="text"
              placeholder="Search shop name or specialty..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-navy-700 bg-navy-800 text-white text-xs placeholder-slate-400 focus:outline-none focus:border-brand-orange"
            />
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
          </div>

          <select
            value={selectedCity}
            onChange={(e) => setSelectedCity(e.target.value)}
            className="w-full sm:w-auto py-2.5 px-3 rounded-xl border border-navy-700 bg-navy-800 text-white text-xs font-semibold focus:outline-none focus:border-brand-orange"
          >
            {cities.map((c, i) => (
              <option key={i} value={c}>{c}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Interactive Map Visual + Results */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* Visual Map Overview */}
        <div className="lg:col-span-5 bg-gradient-to-br from-navy-950 via-navy-900 to-navy-950 text-white rounded-3xl p-6 border border-navy-800 shadow-card sticky top-24 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-navy-800">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping" />
              <h3 className="font-heading font-bold text-sm text-white">Regional Hub Coverage</h3>
            </div>
            <span className="text-[11px] text-slate-400">Bangladesh Radar</span>
          </div>

          {/* Interactive Stylized Region Nodes */}
          <div className="relative h-64 border border-navy-800 rounded-2xl bg-navy-900/40 p-4 overflow-hidden">
            <div className="absolute inset-0 tech-grid-pattern opacity-30 pointer-events-none" />
            
            {/* Node 1: Dhaka */}
            <div className="absolute top-10 left-10 p-2 rounded-xl bg-navy-900/90 border border-brand-orange text-xs shadow-md">
              <div className="flex items-center gap-1 font-bold text-brand-orange">
                <MapPin className="w-3.5 h-3.5" />
                <span>Dhaka (Bangshal & Dholairkhal)</span>
              </div>
              <p className="text-[10px] text-slate-400 mt-0.5">3 Verified Hubs • 1,670 Parts</p>
            </div>

            {/* Node 2: Gazipur */}
            <div className="absolute top-28 right-8 p-2 rounded-xl bg-navy-900/90 border border-brand-cyan text-xs shadow-md">
              <div className="flex items-center gap-1 font-bold text-brand-cyan">
                <MapPin className="w-3.5 h-3.5" />
                <span>Gazipur Highway Cluster</span>
              </div>
              <p className="text-[10px] text-slate-400 mt-0.5">Heavy Transport & Diesel Engines</p>
            </div>

            {/* Node 3: Narsingdi */}
            <div className="absolute bottom-16 left-12 p-2 rounded-xl bg-navy-900/90 border border-amber-400 text-xs shadow-md">
              <div className="flex items-center gap-1 font-bold text-amber-400">
                <MapPin className="w-3.5 h-3.5" />
                <span>Narsingdi Agro Hub</span>
              </div>
              <p className="text-[10px] text-slate-400 mt-0.5">Tractor & Power Tiller Parts</p>
            </div>

            {/* Node 4: Chattogram */}
            <div className="absolute bottom-4 right-10 p-2 rounded-xl bg-navy-900/90 border border-sky-400 text-xs shadow-md">
              <div className="flex items-center gap-1 font-bold text-sky-400">
                <MapPin className="w-3.5 h-3.5" />
                <span>Chattogram Port Kadamtali</span>
              </div>
              <p className="text-[10px] text-slate-400 mt-0.5">Reconditioned Japanese Imports</p>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-navy-800/60 border border-navy-700/60 text-xs text-slate-300">
            <span className="font-bold text-white block mb-0.5">Need instant warehouse pickup?</span>
            Call any of our merchants ahead of time to inspect physical mechanical parts on spot.
          </div>
        </div>

        {/* Shop Listing Cards */}
        <div className="lg:col-span-7 space-y-6">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-bold text-navy-900 text-sm">{filteredShops.length} Registered Merchant Shops</span>
            <span>Sorted by highest rating</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            {filteredShops.map((shop) => (
              <SellerCard key={shop.id} shop={shop} />
            ))}
          </div>
        </div>

      </div>
    </div>
  );
}
