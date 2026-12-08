import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Trash2, ShoppingBag, ArrowRight, ShieldCheck, Truck } from 'lucide-react';
import Breadcrumbs from '../../components/common/Breadcrumbs';
import { useMarketplace } from '../../context/MarketplaceContext';

export default function CartPage() {
  const navigate = useNavigate();
  const { 
    cart, 
    cartCount, 
    cartSubtotal, 
    cartDeliveryFee, 
    cartTotal, 
    removeFromCart, 
    updateCartQuantity, 
    formatPrice, 
    language 
  } = useMarketplace();

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Breadcrumbs */}
      <Breadcrumbs items={[{ label: 'Shopping Cart' }]} />

      <div className="flex items-center justify-between pb-4 border-b border-slate-200">
        <div>
          <h1 className="font-heading font-black text-2xl sm:text-3xl text-navy-950">
            {language === 'bn' ? 'শপিং কার্ট' : 'Shopping Cart'}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Review your selected vehicle replacement parts and courier options
          </p>
        </div>
        <span className="text-xs font-bold px-3 py-1 rounded-full bg-orange-50 text-brand-orange border border-brand-orange/30">
          {cartCount} Items
        </span>
      </div>

      {cart.length > 0 ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* Cart Items List (8 Cols) */}
          <div className="lg:col-span-8 bg-white rounded-3xl p-6 border border-slate-200 shadow-card divide-y divide-slate-100">
            {cart.map((item) => (
              <div key={item.product.id} className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <img
                    src={item.product.images?.[0]}
                    alt={item.product.name}
                    className="w-20 h-20 rounded-2xl object-cover bg-slate-100 border border-slate-200 shrink-0"
                  />
                  <div className="space-y-1 max-w-md">
                    <Link
                      to={`/product/${item.product.id}`}
                      className="font-heading font-bold text-sm text-navy-950 hover:text-brand-orange transition-colors line-clamp-2"
                    >
                      {item.product.name}
                    </Link>
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono text-brand-cyan">OEM: {item.product.partNumber}</span>
                      <span>•</span>
                      <span>{item.product.seller?.name}</span>
                    </div>
                    <span className="font-heading font-extrabold text-sm text-brand-orange block sm:hidden">
                      {formatPrice(item.product.price)}
                    </span>
                  </div>
                </div>

                {/* Quantity and Actions */}
                <div className="flex items-center justify-between sm:justify-end gap-6">
                  {/* Quantity selector */}
                  <div className="flex items-center border border-slate-200 rounded-xl bg-slate-50 p-1">
                    <button
                      onClick={() => updateCartQuantity(item.product.id, item.quantity - 1)}
                      className="w-7 h-7 rounded-lg bg-white shadow-sm flex items-center justify-center font-bold text-slate-700 hover:bg-slate-100"
                    >
                      -
                    </button>
                    <span className="w-10 text-center text-xs font-bold text-slate-900">
                      {item.quantity}
                    </span>
                    <button
                      onClick={() => updateCartQuantity(item.product.id, item.quantity + 1)}
                      className="w-7 h-7 rounded-lg bg-white shadow-sm flex items-center justify-center font-bold text-slate-700 hover:bg-slate-100"
                    >
                      +
                    </button>
                  </div>

                  <div className="text-right">
                    <span className="font-heading font-black text-base text-navy-950 block">
                      {formatPrice(item.product.price * item.quantity)}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {formatPrice(item.product.price)} each
                    </span>
                  </div>

                  <button
                    onClick={() => removeFromCart(item.product.id)}
                    className="p-2 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 transition-colors"
                    title="Remove item"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Order Summary Box (4 Cols) */}
          <div className="lg:col-span-4 bg-white rounded-3xl p-6 border border-slate-200 shadow-card space-y-6 sticky top-24">
            <h2 className="font-heading font-black text-lg text-navy-950 pb-3 border-b border-slate-100">
              Order Summary
            </h2>

            <div className="space-y-3 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Items Subtotal:</span>
                <span className="font-bold text-navy-950">{formatPrice(cartSubtotal)}</span>
              </div>

              <div className="flex justify-between text-slate-600">
                <span>Nationwide Courier Delivery:</span>
                <span className="font-bold text-navy-950">
                  {cartDeliveryFee === 0 ? <span className="text-emerald-600">FREE</span> : formatPrice(cartDeliveryFee)}
                </span>
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-between items-baseline text-sm">
                <span className="font-bold text-navy-950">Total Payable:</span>
                <span className="font-heading font-black text-2xl text-brand-orange">
                  {formatPrice(cartTotal)}
                </span>
              </div>
            </div>

            <button
              onClick={() => navigate('/checkout')}
              className="w-full py-3.5 px-4 rounded-xl bg-brand-orange hover:bg-brand-orange-hover text-white font-bold text-sm shadow-glow-orange transition-all flex items-center justify-center gap-2"
            >
              <span>Proceed to Checkout</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <div className="pt-2 space-y-2 text-[11px] text-slate-500">
              <div className="flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span>100% Genuine Fitment Guarantee</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Truck className="w-3.5 h-3.5 text-brand-cyan" />
                <span>Express Bus Terminal & Courier Shipping</span>
              </div>
            </div>
          </div>

        </div>
      ) : (
        /* Empty Cart State */
        <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-12 text-center max-w-lg mx-auto space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-orange-50 text-brand-orange flex items-center justify-center mx-auto">
            <ShoppingBag className="w-8 h-8" />
          </div>
          <div>
            <h3 className="font-heading font-bold text-lg text-navy-950">Your Cart is Currently Empty</h3>
            <p className="text-xs text-slate-500 mt-1">
              Browse thousands of spare parts from verified merchants in Dholairkhal and Bangshal.
            </p>
          </div>
          <Link
            to="/marketplace"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-brand-orange hover:bg-brand-orange-hover text-white font-bold text-xs shadow-glow-orange transition-all"
          >
            <span>Explore Spare Parts</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      )}

    </div>
  );
}
