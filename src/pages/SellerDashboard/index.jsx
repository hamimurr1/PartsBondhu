import React, { useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { 
  Wrench, Camera, MessageSquare, ShoppingBag, 
  PlusCircle, Trash2, CheckCircle, AlertTriangle, ArrowRight 
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useMarketplace } from '../../context/MarketplaceContext';

export default function SellerDashboard() {
  const { user } = useAuth();
  const { products, deleteProduct, formatPrice } = useMarketplace();

  // Filter used products
  const usedListings = products.filter((p) => p.condition === 'used');

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      
      {/* Header Banner */}
      <div className="bg-navy-900 text-white rounded-3xl p-6 sm:p-8 border border-navy-800 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center shrink-0">
            <Wrench className="w-7 h-7" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-heading font-black text-xl sm:text-2xl text-white">
                Individual Seller Workspace
              </h1>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-amber-500/20 text-amber-400 border border-amber-500/30">
                Used & Reconditioned Spares
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Logged in as {user?.name || 'Shahed Ali'} • Location: Dholairkhal, Old Dhaka
            </p>
          </div>
        </div>

        <Link
          to="/merchant-dashboard?tab=add-product"
          className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-orange hover:bg-brand-orange-hover text-white text-xs font-bold shadow-glow-orange transition-all"
        >
          <PlusCircle className="w-4 h-4" />
          <span>List Used Part</span>
        </Link>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-card">
          <span className="text-[11px] font-bold uppercase text-slate-400">Active Used Listings</span>
          <div className="font-heading font-black text-2xl sm:text-3xl text-navy-950 mt-1">
            {usedListings.length}
          </div>
          <span className="text-[10px] text-emerald-600 font-semibold block mt-1">Live in marketplace</span>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-card">
          <span className="text-[11px] font-bold uppercase text-slate-400">Buyer Inquiries</span>
          <div className="font-heading font-black text-2xl sm:text-3xl text-brand-orange mt-1">
            5
          </div>
          <span className="text-[10px] text-brand-orange font-semibold block mt-1">2 unread messages</span>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-card">
          <span className="text-[11px] font-bold uppercase text-slate-400">Pending Offers</span>
          <div className="font-heading font-black text-2xl sm:text-3xl text-amber-500 mt-1">
            3
          </div>
          <span className="text-[10px] text-amber-600 font-semibold block mt-1">Rare parts quotes</span>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-card">
          <span className="text-[11px] font-bold uppercase text-slate-400">Completed Sales</span>
          <div className="font-heading font-black text-2xl sm:text-3xl text-slate-800 mt-1">
            18
          </div>
          <span className="text-[10px] text-slate-400 font-semibold block mt-1">4.9 Star Rating</span>
        </div>
      </div>

      {/* Used Listings Management */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-card space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div>
            <h2 className="font-heading font-black text-lg text-navy-950">My Used / Reconditioned Listings</h2>
            <p className="text-xs text-slate-500">Real photographs and inspection grades for second-hand items</p>
          </div>
        </div>

        <div className="divide-y divide-slate-100">
          {usedListings.map((item) => (
            <div key={item.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <img src={item.images?.[0]} alt={item.name} className="w-16 h-16 rounded-xl object-cover bg-slate-100 shrink-0" />
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-amber-100 text-amber-800">
                      Reconditioned
                    </span>
                    <span className="text-[11px] font-mono text-slate-500">OEM: {item.partNumber}</span>
                  </div>
                  <h3 className="font-bold text-xs text-navy-950 mt-1">{item.name}</h3>
                  <span className="text-[11px] text-slate-400 block">{item.brand?.toUpperCase()} • {item.model}</span>
                </div>
              </div>

              <div className="flex items-center gap-4 sm:text-right">
                <div>
                  <span className="font-heading font-black text-sm text-navy-950 block">{formatPrice(item.price)}</span>
                  <span className="text-[10px] text-emerald-600 font-semibold">{item.stockCount} units available</span>
                </div>
                <button
                  onClick={() => deleteProduct(item.id)}
                  className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

    </div>
  );
}
