import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { 
  Bike, Car, Tractor, Wrench, Cpu, Truck, 
  ChevronRight, ArrowLeft, Check, Layers, Disc, 
  Filter, Search, ArrowRight 
} from 'lucide-react';
import Breadcrumbs from '../../components/common/Breadcrumbs';
import ProductCard from '../../components/products/ProductCard';
import CategoryMechanicalVisualizer from '../../components/products/CategoryMechanicalVisualizer';
import { MACHINE_TYPES, BRANDS_BY_MACHINE, SUBSYSTEMS } from '../../data/mockData';
import { useMarketplace } from '../../context/MarketplaceContext';

export default function HierarchicalCatalogPage() {
  const { products, language } = useMarketplace();

  const [selectedMachine, setSelectedMachine] = useState('cars');
  const [selectedBrand, setSelectedBrand] = useState('toyota');
  const [selectedModel, setSelectedModel] = useState('Axio');
  const [selectedSubsystem, setSelectedSubsystem] = useState('filters_lubricants');

  const currentMachineObj = MACHINE_TYPES.find((m) => m.id === selectedMachine);
  const brandsList = BRANDS_BY_MACHINE[selectedMachine] || [];
  const currentBrandObj = brandsList.find((b) => b.id === selectedBrand || b.name.toLowerCase() === selectedBrand.toLowerCase());
  const modelsList = currentBrandObj?.popularModels || [];

  // Filter products matching machine, brand (case-insensitive), subsystem AND selected model (or compatibility entries)
  const matchedProducts = products.filter((p) => {
    if (selectedMachine && p.machineType !== selectedMachine) return false;
    if (selectedBrand) {
      const bLower = selectedBrand.toLowerCase();
      const brandMatch =
        (p.brand || '').toLowerCase() === bLower ||
        (p.brandName || '').toLowerCase() === bLower ||
        bLower.startsWith((p.brand || '').toLowerCase() + '_') ||
        (currentBrandObj?.name && (p.brandName || p.brand || '').toLowerCase() === currentBrandObj.name.toLowerCase());
      if (!brandMatch) return false;
    }
    if (selectedSubsystem && p.subsystem !== selectedSubsystem) return false;
    if (selectedModel) {
      const mLower = selectedModel.toLowerCase();
      const modelHit =
        (p.model || '').toLowerCase().includes(mLower) ||
        (Array.isArray(p.compatibility) && p.compatibility.some((c) => (c.model || c.model_name || '').toLowerCase().includes(mLower)));
      if (!modelHit) return false;
    }
    return true;
  });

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

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Breadcrumbs */}
      <Breadcrumbs
        items={[
          { label: 'Catalog & Hierarchy', href: '/categories' },
          { label: currentMachineObj?.name || 'Machine' },
          { label: currentBrandObj?.name || 'Brand' },
          { label: selectedModel || 'Model' }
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
            Navigate step-by-step from vehicle class down to subsystem level to guarantee 100% mechanical fitment before purchasing.
          </p>

          {/* Active selection breadcrumb path */}
          <div className="pt-3 flex flex-wrap items-center gap-2 text-xs font-semibold">
            <span className="text-slate-400">Current Path:</span>
            <span className="px-2.5 py-1 rounded-lg bg-navy-800 text-brand-orange border border-navy-700">
              {currentMachineObj?.name}
            </span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
            <span className="px-2.5 py-1 rounded-lg bg-navy-800 text-brand-cyan border border-navy-700">
              {currentBrandObj?.name || 'Brand'}
            </span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
            <span className="px-2.5 py-1 rounded-lg bg-navy-800 text-amber-400 border border-navy-700">
              {selectedModel || 'Model'}
            </span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
            <span className="px-2.5 py-1 rounded-lg bg-navy-800 text-emerald-400 border border-navy-700">
              {SUBSYSTEMS.find(s => s.id === selectedSubsystem)?.name}
            </span>
          </div>
        </div>
      </div>

      {/* Step 1: Machine Selection */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-heading font-bold text-lg text-navy-900 flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-brand-orange text-white text-xs flex items-center justify-center font-bold">1</span>
            <span>Select Machine Category</span>
          </h2>
          <span className="text-xs text-slate-500 font-medium">6 Categories Available</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {MACHINE_TYPES.map((m) => {
            const isSelected = selectedMachine === m.id;
            return (
              <button
                key={m.id}
                onClick={() => {
                  setSelectedMachine(m.id);
                  const newBrands = BRANDS_BY_MACHINE[m.id] || [];
                  if (newBrands.length > 0) {
                    setSelectedBrand(newBrands[0].id);
                    setSelectedModel(newBrands[0].popularModels?.[0] || '');
                  } else {
                    setSelectedBrand('');
                    setSelectedModel('');
                  }
                }}
                className={`p-3.5 rounded-2xl text-left border transition-all flex flex-col justify-between ${
                  isSelected
                    ? 'bg-navy-900 text-white border-brand-orange shadow-md scale-102 ring-2 ring-brand-orange/40'
                    : 'bg-white text-slate-800 border-slate-200 hover:border-brand-orange/50'
                }`}
              >
                <div className="mb-2">{getMachineIcon(m.id)}</div>
                <div>
                  <h3 className={`font-bold text-xs truncate ${isSelected ? 'text-white' : 'text-navy-900'}`}>{m.name}</h3>
                  <span className={`text-[10px] block mt-0.5 ${isSelected ? 'text-slate-300' : 'text-slate-500'}`}>
                    {(m.productCount / 1000).toFixed(1)}k parts
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Step 2: Brand Selection */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-heading font-bold text-lg text-navy-900 flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-brand-cyan text-navy-950 text-xs flex items-center justify-center font-bold">2</span>
            <span>Select Brand ({currentMachineObj?.name})</span>
          </h2>
          <span className="text-xs text-slate-500 font-medium">{brandsList.length} Brands Available</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {brandsList.map((brand) => {
            const isSelected = selectedBrand === brand.id;
            return (
              <button
                key={brand.id}
                onClick={() => {
                  setSelectedBrand(brand.id);
                  setSelectedModel(brand.popularModels?.[0] || '');
                }}
                className={`p-3 rounded-xl border text-center font-bold text-xs transition-all ${
                  isSelected
                    ? 'bg-brand-orange text-white border-brand-orange shadow-md'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-brand-orange'
                }`}
              >
                <div>{brand.name}</div>
                <span className={`text-[10px] block font-normal mt-0.5 ${isSelected ? 'text-white/80' : 'text-slate-400'}`}>
                  {brand.origin}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Step 3: Model Selection */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-heading font-bold text-lg text-navy-900 flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-amber-500 text-white text-xs flex items-center justify-center font-bold">3</span>
            <span>Select Specific Model</span>
          </h2>
          <span className="text-xs text-slate-500 font-medium">{modelsList.length} Models</span>
        </div>

        <div className="flex flex-wrap gap-2">
          {modelsList.map((mod, idx) => {
            const isSelected = selectedModel === mod;
            return (
              <button
                key={idx}
                onClick={() => setSelectedModel(mod)}
                className={`px-4 py-2 rounded-xl text-xs font-semibold border transition-all ${
                  isSelected
                    ? 'bg-navy-900 text-white border-brand-cyan shadow-sm ring-1 ring-brand-cyan'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                }`}
              >
                {mod}
              </button>
            );
          })}
        </div>
      </div>

      {/* Step 4: Subsystem Selection + Interactive Mechanical Visualizer */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-heading font-bold text-lg text-navy-900 flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-emerald-600 text-white text-xs flex items-center justify-center font-bold">4</span>
            <span>Select Spare Part Category ({SUBSYSTEMS.length} Systems)</span>
          </h2>
          <span className="text-xs text-slate-500 font-medium">{SUBSYSTEMS.length} Systems</span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {SUBSYSTEMS.map((sub) => {
              const isSelected = selectedSubsystem === sub.id;
              return (
                <button
                  key={sub.id}
                  onClick={() => setSelectedSubsystem(sub.id)}
                  className={`p-3 rounded-xl border text-left transition-all ${
                    isSelected
                      ? 'bg-emerald-50 text-emerald-900 border-emerald-500 ring-2 ring-emerald-500/20 font-bold'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-300 font-medium'
                  }`}
                >
                  <div className="text-xs">{language === 'bn' && sub.nameBn ? sub.nameBn : sub.name}</div>
                  <span className="text-[10px] text-slate-400 block mt-1">({sub.count} parts)</span>
                </button>
              );
            })}
          </div>
          <div className="lg:col-span-4">
            <CategoryMechanicalVisualizer categoryId={selectedSubsystem} />
          </div>
        </div>
      </div>

      {/* Step 5: Filtered Parts Results */}
      <div className="pt-4 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200">
          <div>
            <h3 className="font-heading font-bold text-xl text-navy-900">
              Matching Compatible Parts ({matchedProducts.length})
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Verified to fit {currentBrandObj?.name} {selectedModel}
            </p>
          </div>

          <Link
            to={`/marketplace?category=${selectedMachine}&brand=${selectedBrand}`}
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
                Don't worry! You can broadcast a rare parts sourcing request directly to our verified merchants in Dholairkhal & Bangshal.
              </p>
            </div>
            <Link
              to="/rare-parts-request"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-orange hover:bg-brand-orange-hover text-white text-xs font-bold shadow-glow-orange"
            >
              <span>Submit Rare Parts Request</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        )}
      </div>

    </div>
  );
}
