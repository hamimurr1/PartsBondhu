import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  MapPin, Store, ShieldCheck, ExternalLink, ShoppingBag,
  Check, X, AlertCircle, Wrench
} from 'lucide-react';
import { useMarketplace } from '../../context/MarketplaceContext';

/**
 * Product Discovery Card embedded inside PartsBondhu AI responses.
 * Requires explicit user confirmation before adding an item to cart (Requirement 7).
 */
export default function AiProductCard({ product }) {
  const { addToCart, formatPrice, language } = useMarketplace();
  const [confirmingAdd, setConfirmingAdd] = useState(false);
  const [justAdded, setJustAdded] = useState(false);

  if (!product) return null;

  const handleConfirmAdd = () => {
    addToCart(product, 1);
    setConfirmingAdd(false);
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 2500);
  };

  return (
    <div className="bg-white rounded-2xl border border-[#AEBBCB]/45 hover:border-[#C92A2A]/50 shadow-card overflow-hidden transition-all duration-200">
      <div className="p-3.5 sm:p-4 flex flex-col sm:flex-row gap-3.5 items-start">
        {/* Product Thumbnail */}
        <Link
          to={`/product/${product.id}`}
          className="w-full sm:w-24 h-36 sm:h-24 rounded-xl overflow-hidden bg-[#F3F5F8] border border-[#AEBBCB]/30 shrink-0 group block"
        >
          <img
            src={product.images?.[0]}
            alt={product.name}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        </Link>

        {/* Details */}
        <div className="flex-1 min-w-0 space-y-1.5 w-full">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <span className="px-2 py-0.5 rounded bg-[#14213D] text-white text-[10px] font-mono font-semibold uppercase tracking-wider">
                Demo Catalog
              </span>
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase ${
                  product.condition === 'used'
                    ? 'bg-amber-50 text-amber-800 border border-amber-200'
                    : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                }`}
              >
                {product.condition === 'used' ? 'Reconditioned' : 'Genuine OEM'}
              </span>
            </div>
            <span className="font-mono text-[11px] font-bold text-[#14213D] bg-[#F3F5F8] px-2 py-0.5 rounded border border-[#AEBBCB]/30">
              OEM: {product.partNumber}
            </span>
          </div>

          <Link to={`/product/${product.id}`} className="block group">
            <h4 className="font-heading font-bold text-sm text-[#14213D] group-hover:text-[#C92A2A] transition-colors line-clamp-2">
              {language === 'bn' && product.nameBn ? product.nameBn : product.name}
            </h4>
          </Link>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#5A667A]">
            <span className="flex items-center gap-1">
              <Wrench className="w-3 h-3 text-[#C92A2A]" />
              <strong className="text-[#182235] uppercase">{product.brand}</strong> {product.model}
            </span>
            <span className="flex items-center gap-1">
              <Store className="w-3 h-3 text-[#14213D]" />
              {product.seller?.name}
              {product.seller?.verified && <ShieldCheck className="w-3 h-3 text-emerald-600" />}
            </span>
            <span className="flex items-center gap-1">
              <MapPin className="w-3 h-3 text-[#C92A2A]" />
              {product.seller?.location}
            </span>
          </div>

          {product.aiFitmentNote && (
            <p className="text-[11px] text-[#5A667A] bg-[#F3F5F8] px-2.5 py-1.5 rounded-lg border border-[#AEBBCB]/25">
              {product.aiFitmentNote}
            </p>
          )}

          {/* Price + Actions */}
          <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#AEBBCB]/25">
            <div>
              <span className="text-[10px] uppercase tracking-wider text-[#5A667A] block">Demo Price</span>
              <span className="font-heading font-extrabold text-base text-[#14213D]">
                {formatPrice(product.price)}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <Link
                to={`/product/${product.id}`}
                className="px-3 py-1.5 rounded-xl bg-[#F3F5F8] hover:bg-[#AEBBCB]/25 text-[#14213D] border border-[#AEBBCB]/40 text-xs font-semibold flex items-center gap-1.5 transition-colors"
              >
                <span>View Product</span>
                <ExternalLink className="w-3 h-3" />
              </Link>

              {!confirmingAdd ? (
                <button
                  type="button"
                  onClick={() => setConfirmingAdd(true)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all shadow-sm ${
                    justAdded
                      ? 'bg-emerald-600 text-white'
                      : 'bg-[#C92A2A] hover:bg-[#A91F1F] text-white'
                  }`}
                >
                  {justAdded ? <Check className="w-3.5 h-3.5" /> : <ShoppingBag className="w-3.5 h-3.5" />}
                  <span>{justAdded ? 'Added' : 'Add to Cart'}</span>
                </button>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      {/* Explicit User Confirmation Bar (Safety Control) */}
      <AnimatePresence>
        {confirmingAdd && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="bg-[#14213D] text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs overflow-hidden"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-[#C5A46D] shrink-0" />
              <span>Confirm adding <strong>{product.partNumber}</strong> to your cart?</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmingAdd(false)}
                className="px-2.5 py-1 rounded-lg bg-[#252D3A] hover:bg-[#323C4D] text-[#AEBBCB] hover:text-white flex items-center gap-1 transition-colors"
              >
                <X className="w-3 h-3" />
                <span>Cancel</span>
              </button>
              <button
                type="button"
                onClick={handleConfirmAdd}
                className="px-3 py-1 rounded-lg bg-[#C92A2A] hover:bg-[#A91F1F] text-white font-semibold flex items-center gap-1 transition-colors"
              >
                <Check className="w-3 h-3" />
                <span>Confirm Add</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
