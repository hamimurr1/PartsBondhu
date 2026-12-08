import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Search, Mic, MapPin, Layers, Tag, ArrowRight, Sparkles } from 'lucide-react';
import { MACHINE_TYPES, BRANDS_BY_MACHINE } from '../../data/mockData';
import { useMarketplace } from '../../context/MarketplaceContext';

export default function SmartSearchPanel() {
  const navigate = useNavigate();
  const { language, openAiWithQuery } = useMarketplace();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMachine, setSelectedMachine] = useState('');
  const [selectedBrand, setSelectedBrand] = useState('');
  const [selectedLocation, setSelectedLocation] = useState('');
  const [isSearchFocused, setIsSearchFocused] = useState(false);

  const locations = [
    'All Bangladesh',
    'Dhaka (Bangshal & Dholairkhal)',
    'Chattogram',
    'Gazipur',
    'Narsingdi',
    'Bogura',
    'Sylhet',
    'Rajshahi',
    'Khulna'
  ];

  const handleSearch = (e) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (searchQuery) params.set('search', searchQuery);
    if (selectedMachine) params.set('category', selectedMachine);
    if (selectedBrand) params.set('brand', selectedBrand);
    if (selectedLocation && selectedLocation !== 'All Bangladesh') {
      params.set('location', selectedLocation);
    }
    navigate(`/marketplace?${params.toString()}`);
  };

  const handleVoiceSearch = () => {
    openAiWithQuery('আমার বাইকের স্পেয়ার পার্টস দরকার');
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.2, ease: [0.25, 0.1, 0.25, 1.0] }}
      className="relative -mt-8 sm:-mt-12 z-30 max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 font-sans"
    >
      <div className="bg-white rounded-3xl shadow-card border border-[#AEBBCB]/40 p-5 sm:p-7 backdrop-blur-xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-5 pb-4 border-b border-[#AEBBCB]/25">
          <div>
            <span className="text-xs font-mono font-bold uppercase tracking-wider text-[#C92A2A] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{language === 'bn' ? 'স্মার্ট স্পেয়ার পার্টস সার্চ' : 'AUTOMOTIVE DISCOVERY ENGINE'}</span>
            </span>
            <h2 className="font-heading font-bold text-xl sm:text-2xl text-[#14213D]">
              {language === 'bn' ? 'আপনি কোন পার্টস খুঁজছেন?' : 'What Part Are You Looking For?'}
            </h2>
          </div>

          <button
            type="button"
            onClick={handleVoiceSearch}
            className="self-start md:self-auto flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-[#F3F5F8] hover:bg-[#AEBBCB]/20 text-[#14213D] text-xs font-semibold border border-[#AEBBCB]/35 transition-all duration-200 active:scale-95"
          >
            <Mic className="w-3.5 h-3.5 text-[#C92A2A]" />
            <span>{language === 'bn' ? 'ভয়েস বা বাংলায় বলুন' : 'Voice / AI Search'}</span>
          </button>
        </div>

        {/* Search Form */}
        <form onSubmit={handleSearch} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 sm:gap-4">
            
            {/* Input 1: Free Text Search with Part Number */}
            <div className="md:col-span-4 relative">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#5A667A] mb-1">
                Part Name / Model / OEM Number
              </label>
              <div className={`relative rounded-xl transition-all duration-200 ${isSearchFocused ? 'ring-2 ring-[#C92A2A]/25 shadow-sm' : ''}`}>
                <input
                  type="text"
                  value={searchQuery}
                  onFocus={() => setIsSearchFocused(true)}
                  onBlur={() => setIsSearchFocused(false)}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="e.g. Brake Pad, Fuel Injector, 2FB-W0046-00..."
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#AEBBCB]/40 bg-[#F3F5F8] text-[#182235] text-sm placeholder-[#AEBBCB] focus:bg-white focus:outline-none focus:border-[#C92A2A] transition-all"
                />
                <Search className={`w-4 h-4 absolute left-3 top-3 pointer-events-none transition-colors ${isSearchFocused ? 'text-[#C92A2A]' : 'text-[#5A667A]'}`} />
              </div>
            </div>

            {/* Input 2: Machine Category */}
            <div className="md:col-span-3">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#5A667A] mb-1">
                Machine Type
              </label>
              <div className="relative">
                <select
                  value={selectedMachine}
                  onChange={(e) => {
                    setSelectedMachine(e.target.value);
                    setSelectedBrand('');
                  }}
                  className="w-full pl-9 pr-8 py-2.5 rounded-xl border border-[#AEBBCB]/40 bg-[#F3F5F8] text-[#182235] text-sm focus:bg-white focus:outline-none focus:border-[#C92A2A] transition-all appearance-none cursor-pointer"
                >
                  <option value="">All Machine Types</option>
                  {MACHINE_TYPES.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {language === 'bn' ? cat.nameBn : cat.name}
                    </option>
                  ))}
                </select>
                <Layers className="w-4 h-4 text-[#5A667A] absolute left-3 top-3 pointer-events-none" />
              </div>
            </div>

            {/* Input 3: Location Selector */}
            <div className="md:col-span-3">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#5A667A] mb-1">
                Location / Hub
              </label>
              <div className="relative">
                <select
                  value={selectedLocation}
                  onChange={(e) => setSelectedLocation(e.target.value)}
                  className="w-full pl-9 pr-8 py-2.5 rounded-xl border border-[#AEBBCB]/40 bg-[#F3F5F8] text-[#182235] text-sm focus:bg-white focus:outline-none focus:border-[#C92A2A] transition-all appearance-none cursor-pointer"
                >
                  {locations.map((loc) => (
                    <option key={loc} value={loc}>
                      {loc}
                    </option>
                  ))}
                </select>
                <MapPin className="w-4 h-4 text-[#5A667A] absolute left-3 top-3 pointer-events-none" />
              </div>
            </div>

            {/* Submit Button */}
            <div className="md:col-span-2 flex items-end">
              <button
                type="submit"
                className="w-full h-[42px] px-4 rounded-xl bg-[#C92A2A] hover:bg-[#A91F1F] text-white font-semibold text-xs uppercase tracking-wider shadow-sm transition-all flex items-center justify-center gap-2 group active:scale-95 border border-[#C92A2A]/40"
              >
                <span>{language === 'bn' ? 'পার্টস খুঁজুন' : 'Search Parts'}</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </button>
            </div>

          </div>
        </form>
      </div>
    </motion.div>
  );
}
