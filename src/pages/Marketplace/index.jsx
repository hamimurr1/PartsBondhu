import React, { useState, useMemo, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { 
  Filter, Grid, List, Search, SlidersHorizontal, 
  X, Check, RotateCcw, ArrowUpDown, ChevronDown, 
  ShieldCheck, Wrench, Sparkles, CheckCircle2, MapPin
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import Breadcrumbs from '../../components/common/Breadcrumbs';
import ProductCard from '../../components/products/ProductCard';
import { MACHINE_TYPES, BRANDS_BY_MACHINE, SUBSYSTEMS } from '../../data/mockData';
import { useMarketplace } from '../../context/MarketplaceContext';

export default function MarketplacePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { products, formatPrice, language } = useMarketplace();

  // Search params initial state
  const initialSearch = searchParams.get('search') || '';
  const initialCategory = searchParams.get('category') || '';
  const initialBrand = searchParams.get('brand') || '';
  const initialModel = searchParams.get('model') || '';
  const initialSubsystem = searchParams.get('subsystem') || '';
  const initialCondition = searchParams.get('condition') || '';
  const initialLocation = searchParams.get('location') || '';

  // Local filter states
  const [searchTerm, setSearchTerm] = useState(initialSearch);
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [selectedBrand, setSelectedBrand] = useState(initialBrand);
  const [selectedModel, setSelectedModel] = useState(initialModel);
  const [selectedCondition, setSelectedCondition] = useState(initialCondition); // '' | 'new' | 'used'
  const [selectedSubsystem, setSelectedSubsystem] = useState(initialSubsystem);
  const [selectedLocation, setSelectedLocation] = useState(initialLocation);
  const [onlyVerified, setOnlyVerified] = useState(false);
  const [onlyInStock, setOnlyInStock] = useState(false);
  const [maxPrice, setMaxPrice] = useState(100000);
  const [sortBy, setSortBy] = useState('popular'); // 'popular' | 'price-asc' | 'price-desc' | 'rating'
  const [viewMode, setViewMode] = useState('grid'); // 'grid' | 'list'
  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);

  // Sync ALL filter params cleanly when URL changes externally (prevents stale filters)
  useEffect(() => {
    setSelectedCategory(searchParams.get('category') || '');
    setSearchTerm(searchParams.get('search') || '');
    setSelectedBrand(searchParams.get('brand') || '');
    setSelectedModel(searchParams.get('model') || '');
    setSelectedSubsystem(searchParams.get('subsystem') || '');
    setSelectedCondition(searchParams.get('condition') || '');
    setSelectedLocation(searchParams.get('location') || '');
    setCurrentPage(1);
  }, [searchParams]);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 9;

  // Available brands for the currently selected machine (extract brand names)
  const availableBrands = useMemo(() => {
    if (selectedCategory && BRANDS_BY_MACHINE[selectedCategory]) {
      return Array.from(new Set(BRANDS_BY_MACHINE[selectedCategory].map(b => typeof b === 'string' ? b : b.name)));
    }
    const all = Object.values(BRANDS_BY_MACHINE).flat().map(b => typeof b === 'string' ? b : b.name);
    return Array.from(new Set(all));
  }, [selectedCategory]);

  // Filter products
  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      // Search query (matches name, Bangla name, brand, partNumber, model)
      if (searchTerm) {
        const query = searchTerm.toLowerCase().trim();
        const matchesName = p.name.toLowerCase().includes(query) || (p.nameBn && p.nameBn.toLowerCase().includes(query));
        const matchesBrand = p.brand.toLowerCase().includes(query);
        const matchesPartNum = p.partNumber.toLowerCase().includes(query);
        const matchesModel = p.model.toLowerCase().includes(query);
        if (!matchesName && !matchesBrand && !matchesPartNum && !matchesModel) return false;
      }

      // Machine category
      if (selectedCategory && p.machineType !== selectedCategory) return false;

      // Brand (case-insensitive against slug or display name)
      if (selectedBrand) {
        const bSel = selectedBrand.toLowerCase();
        const bMatch =
          (p.brand || '').toLowerCase() === bSel ||
          (p.brandName || '').toLowerCase() === bSel;
        if (!bMatch) return false;
      }

      // Model (matches primary model or compatibility list)
      if (selectedModel) {
        const mSel = selectedModel.toLowerCase();
        const mMatch =
          (p.model || '').toLowerCase().includes(mSel) ||
          (Array.isArray(p.compatibility) &&
            p.compatibility.some((c) => (c.model || c.model_name || '').toLowerCase().includes(mSel)));
        if (!mMatch) return false;
      }

      // Condition: New vs Used
      if (selectedCondition && p.condition !== selectedCondition) return false;

      // Subsystem
      if (selectedSubsystem && p.subsystem !== selectedSubsystem) return false;

      // Location
      if (selectedLocation) {
        const pLoc = p.seller?.location?.toLowerCase() || '';
        if (!pLoc.includes(selectedLocation.toLowerCase())) return false;
      }

      // Verified merchant filter
      if (onlyVerified && !p.seller?.verified) return false;

      // In-Stock only filter
      if (onlyInStock && (!p.inStock || Number(p.stockCount ?? 0) <= 0)) return false;

      // Price threshold
      if (p.price > maxPrice) return false;

      return true;
    }).sort((a, b) => {
      if (sortBy === 'price-asc') return a.price - b.price;
      if (sortBy === 'price-desc') return b.price - a.price;
      if (sortBy === 'rating') return b.rating - a.rating;
      return (b.isPopular ? 1 : 0) - (a.isPopular ? 1 : 0);
    });
  }, [products, searchTerm, selectedCategory, selectedBrand, selectedModel, selectedCondition, selectedSubsystem, selectedLocation, onlyVerified, onlyInStock, maxPrice, sortBy]);

  // Paginated items
  const totalPages = Math.ceil(filteredProducts.length / itemsPerPage);
  const paginatedProducts = filteredProducts.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const resetFilters = () => {
    setSearchTerm('');
    setSelectedCategory('');
    setSelectedBrand('');
    setSelectedModel('');
    setSelectedCondition('');
    setSelectedSubsystem('');
    setSelectedLocation('');
    setOnlyVerified(false);
    setOnlyInStock(false);
    setMaxPrice(100000);
    setSearchParams({});
    setCurrentPage(1);
  };

  const activeFiltersCount = [
    searchTerm, selectedCategory, selectedBrand, selectedModel, selectedCondition, selectedSubsystem, selectedLocation, onlyVerified, onlyInStock
  ].filter(Boolean).length;

  const quickSearchTags = [
    'Brake Pads', 'Fuel Injector', 'Hydraulic Pump', 'Clutch Plate', 'Oil Filter', 'Piston'
  ];

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 font-sans">
      
      {/* Editorial Breadcrumbs */}
      <Breadcrumbs
        items={[
          { label: 'Marketplace', href: '/marketplace' },
          ...(selectedCategory ? [{ label: MACHINE_TYPES.find(m => m.id === selectedCategory)?.name || selectedCategory }] : []),
          ...(selectedBrand ? [{ label: selectedBrand.toUpperCase() }] : [])
        ]}
      />

      {/* =========================================================================
          SECTION 1: EDITORIAL AUTOMOTIVE MARKETPLACE HEADER
          Design: Midnight Navy (#14213D) accent, Space Grotesk typography, Racing Red (#C92A2A) accents
         ========================================================================= */}
      <div className="bg-[#14213D] text-white rounded-3xl p-6 sm:p-10 border border-[#252D3A] shadow-panel relative overflow-hidden">
        {/* Subtle Engineering Grid Line Overlay */}
        <div className="absolute inset-0 tech-grid-dark opacity-35 pointer-events-none" />
        <div className="absolute -right-20 -bottom-20 w-80 h-80 rounded-full bg-[#C92A2A]/15 blur-3xl pointer-events-none" />
        <div className="absolute -left-10 -top-10 w-60 h-60 rounded-full bg-[#C5A46D]/10 blur-3xl pointer-events-none" />

        <div className="relative z-10 max-w-4xl space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-[#252D3A]/90 border border-[#AEBBCB]/25 text-[#C92A2A] text-[11px] font-mono uppercase tracking-widest shadow-sm">
            <span className="w-1.5 h-1.5 rounded-full bg-[#C92A2A] shadow-[0_0_6px_#C92A2A]" />
            <span className="text-[#AEBBCB] font-bold">Automotive Discovery & Parts Index</span>
          </div>

          <h1 className="font-heading font-bold text-3xl sm:text-4xl text-[#F3F5F8] tracking-tight">
            Explore Automotive Parts
          </h1>

          <p className="text-sm text-[#AEBBCB] max-w-2xl leading-relaxed">
            Search verified OEM replacement components, tested salvage pulls, and specialized machinery assemblies from certified garages and wholesale merchants across Bangladesh.
          </p>

          {/* Prominent, Refined Automotive Search Bar */}
          <div className="pt-2 max-w-2xl">
            <div className="relative flex items-center bg-[#252D3A] rounded-2xl border border-[#AEBBCB]/30 focus-within:border-[#C92A2A] focus-within:ring-2 focus-within:ring-[#C92A2A]/30 focus-within:bg-[#1E2634] shadow-inner transition-all duration-200 p-1.5">
              <Search className="w-5 h-5 text-[#AEBBCB] ml-3 shrink-0 pointer-events-none transition-colors" />
              <input
                type="text"
                aria-label="Search spare parts by name, brand, model, or OEM part number"
                value={searchTerm}
                onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                placeholder="Search by part name, brand, model, or OEM part number..."
                className="w-full pl-3 pr-3 py-2 text-sm bg-transparent text-[#F3F5F8] placeholder-[#AEBBCB]/60 focus:outline-none"
              />
              {searchTerm && (
                <button
                  onClick={() => setSearchTerm('')}
                  className="p-1 rounded-full text-[#AEBBCB] hover:text-white mr-2 transition-colors"
                  title="Clear Search"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
              <button
                onClick={() => setCurrentPage(1)}
                className="px-5 py-2 rounded-xl bg-[#C92A2A] hover:bg-[#A91F1F] text-white text-xs font-semibold uppercase tracking-wider transition-all duration-200 shrink-0 shadow-sm border border-[#C92A2A]/40"
              >
                Search
              </button>
            </div>

            {/* Quick Keyword Chips */}
            <div className="flex flex-wrap items-center gap-2 pt-3 text-xs text-[#AEBBCB]">
              <span className="font-medium text-[11px] uppercase tracking-wider">Common Searches:</span>
              {quickSearchTags.map((tag) => (
                <button
                  key={tag}
                  onClick={() => { setSearchTerm(tag); setCurrentPage(1); }}
                  className="px-2.5 py-1 rounded-lg bg-[#252D3A]/70 hover:bg-[#252D3A] text-[#AEBBCB] hover:text-white border border-[#AEBBCB]/20 transition-colors text-[11px]"
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* =========================================================================
          SECTION 2: MARKETPLACE LAYOUT (FILTER SIDEBAR + PRODUCT GRID)
         ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* DESKTOP FILTER SIDEBAR (3 Columns) */}
        <aside className="hidden lg:block lg:col-span-3 space-y-6 bg-white rounded-2xl p-6 border border-[#AEBBCB]/40 shadow-card sticky top-24">
          <div className="flex items-center justify-between pb-3 border-b border-[#AEBBCB]/30">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-[#C92A2A]" />
              <h2 className="font-heading font-bold text-sm text-[#14213D] uppercase tracking-wider">
                Filters {activeFiltersCount > 0 && <span className="text-[#C92A2A]">({activeFiltersCount})</span>}
              </h2>
            </div>
            {activeFiltersCount > 0 && (
              <button
                onClick={resetFilters}
                className="text-xs text-[#5A667A] hover:text-[#C92A2A] flex items-center gap-1 transition-colors font-medium"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset All</span>
              </button>
            )}
          </div>

          {/* Filter 1: Machine Type */}
          <div className="space-y-2">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#5A667A]">
              Machine Category
            </label>
            <div className="space-y-1">
              <button
                onClick={() => { setSelectedCategory(''); setSelectedBrand(''); setCurrentPage(1); }}
                className={`w-full text-left px-3 py-2 rounded-xl text-xs font-medium flex items-center justify-between transition-all ${
                  !selectedCategory 
                    ? 'bg-[#14213D] text-white font-semibold shadow-sm' 
                    : 'text-[#182235] hover:bg-[#F3F5F8]'
                }`}
              >
                <span>All Machine Types</span>
                <span className={`text-[10px] font-mono ${!selectedCategory ? 'text-[#C92A2A]' : 'text-[#5A667A]'}`}>
                  {products.length}
                </span>
              </button>

              {MACHINE_TYPES.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => { setSelectedCategory(cat.id); setSelectedBrand(''); setCurrentPage(1); }}
                  className={`w-full text-left px-3 py-2 rounded-xl text-xs font-medium flex items-center justify-between transition-all ${
                    selectedCategory === cat.id 
                      ? 'bg-[#14213D] text-white font-semibold shadow-sm' 
                      : 'text-[#182235] hover:bg-[#F3F5F8]'
                  }`}
                >
                  <span className="truncate">{cat.name}</span>
                  <span className={`text-[10px] font-mono ${selectedCategory === cat.id ? 'text-[#C92A2A]' : 'text-[#5A667A]'}`}>
                    {(cat.productCount / 1000).toFixed(1)}k
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Filter 2: Part Condition (New vs Used) */}
          <div className="space-y-2 pt-4 border-t border-[#AEBBCB]/30">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#5A667A]">
              Part Condition
            </label>
            <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#F3F5F8] rounded-xl border border-[#AEBBCB]/30">
              <button
                onClick={() => { setSelectedCondition(''); setCurrentPage(1); }}
                className={`py-1.5 px-2 rounded-lg text-xs font-medium transition-all ${
                  !selectedCondition 
                    ? 'bg-white text-[#14213D] shadow-sm font-semibold' 
                    : 'text-[#5A667A] hover:text-[#182235]'
                }`}
              >
                All
              </button>
              <button
                onClick={() => { setSelectedCondition('new'); setCurrentPage(1); }}
                className={`py-1.5 px-2 rounded-lg text-xs font-medium transition-all ${
                  selectedCondition === 'new' 
                    ? 'bg-[#14213D] text-white shadow-sm font-semibold' 
                    : 'text-[#5A667A] hover:text-[#182235]'
                }`}
              >
                New OEM
              </button>
              <button
                onClick={() => { setSelectedCondition('used'); setCurrentPage(1); }}
                className={`py-1.5 px-2 rounded-lg text-xs font-medium transition-all ${
                  selectedCondition === 'used' 
                    ? 'bg-[#C92A2A] text-white shadow-sm font-semibold' 
                    : 'text-[#5A667A] hover:text-[#182235]'
                }`}
              >
                Used
              </button>
            </div>
          </div>

          {/* Filter 3: Brand Selector */}
          <div className="space-y-2 pt-4 border-t border-[#AEBBCB]/30">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#5A667A]">
              Vehicle / Machine Brand
            </label>
            <select
              value={selectedBrand}
              onChange={(e) => { setSelectedBrand(e.target.value); setCurrentPage(1); }}
              className="w-full py-2 px-3 rounded-xl border border-[#AEBBCB]/40 text-xs text-[#182235] bg-[#F3F5F8] focus:bg-white focus:outline-none focus:border-[#C92A2A] transition-colors cursor-pointer"
            >
              <option value="">All Brands</option>
              {availableBrands.map((b) => (
                <option key={b} value={b}>{b}</option>
              ))}
            </select>
          </div>

          {/* Filter 4: Subsystem / Component Type */}
          <div className="space-y-2 pt-4 border-t border-[#AEBBCB]/30">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#5A667A]">
              Component Subsystem
            </label>
            <select
              value={selectedSubsystem}
              onChange={(e) => { setSelectedSubsystem(e.target.value); setCurrentPage(1); }}
              className="w-full py-2 px-3 rounded-xl border border-[#AEBBCB]/40 text-xs text-[#182235] bg-[#F3F5F8] focus:bg-white focus:outline-none focus:border-[#C92A2A] transition-colors cursor-pointer"
            >
              <option value="">All Subsystems</option>
              {SUBSYSTEMS.map((sub) => (
                <option key={sub.id} value={sub.id}>
                  {sub.name}
                </option>
              ))}
            </select>
          </div>

          {/* Filter 5: Max Budget Range Slider */}
          <div className="space-y-2 pt-4 border-t border-[#AEBBCB]/30">
            <div className="flex items-center justify-between text-xs">
              <label className="text-[11px] font-bold uppercase tracking-wider text-[#5A667A]">Max Budget</label>
              <span className="font-heading font-bold text-[#C92A2A]">{formatPrice(maxPrice)}</span>
            </div>
            <input
              type="range"
              min="500"
              max="100000"
              step="500"
              value={maxPrice}
              onChange={(e) => setMaxPrice(Number(e.target.value))}
              className="w-full accent-[#C92A2A] cursor-pointer"
            />
            <div className="flex justify-between text-[10px] font-mono text-[#5A667A]">
              <span>৳500</span>
              <span>৳1,00,000+</span>
            </div>
          </div>

          {/* Filter 6: Regional Hub / City */}
          <div className="space-y-2 pt-4 border-t border-[#AEBBCB]/30">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#5A667A]">
              Seller Regional Hub
            </label>
            <select
              value={selectedLocation}
              onChange={(e) => { setSelectedLocation(e.target.value); setCurrentPage(1); }}
              className="w-full py-2 px-3 rounded-xl border border-[#AEBBCB]/40 text-xs text-[#182235] bg-[#F3F5F8] focus:bg-white focus:outline-none focus:border-[#C92A2A] transition-colors cursor-pointer"
            >
              <option value="">All Bangladesh Hubs</option>
              <option value="Dhaka">Dhaka (Bangshal, Dholai Khal, Mirpur)</option>
              <option value="Narayanganj">Narayanganj</option>
              <option value="Narsingdi">Narsingdi</option>
              <option value="Gazipur">Gazipur</option>
              <option value="Chattogram">Chattogram Hub</option>
              <option value="Cumilla">Cumilla</option>
            </select>
          </div>

          {/* Filter 7: Verified Merchants & In-Stock Toggles */}
          <div className="pt-4 border-t border-[#AEBBCB]/30 space-y-2.5">
            <label className="flex items-center gap-2.5 text-xs text-[#182235] cursor-pointer">
              <input
                type="checkbox"
                checked={onlyVerified}
                onChange={(e) => setOnlyVerified(e.target.checked)}
                className="w-4 h-4 rounded text-[#C92A2A] accent-[#C92A2A] focus:ring-0 cursor-pointer"
              />
              <span className="font-medium">Verified Merchants Only</span>
            </label>
            <label className="flex items-center gap-2.5 text-xs text-[#182235] cursor-pointer">
              <input
                type="checkbox"
                checked={onlyInStock}
                onChange={(e) => setOnlyInStock(e.target.checked)}
                className="w-4 h-4 rounded text-[#C92A2A] accent-[#C92A2A] focus:ring-0 cursor-pointer"
              />
              <span className="font-medium">In Stock Only</span>
            </label>
          </div>

        </aside>

        {/* PRODUCT LISTINGS AREA (9 Columns) */}
        <div className="lg:col-span-9 space-y-6">
          
          {/* Controls Bar: Sort, View mode toggle, Active count */}
          <div className="bg-white rounded-2xl p-4 border border-[#AEBBCB]/40 shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-xs text-[#5A667A]">
              <span className="font-heading font-bold text-[#14213D] text-sm">{filteredProducts.length}</span>
              <span>verified components discovered</span>
              {selectedCategory && (
                <span className="px-2 py-0.5 rounded-md bg-[#F3F5F8] text-[#14213D] text-[11px] font-medium border border-[#AEBBCB]/30">
                  Category: {MACHINE_TYPES.find(m => m.id === selectedCategory)?.name || selectedCategory}
                </span>
              )}
            </div>

            <div className="flex items-center gap-3 self-end sm:self-auto">
              {/* Mobile Filter Button */}
              <button
                onClick={() => setIsMobileFilterOpen(true)}
                className="lg:hidden flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#14213D] text-white text-xs font-semibold"
              >
                <Filter className="w-3.5 h-3.5" />
                <span>Filters {activeFiltersCount > 0 && `(${activeFiltersCount})`}</span>
              </button>

              {/* Sort selector */}
              <div className="flex items-center gap-1.5 text-xs">
                <span className="text-[#5A667A]">Sort:</span>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="py-1 px-2.5 rounded-xl border border-[#AEBBCB]/40 text-xs font-medium text-[#182235] bg-[#F3F5F8] focus:outline-none focus:border-[#C92A2A] cursor-pointer"
                >
                  <option value="popular">Most Popular</option>
                  <option value="price-asc">Price: Low to High</option>
                  <option value="price-desc">Price: High to Low</option>
                  <option value="rating">Highest Rated</option>
                </select>
              </div>

              {/* View mode toggle */}
              <div className="flex items-center rounded-xl border border-[#AEBBCB]/40 p-0.5 bg-[#F3F5F8]">
                <button
                  onClick={() => setViewMode('grid')}
                  className={`p-1.5 rounded-lg transition-all ${viewMode === 'grid' ? 'bg-white text-[#C92A2A] shadow-sm' : 'text-[#5A667A] hover:text-[#182235]'}`}
                  title="Grid View"
                >
                  <Grid className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setViewMode('list')}
                  className={`p-1.5 rounded-lg transition-all ${viewMode === 'list' ? 'bg-white text-[#C92A2A] shadow-sm' : 'text-[#5A667A] hover:text-[#182235]'}`}
                  title="List View"
                >
                  <List className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Active Filter Badges */}
          {activeFiltersCount > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-[#5A667A] font-medium">Applied:</span>
              {searchTerm && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white text-[#C92A2A] border border-[#C92A2A]/30 text-xs font-medium shadow-sm">
                  "{searchTerm}"
                  <button onClick={() => setSearchTerm('')}><X className="w-3 h-3" /></button>
                </span>
              )}
              {selectedCategory && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white text-[#14213D] border border-[#AEBBCB]/40 text-xs font-medium shadow-sm">
                  {MACHINE_TYPES.find(m => m.id === selectedCategory)?.name || selectedCategory}
                  <button onClick={() => setSelectedCategory('')}><X className="w-3 h-3" /></button>
                </span>
              )}
              {selectedBrand && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white text-[#14213D] border border-[#AEBBCB]/40 text-xs font-medium shadow-sm">
                  Brand: {selectedBrand}
                  <button onClick={() => setSelectedBrand('')}><X className="w-3 h-3" /></button>
                </span>
              )}
              {selectedModel && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white text-[#14213D] border border-[#AEBBCB]/40 text-xs font-medium shadow-sm">
                  Model: {selectedModel}
                  <button onClick={() => setSelectedModel('')}><X className="w-3 h-3" /></button>
                </span>
              )}
              {selectedSubsystem && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white text-[#14213D] border border-[#AEBBCB]/40 text-xs font-medium shadow-sm">
                  {SUBSYSTEMS.find(s => s.id === selectedSubsystem)?.name || selectedSubsystem}
                  <button onClick={() => setSelectedSubsystem('')}><X className="w-3 h-3" /></button>
                </span>
              )}
              {selectedCondition && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white text-[#14213D] border border-[#AEBBCB]/40 text-xs font-medium shadow-sm">
                  {selectedCondition === 'new' ? 'New OEM' : 'Reconditioned'}
                  <button onClick={() => setSelectedCondition('')}><X className="w-3 h-3" /></button>
                </span>
              )}
              {selectedLocation && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white text-[#14213D] border border-[#AEBBCB]/40 text-xs font-medium shadow-sm">
                  <MapPin className="w-3 h-3 text-[#C92A2A]" />
                  {selectedLocation}
                  <button onClick={() => setSelectedLocation('')}><X className="w-3 h-3" /></button>
                </span>
              )}
              {onlyVerified && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white text-[#14213D] border border-[#AEBBCB]/40 text-xs font-medium shadow-sm">
                  <ShieldCheck className="w-3 h-3 text-[#14213D]" />
                  Verified Only
                  <button onClick={() => setOnlyVerified(false)}><X className="w-3 h-3" /></button>
                </span>
              )}
              <button
                onClick={resetFilters}
                className="text-xs text-[#C92A2A] hover:underline font-semibold ml-2"
              >
                Clear All
              </button>
            </div>
          )}

          {/* Product Listings Display */}
          {paginatedProducts.length > 0 ? (
            <motion.div 
              layout
              initial="hidden"
              animate="visible"
              variants={{
                hidden: { opacity: 0 },
                visible: {
                  opacity: 1,
                  transition: { staggerChildren: 0.06 }
                }
              }}
              className={viewMode === 'grid' ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6' : 'space-y-4'}
            >
              {paginatedProducts.map((product) => (
                <motion.div
                  key={product.id}
                  layout
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: '-20px' }}
                  transition={{ duration: 0.35, ease: [0.25, 0.1, 0.25, 1.0] }}
                >
                  <ProductCard product={product} />
                </motion.div>
              ))}
            </motion.div>
          ) : (
            /* Refined Automotive Empty State */
            <div className="bg-white rounded-3xl border border-[#AEBBCB]/40 p-12 text-center space-y-4 shadow-card">
              <div className="w-16 h-16 rounded-2xl bg-[#F3F5F8] border border-[#AEBBCB]/30 text-[#C92A2A] flex items-center justify-center mx-auto">
                <Wrench className="w-8 h-8 text-[#C92A2A]" />
              </div>
              <div className="max-w-md mx-auto space-y-2">
                <h3 className="font-heading font-bold text-lg text-[#14213D]">
                  No Matching Automotive Components Found
                </h3>
                <p className="text-xs text-[#5A667A] leading-relaxed">
                  We couldn't find an exact catalog match with the applied filters. Try relaxing your search terms or raise your maximum budget slider.
                </p>
              </div>
              <div className="flex justify-center gap-3 pt-3">
                <button
                  onClick={resetFilters}
                  className="px-4 py-2.5 rounded-xl bg-[#F3F5F8] hover:bg-[#AEBBCB]/20 text-[#14213D] text-xs font-semibold transition-colors"
                >
                  Reset All Filters
                </button>
                <a
                  href="/rare-parts-request"
                  className="px-5 py-2.5 rounded-xl bg-[#C92A2A] hover:bg-[#A91F1F] text-white text-xs font-semibold shadow-sm transition-colors border border-[#C92A2A]/40"
                >
                  Submit Sourcing Request
                </a>
              </div>
            </div>
          )}

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-6">
              <button
                onClick={() => { setCurrentPage((p) => Math.max(1, p - 1)); window.scrollTo({ top: 300, behavior: 'smooth' }); }}
                disabled={currentPage === 1}
                className="px-3.5 py-1.5 rounded-xl border border-[#AEBBCB]/40 bg-white text-xs font-medium text-[#182235] disabled:opacity-40 disabled:cursor-not-allowed hover:bg-[#F3F5F8] transition-colors"
              >
                Previous
              </button>
              {Array.from({ length: totalPages }).map((_, i) => (
                <button
                  key={i}
                  onClick={() => { setCurrentPage(i + 1); window.scrollTo({ top: 300, behavior: 'smooth' }); }}
                  className={`w-8 h-8 rounded-xl text-xs font-semibold font-mono transition-all ${
                    currentPage === i + 1
                      ? 'bg-[#14213D] text-white shadow-sm'
                      : 'bg-white border border-[#AEBBCB]/40 text-[#182235] hover:bg-[#F3F5F8]'
                  }`}
                >
                  {i + 1}
                </button>
              ))}
              <button
                onClick={() => { setCurrentPage((p) => Math.min(totalPages, p + 1)); window.scrollTo({ top: 300, behavior: 'smooth' }); }}
                disabled={currentPage === totalPages}
                className="px-3.5 py-1.5 rounded-xl border border-[#AEBBCB]/40 bg-white text-xs font-medium text-[#182235] disabled:opacity-40 disabled:cursor-not-allowed hover:bg-[#F3F5F8] transition-colors"
              >
                Next
              </button>
            </div>
          )}

        </div>

      </div>

      {/* =========================================================================
          SECTION 3: COMPACT MOBILE FILTER DRAWER
         ========================================================================= */}
      <AnimatePresence>
        {isMobileFilterOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsMobileFilterOpen(false)}
              className="fixed inset-0 bg-[#0E172B]/60 backdrop-blur-sm z-50 lg:hidden"
            />
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 250 }}
              className="fixed right-0 top-0 bottom-0 w-80 max-w-full bg-white z-50 p-6 overflow-y-auto space-y-6 shadow-2xl lg:hidden"
            >
              <div className="flex items-center justify-between pb-4 border-b border-[#AEBBCB]/30">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="w-4 h-4 text-[#C92A2A]" />
                  <h3 className="font-heading font-bold text-base text-[#14213D]">Filter Parts</h3>
                </div>
                <button
                  onClick={() => setIsMobileFilterOpen(false)}
                  className="p-1.5 rounded-lg text-[#5A667A] hover:text-[#182235] hover:bg-[#F3F5F8]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Machine Category */}
              <div className="space-y-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-[#5A667A]">Machine Type</label>
                <select
                  value={selectedCategory}
                  onChange={(e) => { setSelectedCategory(e.target.value); setCurrentPage(1); }}
                  className="w-full py-2 px-3 rounded-xl border border-[#AEBBCB]/40 text-xs text-[#182235] bg-[#F3F5F8]"
                >
                  <option value="">All Machines</option>
                  {MACHINE_TYPES.map((cat) => (
                    <option key={cat.id} value={cat.id}>{cat.name}</option>
                  ))}
                </select>
              </div>

              {/* Condition */}
              <div className="space-y-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-[#5A667A]">Condition</label>
                <div className="grid grid-cols-3 gap-1 p-1 bg-[#F3F5F8] rounded-xl border border-[#AEBBCB]/30">
                  <button
                    onClick={() => { setSelectedCondition(''); setCurrentPage(1); }}
                    className={`py-1.5 text-xs rounded-lg ${!selectedCondition ? 'bg-white font-bold shadow-sm' : 'text-[#5A667A]'}`}
                  >
                    All
                  </button>
                  <button
                    onClick={() => { setSelectedCondition('new'); setCurrentPage(1); }}
                    className={`py-1.5 text-xs rounded-lg ${selectedCondition === 'new' ? 'bg-[#14213D] text-white font-bold shadow-sm' : 'text-[#5A667A]'}`}
                  >
                    New
                  </button>
                  <button
                    onClick={() => { setSelectedCondition('used'); setCurrentPage(1); }}
                    className={`py-1.5 text-xs rounded-lg ${selectedCondition === 'used' ? 'bg-[#C92A2A] text-white font-bold shadow-sm' : 'text-[#5A667A]'}`}
                  >
                    Used
                  </button>
                </div>
              </div>

              {/* Brand */}
              <div className="space-y-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-[#5A667A]">Brand</label>
                <select
                  value={selectedBrand}
                  onChange={(e) => { setSelectedBrand(e.target.value); setCurrentPage(1); }}
                  className="w-full py-2 px-3 rounded-xl border border-[#AEBBCB]/40 text-xs text-[#182235] bg-[#F3F5F8]"
                >
                  <option value="">All Brands</option>
                  {availableBrands.map((b) => (
                    <option key={b} value={b}>{b}</option>
                  ))}
                </select>
              </div>

              {/* Subsystem */}
              <div className="space-y-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-[#5A667A]">Component Subsystem</label>
                <select
                  value={selectedSubsystem}
                  onChange={(e) => { setSelectedSubsystem(e.target.value); setCurrentPage(1); }}
                  className="w-full py-2 px-3 rounded-xl border border-[#AEBBCB]/40 text-xs text-[#182235] bg-[#F3F5F8]"
                >
                  <option value="">All Subsystems</option>
                  {SUBSYSTEMS.map((sub) => (
                    <option key={sub.id} value={sub.id}>{sub.name}</option>
                  ))}
                </select>
              </div>

              {/* Regional Hub */}
              <div className="space-y-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-[#5A667A]">Regional Hub</label>
                <select
                  value={selectedLocation}
                  onChange={(e) => { setSelectedLocation(e.target.value); setCurrentPage(1); }}
                  className="w-full py-2 px-3 rounded-xl border border-[#AEBBCB]/40 text-xs text-[#182235] bg-[#F3F5F8]"
                >
                  <option value="">All Bangladesh Hubs</option>
                  <option value="Dhaka">Dhaka (Dholairkhal & Bangshal)</option>
                  <option value="Chattogram">Chattogram Hub</option>
                  <option value="Gazipur">Gazipur</option>
                  <option value="Narsingdi">Narsingdi Agro Hub</option>
                  <option value="Bogura">Bogura</option>
                </select>
              </div>

              {/* Budget */}
              <div className="space-y-2">
                <div className="flex justify-between text-xs">
                  <label className="text-xs font-bold uppercase tracking-wider text-[#5A667A]">Budget</label>
                  <span className="font-bold text-[#C92A2A]">{formatPrice(maxPrice)}</span>
                </div>
                <input
                  type="range"
                  min="500"
                  max="50000"
                  step="500"
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(Number(e.target.value))}
                  className="w-full accent-[#C92A2A]"
                />
              </div>

              {/* Verified Merchant Toggle */}
              <div className="pt-2">
                <label className="flex items-center gap-2.5 text-xs text-[#182235] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={onlyVerified}
                    onChange={(e) => setOnlyVerified(e.target.checked)}
                    className="w-4 h-4 rounded text-[#C92A2A] accent-[#C92A2A]"
                  />
                  <span className="font-medium">Verified Merchants Only</span>
                </label>
              </div>

              {/* Apply / Reset buttons */}
              <div className="pt-4 border-t border-[#AEBBCB]/30 space-y-2">
                <button
                  onClick={() => setIsMobileFilterOpen(false)}
                  className="w-full py-3 rounded-xl bg-[#14213D] text-white text-xs font-bold uppercase tracking-wider shadow-sm"
                >
                  Show Results ({filteredProducts.length})
                </button>
                <button
                  onClick={() => { resetFilters(); setIsMobileFilterOpen(false); }}
                  className="w-full py-2 rounded-xl bg-[#F3F5F8] text-[#5A667A] text-xs font-medium"
                >
                  Reset All Filters
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

    </div>
  );
}
