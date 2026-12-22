import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  MapPin, ShieldCheck, Star, Wrench, Search, Navigation, Calendar, Award, UserCheck, Loader2, AlertCircle, X,
} from 'lucide-react';
import { marketplaceApi } from '../../services/marketplaceApi';
import { useMarketplace } from '../../context/MarketplaceContext';
import { useBrowserGeolocation } from '../../hooks/useBrowserGeolocation';
import ServiceNetworkMap from '../../components/map/ServiceNetworkMap';

export default function MechanicsDiscoveryPage() {
  const { formatPrice } = useMarketplace();
  const [mechanics, setMechanics] = useState([]);
  const [meta, setMeta] = useState({ serviceAreas: [], serviceCategories: [], machineCategories: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const {
    coords: gpsCoords,
    accuracyMeters,
    status: geoStatus,
    errorMessage: geoError,
    isLocating,
    isGpsActive,
    requestLocation,
    clearLocation,
  } = useBrowserGeolocation();

  const [filters, setFilters] = useState({
    search: '',
    city: '',
    area: '',
    specialty: '',
    vehicleCategory: '',
    brand: '',
    availableOnly: true,
    independentOnly: false,
    sort: 'rating',
  });

  useEffect(() => {
    marketplaceApi.getServiceNetworkMeta()
      .then((res) => {
        if (res?.data) setMeta(res.data);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (isGpsActive) {
      setFilters((prev) => (prev.sort === 'distance' ? prev : { ...prev, sort: 'distance', city: '', area: '' }));
    } else if (!isGpsActive && filters.sort === 'distance') {
      setFilters((prev) => ({ ...prev, sort: 'rating' }));
    }
  }, [isGpsActive]);

  const loadMechanics = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const queryParams = {
        ...filters,
        lat: isGpsActive ? gpsCoords.lat : '',
        lng: isGpsActive ? gpsCoords.lng : '',
        sort: isGpsActive ? filters.sort : (filters.sort === 'distance' ? 'rating' : filters.sort),
      };
      const res = await marketplaceApi.getMechanics(queryParams);
      setMechanics(res?.data?.mechanics || []);
    } catch (err) {
      setError(err.message || 'Unable to load verified mechanics.');
      setMechanics([]);
    } finally {
      setLoading(false);
    }
  }, [filters, isGpsActive, gpsCoords]);

  useEffect(() => {
    loadMechanics();
  }, [loadMechanics]);

  const uniqueCities = [...new Set((meta.serviceAreas || []).map((a) => a.city))];

  const handleResetFilters = () => {
    clearLocation();
    setFilters({
      search: '',
      city: '',
      area: '',
      specialty: '',
      vehicleCategory: '',
      brand: '',
      availableOnly: true,
      independentOnly: false,
      sort: 'rating',
    });
  };

  return (
    <div className="bg-[#F3F5F8] min-h-screen py-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Hero Header */}
        <div className="bg-[#14213D] text-white rounded-3xl p-6 sm:p-10 border border-[#AEBBCB]/20 shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#C92A2A]/20 border border-[#C92A2A]/40 text-[11px] font-bold uppercase tracking-wider text-red-300">
              <Award className="w-3.5 h-3.5" /> Verified Automotive Technicians
            </span>
            <h1 className="font-heading font-bold text-3xl sm:text-4xl tracking-tight text-white">
              Certified Independent &amp; Garage Mechanics
            </h1>
            <p className="text-sm text-[#AEBBCB] leading-relaxed">
              Book verified specialist mechanics sorted by live GPS proximity or city location across Bangladesh.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={isLocating}
              onClick={requestLocation}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-70 text-white border border-sky-400/40 text-xs font-bold transition-colors shadow"
            >
              {isLocating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Detecting Current Location...</span>
                </>
              ) : (
                <>
                  <Navigation className="w-4 h-4" />
                  <span>{isGpsActive ? 'Refresh My GPS Location' : 'Use My Current Location'}</span>
                </>
              )}
            </button>

            {isGpsActive && (
              <button
                type="button"
                onClick={clearLocation}
                className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/20 text-xs font-bold"
              >
                <X className="w-3.5 h-3.5" /> Switch to City Filter
              </button>
            )}

            <Link
              to="/register?role=mechanic"
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#C92A2A] hover:bg-[#A91F1F] text-white text-xs font-bold transition-colors"
            >
              <UserCheck className="w-4 h-4" />
              <span>Join as Mechanic</span>
            </Link>
          </div>
        </div>

        {/* Location Mode & Permission Status Banner */}
        {geoStatus === 'locating' && (
          <div className="bg-sky-50 border border-sky-200 text-sky-900 rounded-2xl px-4 py-3 text-xs font-semibold flex items-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-sky-600 shrink-0" />
            <span>Requesting browser location permission to calculate exact distances to nearby mechanics...</span>
          </div>
        )}

        {isGpsActive && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-2xl px-4 py-3 text-xs font-semibold flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-2">
              <Navigation className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                <strong>GPS Active:</strong> Sorted by actual distance from your detected coordinates ({gpsCoords.lat.toFixed(5)}, {gpsCoords.lng.toFixed(5)}).
              </span>
            </span>
            <span className="text-[11px] bg-white px-2.5 py-0.5 rounded-full border border-emerald-200 font-bold text-emerald-700">
              Live GPS Mode
            </span>
          </div>
        )}

        {geoError && (
          <div className="bg-amber-50 border border-amber-200 text-amber-900 rounded-2xl px-4 py-3 text-xs font-semibold flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>{geoError}</span>
            </span>
            <span className="text-[11px] bg-white px-2.5 py-0.5 rounded-full border border-amber-200 font-bold text-amber-800">
              City-Based Results
            </span>
          </div>
        )}

        {/* Interactive Leaflet OpenStreetMap */}
        <ServiceNetworkMap
          userLocation={isGpsActive ? gpsCoords : null}
          accuracyMeters={accuracyMeters}
          providers={mechanics}
          providerKind="mechanic"
          selectedCity={filters.city}
        />

        {/* Filters */}
        <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#AEBBCB]/35 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              {isGpsActive
                ? 'Showing GPS distance-sorted mechanics'
                : `Showing city-based mechanic listings${filters.city ? ` in ${filters.city}` : ' across Bangladesh'}`}
            </span>
            {(filters.city || filters.area || filters.search || filters.specialty || filters.brand || isGpsActive) && (
              <button type="button" onClick={handleResetFilters} className="text-[11px] font-bold text-[#C92A2A] hover:underline">
                Reset All
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className="relative lg:col-span-2">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="text"
                value={filters.search}
                onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                placeholder="Search mechanic name, skill (EFI, clutch, AC), or area..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-[#14213D]"
              />
            </div>

            <select
              value={filters.city}
              onChange={(e) => setFilters({ ...filters, city: e.target.value })}
              className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white"
            >
              <option value="">All Cities (Manual Fallback)</option>
              {uniqueCities.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>

            <input
              type="text"
              value={filters.area}
              onChange={(e) => setFilters({ ...filters, area: e.target.value })}
              placeholder="Area (e.g. Mirpur, Mohakhali)"
              className="px-3.5 py-2.5 rounded-xl border border-slate-200"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs items-center">
            <select
              value={filters.specialty}
              onChange={(e) => setFilters({ ...filters, specialty: e.target.value })}
              className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white"
            >
              <option value="">All Specialties</option>
              {(meta.serviceCategories || []).map((sc) => (
                <option key={sc.id} value={sc.id}>{sc.name}</option>
              ))}
            </select>

            <select
              value={filters.vehicleCategory}
              onChange={(e) => setFilters({ ...filters, vehicleCategory: e.target.value })}
              className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white"
            >
              <option value="">All Vehicle Categories</option>
              {(meta.machineCategories || []).map((mc) => (
                <option key={mc.id} value={mc.id}>{mc.name}</option>
              ))}
            </select>

            <input
              type="text"
              value={filters.brand}
              onChange={(e) => setFilters({ ...filters, brand: e.target.value })}
              placeholder="Supported brand (e.g. Toyota, Yamaha)"
              className="px-3.5 py-2.5 rounded-xl border border-slate-200"
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <select
                value={filters.sort}
                onChange={(e) => setFilters({ ...filters, sort: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-200 bg-white"
              >
                <option value="distance" disabled={!isGpsActive}>Nearest First (GPS)</option>
                <option value="rating">Top Rated</option>
                <option value="experience">Most Experienced</option>
              </select>
              <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={filters.availableOnly}
                  onChange={(e) => setFilters({ ...filters, availableOnly: e.target.checked })}
                />
                <span>Available Now</span>
              </label>
            </div>
          </div>
        </div>

        {/* Mechanics Grid */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-72 rounded-3xl bg-white border border-slate-200 animate-pulse" />
            ))}
          </div>
        ) : error ? (
          <div className="bg-white rounded-3xl p-8 border border-rose-200 text-center space-y-2">
            <p className="text-sm font-bold text-rose-700">{error}</p>
            <button onClick={loadMechanics} className="px-4 py-2 rounded-xl bg-[#14213D] text-white text-xs font-bold">
              Retry
            </button>
          </div>
        ) : mechanics.length === 0 ? (
          <div className="bg-white rounded-3xl p-12 border border-slate-200 text-center space-y-3">
            <Wrench className="w-10 h-10 text-slate-300 mx-auto" />
            <h3 className="font-heading font-bold text-lg text-[#14213D]">No verified mechanics matched</h3>
            <p className="text-xs text-slate-500">Adjust your city, specialty, or availability filters.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {mechanics.map((m) => (
              <div
                key={m.id}
                data-testid={`mechanic-card-${m.id}`}
                className="bg-white rounded-3xl p-5 border border-[#AEBBCB]/35 shadow-sm hover:shadow-lg transition-all flex flex-col justify-between space-y-4"
              >
                <div className="space-y-4">
                  <div className="flex items-start gap-3.5">
                    <img
                      src={m.profilePhotoUrl || 'https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=200&q=80'}
                      alt={m.fullName}
                      className="w-16 h-16 rounded-2xl object-cover border border-slate-200 shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {m.isVerified && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                            <ShieldCheck className="w-3 h-3" /> Verified
                          </span>
                        )}
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${m.isAvailable ? 'bg-sky-50 text-sky-700' : 'bg-slate-100 text-slate-500'}`}>
                          {m.isAvailable ? 'Available' : 'Busy'}
                        </span>
                        {m.distanceKm !== null && m.distanceKm !== undefined && (
                          <span data-testid={`mechanic-distance-${m.id}`} className="text-[10px] font-bold text-[#C5A46D] bg-[#14213D] px-2 py-0.5 rounded-full">
                            {m.distanceKm} km away
                          </span>
                        )}
                      </div>
                      <h3 className="font-heading font-bold text-base text-[#14213D] truncate mt-1">{m.fullName}</h3>
                      <p className="text-xs text-slate-500 truncate">{m.headline || 'Automotive Technician'}</p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs text-slate-600 bg-[#F3F5F8] px-3 py-2 rounded-xl">
                    <span className="flex items-center gap-1 truncate">
                      <MapPin className="w-3.5 h-3.5 text-[#C92A2A] shrink-0" />
                      {m.area}, {m.city}
                    </span>
                    <span className="font-bold text-[#14213D] shrink-0">{m.experienceYears} yrs exp</span>
                  </div>

                  {m.skills?.length > 0 && (
                    <div className="space-y-1.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Core Specialties</span>
                      {m.skills.slice(0, 2).map((sk) => (
                        <div key={sk.id} className="flex items-center justify-between text-xs">
                          <span className="font-medium text-slate-700 truncate pr-2">{sk.skillName}</span>
                          <span className="font-bold text-[#14213D] shrink-0">
                            {sk.pricingType === 'quotation' ? 'Quotation' : formatPrice(sk.baseFee)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center justify-between text-[11px] pt-2 border-t border-slate-100">
                    <span className="flex items-center gap-1 font-semibold text-amber-700">
                      <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                      {m.reviewsCount > 0 ? `${m.rating} (${m.reviewsCount} reviews)` : 'No reviews yet'}
                    </span>
                    <span className="text-slate-500">
                      {m.isIndependent ? 'Independent + Mobile' : 'Workshop Staff'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <Link
                    to={`/mechanics/${m.id}`}
                    className="flex-1 py-2.5 rounded-xl border border-[#14213D]/20 text-center text-xs font-bold text-[#14213D] hover:bg-slate-50 transition-colors"
                  >
                    Full Profile
                  </Link>
                  <Link
                    to={`/book-service?providerType=mechanic&mechanicId=${m.id}`}
                    className="flex-1 py-2.5 rounded-xl bg-[#C92A2A] hover:bg-[#A91F1F] text-white text-center text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    <span>Book Now</span>
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
