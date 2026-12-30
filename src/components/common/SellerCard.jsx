import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, MapPin, Star, Package, ArrowRight, Store } from 'lucide-react';
import { motion } from 'framer-motion';

export default function SellerCard({ shop }) {
  const [coverFailed, setCoverFailed] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);

  if (!shop) return null;

  const coverUrl = typeof shop.coverImage === 'string' ? shop.coverImage.trim() : '';
  const logoUrl = typeof shop.image === 'string' ? shop.image.trim() : '';
  const initials = (shop.name || 'S')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() || '')
    .join('') || 'S';

  return (
    <motion.div
      whileHover={{ y: -4 }}
      transition={{ duration: 0.2 }}
      className="bg-white rounded-2xl border border-[#AEBBCB]/40 hover:border-[#C92A2A]/40 shadow-card hover:shadow-card-hover overflow-hidden flex flex-col group transition-all duration-300 font-sans"
    >
      {/* Cover Banner */}
      <div className="relative h-28 bg-[#14213D] overflow-hidden">
        {coverUrl && !coverFailed ? (
          <img
            src={coverUrl}
            alt={shop.name}
            onError={() => setCoverFailed(true)}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 opacity-80"
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-[#14213D] via-[#1E3158] to-[#0D1629] flex items-center justify-center">
            <Store className="w-8 h-8 text-white/25" aria-hidden="true" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#14213D]/90 via-transparent to-transparent" />
        
        {shop.badge && (
          <span className="absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#14213D]/90 text-[#C92A2A] border border-[#AEBBCB]/20 backdrop-blur-sm">
            {shop.badge}
          </span>
        )}
      </div>

      {/* Profile Info */}
      <div className="p-4 pt-0 flex-1 flex flex-col">
        <div className="relative z-10 flex items-end justify-between -mt-8 mb-3">
          {logoUrl && !logoFailed ? (
            <img
              src={logoUrl}
              alt={shop.name}
              onError={() => setLogoFailed(true)}
              className="w-16 h-16 rounded-xl object-cover border-2 border-white shadow-md bg-white"
            />
          ) : (
            <div
              className="w-16 h-16 rounded-xl border-2 border-white shadow-md bg-[#14213D] text-white flex items-center justify-center font-heading font-bold text-lg select-none"
              aria-label={shop.name}
            >
              {initials}
            </div>
          )}
          <div className="flex items-center gap-1 text-xs bg-[#C5A46D]/15 border border-[#C5A46D]/30 px-2 py-0.5 rounded-lg text-[#14213D] font-bold">
            <Star className="w-3.5 h-3.5 fill-[#C5A46D] text-[#C5A46D]" />
            <span>{shop.rating}</span>
            <span className="text-[#5A667A] font-normal">({shop.reviewsCount})</span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 mb-1">
          <Link to={`/shop/${shop.id}`} className="hover:text-[#C92A2A] transition-colors">
            <h3 className="font-heading font-bold text-[#14213D] text-base line-clamp-1">
              {shop.name}
            </h3>
          </Link>
          {shop.verified && (
            <ShieldCheck className="w-4 h-4 text-[#14213D] shrink-0" title="Verified Merchant" />
          )}
        </div>

        <div className="flex items-center gap-1 text-xs text-[#5A667A] mb-2">
          <MapPin className="w-3.5 h-3.5 text-[#C92A2A] shrink-0" />
          <span className="truncate">{shop.location} ({shop.distance})</span>
        </div>

        <p className="text-xs text-[#5A667A] line-clamp-2 mb-3 bg-[#F3F5F8] p-2.5 rounded-xl border border-[#AEBBCB]/30 flex-1">
          <span className="font-bold text-[#14213D]">Specialty: </span>
          {shop.specialty}
        </p>

        <div className="pt-2 border-t border-[#AEBBCB]/30 flex items-center justify-between gap-2 mt-auto">
          <div className="flex items-center gap-1 text-xs text-[#5A667A] font-medium">
            <Package className="w-3.5 h-3.5 text-[#14213D]" />
            <span>{shop.totalProducts || '500+'} Parts Listed</span>
          </div>

          <Link
            to={`/shop/${shop.id}`}
            className="h-8 px-3 rounded-lg bg-[#C92A2A]/10 hover:bg-[#C92A2A] text-[#C92A2A] hover:text-white text-xs font-bold transition-all flex items-center gap-1 group/btn border border-[#C92A2A]/20"
          >
            <span>Visit Shop</span>
            <ArrowRight className="w-3 h-3 group-hover/btn:translate-x-0.5 transition-transform" />
          </Link>
        </div>
      </div>
    </motion.div>
  );
}
