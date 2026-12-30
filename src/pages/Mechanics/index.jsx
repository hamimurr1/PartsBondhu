import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  MapPin, ShieldCheck, Star, Wrench, Search, Navigation, Calendar, Award, UserCheck,
  Loader2, AlertCircle, X, Building2, List, Map as MapIcon, LayoutGrid,
} from 'lucide-react';
import { marketplaceApi } from '../../services/marketplaceApi';
import { useMarketplace } from '../../context/MarketplaceContext';
import { useBrowserGeolocation } from '../../hooks/useBrowserGeolocation';
import ServiceNetworkMap from '../../components/map/ServiceNetworkMap';

const FALLBACK_CITIES = ['Dhaka', 'Gazipur', 'Narayanganj', 'Narsingdi', 'Cumilla', 'Chattogram', 'Sylhet'];

export default function MechanicsDiscoveryPage() {
  const navigate = useNavigate();
  const { formatPrice } = useMarketplace();
  const [mechanics, setMechanics] = useState([]);
  const [meta, setMeta] = useState({ serviceAreas: [], serviceCategories: [], machineCategories: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [viewMode, setViewMode] = useState('split'); // 'split' | 'list' | 'map'
  const [selectedMechanicId, setSelectedMechanicId] = useState(null);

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
    availableOnly: false,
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
      const list = res?.data?.mechanics || [];
      setMechanics(list);
      setSelectedMechanicId((prev) => (list.some((m) => m.id === prev) ? prev : null));
    } catch (err) {
      setError(
        err.isNetworkError
          ? 'Could not reach the PartsBondhu backend API. Check your internet connection or verify the API server is running and allows this origin (CORS), then click Retry.'
          : err.message || 'Unable to load verified mechanics right now.'
      );
      setMechanics([]);
    } finally {
      setLoading(false);
    }
  }, [filters, isGpsActive, gpsCoords]);

  useEffect(() => {
    loadMechanics();
  }, [loadMechanics]);

  const uniqueCities = useMemo(() => {
    const fromMeta = [...new Set((meta.serviceAreas || []).map((a) => a.city))];
    return fromMeta.length > 0 ? fromMeta : FALLBACK_CITIES;
  }, [meta.serviceAreas]);

  const demoCount = useMemo(() => mechanics.filter((m) => m.isDemo).length, [mechanics]);

  const handleResetFilters = () => {
    clearLocation();
    setSelectedMechanicId(null);
    setFilters({
      search: '',
      city: '',
      area: '',
      specialty: '',
      vehicleCategory: '',
      brand: '',
      availableOnly: false,
      independentOnly: false,
      sort: 'rating',
    });
  };

  const handleMarkerSelect = useCallback((provider) => {
    setSelectedMechanicId(provider.id);
    const el = document.querySelector(`[data-testid="mechanic-card-${provider.id}"]`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, []);

  const handleOpenProfile = useCallback((provider) => {
    navigate(`/mechanics/${encodeURIComponent(provider.id)}`);
  }, [navigate]);

  return (
    <div className="bg-[#F3F5F8] min-h-screen py-8 sm:py-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Hero Header */}
        <div className="bg-[#14213D] text-white rounded-3xl p-6 sm:p-9 border border-[#AEBBCB]/20 shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#C92A2A]/20 border border-[#C92A2A]/40 text-[11px] font-bold uppercase tracking-wider text-red-300">
              <Award className="w-3.5 h-3.5" /> Certified Automotive Technicians
            </span>
            <h1 className="font-heading font-bold text-3xl sm:text-4xl tracking-tight text-white">
              Independent &amp; Garage Mechanics
            </h1>
            <p className="text-sm text-[#AEBBCB] leading-relaxed">
              Book specialist mechanics across Dhaka, Gazipur, Narayanganj, Narsingdi, Cumilla &amp; Chattogram sorted by live GPS proximity or specialty filters.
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
                  <span>Detecting GPS...</span>
                </>
              ) : (
                <>
                  <Navigation className="w-4 h-4" />
                  <span>{isGpsActive ? 'Refresh GPS Location' : 'Use My Current Location'}</span>
                </>
              )}
            </button>

            {isGpsActive && (
              <button
                type="button"
                onClick={clearLocation}
                className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/20 text-xs font-bold"
              >
                <X className="w-3.5 h-3.5" /> City Filter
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

        {/* Garage / Mechanic Tabs + View Mode Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex p-1 rounded-2xl bg-white border border-[#AEBBCB]/40 shadow-sm text-xs font-bold">
            <Link
              to="/garages"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-slate-600 hover:text-[#14213D] hover:bg-slate-50 transition-colors"
            >
              <Building2 className="w-4 h-4" />
              <span>Garages</span>
            </Link>
            <Link
              to="/mechanics"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#14213D] text-white shadow-sm"
            >
              <UserCheck className="w-4 h-4" />
              <span>Mechanics ({mechanics.length})</span>
            </Link>
          </div>

          <div className="flex items-center gap-3">
            {demoCount > 0 && (
              <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-bold">
                <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
                Includes {demoCount} DEMO/SAMPLE profile{demoCount === 1 ? '' : 's'}
              </span>
            )}

            <div className="inline-flex p-1 rounded-2xl bg-white border border-[#AEBBCB]/40 shadow-sm text-xs font-bold">
              <button
                type="button"
                onClick={() => setViewMode('split')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl transition-colors ${viewMode === 'split' ? 'bg-[#C92A2A] text-white' : 'text-slate-600 hover:bg-slate-50'}`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Map + List</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl transition-colors ${viewMode === 'list' ? 'bg-[#C92A2A] text-white' : 'text-slate-600 hover:bg-slate-50'}`}
              >
                <List className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">List</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('map')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl transition-colors ${viewMode === 'map' ? 'bg-[#C92A2A] text-white' : 'text-slate-600 hover:bg-slate-50'}`}
              >
                <MapIcon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Map</span>
              </button>
            </div>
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
                <strong>GPS Active:</strong> Sorted by distance from ({gpsCoords.lat.toFixed(5)}, {gpsCoords.lng.toFixed(5)}).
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

        {/* Filters */}
        <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#AEBBCB]/35 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              {isGpsActive
                ? 'Showing GPS distance-sorted mechanics'
                : `Showing ${mechanics.length} mechanic listing${mechanics.length === 1 ? '' : 's'}${filters.city ? ` in ${filters.city}` : ' across Bangladesh'}`}
            </span>
            {(filters.city || filters.area || filters.search || filters.specialty || filters.vehicleCategory || filters.brand || filters.availableOnly || filters.independentOnly || isGpsActive) && (
              <button type="button" onClick={handleResetFilters} className="text-[11px] font-bold text-[#C92A2A] hover:underline">
                Reset All Filters
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className="relative lg:col-span-2">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="text"
                aria-label="Search mechanics by name, skill, or area"
                value={filters.search}
                onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                placeholder="Search mechanic name, skill (EFI, clutch, AC, bike), or area..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-[#14213D]"
              />
            </div>

            <select
              value={filters.city}
              onChange={(e) => setFilters({ ...filters, city: e.target.value })}
              className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white"
            >
              <option value="">All Cities</option>
              {uniqueCities.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>

            <input
              type="text"
              aria-label="Filter mechanics by area"
              value={filters.area}
              onChange={(e) => setFilters({ ...filters, area: e.target.value })}
              placeholder="Area (e.g. Mirpur, Gulistan, Cumilla)"
              className="px-3.5 py-2.5 rounded-xl border border-slate-200"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs items-center">
            <select
              value={filters.specialty}
              onChange={(e) => setFilters({ ...filters, specialty: e.target.value })}
              className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white"
            >
              <option value="">All Service Specialties</option>
              {(meta.serviceCategories || []).map((sc) => (
                <option key={sc.id} value={sc.id}>{sc.name}</option>
              ))}
            </select>

            <select
              value={filters.vehicleCategory}
              onChange={(e) => setFilters({ ...filters, vehicleCategory: e.target.value })}
              className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white"
            >
              <option value="">All Vehicle Types</option>
              {(meta.machineCategories || []).map((mc) => (
                <option key={mc.id} value={mc.id}>{mc.name}</option>
              ))}
            </select>

            <input
              type="text"
              aria-label="Filter mechanics by supported vehicle brand"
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

        {/* Synchronized Interactive Map */}
        {(viewMode === 'split' || viewMode === 'map') && (
          <ServiceNetworkMap
            userLocation={isGpsActive ? gpsCoords : null}
            accuracyMeters={accuracyMeters}
            providers={mechanics}
            providerKind="mechanic"
            selectedCity={filters.city}
            selectedProviderId={selectedMechanicId}
            onSelectProvider={handleMarkerSelect}
            onOpenProfile={handleOpenProfile}
            heightClass={viewMode === 'map' ? 'h-[480px] sm:h-[560px]' : 'h-[320px] sm:h-[380px] lg:h-[400px]'}
            emptyHint={error ? 'Unable to load mechanic markers due to an API error.' : 'No mechanics matched your filters — reset filters to view all locations.'}
          />
        )}

        {/* Mechanics Grid */}
        {viewMode !== 'map' && (
          loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div key={n} className="bg-white rounded-3xl p-5 border border-slate-200 space-y-4 animate-pulse">
                  <div className="flex items-center gap-3">
                    <div className="w-16 h-16 rounded-2xl bg-slate-200 shrink-0" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3 bg-slate-200 rounded w-1/3" />
                      <div className="h-4 bg-slate-200 rounded w-2/3" />
                      <div className="h-3 bg-slate-100 rounded w-3/4" />
                    </div>
                  </div>
                  <div className="h-9 bg-slate-100 rounded-xl" />
                  <div className="h-10 bg-slate-100 rounded-xl" />
                  <div className="flex gap-2">
                    <div className="h-9 bg-slate-200 rounded-xl flex-1" />
                    <div className="h-9 bg-slate-200 rounded-xl flex-1" />
                  </div>
                </div>
              ))}
            </div>
          ) : error ? (
            <div className="bg-white rounded-3xl p-8 sm:p-10 border border-rose-200 text-center space-y-3 shadow-sm">
              <AlertCircle className="w-10 h-10 text-rose-500 mx-auto" />
              <h3 className="font-heading font-bold text-lg text-rose-800">Failed to Load Mechanics</h3>
              <p className="text-xs text-rose-700 max-w-lg mx-auto">{error}</p>
              <button
                type="button"
                onClick={loadMechanics}
                className="px-5 py-2.5 rounded-xl bg-[#14213D] hover:bg-[#C92A2A] text-white text-xs font-bold transition-colors"
              >
                Retry Loading Mechanics
              </button>
            </div>
          ) : mechanics.length === 0 ? (
            <div className="bg-white rounded-3xl p-12 border border-slate-200 text-center space-y-3">
              <Wrench className="w-10 h-10 text-slate-300 mx-auto" />
              <h3 className="font-heading font-bold text-lg text-[#14213D]">No mechanics matched your search</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Try clearing your city, specialty, or availability filters, or explore verified garages instead.
              </p>
              <div className="flex flex-wrap justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-[#14213D] hover:bg-slate-50"
                >
                  Reset Filters
                </button>
                <Link to="/garages" className="px-4 py-2 rounded-xl bg-[#C92A2A] text-white text-xs font-bold">
                  Browse Garages
                </Link>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {mechanics.map((m) => {
                const isSelected = selectedMechanicId === m.id;
                return (
                  <div
                    key={m.id}
                    data-testid={`mechanic-card-${m.id}`}
                    onClick={() => setSelectedMechanicId(m.id)}
                    className={`bg-white rounded-3xl p-5 border shadow-sm hover:shadow-lg transition-all flex flex-col justify-between space-y-4 cursor-pointer ${
                      isSelected ? 'border-[#C92A2A] ring-2 ring-[#C92A2A]/25' : 'border-[#AEBBCB]/35'
                    }`}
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
                            {m.isDemo && (
                              <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-black">
                                DEMO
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

                      {/* Associated Garage */}
                      <div className="flex items-center gap-2 text-xs text-slate-600" onClick={(e) => e.stopPropagation()}>
                        <Building2 className="w-3.5 h-3.5 text-[#14213D] shrink-0" />
                        {m.associatedGarage ? (
                          <Link
                            to={`/garages/${m.associatedGarage.id}`}
                            className="font-semibold text-[#14213D] hover:text-[#C92A2A] hover:underline truncate"
                          >
                            {m.associatedGarage.name}
                          </Link>
                        ) : (
                          <span className="text-slate-500 font-medium">Independent / Mobile Specialist</span>
                        )}
                      </div>

                      {m.skills?.length > 0 && (
                        <div className="space-y-1.5">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Skills &amp; Specialties</span>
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
                        {m.reviewsCount > 0 && m.rating !== null ? (
                          <span className="flex items-center gap-1 font-semibold text-amber-700">
                            <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                            {m.rating} ({m.reviewsCount} reviews)
                          </span>
                        ) : (
                          <span className="text-slate-400 font-medium">No reviews yet</span>
                        )}
                        <span className="text-slate-500">
                          {m.isIndependent ? 'Independent + Mobile' : 'Workshop Staff'}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-1" onClick={(e) => e.stopPropagation()}>
                      <Link
                        to={`/mechanics/${m.id}`}
                        className="flex-1 py-2.5 rounded-xl border border-[#14213D]/20 text-center text-xs font-bold text-[#14213D] hover:bg-slate-50 transition-colors"
                      >
                        View Profile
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
                );
              })}
            </div>
          )
        )}
      </div>
    </div>
  );
}
