import React, { useState, useEffect, useCallback } from 'react';
import { Search, MapPin, Navigation, Package, Loader2 } from 'lucide-react';
import Breadcrumbs from '../../components/common/Breadcrumbs';
import SellerCard from '../../components/common/SellerCard';
import { SHOPS } from '../../data/mockData';
import { marketplaceApi } from '../../services/marketplaceApi';

export default function ShopsPage() {
  const [searchTerm, setSearchTerm] = useState('');
  const [partSearch, setPartSearch] = useState('');
  const [selectedCity, setSelectedCity] = useState('');
  const [sortBy, setSortBy] = useState('rating');
  const [coords, setCoords] = useState(null);
  const [geoStatus, setGeoStatus] = useState('');
  const [shops, setShops] = useState(SHOPS);
  const [loading, setLoading] = useState(false);

  const cities = ['All Bangladesh', 'Dhaka', 'Gazipur', 'Narsingdi', 'Chattogram'];

  const fetchShops = useCallback(async () => {
    setLoading(true);
    try {
      const res = await marketplaceApi.discoverShops({
        lat: coords?.lat,
        lng: coords?.lng,
        city: selectedCity && selectedCity !== 'All Bangladesh' ? selectedCity : '',
        search: searchTerm,
        partSearch,
        sort: coords ? 'distance' : sortBy,
      });
      if (res?.success && Array.isArray(res.data?.shops)) {
        setShops(res.data.shops);
      }
    } catch {
      // Offline local filter fallback
      const fallback = SHOPS.filter((shop) => {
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
      setShops(fallback);
    } finally {
      setLoading(false);
    }
  }, [coords, selectedCity, searchTerm, partSearch, sortBy]);

  useEffect(() => {
    const t = setTimeout(fetchShops, 200);
    return () => clearTimeout(t);
  }, [fetchShops]);

  const handleUseMyLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoStatus('Browser geolocation not supported — please filter by city manually.');
      return;
    }
    setGeoStatus('Requesting location permission...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setSortBy('distance');
        setGeoStatus('Sorted by distance from your location');
      },
      () => {
        setGeoStatus('Location permission declined — select a district manually.');
      },
      { timeout: 8000 }
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <Breadcrumbs items={[{ label: 'Find a Shop & Hubs' }]} />

      {/* Header */}
      <div className="bg-navy-900 text-white rounded-3xl p-6 sm:p-8 border border-navy-800 shadow-xl space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-navy-800 border border-brand-cyan/40 text-brand-cyan text-xs font-bold uppercase tracking-wider">
              <MapPin className="w-3.5 h-3.5 text-brand-orange" />
              <span>Nationwide Merchant Network</span>
            </div>
            <h1 className="font-heading font-black text-2xl sm:text-3xl text-white">
              Find Nearby Spare Parts Shops & Hubs
            </h1>
            <p className="text-xs sm:text-sm text-slate-300">
              Discover verified wholesale hubs in Dholairkhal, Bangshal, Mirpur, Gazipur, Narsingdi & Chattogram with live inventory lookup.
            </p>
          </div>

          <button
            type="button"
            onClick={handleUseMyLocation}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-orange hover:bg-brand-orange-hover text-white text-xs font-bold shadow-glow-orange shrink-0"
          >
            <Navigation className="w-4 h-4" />
            <span>{coords ? 'Refresh Nearest Shops' : 'Use My Location'}</span>
          </button>
        </div>

        {/* Search & Inventory Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <input
              type="text"
              aria-label="Search shops by name, hub, or area"
              placeholder="Shop name, hub or area..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-navy-700 bg-navy-800 text-white text-xs placeholder-slate-400 focus:outline-none focus:border-brand-orange"
            />
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
          </div>

          <div className="relative">
            <input
              type="text"
              aria-label="Filter shops stocking part or OEM number"
              placeholder="Filter shops stocking part / OEM #..."
              value={partSearch}
              onChange={(e) => setPartSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-navy-700 bg-navy-800 text-white text-xs placeholder-slate-400 focus:outline-none focus:border-brand-orange"
            />
            <Package className="w-4 h-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
          </div>

          <select
            value={selectedCity}
            onChange={(e) => setSelectedCity(e.target.value)}
            className="py-2.5 px-3 rounded-xl border border-navy-700 bg-navy-800 text-white text-xs font-semibold focus:outline-none focus:border-brand-orange"
          >
            {cities.map((c, i) => (
              <option key={i} value={c}>{c}</option>
            ))}
          </select>

          <select
            value={coords && sortBy === 'distance' ? 'distance' : sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="py-2.5 px-3 rounded-xl border border-navy-700 bg-navy-800 text-white text-xs font-semibold focus:outline-none focus:border-brand-orange"
          >
            <option value="rating">Sort: Highest Rating</option>
            <option value="products">Sort: Most Live Parts</option>
            {coords && <option value="distance">Sort: Nearest Distance</option>}
          </select>
        </div>

        {geoStatus && (
          <p className="text-[11px] text-emerald-300 font-medium">{geoStatus}</p>
        )}
      </div>

      {/* Map Visual + Results */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 bg-gradient-to-br from-navy-950 via-navy-900 to-navy-950 text-white rounded-3xl p-6 border border-navy-800 shadow-card lg:sticky lg:top-24 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-navy-800">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping" />
              <h3 className="font-heading font-bold text-sm text-white">Regional Hub Coverage</h3>
            </div>
            <span className="text-[11px] text-slate-400">Bangladesh Radar</span>
          </div>

          <div className="relative h-64 border border-navy-800 rounded-2xl bg-navy-900/40 p-4 overflow-hidden">
            <div className="absolute inset-0 tech-grid-pattern opacity-30 pointer-events-none" />
            <div className="absolute top-10 left-10 p-2 rounded-xl bg-navy-900/90 border border-brand-orange text-xs shadow-md">
              <div className="flex items-center gap-1 font-bold text-brand-orange">
                <MapPin className="w-3.5 h-3.5" />
                <span>Dhaka (Bangshal & Dholairkhal)</span>
              </div>
              <p className="text-[10px] text-slate-400 mt-0.5">3 Verified Hubs</p>
            </div>

            <div className="absolute top-28 right-8 p-2 rounded-xl bg-navy-900/90 border border-brand-cyan text-xs shadow-md">
              <div className="flex items-center gap-1 font-bold text-brand-cyan">
                <MapPin className="w-3.5 h-3.5" />
                <span>Gazipur Highway Cluster</span>
              </div>
              <p className="text-[10px] text-slate-400 mt-0.5">Heavy Transport & Diesel</p>
            </div>

            <div className="absolute bottom-16 left-12 p-2 rounded-xl bg-navy-900/90 border border-amber-400 text-xs shadow-md">
              <div className="flex items-center gap-1 font-bold text-amber-400">
                <MapPin className="w-3.5 h-3.5" />
                <span>Narsingdi Agro Hub</span>
              </div>
              <p className="text-[10px] text-slate-400 mt-0.5">Tractor & Power Tiller</p>
            </div>

            <div className="absolute bottom-4 right-10 p-2 rounded-xl bg-navy-900/90 border border-sky-400 text-xs shadow-md">
              <div className="flex items-center gap-1 font-bold text-sky-400">
                <MapPin className="w-3.5 h-3.5" />
                <span>Chattogram Kadamtali</span>
              </div>
              <p className="text-[10px] text-slate-400 mt-0.5">Reconditioned Imports</p>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-navy-800/60 border border-navy-700/60 text-xs text-slate-300">
            <span className="font-bold text-white block mb-0.5">Privacy-Protected Discovery</span>
            Only verified shop addresses are shown. Your device coordinates stay private on-request solely to calculate shop distance.
          </div>
        </div>

        {/* Shop Listing Cards */}
        <div className="lg:col-span-7 space-y-6">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-bold text-navy-900 text-sm">
              {shops.length} Verified Merchant Shop(s)
            </span>
            <span className="flex items-center gap-1.5">
              {loading && <Loader2 className="w-3.5 h-3.5 animate-spin text-brand-orange" />}
              {coords ? 'Sorted by distance (km)' : 'Sorted by rating & stock'}
            </span>
          </div>

          {shops.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              {shops.map((shop) => (
                <SellerCard key={shop.id} shop={shop} />
              ))}
            </div>
          ) : (
            <div className="bg-white rounded-3xl p-10 text-center border border-slate-200 text-xs text-slate-500">
              No verified merchant shops matched those filters or stocked that part right now.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
