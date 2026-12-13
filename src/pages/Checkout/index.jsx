import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { 
  ShieldCheck, CheckCircle2, Truck, CreditCard, 
  MapPin, Phone, User, ArrowRight, Package, Check, AlertCircle 
} from 'lucide-react';
import Breadcrumbs from '../../components/common/Breadcrumbs';
import { useMarketplace } from '../../context/MarketplaceContext';
import { useAuth } from '../../context/AuthContext';
import { marketplaceApi } from '../../services/marketplaceApi';

export default function CheckoutPage() {
  const navigate = useNavigate();
  const { cart, cartSubtotal, cartDeliveryFee, cartTotal, addresses, placeOrder, formatPrice, syncAuthenticatedUserData } = useMarketplace();
  const { user, isLoggedIn, authSource, showToast } = useAuth();

  const defaultAddr = addresses.find((a) => a.isDefault) || addresses[0];
  const [selectedAddressId, setSelectedAddressId] = useState(defaultAddr?.id || null);
  const [fullName, setFullName] = useState(defaultAddr?.recipientName || user?.name || 'Tarek Mahmud');
  const [phoneNumber, setPhoneNumber] = useState(defaultAddr?.phone || user?.phone || '+880 1711-223344');
  const [address, setAddress] = useState(defaultAddr?.streetAddress || 'House 14, Road 5, Mirpur DOHS, Dhaka');
  const [city, setCity] = useState(defaultAddr?.city || 'Dhaka');
  const [district, setDistrict] = useState(defaultAddr?.city || 'Dhaka');
  const [deliveryMethod, setDeliveryMethod] = useState('courier');
  const [paymentMethod, setPaymentMethod] = useState('bkash'); // 'cod' | 'bkash' | 'nagad' | 'online_card'
  const [walletNumber, setWalletNumber] = useState('01711223344');

  const [serverQuote, setServerQuote] = useState(null);
  const [checkoutError, setCheckoutError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Payment verification modal & Final Confirmation modal
  const [pendingPaymentOrder, setPendingPaymentOrder] = useState(null);
  const [verifyingPayment, setVerifyingPayment] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState(null);

  const handleSelectSavedAddress = (addr) => {
    setSelectedAddressId(addr.id);
    setFullName(addr.recipientName);
    setPhoneNumber(addr.phone);
    setAddress(addr.streetAddress);
    setCity(addr.city);
    setDistrict(addr.city);
  };

  useEffect(() => {
    if (!isLoggedIn || authSource !== 'api' || cart.length === 0) return;
    marketplaceApi
      .validateCheckout({
        addressId: selectedAddressId || undefined,
        deliveryAddress: `${address}, ${city}`,
        shippingCity: district || city,
        recipientName: fullName,
        recipientPhone: phoneNumber,
        paymentMethod,
        deliveryMethod,
        items: cart.map((i) => ({ productId: i.product.id, quantity: i.quantity })),
      })
      .then((res) => {
        if (res?.data) setServerQuote(res.data);
      })
      .catch(() => {});
  }, [isLoggedIn, authSource, cart, selectedAddressId, address, city, district, fullName, phoneNumber, paymentMethod, deliveryMethod]);

  const effectiveSubtotal = serverQuote?.pricing?.subtotal ?? cartSubtotal;
  const effectiveDeliveryFee = serverQuote?.pricing?.deliveryFee ?? cartDeliveryFee;
  const effectiveTotal = serverQuote?.pricing?.total ?? cartTotal;

  const handleSubmitOrder = async (e) => {
    e.preventDefault();
    if (cart.length === 0 || submitting) return;
    setCheckoutError('');
    setSubmitting(true);

    try {
      const order = await placeOrder({
        addressId: selectedAddressId || undefined,
        address: `${address}, ${city}`,
        shippingCity: district || city,
        recipientName: fullName,
        recipientPhone: phoneNumber,
        deliveryMethod,
        paymentMethod,
      });

      if (authSource === 'api' && paymentMethod !== 'cod') {
        const payRes = await marketplaceApi.initiatePayment({
          orderId: order.id,
          method: paymentMethod === 'card' ? 'online_card' : paymentMethod,
          accountNumber: walletNumber,
        });
        setPendingPaymentOrder({
          order,
          payment: payRes?.data?.payment,
          sandboxNotice: payRes?.data?.sandboxNotice,
        });
      } else {
        setConfirmedOrder(order);
      }
    } catch (err) {
      setCheckoutError(err.message || 'Unable to place order. Please review your cart and delivery details.');
      showToast(err.message || 'Checkout failed', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifySandboxPayment = async (outcome = 'verified') => {
    if (!pendingPaymentOrder?.payment) return;
    setVerifyingPayment(true);
    try {
      const res = await marketplaceApi.verifyPayment({
        paymentId: pendingPaymentOrder.payment.id,
        gatewayRef: pendingPaymentOrder.payment.gatewayRef,
        simulatedOutcome: outcome,
      });
      await syncAuthenticatedUserData();
      if (res?.data?.verified) {
        const refreshed = await marketplaceApi.getOrderById(pendingPaymentOrder.order.id);
        setConfirmedOrder(refreshed?.data?.order || { ...pendingPaymentOrder.order, paymentStatus: 'paid', status: 'confirmed' });
        setPendingPaymentOrder(null);
        showToast('Sandbox payment verified and order confirmed!');
      } else {
        setCheckoutError('Sandbox payment was marked as failed. You can retry payment from Customer Dashboard.');
        setPendingPaymentOrder(null);
      }
    } catch (err) {
      showToast(err.message || 'Payment verification failed.', 'error');
    } finally {
      setVerifyingPayment(false);
    }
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

              {addresses.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {addresses.map((addr) => (
                    <button
                      key={addr.id}
                      type="button"
                      onClick={() => handleSelectSavedAddress(addr)}
                      className={`px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all ${
                        selectedAddressId === addr.id
                          ? 'border-brand-orange bg-orange-50 text-brand-orange'
                          : 'border-slate-200 text-slate-600 hover:border-slate-300'
                      }`}
                    >
                      {addr.label} ({addr.city})
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setSelectedAddressId(null)}
                    className={`px-3 py-1.5 rounded-xl border text-xs font-semibold ${
                      selectedAddressId === null
                        ? 'border-navy-900 bg-navy-900 text-white'
                        : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    + Custom Address
                  </button>
                </div>
              )}

              {checkoutError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{checkoutError}</span>
                </div>
              )}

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
                  onClick={() => setPaymentMethod('online_card')}
                  className={`p-4 rounded-2xl border text-center transition-all ${
                    paymentMethod === 'online_card'
                      ? 'border-sky-500 bg-sky-50/40 ring-2 ring-sky-500/20'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <span className="font-heading font-black text-sky-700 text-lg block">Card</span>
                  <span className="text-[10px] text-slate-500 mt-0.5 block">Visa / Mastercard</span>
                </button>
              </div>

              {/* Online Wallet Sandbox Box */}
              {paymentMethod !== 'cod' && (
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-navy-950">
                      {paymentMethod.toUpperCase()} Gateway (Sandbox Demo Integration)
                    </span>
                    <span className="text-[11px] text-brand-orange font-bold">Pay: {formatPrice(effectiveTotal)}</span>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Account / Reference Number (Masked Only — No PIN/OTP Stored)
                    </label>
                    <input
                      type="text"
                      value={walletNumber}
                      onChange={(e) => setWalletNumber(e.target.value)}
                      placeholder="01XXXXXXXXX"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono bg-white focus:outline-none"
                    />
                  </div>
                  <p className="text-[10px] text-slate-600">
                    Online orders remain pending verification until server-side sandbox gateway confirmation completes after order creation.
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
                <span className="font-bold text-navy-950">{formatPrice(effectiveSubtotal)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Courier Logistics ({district || city}):</span>
                <span className="font-bold text-navy-950">
                  {effectiveDeliveryFee === 0 ? <span className="text-emerald-600">FREE</span> : formatPrice(effectiveDeliveryFee)}
                </span>
              </div>
              <div className="pt-2 border-t border-slate-100 flex justify-between items-baseline text-sm">
                <span className="font-bold text-navy-950">Total Amount:</span>
                <span className="font-heading font-black text-2xl text-brand-orange">
                  {formatPrice(effectiveTotal)}
                </span>
              </div>
            </div>

            <button
              type="submit"
              disabled={cart.length === 0 || submitting}
              className="w-full py-4 px-4 rounded-xl bg-brand-orange hover:bg-brand-orange-hover text-white font-bold text-sm shadow-glow-orange transition-all flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <span>{submitting ? 'Processing Order...' : `Place Order (${formatPrice(effectiveTotal)})`}</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <div className="text-[11px] text-slate-400 text-center">
              🛡️ Protected by PartsBondhu 7-Day Fitment Warranty
            </div>
          </div>

        </div>
      </form>

      {/* SANDBOX PAYMENT VERIFICATION MODAL */}
      {pendingPaymentOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-navy-950/80 backdrop-blur-md" />
          <div className="relative w-full max-w-md bg-white rounded-3xl p-8 shadow-2xl border border-slate-200 z-10 space-y-4">
            <div className="text-center space-y-1">
              <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold uppercase">
                Sandbox Gateway Verification
              </span>
              <h3 className="font-heading font-black text-xl text-navy-950">
                Verify {pendingPaymentOrder.payment?.method?.toUpperCase()} Payment
              </h3>
              <p className="text-xs text-slate-500">
                {pendingPaymentOrder.sandboxNotice}
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs space-y-2">
              <div className="flex justify-between">
                <span className="text-slate-500">Order ID:</span>
                <span className="font-mono font-bold text-navy-950">{pendingPaymentOrder.order.id}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Gateway Ref:</span>
                <span className="font-mono font-bold text-brand-orange">{pendingPaymentOrder.payment?.gatewayRef}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Amount:</span>
                <span className="font-bold text-navy-950">{formatPrice(pendingPaymentOrder.payment?.amount)}</span>
              </div>
            </div>

            <div className="flex flex-col gap-2 pt-2">
              <button
                type="button"
                disabled={verifyingPayment}
                onClick={() => handleVerifySandboxPayment('verified')}
                className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs disabled:opacity-50"
              >
                {verifyingPayment ? 'Verifying with Server...' : 'Confirm Sandbox Payment (Verified)'}
              </button>
              <button
                type="button"
                disabled={verifyingPayment}
                onClick={() => {
                  setConfirmedOrder(pendingPaymentOrder.order);
                  setPendingPaymentOrder(null);
                }}
                className="w-full py-2.5 rounded-xl border border-slate-200 text-slate-600 font-semibold text-xs hover:bg-slate-50"
              >
                Pay Later / Keep Pending
              </button>
            </div>
          </div>
        </div>
      )}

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
