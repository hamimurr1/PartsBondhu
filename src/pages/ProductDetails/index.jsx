import React, { useState, useEffect, useCallback } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Heart, ShoppingBag, ShieldCheck, MapPin, Star, 
  Truck, RefreshCw, CheckCircle, Copy, Share2, 
  ArrowRight, Phone, Store, AlertCircle, Wrench, X, Maximize2 
} from 'lucide-react';
import Breadcrumbs from '../../components/common/Breadcrumbs';
import ProductCard from '../../components/products/ProductCard';
import CategoryMechanicalVisualizer from '../../components/products/CategoryMechanicalVisualizer';
import { useMarketplace } from '../../context/MarketplaceContext';
import { useAuth } from '../../context/AuthContext';
import { marketplaceApi } from '../../services/marketplaceApi';

export default function ProductDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { products, addToCart, toggleWishlist, isWishlisted, formatPrice, language, refreshCatalog } = useMarketplace();
  const { showToast, isLoggedIn, authSource } = useAuth();

  // Find product
  const product = products.find((p) => p.id === id) || products[0];
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [isImageModalOpen, setIsImageModalOpen] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [activeTab, setActiveTab] = useState('description'); // 'description' | 'specs' | 'compatibility' | 'reviews'

  const [reviewsData, setReviewsData] = useState({
    averageRating: product?.rating || 4.8,
    totalReviews: product?.reviewsCount || 1,
    canReview: false,
    eligibleOrderId: null,
    reviews: [],
  });
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);

  const loadReviews = useCallback(async () => {
    if (!product?.id) return;
    try {
      const res = await marketplaceApi.getProductReviews(product.id);
      if (res?.data) {
        setReviewsData(res.data);
      }
    } catch {
      // keep product summary fallback when backend offline
    }
  }, [product?.id]);

  useEffect(() => {
    loadReviews();
  }, [loadReviews, isLoggedIn]);

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!reviewComment.trim()) return;
    setReviewSubmitting(true);
    try {
      await marketplaceApi.createProductReview(product.id, {
        orderId: reviewsData.eligibleOrderId,
        rating: reviewRating,
        comment: reviewComment.trim(),
      });
      setReviewComment('');
      showToast('Verified buyer review published!');
      await Promise.all([loadReviews(), refreshCatalog()]);
    } catch (err) {
      showToast(err.message || 'Unable to submit review.', 'error');
    } finally {
      setReviewSubmitting(false);
    }
  };

  const wishlisted = isWishlisted(product.id);
  const isUsed = product.condition === 'used';
  const outOfStock = !product.inStock || Number(product.stockCount ?? 0) <= 0;
  const maxQty = Math.max(1, Number(product.stockCount ?? 1));

  // Related products from same category or brand
  const relatedProducts = products
    .filter((p) => p.id !== product.id && (p.machineType === product.machineType || p.brand === product.brand))
    .slice(0, 3);

  const handleCopyPartNumber = () => {
    navigator.clipboard.writeText(product.partNumber);
    showToast(`OEM Part Number ${product.partNumber} copied to clipboard!`);
  };

  const handleBuyNow = () => {
    if (outOfStock) return;
    addToCart(product, quantity);
    navigate('/checkout');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">
      
      {/* Breadcrumbs */}
      <Breadcrumbs
        items={[
          { label: 'Marketplace', href: '/marketplace' },
          { label: product.machineType.toUpperCase(), href: `/marketplace?category=${product.machineType}` },
          { label: product.name }
        ]}
      />

      {/* Main Product Container */}
      <div className="bg-white rounded-3xl p-6 sm:p-10 border border-slate-200 shadow-card grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        
        {/* LEFT COLUMN: IMAGES & GALLERY */}
        <div className="lg:col-span-6 space-y-4">
          {/* Main Display Image with AnimatePresence crossfade & modal zoom */}
          <div 
            onClick={() => setIsImageModalOpen(true)}
            className="relative aspect-[4/3] rounded-2xl overflow-hidden bg-slate-100 border border-slate-200 group cursor-zoom-in"
          >
            <AnimatePresence mode="wait">
              <motion.img
                key={selectedImageIndex}
                src={product.images?.[selectedImageIndex] || product.images?.[0]}
                alt={product.name}
                initial={{ opacity: 0.4, scale: 1.02 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0.4 }}
                transition={{ duration: 0.35, ease: [0.25, 0.1, 0.25, 1.0] }}
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
            </AnimatePresence>

            {/* Condition badge */}
            <div className="absolute top-4 left-4 flex flex-col gap-1.5 z-10">
              <span
                className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider shadow-sm ${
                  isUsed
                    ? 'bg-amber-500 text-white'
                    : 'bg-emerald-600 text-white'
                }`}
              >
                {isUsed ? 'Reconditioned / Grade A Pull' : '100% Genuine Brand New'}
              </span>
            </div>

            {/* Floating zoom hint */}
            <div className="absolute bottom-3 right-3 px-2.5 py-1 rounded-lg bg-[#14213D]/80 backdrop-blur-md text-white text-[11px] font-medium pointer-events-none flex items-center gap-1.5">
              <Maximize2 className="w-3 h-3" />
              <span>Click to Expand</span>
            </div>
          </div>

          {/* Thumbnails Row */}
          {product.images && product.images.length > 1 && (
            <div className="flex items-center gap-3">
              {product.images.map((img, idx) => (
                <button
                  key={idx}
                  onClick={() => setSelectedImageIndex(idx)}
                  className={`w-20 h-20 rounded-xl overflow-hidden border-2 transition-all ${
                    selectedImageIndex === idx
                      ? 'border-brand-orange shadow-md scale-102 ring-2 ring-brand-orange/20'
                      : 'border-slate-200 opacity-70 hover:opacity-100'
                  }`}
                >
                  <img src={img} alt="Thumbnail" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}

          {/* Category-Specific Mechanical Presentation Animation */}
          <CategoryMechanicalVisualizer categoryId={product.subsystem} />

          {/* Trust Guarantees */}
          <div className="grid grid-cols-2 gap-3 pt-2">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-2.5 text-xs text-slate-700">
              <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
              <div>
                <p className="font-bold text-slate-900">Fitment Guarantee</p>
                <p className="text-[11px] text-slate-500">100% match or free return</p>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-2.5 text-xs text-slate-700">
              <Truck className="w-5 h-5 text-brand-orange shrink-0" />
              <div>
                <p className="font-bold text-slate-900">Courier Shipping</p>
                <p className="text-[11px] text-slate-500">Sundarban, SA & RedX BD</p>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: PRODUCT DETAILS & PURCHASE ACTIONS */}
        <div className="lg:col-span-6 space-y-6">
          
          {/* Top Brand & OEM Code */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold uppercase bg-orange-50 text-brand-orange border border-brand-orange/30">
                {product.brand}
              </span>
              <span className="text-xs text-slate-500 font-medium">
                Category: <strong className="text-slate-800">{product.machineType}</strong>
              </span>
            </div>

            <button
              onClick={() => toggleWishlist(product.id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors ${
                wishlisted
                  ? 'bg-rose-50 border-rose-200 text-rose-600'
                  : 'border-slate-200 text-slate-600 hover:text-rose-500 hover:bg-slate-50'
              }`}
            >
              <Heart className={`w-4 h-4 ${wishlisted ? 'fill-current' : ''}`} />
              <span>{wishlisted ? 'In Wishlist' : 'Add to Wishlist'}</span>
            </button>
          </div>

          {/* Product Title */}
          <h1 className="font-heading font-black text-2xl sm:text-3xl text-navy-950 leading-tight">
            {language === 'bn' && product.nameBn ? product.nameBn : product.name}
          </h1>

          {/* Rating, Reviews & Compatibility */}
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <div className="flex items-center gap-1 bg-amber-50 px-2 py-1 rounded-md text-amber-800 font-bold border border-amber-200">
              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
              <span>{product.rating}</span>
              <span className="font-normal text-slate-500">({product.reviewsCount} verified reviews)</span>
            </div>

            <span className="text-slate-300">•</span>

            <div className="flex items-center gap-1 text-slate-600 font-medium">
              <Wrench className="w-3.5 h-3.5 text-brand-cyan" />
              <span>Fits: <strong className="text-slate-900">{product.model}</strong></span>
            </div>

            <span className="text-slate-300">•</span>

            <div className={`flex items-center gap-1 font-bold ${outOfStock ? 'text-rose-600' : 'text-emerald-600'}`}>
              {outOfStock ? <AlertCircle className="w-3.5 h-3.5" /> : <CheckCircle className="w-3.5 h-3.5" />}
              <span>{outOfStock ? 'Out of Stock' : `In Stock (${product.stockCount} units available)`}</span>
            </div>
          </div>

          {/* OEM Part Number pill with copy button */}
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2">
              <span className="text-slate-500 font-semibold uppercase text-[10px]">OEM Part Number:</span>
              <span className="font-mono font-bold text-navy-950 text-sm tracking-wide">{product.partNumber}</span>
            </div>
            <button
              onClick={handleCopyPartNumber}
              className="flex items-center gap-1 text-brand-orange hover:text-brand-orange-hover font-semibold transition-colors"
              title="Copy Part Number"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Copy</span>
            </button>
          </div>

          {/* Price Box */}
          <div className="p-4 rounded-2xl bg-navy-950 text-white flex items-baseline justify-between">
            <div>
              <span className="text-[11px] text-slate-400 uppercase tracking-wider block">Retail Price (Inclusive of VAT)</span>
              <div className="flex items-baseline gap-3 mt-1">
                <span className="font-heading font-black text-3xl sm:text-4xl text-white">
                  {formatPrice(product.price)}
                </span>
                {product.originalPrice && (
                  <span className="text-sm text-slate-400 line-through">
                    {formatPrice(product.originalPrice)}
                  </span>
                )}
              </div>
            </div>

            {product.originalPrice && (
              <span className="px-2.5 py-1 rounded-lg bg-brand-orange text-white text-xs font-bold">
                Save {Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100)}%
              </span>
            )}
          </div>

          {/* Verified Seller Box */}
          <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-navy-900 text-brand-orange flex items-center justify-center font-bold">
                <Store className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-1 text-xs font-bold text-slate-900">
                  <span>{product.seller?.name}</span>
                  {product.seller?.verified && (
                    <ShieldCheck className="w-3.5 h-3.5 text-brand-cyan shrink-0" />
                  )}
                </div>
                <div className="flex items-center gap-1 text-[11px] text-slate-500 mt-0.5">
                  <MapPin className="w-3 h-3 text-brand-orange shrink-0" />
                  <span>{product.seller?.location}</span>
                </div>
              </div>
            </div>

            <Link
              to={`/shop/${product.seller?.id || 'shop-1'}`}
              className="text-xs font-bold text-navy-900 hover:text-brand-orange underline"
            >
              Visit Storefront
            </Link>
          </div>

          {/* Quantity Selector & Action Buttons */}
          <div className="space-y-3 pt-2">
            <div className="flex items-center gap-4">
              <div className="flex items-center border border-slate-200 rounded-xl bg-slate-50 p-1">
                <button
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  disabled={outOfStock}
                  className="w-8 h-8 rounded-lg bg-white shadow-sm flex items-center justify-center font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                >
                  -
                </button>
                <span className="w-12 text-center text-sm font-bold text-slate-900">
                  {outOfStock ? 0 : quantity}
                </span>
                <button
                  onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
                  disabled={outOfStock || quantity >= maxQty}
                  className="w-8 h-8 rounded-lg bg-white shadow-sm flex items-center justify-center font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                >
                  +
                </button>
              </div>

              <button
                onClick={() => !outOfStock && addToCart(product, quantity)}
                disabled={outOfStock}
                className={`flex-1 flex items-center justify-center gap-2 py-3 px-6 rounded-xl font-bold text-sm transition-all ${
                  outOfStock
                    ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                    : 'bg-brand-orange hover:bg-brand-orange-hover text-white shadow-glow-orange'
                }`}
              >
                <ShoppingBag className="w-4 h-4" />
                <span>{outOfStock ? 'Out of Stock' : 'Add to Cart'}</span>
              </button>
            </div>

            <button
              onClick={handleBuyNow}
              disabled={outOfStock}
              className="w-full py-3 px-6 rounded-xl bg-navy-950 hover:bg-navy-900 disabled:bg-slate-300 disabled:text-slate-500 disabled:cursor-not-allowed text-white font-bold text-sm shadow-md transition-all flex items-center justify-center gap-2"
            >
              <span>{outOfStock ? 'Unavailable for Instant Checkout' : 'Instant Buy with Cash on Delivery / bKash'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

        </div>

      </div>

      {/* LOWER SECTION: TABS (Description, Specifications, Fitment, Reviews) */}
      <div className="bg-white rounded-3xl p-6 sm:p-10 border border-slate-200 shadow-card space-y-6">
        
        {/* Tab Headers with Animated Underline */}
        <div className="flex border-b border-slate-200 gap-8 overflow-x-auto scrollbar-none text-sm font-bold">
          {[
            { id: 'description', label: 'Product Overview & Description' },
            { id: 'specs', label: 'Full Technical Specifications' },
            { id: 'compatibility', label: 'Fitment & Vehicle Compatibility' },
            { id: 'reviews', label: `Customer Reviews (${product.reviewsCount})` },
          ].map((tab) => {
            const isTabActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`relative pb-3 transition-colors whitespace-nowrap ${
                  isTabActive
                    ? 'text-[#C92A2A]'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <span>{tab.label}</span>
                {isTabActive && (
                  <motion.span
                    layoutId="productDetailsTabIndicator"
                    transition={{ duration: 0.28, ease: [0.25, 0.1, 0.25, 1.0] }}
                    className="absolute bottom-0 left-0 right-0 h-[2.5px] bg-[#C92A2A] rounded-full"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Animated Tab Content */}
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.25, ease: [0.25, 0.1, 0.25, 1.0] }}
          >
            {/* Tab 1: Description */}
            {activeTab === 'description' && (
              <div className="space-y-4 text-sm text-slate-700 leading-relaxed max-w-4xl">
                <p>{product.description}</p>
                <p>
                  PartsBondhu ensures all components undergo multi-point inspection before dispatch from our seller partners. For reconditioned units, our workshop engineers test hydraulic pressure, electrical continuity, and dimensional tolerances according to OEM standards.
                </p>
              </div>
            )}

            {/* Tab 2: Specifications Table */}
            {activeTab === 'specs' && (
              <div className="max-w-3xl">
                <div className="rounded-2xl border border-slate-200 overflow-hidden divide-y divide-slate-100 text-xs">
                  {product.specifications ? (
                    Object.entries(product.specifications).map(([key, val], idx) => (
                      <div key={idx} className="grid grid-cols-3 p-3.5 bg-white even:bg-slate-50">
                        <span className="font-bold text-slate-700">{key}</span>
                        <span className="col-span-2 text-slate-600 font-mono">{val}</span>
                      </div>
                    ))
                  ) : (
                    <div className="p-4 text-slate-500">Standard automotive specifications apply.</div>
                  )}
                </div>
              </div>
            )}

            {/* Tab 3: Compatibility */}
            {activeTab === 'compatibility' && (
              <div className="space-y-4 text-xs text-slate-700 max-w-3xl">
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-3">
                  <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-bold text-emerald-900 text-sm">Guaranteed Direct Fitment</h4>
                    <p className="text-emerald-700 mt-0.5">
                      This part is verified by certified mechanics for exact fitment without mechanical modifications on the following vehicle variants:
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {Array.isArray(product.compatibility) && product.compatibility.length > 0 ? (
                    product.compatibility.map((c, idx) => (
                      <div key={idx} className="p-3 rounded-lg border border-slate-200 bg-slate-50">
                        <span className="font-bold text-slate-900 block">
                          {(c.brand || product.brand || '').toUpperCase()} {c.model || product.model}
                          {c.yearFrom || c.yearTo ? ` (${c.yearFrom || ''}–${c.yearTo || 'Present'})` : ''}
                        </span>
                        <span className="text-slate-500">
                          {c.fitmentNotes || 'Verified direct OEM fitment'}
                        </span>
                      </div>
                    ))
                  ) : (
                    <>
                      <div className="p-3 rounded-lg border border-slate-200 bg-slate-50">
                        <span className="font-bold text-slate-900 block">{product.brand?.toUpperCase()} {product.model}</span>
                        <span className="text-slate-500">All Bangladesh editions (2010–2026)</span>
                      </div>
                      <div className="p-3 rounded-lg border border-slate-200 bg-slate-50">
                        <span className="font-bold text-slate-900 block">Category: {product.categoryName || product.subsystem}</span>
                        <span className="text-slate-500">Mounting brackets and connectors 100% standard OEM</span>
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}

            {/* Tab 4: Reviews */}
            {activeTab === 'reviews' && (
              <div className="space-y-6 max-w-3xl">
                <div className="flex items-center gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-200">
                  <div className="text-center pr-6 border-r border-slate-200">
                    <span className="font-heading font-black text-4xl text-navy-950">
                      {reviewsData.averageRating || product.rating}
                    </span>
                    <div className="flex text-amber-500 mt-1 justify-center">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          className={`w-3.5 h-3.5 ${
                            i < Math.round(reviewsData.averageRating || product.rating) ? 'fill-current' : 'text-slate-300'
                          }`}
                        />
                      ))}
                    </div>
                    <span className="text-[10px] text-slate-400 mt-0.5 block">
                      {reviewsData.totalReviews || reviewsData.reviews.length || product.reviewsCount || 0} verified review(s)
                    </span>
                  </div>
                  <div>
                    <h4 className="font-bold text-sm text-slate-900">Verified Workshop & Buyer Rating</h4>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Only customers who completed or confirmed an order for this spare part can publish a review.
                    </p>
                  </div>
                </div>

                {authSource === 'api' && reviewsData.canReview && (
                  <form onSubmit={handleReviewSubmit} className="p-4 rounded-2xl border border-emerald-200 bg-emerald-50/40 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-emerald-900">
                        Write a Verified Purchase Review (Order #{reviewsData.eligibleOrderId})
                      </span>
                      <div className="flex items-center gap-1">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            onClick={() => setReviewRating(star)}
                            className="p-0.5"
                          >
                            <Star
                              className={`w-4 h-4 ${
                                star <= reviewRating ? 'text-amber-500 fill-current' : 'text-slate-300'
                              }`}
                            />
                          </button>
                        ))}
                      </div>
                    </div>
                    <textarea
                      rows={2}
                      required
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                      placeholder="Share fitment accuracy, packaging quality, and vehicle performance..."
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white focus:outline-none focus:border-brand-orange"
                    />
                    <button
                      type="submit"
                      disabled={reviewSubmitting}
                      className="px-4 py-2 rounded-xl bg-navy-900 hover:bg-navy-800 text-white text-xs font-bold disabled:opacity-50"
                    >
                      {reviewSubmitting ? 'Submitting...' : 'Submit Verified Review'}
                    </button>
                  </form>
                )}

                <div className="space-y-4">
                  {reviewsData.reviews.length > 0 ? (
                    reviewsData.reviews.map((rev) => (
                      <div key={rev.id} className="p-4 rounded-xl border border-slate-200 space-y-2">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-xs text-slate-900">{rev.authorName}</span>
                            {rev.isVerifiedPurchase && (
                              <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-semibold">
                                Verified Buyer
                              </span>
                            )}
                          </div>
                          <span className="text-xs text-slate-400">
                            {rev.createdAt ? new Date(rev.createdAt).toLocaleDateString() : 'Recent'}
                          </span>
                        </div>
                        <div className="flex text-amber-400">
                          {Array.from({ length: rev.rating || 5 }).map((_, i) => (
                            <Star key={i} className="w-3 h-3 fill-current" />
                          ))}
                        </div>
                        <p className="text-xs text-slate-600">{rev.comment}</p>
                      </div>
                    ))
                  ) : (
                    <div className="p-4 rounded-xl border border-slate-200 text-xs text-slate-500">
                      No verified buyer reviews published yet for this part. Purchase this part to leave the first verified fitment review.
                    </div>
                  )}
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>

      </div>

      {/* RELATED PRODUCTS */}
      {relatedProducts.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-40px' }}
          transition={{ duration: 0.45, ease: [0.25, 0.1, 0.25, 1.0] }}
          className="space-y-6"
        >
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-heading font-black text-xl text-navy-950">
                Frequently Bought Together & Related Parts
              </h3>
              <p className="text-xs text-slate-500">
                Matching components for {product.brand?.toUpperCase()} {product.model}
              </p>
            </div>
            <Link to="/marketplace" className="text-xs font-bold text-brand-orange hover:underline">
              View More
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {relatedProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </motion.div>
      )}

      {/* Animated Lightbox Image Modal */}
      <AnimatePresence>
        {isImageModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setIsImageModalOpen(false)}
            className="fixed inset-0 z-50 bg-[#0E172B]/85 backdrop-blur-md flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.28, ease: [0.25, 0.1, 0.25, 1.0] }}
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-4xl w-full bg-[#14213D] rounded-3xl overflow-hidden border border-[#AEBBCB]/25 shadow-2xl"
            >
              <button
                onClick={() => setIsImageModalOpen(false)}
                className="absolute top-4 right-4 z-10 w-9 h-9 rounded-full bg-[#151719]/80 text-white hover:bg-[#C92A2A] flex items-center justify-center transition-colors"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
              <img
                src={product.images?.[selectedImageIndex] || product.images?.[0]}
                alt={product.name}
                className="w-full max-h-[80vh] object-contain bg-[#0E172B]"
              />
              <div className="p-4 flex items-center justify-between text-xs text-[#AEBBCB] bg-[#14213D]">
                <span className="font-semibold text-white">{product.name}</span>
                <span className="font-mono">OEM: {product.partNumber}</span>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
}
