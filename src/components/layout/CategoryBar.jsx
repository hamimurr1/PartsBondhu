import React from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { 
  Bike, Car, Tractor, Wrench, Cpu, Truck, 
  Sparkles, Layers, ChevronRight 
} from 'lucide-react';
import { useMarketplace } from '../../context/MarketplaceContext';

export default function CategoryBar() {
  const [searchParams] = useSearchParams();
  const currentCategory = searchParams.get('category');
  const { language } = useMarketplace();

  // Categories with concise, elegant labels
  const categories = [
    {
      id: '',
      name: 'All Parts',
      nameBn: 'সব পার্টস',
      path: '/marketplace',
      icon: <Layers className="w-3.5 h-3.5 text-[#AEBBCB] group-hover:text-white shrink-0 transition-colors" />
    },
    {
      id: 'motorcycles',
      name: 'Motorcycles',
      nameBn: 'মোটরসাইকেল',
      path: '/marketplace?category=motorcycles',
      icon: <Bike className="w-3.5 h-3.5 text-[#C92A2A] shrink-0" />
    },
    {
      id: 'cars',
      name: 'Cars & Microbuses',
      nameBn: 'কার ও মাইক্রোবাস',
      path: '/marketplace?category=cars',
      icon: <Car className="w-3.5 h-3.5 text-[#AEBBCB] shrink-0" />
    },
    {
      id: 'tractors',
      name: 'Tractors & Agri Vehicles',
      nameBn: 'ট্রাক্টর ও কৃষি যান',
      path: '/marketplace?category=tractors',
      icon: <Tractor className="w-3.5 h-3.5 text-[#AEBBCB] shrink-0" />
    },
    {
      id: 'power_tillers',
      name: 'Power Tillers',
      nameBn: 'পাওয়ার টিলার',
      path: '/marketplace?category=power_tillers',
      icon: <Wrench className="w-3.5 h-3.5 text-[#C5A46D] shrink-0" />
    },
    {
      id: 'industrial',
      name: 'Industrial Machinery',
      nameBn: 'শিল্প যন্ত্রপাতি',
      path: '/marketplace?category=industrial',
      icon: <Cpu className="w-3.5 h-3.5 text-[#AEBBCB] shrink-0" />
    },
    {
      id: 'commercial',
      name: 'Trucks, Pickups & Vans',
      nameBn: 'ট্রাক ও পিকআপ',
      path: '/marketplace?category=commercial',
      icon: <Truck className="w-3.5 h-3.5 text-[#C92A2A] shrink-0" />
    }
  ];

  return (
    <div className="h-[40px] bg-[#0E172B] border-b border-[#AEBBCB]/15 text-[#AEBBCB] relative select-none font-sans">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 h-full flex items-center justify-between gap-3">
        
        {/* Scrollable Container with Hidden Scrollbar & Proper Padding */}
        <div className="flex items-center gap-1 sm:gap-1.5 overflow-x-auto scrollbar-none py-1 flex-1 min-w-0 pr-2">
          {categories.map((cat) => {
            const isActive = (!currentCategory && cat.id === '') || (currentCategory === cat.id);
            return (
              <Link
                key={cat.id || 'all'}
                to={cat.path}
                className={`group flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] xl:text-xs font-medium whitespace-nowrap shrink-0 transition-all duration-200 ease-out border ${
                  isActive
                    ? 'bg-[#252D3A] text-white font-semibold border-[#C92A2A]/40 shadow-sm'
                    : 'text-[#AEBBCB] hover:text-white bg-[#252D3A]/30 hover:bg-[#252D3A]/60 border-transparent hover:border-[#AEBBCB]/20'
                }`}
              >
                {cat.icon}
                <span>{language === 'bn' ? cat.nameBn : cat.name}</span>
                {isActive && (
                  <span className="w-1 h-1 rounded-full bg-[#C92A2A] ml-0.5" />
                )}
              </Link>
            );
          })}
        </div>

        {/* Rare Parts Highlight Link on Right (Racing Red Highlight) */}
        <div className="shrink-0 pl-3 hidden lg:flex items-center border-l border-[#252D3A]">
          <Link
            to="/rare-parts-request"
            className="flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold text-[#F3F5F8] hover:text-white bg-[#C92A2A]/20 hover:bg-[#C92A2A]/35 border border-[#C92A2A]/50 transition-all duration-200 ease-out shadow-sm group whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#C92A2A] group-hover:rotate-12 transition-transform shrink-0" />
            <span>{language === 'bn' ? 'বিরল পার্টস লাগবে?' : 'Need Rare Parts?'}</span>
            <ChevronRight className="w-3 h-3 text-[#C92A2A] group-hover:translate-x-0.5 transition-transform shrink-0" />
          </Link>
        </div>

      </div>
    </div>
  );
}
