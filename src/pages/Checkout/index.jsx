import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { 
  ShieldCheck, CheckCircle2, Truck, CreditCard, 
  MapPin, Phone, User, ArrowRight, Package, Check 
} from 'lucide-react';
import Breadcrumbs from '../../components/common/Breadcrumbs';
import { useMarketplace } from '../../context/MarketplaceContext';
import { useAuth } from '../../context/AuthContext';

export default function CheckoutPage() {
  const navigate = useNavigate();
  const { cart, cartSubtotal, cartDeliveryFee, cartTotal, placeOrder, formatPrice } = useMarketplace();
  const { user } = useAuth();

  const [fullName, setFullName] = useState(user?.name || 'Tarek Mahmud');
  const [phoneNumber, setPhoneNumber] = useState(user?.phone || '+880 1711-223344');
  const [address, setAddress] = useState('House 14, Road 5, Mirpur DOHS, Dhaka');
  const [city, setCity] = useState('Dhaka');
  const [district, setDistrict] = useState('Dhaka');
  const [deliveryMethod, setDeliveryMethod] = useState('courier'); // 'courier' | 'express'
  const [paymentMethod, setPaymentMethod] = useState('bkash'); // 'cod' | 'bkash' | 'nagad' | 'card'
  const [bkashNumber, setBkashNumber] = useState('01711223344');

  // Success Modal State
  const [confirmedOrder, setConfirmedOrder] = useState(null);

  const handleSubmitOrder = (e) => {
    e.preventDefault();
    if (cart.length === 0) return;

    const order = placeOrder({
      address: `${address}, ${city}`,
      paymentMethod: paymentMethod === 'bkash' ? 'bKash Online' : paymentMethod === 'nagad' ? 'Nagad' : 'Cash on Delivery'
    });

    setConfirmedOrder(order);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Breadcrumbs */}
      <Breadcrumbs
        items={[
          { label: 'Cart', href: '/cart' },
          { label: 'Checkout & Payment' }
        ]}
      />

      <div className="pb-4 border-b border-slate-200">
        <h1 className="font-heading font-black text-2xl sm:text-3xl text-navy-950">
          Complete Your Order
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Safe, verified multi-vendor checkout for automotive & machinery spare parts in Bangladesh
        </p>
      </div>

      <form onSubmit={handleSubmitOrder}>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* LEFT COLUMN: DELIVERY ADDRESS & PAYMENT (8 COLS) */}
          <div className="lg:col-span-8 space-y-6">
            
            {/* Step 1: Delivery Address */}
            <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-card space-y-5">
              <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
                <span className="w-6 h-6 rounded-full bg-brand-orange text-white text-xs font-bold flex items-center justify-center">
                  1
                </span>
                <h2 className="font-heading font-bold text-base text-navy-950">
                  Recipient & Delivery Address
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                    Contact Person Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-brand-orange"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                    Mobile Phone Number (For Courier OTP) *
                  </label>
                  <input
                    type="tel"
                    required
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-brand-orange font-mono"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                    Full Delivery Address (Garage / Home / Workshop) *
                  </label>
                  <input
                    type="text"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="e.g. House 14, Road 5, Mirpur DOHS, Dhaka"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-brand-orange"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                    City / Zone *
                  </label>
                  <input
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-brand-orange"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                    District (64 Districts) *
                  </label>
                  <select
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-brand-orange"
                  >
                    <option value="Dhaka">Dhaka District</option>
                    <option value="Chattogram">Chattogram District</option>
                    <option value="Gazipur">Gazipur District</option>
                    <option value="Narsingdi">Narsingdi District</option>
                    <option value="Bogura">Bogura District</option>
                    <option value="Sylhet">Sylhet District</option>
                    <option value="Rajshahi">Rajshahi District</option>
                    <option value="Khulna">Khulna District</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Step 2: Payment Method */}
            <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-card space-y-5">
              <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
                <span className="w-6 h-6 rounded-full bg-brand-cyan text-navy-950 text-xs font-bold flex items-center justify-center">
                  2
                </span>
                <h2 className="font-heading font-bold text-base text-navy-950">
                  Select Payment Channel
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                {/* bKash */}
                <button
                  type="button"
                  onClick={() => setPaymentMethod('bkash')}
                  className={`p-4 rounded-2xl border text-center transition-all ${
                    paymentMethod === 'bkash'
                      ? 'border-pink-500 bg-pink-50/40 ring-2 ring-pink-500/20'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <span className="font-heading font-black text-pink-600 text-lg block">bKash</span>
                  <span className="text-[10px] text-slate-500 mt-0.5 block">Instant Mobile Pay</span>
                </button>

                {/* Nagad */}
                <button
                  type="button"
                  onClick={() => setPaymentMethod('nagad')}
                  className={`p-4 rounded-2xl border text-center transition-all ${
                    paymentMethod === 'nagad'
                      ? 'border-orange-500 bg-orange-50/40 ring-2 ring-orange-500/20'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <span className="font-heading font-black text-orange-600 text-lg block">Nagad</span>
                  <span className="text-[10px] text-slate-500 mt-0.5 block">Direct Wallet</span>
                </button>

                {/* Cash on Delivery */}
                <button
                  type="button"
                  onClick={() => setPaymentMethod('cod')}
                  className={`p-4 rounded-2xl border text-center transition-all ${
                    paymentMethod === 'cod'
                      ? 'border-emerald-500 bg-emerald-50/40 ring-2 ring-emerald-500/20'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <span className="font-heading font-black text-emerald-700 text-lg block">COD</span>
                  <span className="text-[10px] text-slate-500 mt-0.5 block">Cash on Delivery</span>
                </button>

                {/* Card */}
                <button
                  type="button"
                  onClick={() => setPaymentMethod('card')}
                  className={`p-4 rounded-2xl border text-center transition-all ${
                    paymentMethod === 'card'
                      ? 'border-sky-500 bg-sky-50/40 ring-2 ring-sky-500/20'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <span className="font-heading font-black text-sky-700 text-lg block">Card</span>
                  <span className="text-[10px] text-slate-500 mt-0.5 block">Visa / Mastercard</span>
                </button>
              </div>

              {/* bKash Payment Simulation Box */}
              {paymentMethod === 'bkash' && (
                <div className="p-4 rounded-2xl bg-pink-50/80 border border-pink-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-pink-900">bKash Payment Gateway (Demo Integration)</span>
                    <span className="text-[11px] text-pink-700 font-bold">Pay: {formatPrice(cartTotal)}</span>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">bKash Account Number</label>
                    <input
                      type="text"
                      value={bkashNumber}
                      onChange={(e) => setBkashNumber(e.target.value)}
                      placeholder="01XXXXXXXXX"
                      className="w-full px-3 py-2 rounded-xl border border-pink-300 text-xs font-mono bg-white focus:outline-none"
                    />
                  </div>
                  <p className="text-[10px] text-pink-700">
                    A mock verification code will be simulated upon clicking Place Order.
                  </p>
                </div>
              )}
            </div>

          </div>

          {/* RIGHT COLUMN: ORDER SUMMARY & PLACE ORDER (4 COLS) */}
          <div className="lg:col-span-4 bg-white rounded-3xl p-6 border border-slate-200 shadow-card space-y-6 sticky top-24">
            <h3 className="font-heading font-black text-base text-navy-950 pb-3 border-b border-slate-100">
              Review Items ({cart.length})
            </h3>

            <div className="space-y-3 max-h-60 overflow-y-auto divide-y divide-slate-100 text-xs pr-1">
              {cart.map((item) => (
                <div key={item.product.id} className="pt-2 first:pt-0 flex items-center justify-between gap-3">
                  <div className="truncate max-w-[180px]">
                    <span className="font-bold text-slate-800 block truncate">{item.product.name}</span>
                    <span className="text-[11px] text-slate-400">Qty: {item.quantity}</span>
                  </div>
                  <span className="font-mono font-bold text-navy-950 shrink-0">
                    {formatPrice(item.product.price * item.quantity)}
                  </span>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-slate-100 space-y-2 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal:</span>
                <span className="font-bold text-navy-950">{formatPrice(cartSubtotal)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Courier Logistics:</span>
                <span className="font-bold text-navy-950">
                  {cartDeliveryFee === 0 ? <span className="text-emerald-600">FREE</span> : formatPrice(cartDeliveryFee)}
                </span>
              </div>
              <div className="pt-2 border-t border-slate-100 flex justify-between items-baseline text-sm">
                <span className="font-bold text-navy-950">Total Amount:</span>
                <span className="font-heading font-black text-2xl text-brand-orange">
                  {formatPrice(cartTotal)}
                </span>
              </div>
            </div>

            <button
              type="submit"
              disabled={cart.length === 0}
              className="w-full py-4 px-4 rounded-xl bg-brand-orange hover:bg-brand-orange-hover text-white font-bold text-sm shadow-glow-orange transition-all flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <span>Place Order ({formatPrice(cartTotal)})</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <div className="text-[11px] text-slate-400 text-center">
              🛡️ Protected by PartsBondhu 7-Day Fitment Warranty
            </div>
          </div>

        </div>
      </form>

      {/* SUCCESS CONFIRMATION MODAL */}
      {confirmedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-navy-950/80 backdrop-blur-md" />
          <div className="relative w-full max-w-md bg-white rounded-3xl p-8 shadow-2xl border border-slate-200 z-10 text-center space-y-4">
            <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-10 h-10" />
            </div>

            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-600">Order Confirmed!</span>
              <h3 className="font-heading font-black text-2xl text-navy-950 mt-1">
                Order #{confirmedOrder.id}
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Thank you, {fullName}! Your spare parts order has been transmitted to our verified merchants in Bangshal / Dholairkhal.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs space-y-2 text-left">
              <div className="flex justify-between">
                <span className="text-slate-500">Waybill / Tracking:</span>
                <span className="font-mono font-bold text-brand-orange">{confirmedOrder.trackingNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Payment:</span>
                <span className="font-semibold text-slate-800">{confirmedOrder.paymentMethod}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Destination:</span>
                <span className="font-semibold text-slate-800 truncate max-w-[200px]">{confirmedOrder.deliveryAddress}</span>
              </div>
            </div>

            <div className="pt-2 flex flex-col gap-2">
              <Link
                to="/customer-dashboard?tab=orders"
                className="w-full py-3 rounded-xl bg-navy-900 text-white font-bold text-xs hover:bg-navy-800 transition-colors"
              >
                View in My Orders
              </Link>
              <Link
                to="/marketplace"
                className="w-full py-2.5 text-xs font-bold text-brand-orange hover:underline"
              >
                Continue Shopping
              </Link>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
