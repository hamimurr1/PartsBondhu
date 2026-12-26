import React from 'react';
import { Link } from 'react-router-dom';
import { Heart, ShoppingBag, ShieldCheck, MapPin, Eye, CheckCircle2, ArrowRight } from 'lucide-react';
import { motion } from 'framer-motion';
import { useMarketplace } from '../../context/MarketplaceContext';

export default function ProductCard({ product }) {
  const { addToCart, toggleWishlist, isWishlisted, formatPrice, language } = useMarketplace();

  if (!product) return null;

  const wishlisted = isWishlisted(product.id);
  const isUsed = product.condition === 'used';
  const outOfStock = !product.inStock || Number(product.stockCount ?? 0) <= 0;
  const isLowStock = !outOfStock && Number(product.stockCount ?? 0) <= Number(product.lowStockThreshold ?? 5);

  return (
    <motion.div
      whileHover={{ y: -4 }}
      transition={{ duration: 0.2 }}
      className="group relative flex flex-col bg-white rounded-2xl border border-[#AEBBCB]/40 hover:border-[#C92A2A]/50 shadow-card hover:shadow-card-hover overflow-hidden transition-all duration-300 font-sans"
    >
      {/* 1. Technical Image Presentation Area */}
      <div className="relative aspect-[16/11] bg-[#F3F5F8] overflow-hidden border-b border-[#AEBBCB]/30">
        <img
          src={product.images?.[0] || 'https://images.unsplash.com/photo-1600705722908-bab1e61c0b4d?auto=format&fit=crop&w=600&q=80'}
          alt={product.name}
          className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
          loading="lazy"
        />

        {/* Refined Condition Pill (Top Left) */}
        <div className="absolute top-3 left-3 z-10 flex items-center gap-1.5">
          <span
            className={`px-2.5 py-0.5 rounded-md text-[10px] font-mono uppercase font-bold tracking-wider shadow-sm border ${
              isUsed
                ? 'bg-white text-[#C92A2A] border-[#C92A2A]/40'
                : 'bg-[#14213D] text-[#F3F5F8] border-[#AEBBCB]/30'
            }`}
          >
            {isUsed ? (language === 'bn' ? 'রিকন্ডিশন' : 'Reconditioned') : (language === 'bn' ? 'আসল নতুন' : 'Genuine OEM')}
          </span>
        </div>

        {/* Minimal Wishlist Trigger (Top Right) */}
        <button
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            toggleWishlist(product.id);
          }}
          className={`absolute top-3 right-3 p-2 rounded-full backdrop-blur-md transition-all z-10 border shadow-sm ${
            wishlisted
              ? 'bg-[#C92A2A] text-white border-[#C92A2A]'
              : 'bg-white/90 text-[#5A667A] hover:text-[#C92A2A] hover:bg-white border-[#AEBBCB]/40'
          }`}
          title={wishlisted ? 'Remove from Wishlist' : 'Save to Wishlist'}
        >
          <Heart className={`w-3.5 h-3.5 ${wishlisted ? 'fill-current' : ''}`} />
        </button>

        {/* Technical Part Number Monospace Tag (Bottom Left) */}
        {product.partNumber && (
          <div className="absolute bottom-2 left-3 px-2 py-0.5 rounded bg-[#14213D]/90 backdrop-blur-sm text-[10px] font-mono text-[#F3F5F8] border border-[#AEBBCB]/30">
            OEM: {product.partNumber}
          </div>
        )}
      </div>

      {/* 2. Automotive Information Body */}
      <div className="p-4 flex flex-col flex-1 justify-between space-y-3">
        <div className="space-y-1.5">
          {/* Machine Category & Vehicle Brand */}
          <div className="flex items-center justify-between text-xs font-mono text-[#5A667A]">
            <span className="font-bold text-[#C92A2A] uppercase tracking-wider">
              {product.brand}
            </span>
            <span className="text-[11px] text-[#5A667A]">
              {product.machineType ? product.machineType.replace('_', ' ') : 'Automotive'}
            </span>
          </div>

          {/* Component Name */}
          <Link to={`/product/${product.id}`} className="block group-hover:text-[#C92A2A] transition-colors">
            <h3 className="font-heading font-bold text-[#14213D] text-sm line-clamp-2 leading-snug">
              {language === 'bn' && product.nameBn ? product.nameBn : product.name}
            </h3>
          </Link>

          {/* Vehicle Compatibility Information */}
          <div className="flex items-center justify-between gap-2 text-xs text-[#5A667A] pt-1">
            <span className="text-[11px] font-medium text-[#182235] truncate" title={product.model}>
              Fits: <span className="font-semibold">{product.model}</span>
            </span>
            {outOfStock ? (
              <span className="px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-bold shrink-0">
                {language === 'bn' ? 'স্টক শেষ' : 'Out of Stock'}
              </span>
            ) : isLowStock ? (
              <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-bold shrink-0">
                {product.stockCount} left
              </span>
            ) : null}
          </div>
        </div>

        {/* 3. Seller Identity & Verified Hub */}
        <div className="pt-2.5 border-t border-[#AEBBCB]/30 flex items-center justify-between text-xs text-[#5A667A]">
          <div className="flex items-center gap-1.5 truncate max-w-[170px]" title={product.seller?.name}>
            <span className="truncate font-medium text-[#182235]">{product.seller?.name}</span>
            {product.seller?.verified && (
              <ShieldCheck className="w-3.5 h-3.5 text-[#14213D] shrink-0" title="Verified Merchant" />
            )}
          </div>
          <div className="flex items-center gap-1 text-[11px] text-[#5A667A] shrink-0">
            <MapPin className="w-3 h-3 text-[#C92A2A]" />
            <span>{product.seller?.location?.split(',')[0]}</span>
          </div>
        </div>

        {/* 4. Pricing & Refined Action Row */}
        <div className="pt-2.5 border-t border-[#AEBBCB]/30 flex items-center justify-between gap-2">
          <div>
            <div className="font-heading font-bold text-lg text-[#14213D] leading-none">
              {formatPrice(product.price)}
            </div>
            {product.originalPrice && product.originalPrice > product.price && (
              <span className="text-[11px] text-[#5A667A] line-through font-mono">
                {formatPrice(product.originalPrice)}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Link
              to={`/product/${product.id}`}
              className="text-xs font-semibold text-[#14213D] hover:text-[#C92A2A] transition-colors px-2 py-1"
            >
              Details
            </Link>

            <button
              onClick={() => !outOfStock && addToCart(product, 1)}
              disabled={outOfStock}
              className={`h-8 px-3 rounded-lg text-xs font-semibold transition-all duration-200 flex items-center gap-1.5 shadow-sm border ${
                outOfStock
                  ? 'bg-slate-200 text-slate-500 border-slate-300 cursor-not-allowed'
                  : 'bg-[#C92A2A] hover:bg-[#A91F1F] text-white active:scale-95 border-[#C92A2A]/40'
              }`}
              title={outOfStock ? 'Out of Stock' : 'Add to Shopping Cart'}
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>{outOfStock ? 'Sold Out' : 'Add'}</span>
            </button>
          </div>
        </div>

      </div>
    </motion.div>
  );
}
