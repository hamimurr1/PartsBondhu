import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Bike, Car, Tractor, Wrench, Cpu, Truck,
  ChevronRight, Layers, Disc, ArrowRight, RotateCcw
} from 'lucide-react';
import Breadcrumbs from '../../components/common/Breadcrumbs';
import ProductCard from '../../components/products/ProductCard';
import CategoryMechanicalVisualizer from '../../components/products/CategoryMechanicalVisualizer';
import { MACHINE_TYPES, BRANDS_BY_MACHINE, SUBSYSTEMS } from '../../data/mockData';
import { useMarketplace } from '../../context/MarketplaceContext';

function matchesBrand(product, brandSlug, brandName) {
  if (!brandSlug) return true;
  const bLower = brandSlug.toLowerCase();
  const pBrand = (product.brand || '').toLowerCase();
  const pBrandName = (product.brandName || '').toLowerCase();
  return (
    pBrand === bLower ||
    pBrandName === bLower ||
    bLower.startsWith(`${pBrand}_`) ||
    (brandName && pBrandName === brandName.toLowerCase())
  );
}

function matchesModel(product, modelName) {
  if (!modelName) return true;
  const mLower = modelName.toLowerCase();
  return (
    (product.model || '').toLowerCase().includes(mLower) ||
    (Array.isArray(product.compatibility) &&
      product.compatibility.some((c) => (c.model || c.model_name || '').toLowerCase().includes(mLower)))
  );
}

export default function HierarchicalCatalogPage() {
  const { products, language } = useMarketplace();

  // Default to "All Brands / All Models / All Categories" within Cars so users see real results immediately
  const [selectedMachine, setSelectedMachine] = useState('cars');
  const [selectedBrand, setSelectedBrand] = useState('');
  const [selectedModel, setSelectedModel] = useState('');
  const [selectedSubsystem, setSelectedSubsystem] = useState('');

  const currentMachineObj = MACHINE_TYPES.find((m) => m.id === selectedMachine);
  const brandsList = BRANDS_BY_MACHINE[selectedMachine] || [];
  const currentBrandObj = brandsList.find(
    (b) => b.id === selectedBrand || b.name.toLowerCase() === selectedBrand.toLowerCase()
  );

  // Merge taxonomy popular models with any actual model names present in the database for this brand/machine
  const modelsList = useMemo(() => {
    const set = new Set(currentBrandObj?.popularModels || []);
    for (const p of products) {
      if (selectedMachine && p.machineType !== selectedMachine) continue;
      if (selectedBrand && !matchesBrand(p, selectedBrand, currentBrandObj?.name)) continue;
      if (p.model) set.add(p.model);
    }
    return Array.from(set);
  }, [products, selectedMachine, selectedBrand, currentBrandObj]);

  // Live accurate database counts (never fake hardcoded marketing numbers)
  const machineCounts = useMemo(() => {
    const counts = {};
    for (const p of products) {
      counts[p.machineType] = (counts[p.machineType] || 0) + 1;
    }
    return counts;
  }, [products]);

  const machineProducts = useMemo(
    () => products.filter((p) => !selectedMachine || p.machineType === selectedMachine),
    [products, selectedMachine]
  );

  const brandCounts = useMemo(() => {
    const counts = {};
    for (const b of brandsList) {
      counts[b.id] = machineProducts.filter((p) => matchesBrand(p, b.id, b.name)).length;
    }
    return counts;
  }, [brandsList, machineProducts]);

  const brandFilteredProducts = useMemo(
    () => machineProducts.filter((p) => matchesBrand(p, selectedBrand, currentBrandObj?.name)),
    [machineProducts, selectedBrand, currentBrandObj]
  );

  const modelCounts = useMemo(() => {
    const counts = {};
    for (const m of modelsList) {
      counts[m] = brandFilteredProducts.filter((p) => matchesModel(p, m)).length;
    }
    return counts;
  }, [modelsList, brandFilteredProducts]);

  const modelFilteredProducts = useMemo(
    () => brandFilteredProducts.filter((p) => matchesModel(p, selectedModel)),
    [brandFilteredProducts, selectedModel]
  );

  const subsystemCounts = useMemo(() => {
    const counts = {};
    for (const sub of SUBSYSTEMS) {
      counts[sub.id] = modelFilteredProducts.filter((p) => p.subsystem === sub.id).length;
    }
    return counts;
  }, [modelFilteredProducts]);

  const matchedProducts = useMemo(
    () => modelFilteredProducts.filter((p) => !selectedSubsystem || p.subsystem === selectedSubsystem),
    [modelFilteredProducts, selectedSubsystem]
  );

  const marketplaceLink = useMemo(() => {
    const q = new URLSearchParams();
    if (selectedMachine) q.set('category', selectedMachine);
    if (selectedBrand) q.set('brand', selectedBrand);
    if (selectedModel) q.set('model', selectedModel);
    if (selectedSubsystem) q.set('subsystem', selectedSubsystem);
    return `/marketplace?${q.toString()}`;
  }, [selectedMachine, selectedBrand, selectedModel, selectedSubsystem]);

  const resetAll = () => {
    setSelectedMachine('');
    setSelectedBrand('');
    setSelectedModel('');
    setSelectedSubsystem('');
  };

  const getMachineIcon = (id) => {
    switch (id) {
      case 'motorcycles': return <Bike className="w-5 h-5 text-brand-orange" />;
      case 'cars': return <Car className="w-5 h-5 text-brand-cyan" />;
      case 'tractors': return <Tractor className="w-5 h-5 text-emerald-400" />;
      case 'power_tillers': return <Wrench className="w-5 h-5 text-amber-400" />;
      case 'industrial': return <Cpu className="w-5 h-5 text-purple-400" />;
      case 'commercial': return <Truck className="w-5 h-5 text-sky-400" />;
      default: return <Layers className="w-5 h-5" />;
    }
  };

  const currentSubsystemObj = SUBSYSTEMS.find((s) => s.id === selectedSubsystem);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Breadcrumbs */}
      <Breadcrumbs
        items={[
          { label: 'Catalog & Hierarchy', href: '/categories' },
          { label: currentMachineObj?.name || 'All Machines' },
          ...(currentBrandObj ? [{ label: currentBrandObj.name }] : []),
          ...(selectedModel ? [{ label: selectedModel }] : []),
        ]}
      />

      {/* Header */}
      <div className="bg-navy-900 text-white rounded-3xl p-6 sm:p-8 border border-navy-800 shadow-xl relative overflow-hidden">
        <div className="absolute right-0 top-0 w-96 h-96 bg-brand-orange/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 max-w-3xl space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-navy-800 border border-brand-orange/40 text-brand-orange text-xs font-bold uppercase tracking-wider">
            <Layers className="w-3.5 h-3.5" />
            <span>Interactive Parts Finder</span>
          </div>
          <h1 className="font-heading font-black text-2xl sm:text-4xl text-white">
            Hierarchical Spare Parts Catalog
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            Navigate step-by-step from vehicle class down to subsystem level to guarantee mechanical fitment before purchasing. Showing live counts across {products.length} catalog listings.
          </p>

          {/* Active selection breadcrumb path */}
          <div className="pt-3 flex flex-wrap items-center gap-2 text-xs font-semibold">
            <span className="text-slate-400">Current Path:</span>
            <span className="px-2.5 py-1 rounded-lg bg-navy-800 text-brand-orange border border-navy-700">
              {currentMachineObj?.name || 'All Machines'}
            </span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
            <span className="px-2.5 py-1 rounded-lg bg-navy-800 text-brand-cyan border border-navy-700">
              {currentBrandObj?.name || 'All Brands'}
            </span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
            <span className="px-2.5 py-1 rounded-lg bg-navy-800 text-amber-400 border border-navy-700">
              {selectedModel || 'All Models'}
            </span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
            <span className="px-2.5 py-1 rounded-lg bg-navy-800 text-emerald-400 border border-navy-700">
              {currentSubsystemObj?.name || 'All Categories'}
            </span>
            {(selectedMachine || selectedBrand || selectedModel || selectedSubsystem) && (
              <button
                type="button"
                onClick={resetAll}
                className="ml-1 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 transition-colors"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Clear All</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Step 1: Machine Selection */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-heading font-bold text-lg text-navy-900 flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-brand-orange text-white text-xs flex items-center justify-center font-bold shrink-0">1</span>
            <span>Select Machine Category</span>
          </h2>
          <button
            type="button"
            onClick={() => {
              setSelectedMachine('');
              setSelectedBrand('');
              setSelectedModel('');
              setSelectedSubsystem('');
            }}
            className={`text-xs font-semibold px-3 py-1 rounded-lg border transition-colors ${
              selectedMachine === ''
                ? 'bg-navy-900 text-white border-navy-900'
                : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
            }`}
          >
            All ({products.length})
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {MACHINE_TYPES.map((m) => {
            const isSelected = selectedMachine === m.id;
            const liveCount = machineCounts[m.id] || 0;
            return (
              <button
                key={m.id}
                onClick={() => {
                  setSelectedMachine(m.id);
                  setSelectedBrand('');
                  setSelectedModel('');
                  setSelectedSubsystem('');
                }}
                className={`p-3.5 rounded-2xl text-left border transition-all flex flex-col justify-between ${
                  isSelected
                    ? 'bg-navy-900 text-white border-brand-orange shadow-md ring-2 ring-brand-orange/40'
                    : 'bg-white text-slate-800 border-slate-200 hover:border-brand-orange/50'
                }`}
              >
                <div className="mb-2">{getMachineIcon(m.id)}</div>
                <div>
                  <h3 className={`font-bold text-xs truncate ${isSelected ? 'text-white' : 'text-navy-900'}`}>{m.name}</h3>
                  <span className={`text-[10px] block mt-0.5 ${isSelected ? 'text-slate-300' : 'text-slate-500'}`}>
                    {liveCount} {liveCount === 1 ? 'listing' : 'listings'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Step 2: Brand Selection */}
      {selectedMachine && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-heading font-bold text-lg text-navy-900 flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-brand-cyan text-navy-950 text-xs flex items-center justify-center font-bold shrink-0">2</span>
              <span>Select Brand ({currentMachineObj?.name})</span>
            </h2>
            <span className="text-xs text-slate-500 font-medium">{brandsList.length} Brands</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3">
            <button
              onClick={() => {
                setSelectedBrand('');
                setSelectedModel('');
              }}
              className={`p-3 rounded-xl border text-center font-bold text-xs transition-all ${
                selectedBrand === ''
                  ? 'bg-brand-orange text-white border-brand-orange shadow-md'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-brand-orange'
              }`}
            >
              <div>All Brands</div>
              <span className={`text-[10px] block font-normal mt-0.5 ${selectedBrand === '' ? 'text-white/80' : 'text-slate-400'}`}>
                {machineProducts.length} listings
              </span>
            </button>
            {brandsList.map((brand) => {
              const isSelected = selectedBrand === brand.id;
              const cnt = brandCounts[brand.id] || 0;
              return (
                <button
                  key={brand.id}
                  onClick={() => {
                    setSelectedBrand(brand.id);
                    setSelectedModel('');
                  }}
                  className={`p-3 rounded-xl border text-center font-bold text-xs transition-all ${
                    isSelected
                      ? 'bg-brand-orange text-white border-brand-orange shadow-md'
                      : cnt > 0
                        ? 'bg-white text-slate-700 border-slate-200 hover:border-brand-orange'
                        : 'bg-slate-50 text-slate-400 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div>{brand.name}</div>
                  <span className={`text-[10px] block font-normal mt-0.5 ${isSelected ? 'text-white/80' : 'text-slate-400'}`}>
                    {cnt} {cnt === 1 ? 'listing' : 'listings'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Step 3: Model Selection */}
      {selectedMachine && modelsList.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-heading font-bold text-lg text-navy-900 flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-amber-500 text-white text-xs flex items-center justify-center font-bold shrink-0">3</span>
              <span>Select Specific Model</span>
            </h2>
            <span className="text-xs text-slate-500 font-medium">{modelsList.length} Models</span>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setSelectedModel('')}
              className={`px-4 py-2 rounded-xl text-xs font-semibold border transition-all ${
                selectedModel === ''
                  ? 'bg-navy-900 text-white border-brand-cyan shadow-sm ring-1 ring-brand-cyan'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
              }`}
            >
              All Models ({brandFilteredProducts.length})
            </button>
            {modelsList.map((mod) => {
              const isSelected = selectedModel === mod;
              const cnt = modelCounts[mod] || 0;
              return (
                <button
                  key={mod}
                  onClick={() => setSelectedModel(mod)}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold border transition-all ${
                    isSelected
                      ? 'bg-navy-900 text-white border-brand-cyan shadow-sm ring-1 ring-brand-cyan'
                      : cnt > 0
                        ? 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                        : 'bg-slate-50 text-slate-400 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  {mod} ({cnt})
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Step 4: Subsystem Selection + Interactive Mechanical Visualizer */}
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-heading font-bold text-lg text-navy-900 flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-emerald-600 text-white text-xs flex items-center justify-center font-bold shrink-0">4</span>
            <span>Select Spare Part Category ({SUBSYSTEMS.length} Systems)</span>
          </h2>
          <button
            type="button"
            onClick={() => setSelectedSubsystem('')}
            className={`text-xs font-semibold px-3 py-1 rounded-lg border transition-colors ${
              selectedSubsystem === ''
                ? 'bg-emerald-600 text-white border-emerald-600'
                : 'bg-white text-slate-600 border-slate-200 hover:border-emerald-300'
            }`}
          >
            All Categories ({modelFilteredProducts.length})
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {SUBSYSTEMS.map((sub) => {
              const isSelected = selectedSubsystem === sub.id;
              const cnt = subsystemCounts[sub.id] || 0;
              return (
                <button
                  key={sub.id}
                  onClick={() => setSelectedSubsystem(isSelected ? '' : sub.id)}
                  className={`p-3 rounded-xl border text-left transition-all ${
                    isSelected
                      ? 'bg-emerald-50 text-emerald-900 border-emerald-500 ring-2 ring-emerald-500/20 font-bold'
                      : cnt > 0
                        ? 'bg-white text-slate-700 border-slate-200 hover:border-emerald-300 font-medium'
                        : 'bg-slate-50 text-slate-400 border-slate-200 hover:border-slate-300 font-medium'
                  }`}
                >
                  <div className="text-xs">{language === 'bn' && sub.nameBn ? sub.nameBn : sub.name}</div>
                  <span className="text-[10px] text-slate-400 block mt-1">
                    {cnt} {cnt === 1 ? 'listing' : 'listings'}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="lg:col-span-4">
            <CategoryMechanicalVisualizer categoryId={selectedSubsystem || 'engine'} />
          </div>
        </div>
      </div>

      {/* Step 5: Filtered Parts Results */}
      <div className="pt-4 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-200">
          <div>
            <h3 className="font-heading font-bold text-xl text-navy-900">
              Matching Compatible Parts ({matchedProducts.length})
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {currentBrandObj?.name || 'All Brands'}
              {selectedModel ? ` ${selectedModel}` : ''}
              {currentSubsystemObj ? ` · ${currentSubsystemObj.name}` : ''}
            </p>
          </div>

          <Link
            to={marketplaceLink}
            className="flex items-center gap-1.5 text-xs font-bold text-brand-orange hover:underline"
          >
            <span>Open in Marketplace with Filters</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {matchedProducts.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {matchedProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        ) : (
          <div className="text-center py-16 bg-white rounded-3xl border border-dashed border-slate-300 p-8 space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-orange-50 text-brand-orange flex items-center justify-center mx-auto">
              <Disc className="w-8 h-8 animate-spin-slow" />
            </div>
            <div>
              <h4 className="font-heading font-bold text-lg text-navy-900">
                No Pre-Packaged Stock for this Exact Combination
              </h4>
              <p className="text-xs text-slate-500 max-w-md mx-auto mt-1">
                Try clearing a filter above to see more available listings, or broadcast a rare parts sourcing request directly to verified merchants in Dholairkhal & Bangshal.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={resetAll}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-navy-900 text-xs font-bold"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Show All {products.length} Parts</span>
              </button>
              <Link
                to="/rare-parts-request"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-orange hover:bg-brand-orange-hover text-white text-xs font-bold shadow-glow-orange"
              >
                <span>Submit Rare Parts Request</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
