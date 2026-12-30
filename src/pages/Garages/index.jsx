import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  MapPin, ShieldCheck, Star, Clock, Wrench, Search, Navigation, Calendar, Building2,
  Loader2, AlertCircle, X, List, Map as MapIcon, LayoutGrid, UserCheck,
} from 'lucide-react';
import { marketplaceApi } from '../../services/marketplaceApi';
import { useMarketplace } from '../../context/MarketplaceContext';
import { useBrowserGeolocation } from '../../hooks/useBrowserGeolocation';
import ServiceNetworkMap from '../../components/map/ServiceNetworkMap';

const FALLBACK_CITIES = ['Dhaka', 'Gazipur', 'Narayanganj', 'Narsingdi', 'Cumilla', 'Chattogram', 'Sylhet'];

function formatGaragePriceRange(garage, formatPrice) {
  const pr = garage.priceRange;
  if (pr && pr.min !== null && pr.max !== null) {
    if (pr.min === pr.max) return formatPrice(pr.min);
    return `${formatPrice(pr.min)} – ${formatPrice(pr.max)}`;
  }
  const prices = (garage.services || [])
    .map((s) => Number(s.price))
    .filter((n) => Number.isFinite(n) && n > 0);
  if (prices.length > 0) {
    const min = Math.min(...prices);
    const max = Math.max(...prices);
    return min === max ? formatPrice(min) : `${formatPrice(min)} – ${formatPrice(max)}`;
  }
  return pr?.hasQuotation ? 'Custom Quotation' : 'Price on inspection';
}

export default function GaragesDiscoveryPage() {
  const navigate = useNavigate();
  const { formatPrice } = useMarketplace();
  const [garages, setGarages] = useState([]);
  const [meta, setMeta] = useState({ serviceAreas: [], serviceCategories: [], machineCategories: [], brands: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [viewMode, setViewMode] = useState('split'); // 'split' | 'list' | 'map'
  const [selectedGarageId, setSelectedGarageId] = useState(null);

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
    serviceCategory: '',
    vehicleCategory: '',
    brand: '',
    availableOnly: false,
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

  const loadGarages = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await marketplaceApi.getGarages({
        ...filters,
        lat: isGpsActive ? gpsCoords.lat : '',
        lng: isGpsActive ? gpsCoords.lng : '',
        sort: isGpsActive ? filters.sort : (filters.sort === 'distance' ? 'rating' : filters.sort),
      });
      const list = res?.data?.garages || [];
      setGarages(list);
      setSelectedGarageId((prev) => (list.some((g) => g.id === prev) ? prev : null));
    } catch (err) {
      setError(
        err.isNetworkError
          ? 'Could not reach the PartsBondhu backend API. Check your internet connection or verify the API server is running and allows this origin (CORS), then click Retry.'
          : err.message || 'Unable to load verified garages right now.'
      );
      setGarages([]);
    } finally {
      setLoading(false);
    }
  }, [filters, isGpsActive, gpsCoords]);

  useEffect(() => {
    loadGarages();
  }, [loadGarages]);

  const uniqueCities = useMemo(() => {
    const fromMeta = [...new Set((meta.serviceAreas || []).map((a) => a.city))];
    return fromMeta.length > 0 ? fromMeta : FALLBACK_CITIES;
  }, [meta.serviceAreas]);

  const demoCount = useMemo(() => garages.filter((g) => g.isDemo).length, [garages]);

  const handleResetFilters = () => {
    clearLocation();
    setSelectedGarageId(null);
    setFilters({
      search: '',
      city: '',
      area: '',
      serviceCategory: '',
      vehicleCategory: '',
      brand: '',
      availableOnly: false,
      sort: 'rating',
    });
  };

  const handleMarkerSelect = useCallback((provider) => {
    setSelectedGarageId(provider.id);
    const el = document.querySelector(`[data-testid="garage-card-${provider.id}"]`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, []);

  const handleOpenProfile = useCallback((provider) => {
    navigate(`/garages/${encodeURIComponent(provider.id)}`);
  }, [navigate]);

  return (
    <div className="bg-[#F3F5F8] min-h-screen py-8 sm:py-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Hero Banner */}
        <div className="bg-[#14213D] text-white rounded-3xl p-6 sm:p-9 border border-[#AEBBCB]/20 shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#C92A2A]/20 border border-[#C92A2A]/40 text-[11px] font-bold uppercase tracking-wider text-red-300">
              <ShieldCheck className="w-3.5 h-3.5" />
              Bangladesh Automotive Service Network
            </span>
            <h1 className="font-heading font-bold text-3xl sm:text-4xl tracking-tight text-white">
              Garages &amp; Automotive Workshops
            </h1>
            <p className="text-sm text-[#AEBBCB] leading-relaxed">
              Discover active workshops across Dhaka, Gazipur, Narayanganj, Narsingdi, Cumilla &amp; Chattogram — sorted by live GPS proximity or location filters.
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
              to="/register?role=garage_owner"
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#C92A2A] hover:bg-[#A91F1F] text-white text-xs font-bold transition-colors"
            >
              <Building2 className="w-4 h-4" />
              <span>Register Garage</span>
            </Link>
          </div>
        </div>

        {/* Garage / Mechanic Tabs + View Mode Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex p-1 rounded-2xl bg-white border border-[#AEBBCB]/40 shadow-sm text-xs font-bold">
            <Link
              to="/garages"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#14213D] text-white shadow-sm"
            >
              <Building2 className="w-4 h-4" />
              <span>Garages ({garages.length})</span>
            </Link>
            <Link
              to="/mechanics"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-slate-600 hover:text-[#14213D] hover:bg-slate-50 transition-colors"
            >
              <UserCheck className="w-4 h-4" />
              <span>Mechanics</span>
            </Link>
          </div>

          <div className="flex items-center gap-3">
            {demoCount > 0 && (
              <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-bold">
                <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
                Includes {demoCount} DEMO/SAMPLE listing{demoCount === 1 ? '' : 's'}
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

        {/* Location Mode Banners */}
        {geoStatus === 'locating' && (
          <div className="bg-sky-50 border border-sky-200 text-sky-900 rounded-2xl px-4 py-3 text-xs font-semibold flex items-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-sky-600 shrink-0" />
            <span>Requesting browser location permission to calculate distances to nearby garages...</span>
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

        {/* Search & Filters */}
        <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#AEBBCB]/35 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              {isGpsActive
                ? 'Showing GPS distance-sorted garages'
                : `Showing ${garages.length} garage listing${garages.length === 1 ? '' : 's'}${filters.city ? ` in ${filters.city}` : ' across Bangladesh'}`}
            </span>
            {(filters.city || filters.area || filters.search || filters.serviceCategory || filters.vehicleCategory || filters.brand || filters.availableOnly || isGpsActive) && (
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
                aria-label="Search garages by name, service, or location"
                value={filters.search}
                onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                placeholder="Search garage name, service, location (e.g. Mirpur, Gulistan, Cumilla)..."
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
              aria-label="Filter garages by area"
              value={filters.area}
              onChange={(e) => setFilters({ ...filters, area: e.target.value })}
              placeholder="Area (e.g. Mirpur, Dhanmondi, Gulistan)"
              className="px-3.5 py-2.5 rounded-xl border border-slate-200"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <select
              value={filters.serviceCategory}
              onChange={(e) => setFilters({ ...filters, serviceCategory: e.target.value })}
              className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white"
            >
              <option value="">All Service Categories</option>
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
              aria-label="Filter garages by vehicle brand"
              value={filters.brand}
              onChange={(e) => setFilters({ ...filters, brand: e.target.value })}
              placeholder="Vehicle brand (e.g. Toyota, Yamaha)"
              className="px-3.5 py-2.5 rounded-xl border border-slate-200"
            />

            <div className="flex items-center justify-between gap-2">
              <select
                value={filters.sort}
                onChange={(e) => setFilters({ ...filters, sort: e.target.value })}
                className="flex-1 px-3 py-2.5 rounded-xl border border-slate-200 bg-white"
              >
                <option value="distance" disabled={!isGpsActive}>Nearest First (GPS)</option>
                <option value="rating">Highest Rated</option>
                <option value="newest">Recently Added</option>
              </select>
              <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={filters.availableOnly}
                  onChange={(e) => setFilters({ ...filters, availableOnly: e.target.checked })}
                />
                <span>Has Services</span>
              </label>
            </div>
          </div>
        </div>

        {/* Synchronized Interactive Map */}
        {(viewMode === 'split' || viewMode === 'map') && (
          <ServiceNetworkMap
            userLocation={isGpsActive ? gpsCoords : null}
            accuracyMeters={accuracyMeters}
            providers={garages}
            providerKind="garage"
            selectedCity={filters.city}
            selectedProviderId={selectedGarageId}
            onSelectProvider={handleMarkerSelect}
            onOpenProfile={handleOpenProfile}
            heightClass={viewMode === 'map' ? 'h-[480px] sm:h-[560px]' : 'h-[320px] sm:h-[380px] lg:h-[400px]'}
            emptyHint={error ? 'Unable to load garage markers due to an API error.' : 'No garages matched your filters — reset filters to view all locations.'}
          />
        )}

        {/* Listings */}
        {viewMode !== 'map' && (
          loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div key={n} className="bg-white rounded-3xl border border-slate-200 overflow-hidden animate-pulse">
                  <div className="h-40 bg-slate-200" />
                  <div className="p-5 space-y-3">
                    <div className="h-4 bg-slate-200 rounded w-3/4" />
                    <div className="h-3 bg-slate-100 rounded w-1/2" />
                    <div className="h-10 bg-slate-100 rounded" />
                    <div className="flex gap-2 pt-2">
                      <div className="h-9 bg-slate-200 rounded-xl flex-1" />
                      <div className="h-9 bg-slate-200 rounded-xl flex-1" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : error ? (
            <div className="bg-white rounded-3xl p-8 sm:p-10 border border-rose-200 text-center space-y-3 shadow-sm">
              <AlertCircle className="w-10 h-10 text-rose-500 mx-auto" />
              <h3 className="font-heading font-bold text-lg text-rose-800">Failed to Load Garages</h3>
              <p className="text-xs text-rose-700 max-w-lg mx-auto">{error}</p>
              <button
                type="button"
                onClick={loadGarages}
                className="px-5 py-2.5 rounded-xl bg-[#14213D] hover:bg-[#C92A2A] text-white text-xs font-bold transition-colors"
              >
                Retry Loading Garages
              </button>
            </div>
          ) : garages.length === 0 ? (
            <div className="bg-white rounded-3xl p-12 border border-slate-200 text-center space-y-3">
              <Wrench className="w-10 h-10 text-slate-300 mx-auto" />
              <h3 className="font-heading font-bold text-lg text-[#14213D]">No garages matched your current search</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Try clearing your area, service category, or vehicle filters to see active workshops across Bangladesh, or browse mechanics instead.
              </p>
              <div className="flex flex-wrap justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-[#14213D] hover:bg-slate-50"
                >
                  Reset Filters
                </button>
                <Link to="/mechanics" className="px-4 py-2 rounded-xl bg-[#C92A2A] text-white text-xs font-bold">
                  Browse Mechanics
                </Link>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {garages.map((g) => {
                const isSelected = selectedGarageId === g.id;
                return (
                  <div
                    key={g.id}
                    data-testid={`garage-card-${g.id}`}
                    onClick={() => setSelectedGarageId(g.id)}
                    className={`bg-white rounded-3xl border overflow-hidden shadow-sm hover:shadow-lg transition-all flex flex-col justify-between cursor-pointer ${
                      isSelected ? 'border-[#C92A2A] ring-2 ring-[#C92A2A]/25' : 'border-[#AEBBCB]/35'
                    }`}
                  >
                    <div>
                      <div className="relative h-40 bg-[#14213D] overflow-hidden">
                        {g.coverImageUrl ? (
                          <img src={g.coverImageUrl} alt={g.name} className="w-full h-full object-cover opacity-85" />
                        ) : (
                          <div className="w-full h-full bg-gradient-to-br from-[#14213D] to-[#252D3A]" />
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-[#14213D]/90 via-transparent to-transparent" />
                        <div className="absolute top-3 left-3 right-3 flex flex-wrap gap-1.5">
                          {g.isVerified && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500 text-white text-[10px] font-bold uppercase shadow">
                              <ShieldCheck className="w-3 h-3" /> Verified
                            </span>
                          )}
                          {g.isDemo && (
                            <span className="px-2.5 py-1 rounded-full bg-amber-400 text-[#14213D] text-[10px] font-black uppercase shadow">
                              DEMO / SAMPLE
                            </span>
                          )}
                          {g.distanceKm !== null && g.distanceKm !== undefined && (
                            <span data-testid={`garage-distance-${g.id}`} className="px-2.5 py-1 rounded-full bg-[#14213D]/90 text-[#C5A46D] border border-[#C5A46D]/40 text-[10px] font-bold">
                              {g.distanceKm} km away
                            </span>
                          )}
                        </div>
                        {g.logoUrl && (
                          <img
                            src={g.logoUrl}
                            alt={g.name}
                            className="w-14 h-14 rounded-2xl object-cover border-2 border-white shadow-md absolute bottom-3 left-4 bg-white"
                          />
                        )}
                      </div>

                      <div className="p-5 space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h3 className="font-heading font-bold text-base text-[#14213D] leading-snug">{g.name}</h3>
                            <p className="text-xs text-slate-500 flex items-center gap-1 mt-1">
                              <MapPin className="w-3.5 h-3.5 text-[#C92A2A] shrink-0" />
                              <span className="truncate">{g.area}, {g.city}</span>
                            </p>
                          </div>
                          {g.reviewsCount > 0 && g.rating !== null ? (
                            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-50 text-amber-700 border border-amber-200 text-xs font-bold shrink-0">
                              <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                              {g.rating} ({g.reviewsCount})
                            </span>
                          ) : (
                            <span className="text-[10px] px-2 py-1 rounded-lg bg-slate-100 text-slate-500 font-semibold shrink-0">
                              No ratings yet
                            </span>
                          )}
                        </div>

                        <p className="text-xs text-slate-600 line-clamp-2">{g.description || g.address}</p>

                        <div className="grid grid-cols-1 gap-1.5 text-[11px] bg-[#F3F5F8] px-3 py-2 rounded-xl">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-slate-500 font-semibold">Price Range</span>
                            <span className="font-bold text-[#14213D]">{formatGaragePriceRange(g, formatPrice)}</span>
                          </div>
                          <div className="flex items-center gap-1.5 text-slate-600">
                            <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span className="truncate">{g.openingHours}</span>
                          </div>
                        </div>

                        {(g.services || []).length > 0 && (
                          <div className="space-y-1.5 pt-2 border-t border-slate-100">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                              Available Services ({g.services.length})
                            </span>
                            {g.services.slice(0, 2).map((s) => (
                              <div key={s.id} className="flex items-center justify-between text-xs">
                                <span className="text-slate-700 font-medium truncate pr-2">{s.serviceName}</span>
                                <span className="font-bold text-[#14213D] shrink-0">
                                  {s.pricingType === 'quotation'
                                    ? 'Quotation'
                                    : `${s.pricingType === 'starting_from' ? 'From ' : ''}${formatPrice(s.price)}`}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="px-5 pb-5 pt-2 flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                      <Link
                        to={`/garages/${g.id}`}
                        className="flex-1 py-2.5 rounded-xl border border-[#14213D]/20 text-center text-xs font-bold text-[#14213D] hover:bg-slate-50 transition-colors"
                      >
                        View Details
                      </Link>
                      <Link
                        to={`/book-service?providerType=garage&garageId=${g.id}`}
                        className="flex-1 py-2.5 rounded-xl bg-[#C92A2A] hover:bg-[#A91F1F] text-white text-center text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <Calendar className="w-3.5 h-3.5" />
                        <span>Book Service</span>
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
