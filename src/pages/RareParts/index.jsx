import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { 
  Sparkles, PlusCircle, Search, ShieldCheck, 
  MapPin, Clock, ArrowRight, CheckCircle2, MessageSquare, 
  Send, DollarSign, UploadCloud, Calendar, Tag, User 
} from 'lucide-react';
import Breadcrumbs from '../../components/common/Breadcrumbs';
import { MACHINE_TYPES, BRANDS_BY_MACHINE } from '../../data/mockData';
import { useMarketplace } from '../../context/MarketplaceContext';
import { useAuth } from '../../context/AuthContext';

export default function RarePartsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const currentTab = searchParams.get('tab') || 'request'; // 'request' | 'browse'

  const { rareRequests, addRareRequest, addOfferToRequest, acceptRareOffer, formatPrice, language } = useMarketplace();
  const { user, showToast } = useAuth();

  const [selectedRequestForOffer, setSelectedRequestForOffer] = useState(null);

  // Customer Request Form State
  const [customerReq, setCustomerReq] = useState({
    customerName: user?.name || 'Tarek Mahmud',
    customerCity: user?.location || 'Dhaka',
    customerPhone: user?.phone || '+880 1711-223344',
    machineType: 'Motorcycles',
    brand: 'Yamaha',
    model: 'FZ-S V2',
    partName: '',
    partNumber: '',
    description: '',
    referenceImage: 'https://images.unsplash.com/photo-1600705722908-bab1e61c0b4d?auto=format&fit=crop&w=600&q=80'
  });

  // Seller Offer Form State
  const [offerForm, setOfferForm] = useState({
    sellerName: user?.shopName || 'Dhaka Auto Syndicate (Dholairkhal)',
    price: '',
    availability: 'In Stock (Tested)',
    deliveryDays: '2 Business Days via Sundarban Courier',
    condition: 'Grade A Reconditioned with 1-Month Testing Warranty'
  });

  const handleCustomerSubmit = (e) => {
    e.preventDefault();
    if (!customerReq.partName || !customerReq.model) {
      alert('Please fill out the part name and model');
      return;
    }

    addRareRequest(customerReq);
    setCustomerReq({
      customerName: user?.name || 'Customer',
      customerCity: 'Dhaka',
      customerPhone: '+880 1700-000000',
      machineType: 'Motorcycles',
      brand: 'Yamaha',
      model: '',
      partName: '',
      partNumber: '',
      description: '',
      referenceImage: 'https://images.unsplash.com/photo-1600705722908-bab1e61c0b4d?auto=format&fit=crop&w=600&q=80'
    });
    setSearchParams({ tab: 'browse' });
  };

  const handleOfferSubmit = (e) => {
    e.preventDefault();
    if (!offerForm.price || !selectedRequestForOffer) return;

    addOfferToRequest(selectedRequestForOffer.id, {
      sellerId: user?.shopId || 'shop-2',
      sellerName: offerForm.sellerName,
      price: Number(offerForm.price),
      availability: offerForm.availability,
      deliveryDays: offerForm.deliveryDays,
      condition: offerForm.condition
    });

    setSelectedRequestForOffer(null);
    setOfferForm({
      sellerName: user?.shopName || 'Dhaka Auto Syndicate (Dholairkhal)',
      price: '',
      availability: 'In Stock (Tested)',
      deliveryDays: '2 Business Days via Sundarban Courier',
      condition: 'Grade A Reconditioned with 1-Month Testing Warranty'
    });
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Breadcrumbs */}
      <Breadcrumbs items={[{ label: 'Rare Parts Sourcing' }]} />

      {/* Hero Banner */}
      <div className="bg-gradient-to-r from-navy-950 via-charcoal-900 to-navy-900 text-white rounded-3xl p-6 sm:p-10 border border-navy-800 shadow-xl relative overflow-hidden">
        <div className="absolute right-0 top-0 w-96 h-96 bg-brand-orange/15 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 max-w-3xl space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-navy-800 border border-brand-orange/40 text-brand-orange text-xs font-bold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Nationwide Mechanic Sourcing Network</span>
          </div>

          <h1 className="font-heading font-black text-2xl sm:text-4xl text-white">
            Can't Find the Part You Need?
          </h1>

          <p className="text-sm text-slate-300 leading-relaxed">
            Request any rare, discontinued or hard-to-find spare part. Our verified seller network in Dholairkhal, Bangshal and regional wholesale clusters will locate it and quote direct prices.
          </p>

          <div className="flex gap-3 pt-2">
            <button
              onClick={() => setSearchParams({ tab: 'request' })}
              className={`px-5 py-2.5 rounded-xl text-xs font-bold transition-all ${
                currentTab === 'request'
                  ? 'bg-brand-orange text-white shadow-glow-orange'
                  : 'bg-navy-800 text-slate-300 hover:text-white'
              }`}
            >
              Submit New Part Request
            </button>

            <button
              onClick={() => setSearchParams({ tab: 'browse' })}
              className={`px-5 py-2.5 rounded-xl text-xs font-bold transition-all ${
                currentTab === 'browse'
                  ? 'bg-brand-orange text-white shadow-glow-orange'
                  : 'bg-navy-800 text-slate-300 hover:text-white'
              }`}
            >
              Browse Active Requests ({rareRequests.length})
            </button>
          </div>
        </div>
      </div>

      {/* TAB 1: CUSTOMER REQUEST SUBMISSION FORM */}
      {currentTab === 'request' && (
        <div className="bg-white rounded-3xl p-6 sm:p-10 border border-slate-200 shadow-card max-w-3xl mx-auto space-y-6">
          <div className="pb-4 border-b border-slate-100">
            <h2 className="font-heading font-black text-xl text-navy-950">
              Submit Sourcing Request
            </h2>
            <p className="text-xs text-slate-500">
              Broadcast your part requirements to over 1,280+ verified merchant yards
            </p>
          </div>

          <form onSubmit={handleCustomerSubmit} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Machine Classification *
                </label>
                <select
                  value={customerReq.machineType}
                  onChange={(e) => setCustomerReq({ ...customerReq, machineType: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-brand-orange"
                >
                  <option value="Motorcycles">Motorcycles</option>
                  <option value="Cars">Cars & Microbuses</option>
                  <option value="Tractors">Tractors & Agricultural</option>
                  <option value="Power Tillers">Power Tillers</option>
                  <option value="Industrial">Industrial Diesel Engines</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Brand *
                </label>
                <input
                  type="text"
                  required
                  value={customerReq.brand}
                  onChange={(e) => setCustomerReq({ ...customerReq, brand: e.target.value })}
                  placeholder="e.g. Yamaha, Belarus, Toyota, Honda"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-brand-orange"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Vehicle / Equipment Model & Year *
                </label>
                <input
                  type="text"
                  required
                  value={customerReq.model}
                  onChange={(e) => setCustomerReq({ ...customerReq, model: e.target.value })}
                  placeholder="e.g. MTZ-50 (1988 Model) or CBR 250R"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-brand-orange"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Part Name *
                </label>
                <input
                  type="text"
                  required
                  value={customerReq.partName}
                  onChange={(e) => setCustomerReq({ ...customerReq, partName: e.target.value })}
                  placeholder="e.g. Power Steering Orbital Valve"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-brand-orange"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Known Part / Casting Number (If any)
                </label>
                <input
                  type="text"
                  value={customerReq.partNumber}
                  onChange={(e) => setCustomerReq({ ...customerReq, partNumber: e.target.value })}
                  placeholder="e.g. 100-1416020-A"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono focus:outline-none focus:border-brand-orange"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Your Location / District *
                </label>
                <input
                  type="text"
                  required
                  value={customerReq.customerCity}
                  onChange={(e) => setCustomerReq({ ...customerReq, customerCity: e.target.value })}
                  placeholder="e.g. Bogura, Dhaka, Chattogram"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-brand-orange"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Problem Description & Exact Requirements
                </label>
                <textarea
                  rows={3}
                  value={customerReq.description}
                  onChange={(e) => setCustomerReq({ ...customerReq, description: e.target.value })}
                  placeholder="Describe failure symptoms, reconditioned vs new preference, or specific dimensions..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-brand-orange"
                />
              </div>

            </div>

            <button
              type="submit"
              className="w-full py-3.5 px-4 rounded-xl bg-brand-orange hover:bg-brand-orange-hover text-white font-bold text-sm shadow-glow-orange transition-all flex items-center justify-center gap-2"
            >
              <span>Broadcast Request to Bangladesh Merchant Network</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      {/* TAB 2: ACTIVE REQUESTS LISTING & SELLER OFFER FLOW */}
      {currentTab === 'browse' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200">
            <div>
              <h2 className="font-heading font-black text-xl text-navy-950">
                Active Rare Parts Requests ({rareRequests.length})
              </h2>
              <p className="text-xs text-slate-500">
                Merchants and sellers can submit price offers directly to the requesting buyer
              </p>
            </div>
          </div>

          <div className="space-y-6">
            {rareRequests.map((req) => (
              <div
                key={req.id}
                className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-card space-y-6"
              >
                {/* Request Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                        {req.id}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-brand-cyan/20 text-brand-cyan-hover border border-brand-cyan/30">
                        {req.machineType}
                      </span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        req.offers?.length > 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                      }`}>
                        {req.offers?.length > 0 ? `${req.offers.length} Offers Received` : 'Awaiting Offers'}
                      </span>
                    </div>
                    <h3 className="font-heading font-black text-lg text-navy-950 pt-1">
                      {req.partName}
                    </h3>
                  </div>

                  <div className="text-xs text-slate-500 sm:text-right">
                    <div className="flex items-center gap-1 sm:justify-end text-slate-700 font-semibold">
                      <MapPin className="w-3.5 h-3.5 text-brand-orange" />
                      <span>{req.customerCity} • Requested by {req.customerName}</span>
                    </div>
                    <span className="text-[11px] text-slate-400 block mt-0.5">Date: {req.date}</span>
                  </div>
                </div>

                {/* Details Grid */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
                  <div className="md:col-span-8 space-y-3 text-xs text-slate-700">
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div><strong className="text-slate-900">Brand / Origin:</strong> {req.brand}</div>
                      <div><strong className="text-slate-900">Machine Model:</strong> {req.model}</div>
                      <div><strong className="text-slate-900">Part Number:</strong> {req.partNumber || 'N/A'}</div>
                    </div>
                    <p className="bg-slate-50 p-3 rounded-xl border border-slate-100 leading-relaxed text-slate-600">
                      "{req.description}"
                    </p>
                  </div>

                  {/* Actions for Sellers */}
                  <div className="md:col-span-4 p-4 rounded-2xl bg-slate-50 border border-slate-200 text-center space-y-2">
                    <span className="text-xs font-bold text-slate-700 block">Do you have this part?</span>
                    <button
                      onClick={() => setSelectedRequestForOffer(req)}
                      className="w-full py-2.5 px-4 rounded-xl bg-navy-900 hover:bg-brand-orange text-white text-xs font-bold shadow-sm transition-colors"
                    >
                      Submit Seller Offer
                    </button>
                  </div>
                </div>

                {/* RECEIVED SELLER OFFERS */}
                {req.offers && req.offers.length > 0 && (
                  <div className="pt-4 border-t border-slate-100 space-y-3">
                    <h4 className="font-heading font-bold text-xs uppercase tracking-wider text-slate-700 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span>Merchant Price Quotes ({req.offers.length})</span>
                    </h4>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {req.offers.map((off) => (
                        <div
                          key={off.id}
                          className="p-4 rounded-2xl border border-emerald-200 bg-emerald-50/40 space-y-2 text-xs"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-slate-900">{off.sellerName}</span>
                            <span className="font-heading font-black text-sm text-brand-orange">
                              {formatPrice(off.price)}
                            </span>
                          </div>

                          <p className="text-[11px] text-slate-600 font-medium">{off.condition}</p>

                          <div className="flex items-center justify-between pt-2 border-t border-emerald-100 text-[11px] text-slate-500">
                            <span>Delivery: {off.deliveryDays}</span>
                            {off.status === 'accepted' ? (
                              <span className="px-2.5 py-1 rounded-lg bg-emerald-700 text-white font-bold">
                                Quote Accepted
                              </span>
                            ) : off.status === 'declined' || req.status === 'fulfilled' ? (
                              <span className="px-2.5 py-1 rounded-lg bg-slate-200 text-slate-600 font-semibold">
                                {off.status === 'declined' ? 'Declined' : 'Closed'}
                              </span>
                            ) : (
                              <button
                                onClick={() => acceptRareOffer(off.id)}
                                className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                              >
                                Accept Quote
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

              </div>
            ))}
          </div>
        </div>
      )}

      {/* SELLER OFFER SUBMIT MODAL */}
      {selectedRequestForOffer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-navy-950/60 backdrop-blur-sm" onClick={() => setSelectedRequestForOffer(null)} />
          <div className="relative w-full max-w-lg bg-white rounded-3xl p-6 sm:p-8 shadow-2xl border border-slate-200 z-10 space-y-5">
            <div className="pb-3 border-b border-slate-100">
              <span className="text-[10px] font-mono text-slate-400 uppercase">Submit Offer for #{selectedRequestForOffer.id}</span>
              <h3 className="font-heading font-black text-lg text-navy-950">
                {selectedRequestForOffer.partName}
              </h3>
              <p className="text-xs text-slate-500">Buyer Location: {selectedRequestForOffer.customerCity}</p>
            </div>

            <form onSubmit={handleOfferSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Your Quoted Price (BDT) *
                </label>
                <input
                  type="number"
                  required
                  value={offerForm.price}
                  onChange={(e) => setOfferForm({ ...offerForm, price: e.target.value })}
                  placeholder="e.g. 16500"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold text-navy-950 focus:outline-none focus:border-brand-orange"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Condition & Testing Warranty Details *
                </label>
                <input
                  type="text"
                  required
                  value={offerForm.condition}
                  onChange={(e) => setOfferForm({ ...offerForm, condition: e.target.value })}
                  placeholder="e.g. Reconditioned tested unit with 1-month warranty"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-brand-orange"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Estimated Delivery & Courier Method *
                </label>
                <input
                  type="text"
                  required
                  value={offerForm.deliveryDays}
                  onChange={(e) => setOfferForm({ ...offerForm, deliveryDays: e.target.value })}
                  placeholder="e.g. 2 Days via Sundarban Courier"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-brand-orange"
                />
              </div>

              <div className="pt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedRequestForOffer(null)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-brand-orange hover:bg-brand-orange-hover text-white text-xs font-bold shadow-glow-orange"
                >
                  Send Offer to Buyer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
