import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { 
  ShieldCheck, MapPin, Phone, Star, Clock, 
  Calendar, Search, Filter, Package, MessageSquare, CheckCircle 
} from 'lucide-react';
import Breadcrumbs from '../../components/common/Breadcrumbs';
import ProductCard from '../../components/products/ProductCard';
import { SHOPS } from '../../data/mockData';
import { useMarketplace } from '../../context/MarketplaceContext';
import { useAuth } from '../../context/AuthContext';
import { marketplaceApi } from '../../services/marketplaceApi';

export default function ShopDetailPage() {
  const { shopId } = useParams();
  const { products, shops } = useMarketplace();
  const { showToast } = useAuth();

  const fallbackShop = shops.find((s) => s.id === shopId) || SHOPS.find((s) => s.id === shopId) || SHOPS[0];
  const [liveShop, setLiveShop] = useState(fallbackShop);
  const [liveProducts, setLiveProducts] = useState(null);
  const [shopSearch, setShopSearch] = useState('');
  const [selectedCondition, setSelectedCondition] = useState('');

  useEffect(() => {
    marketplaceApi
      .getShopDetail(shopId, { search: shopSearch, condition: selectedCondition })
      .then((res) => {
        if (res?.success && res.data?.shop) {
          setLiveShop(res.data.shop);
          setLiveProducts(res.data.products || []);
        }
      })
      .catch(() => {
        setLiveProducts(null);
      });
  }, [shopId, shopSearch, selectedCondition]);

  const shop = liveShop || fallbackShop;

  // Products belonging to this shop (DB first, local filter fallback)
  const shopProducts =
    liveProducts !== null
      ? liveProducts
      : products.filter((p) => {
          const matchesShop = p.seller?.id === shop.id || (shop.id === 'shop-1' && p.seller?.location?.includes('Bangshal'));
          if (!matchesShop) return false;
          if (shopSearch) {
            const q = shopSearch.toLowerCase();
            if (!p.name.toLowerCase().includes(q) && !p.partNumber.toLowerCase().includes(q)) return false;
          }
          if (selectedCondition && p.condition !== selectedCondition) return false;
          return true;
        });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Breadcrumbs */}
      <Breadcrumbs
        items={[
          { label: 'Merchant Hubs', href: '/shops' },
          { label: shop.name }
        ]}
      />

      {/* Shop Profile Header Banner */}
      <div className="bg-white rounded-3xl overflow-hidden border border-slate-200 shadow-card">
        {/* Cover Photo */}
        <div className="relative h-48 sm:h-64 bg-navy-950 overflow-hidden">
          <img
            src={shop.coverImage}
            alt={shop.name}
            className="w-full h-full object-cover opacity-80"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-navy-950/80 via-transparent to-transparent" />
          
          <div className="absolute top-4 right-4 flex items-center gap-2">
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-navy-900/90 text-brand-orange border border-navy-700 backdrop-blur-md">
              {shop.badge || 'Verified Merchant'}
            </span>
          </div>
        </div>

        {/* Profile Info Row */}
        <div className="p-6 sm:p-8 pt-0 relative">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-12 sm:-mt-16 mb-6">
            <div className="flex items-end gap-4">
              <img
                src={shop.image}
                alt={shop.name}
                className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl object-cover border-4 border-white shadow-xl bg-white shrink-0"
              />
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h1 className="font-heading font-black text-xl sm:text-2xl text-navy-950">
                    {shop.name}
                  </h1>
                  {shop.verified && (
                    <ShieldCheck className="w-5 h-5 text-brand-cyan shrink-0" title="Verified Trade License" />
                  )}
                </div>
                <div className="flex items-center gap-3 text-xs text-slate-500">
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-brand-orange" />
                    {shop.address}
                  </span>
                  <span>•</span>
                  <span className="text-emerald-600 font-bold">Est. {shop.establishedYear}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <a
                href={`tel:${shop.phone}`}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-navy-900 hover:bg-navy-800 text-white font-bold text-xs transition-colors shadow-sm"
              >
                <Phone className="w-3.5 h-3.5 text-brand-cyan" />
                <span>Call Shop</span>
              </a>
              <button
                onClick={() => showToast(`Direct inquiry message initiated for ${shop.name}.`)}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-orange hover:bg-brand-orange-hover text-white font-bold text-xs shadow-glow-orange transition-colors"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>Message Seller</span>
              </button>
            </div>
          </div>

          {/* Shop Quick Stats & Hours */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-100 text-xs">
            <div>
              <span className="text-slate-400 block">Rating & Trust</span>
              <div className="flex items-center gap-1 font-bold text-slate-800 mt-0.5">
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                <span>{shop.rating}</span>
                <span className="text-slate-400 font-normal">({shop.reviewsCount} reviews)</span>
              </div>
            </div>

            <div>
              <span className="text-slate-400 block">Opening Hours</span>
              <span className="font-bold text-slate-800 mt-0.5 block truncate">{shop.openingHours}</span>
            </div>

            <div>
              <span className="text-slate-400 block">Catalog Listed</span>
              <span className="font-bold text-slate-800 mt-0.5 block">{shop.productsCount} live parts</span>
            </div>

            <div>
              <span className="text-slate-400 block">Specialization</span>
              <span className="font-bold text-slate-800 mt-0.5 block truncate">{shop.specialty}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Shop Products Section */}
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-heading font-black text-xl text-navy-950">
              Spare Parts Catalog from {shop.name}
            </h2>
            <p className="text-xs text-slate-500">
              Showing {shopProducts.length} verified available components
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="relative">
              <input
                type="text"
                placeholder="Search this shop..."
                value={shopSearch}
                onChange={(e) => setShopSearch(e.target.value)}
                className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs bg-white focus:outline-none focus:border-brand-orange"
              />
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
            </div>

            <div className="flex rounded-lg border border-slate-200 overflow-hidden text-xs">
              <button
                onClick={() => setSelectedCondition('')}
                className={`px-3 py-1.5 ${!selectedCondition ? 'bg-navy-900 text-white font-bold' : 'bg-white text-slate-700'}`}
              >
                All
              </button>
              <button
                onClick={() => setSelectedCondition('new')}
                className={`px-3 py-1.5 ${selectedCondition === 'new' ? 'bg-navy-900 text-white font-bold' : 'bg-white text-slate-700'}`}
              >
                New
              </button>
              <button
                onClick={() => setSelectedCondition('used')}
                className={`px-3 py-1.5 ${selectedCondition === 'used' ? 'bg-navy-900 text-white font-bold' : 'bg-white text-slate-700'}`}
              >
                Used
              </button>
            </div>
          </div>
        </div>

        {/* Product Grid */}
        {shopProducts.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {shopProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        ) : (
          <div className="text-center py-12 bg-white rounded-3xl border border-slate-200 p-8">
            <p className="text-sm text-slate-500">No parts matched your shop search.</p>
          </div>
        )}
      </div>

    </div>
  );
}
