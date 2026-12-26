import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  MapPin, ShieldCheck, Star, Clock, Phone, Mail, CheckCircle2, Wrench, Calendar, ArrowLeft, Users,
} from 'lucide-react';
import { marketplaceApi } from '../../services/marketplaceApi';
import { useMarketplace } from '../../context/MarketplaceContext';

export default function GarageDetailPage() {
  const { id } = useParams();
  const { formatPrice } = useMarketplace();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    setError('');
    marketplaceApi.getGarageDetail(id)
      .then((res) => setData(res?.data || null))
      .catch((err) => setError(err.message || 'Garage not found or awaiting verification.'))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-12 space-y-6">
        <div className="h-64 bg-white rounded-3xl border border-slate-200 animate-pulse" />
        <div className="h-96 bg-white rounded-3xl border border-slate-200 animate-pulse" />
      </div>
    );
  }

  if (error || !data?.garage) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <h2 className="font-heading font-bold text-2xl text-[#14213D]">Garage Unavailable</h2>
        <p className="text-xs text-slate-500">{error || 'This workshop profile could not be loaded.'}</p>
        <Link to="/garages" className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#14213D] text-white text-xs font-bold">
          <ArrowLeft className="w-4 h-4" /> Back to Garages
        </Link>
      </div>
    );
  }

  const { garage, services = [], team = [], reviews = [] } = data;

  return (
    <div className="bg-[#F3F5F8] min-h-screen py-8">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <Link to="/garages" className="inline-flex items-center gap-1.5 text-xs font-bold text-[#14213D] hover:text-[#C92A2A]">
          <ArrowLeft className="w-4 h-4" /> All Verified Garages
        </Link>

        {/* Workshop Banner */}
        <div className="bg-white rounded-3xl border border-[#AEBBCB]/35 overflow-hidden shadow-sm">
          <div className="h-52 sm:h-64 bg-[#14213D] relative">
            {garage.coverImageUrl && (
              <img src={garage.coverImageUrl} alt={garage.name} className="w-full h-full object-cover opacity-80" />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#14213D] via-[#14213D]/35 to-transparent" />
            <div className="absolute bottom-5 left-6 right-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4 text-white">
              <div className="flex items-end gap-4">
                {garage.logoUrl && (
                  <img
                    src={garage.logoUrl}
                    alt={garage.name}
                    className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover border-2 border-white bg-white shadow-lg"
                  />
                )}
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h1 className="font-heading font-bold text-2xl sm:text-3xl">{garage.name}</h1>
                    {garage.isVerified && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500 text-white text-[10px] font-bold uppercase">
                        <ShieldCheck className="w-3 h-3" /> Verified Workshop
                      </span>
                    )}
                    {garage.isDemo && (
                      <span className="px-2.5 py-0.5 rounded-full bg-amber-400 text-[#14213D] text-[10px] font-black uppercase">
                        DEMO / SAMPLE
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#AEBBCB] flex items-center gap-1.5 mt-1">
                    <MapPin className="w-3.5 h-3.5 text-[#C92A2A]" />
                    {garage.address} • {garage.area}, {garage.city}
                  </p>
                </div>
              </div>

              <Link
                to={`/book-service?providerType=garage&garageId=${garage.id}`}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#C92A2A] hover:bg-[#A91F1F] text-white text-xs font-bold shadow-lg transition-colors shrink-0"
              >
                <Calendar className="w-4 h-4" /> Book Workshop Appointment
              </Link>
            </div>
          </div>

          <div className="p-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-4">
              <p className="text-sm text-slate-700 leading-relaxed">{garage.description || 'Authorized PartsBondhu automotive service center.'}</p>
              {garage.facilities?.length > 0 && (
                <div>
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">Workshop Facilities</h3>
                  <div className="flex flex-wrap gap-2">
                    {garage.facilities.map((fac) => (
                      <span key={fac} className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-slate-100 text-xs font-semibold text-[#14213D]">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> {fac}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {(garage.supportedCategories?.length > 0 || garage.supportedBrands?.length > 0) && (
                <div className="flex flex-wrap gap-4 pt-2 text-xs text-slate-600">
                  {garage.supportedCategories?.length > 0 && (
                    <div><strong className="text-[#14213D]">Vehicles:</strong> {garage.supportedCategories.join(', ')}</div>
                  )}
                  {garage.supportedBrands?.length > 0 && (
                    <div><strong className="text-[#14213D]">Brands:</strong> {garage.supportedBrands.join(', ')}</div>
                  )}
                </div>
              )}
            </div>

            <div className="p-4 rounded-2xl bg-[#F3F5F8] border border-slate-200 space-y-2.5 text-xs">
              <div className="flex items-center gap-2 text-[#14213D]">
                <Clock className="w-4 h-4 text-[#C92A2A]" />
                <span><strong>Hours:</strong> {garage.openingHours}</span>
              </div>
              <div className="flex items-center gap-2 text-[#14213D]">
                <Phone className="w-4 h-4 text-[#C92A2A]" />
                <span><strong>Phone:</strong> {garage.contactPhone}</span>
              </div>
              {garage.contactEmail && (
                <div className="flex items-center gap-2 text-[#14213D]">
                  <Mail className="w-4 h-4 text-[#C92A2A]" />
                  <span>{garage.contactEmail}</span>
                </div>
              )}
              <div className="flex items-center gap-2 text-[#14213D] pt-1 border-t border-slate-200">
                <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
                <span>
                  {garage.reviewsCount > 0
                    ? `${garage.rating} / 5 (${garage.reviewsCount} verified reviews)`
                    : 'No verified customer reviews yet'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Services Menu */}
        <div className="bg-white rounded-3xl p-6 border border-[#AEBBCB]/35 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-heading font-bold text-lg text-[#14213D] flex items-center gap-2">
              <Wrench className="w-5 h-5 text-[#C92A2A]" /> Available Workshop Services ({services.length})
            </h2>
          </div>

          {services.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">No fixed-menu services published yet. You can still submit a custom inspection request.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {services.map((svc) => (
                <div key={svc.id} className="p-4 rounded-2xl border border-slate-200 flex items-center justify-between gap-4 hover:border-[#14213D]/40 transition-colors">
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="font-bold text-sm text-[#14213D]">{svc.serviceName}</h4>
                      {svc.categoryName && (
                        <span className="text-[10px] px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-semibold">
                          {svc.categoryName}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-1">{svc.description}</p>
                    <p className="text-[11px] text-slate-400 mt-1">Est. duration: ~{svc.estimatedDurationMins} mins</p>
                  </div>
                  <div className="text-right shrink-0 space-y-2">
                    <div className="font-heading font-bold text-sm text-[#C92A2A]">
                      {svc.pricingType === 'quotation'
                        ? 'Custom Quote'
                        : `${svc.pricingType === 'starting_from' ? 'From ' : ''}${formatPrice(svc.price)}`}
                    </div>
                    <Link
                      to={`/book-service?providerType=garage&garageId=${garage.id}&serviceId=${svc.id}`}
                      className="inline-block px-3 py-1.5 rounded-lg bg-[#14213D] hover:bg-[#C92A2A] text-white text-[11px] font-bold transition-colors"
                    >
                      Book Now
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Team & Reviews Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-3xl p-6 border border-[#AEBBCB]/35 space-y-4">
            <h2 className="font-heading font-bold text-lg text-[#14213D] flex items-center gap-2">
              <Users className="w-5 h-5 text-[#C92A2A]" /> Verified Workshop Mechanics ({team.length})
            </h2>
            {team.length === 0 ? (
              <p className="text-xs text-slate-500">Team roster is managed privately by the garage owner.</p>
            ) : (
              <div className="space-y-3">
                {team.map((m) => (
                  <Link
                    key={m.id}
                    to={`/mechanics/${m.id}`}
                    className="flex items-center justify-between p-3 rounded-2xl border border-slate-200 hover:bg-slate-50 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <img
                        src={m.profilePhotoUrl || 'https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=120&q=80'}
                        alt={m.fullName}
                        className="w-11 h-11 rounded-xl object-cover"
                      />
                      <div>
                        <p className="font-bold text-xs text-[#14213D]">{m.fullName}</p>
                        <p className="text-[11px] text-slate-500">{m.roleTitle} • {m.experienceYears} yrs exp</p>
                      </div>
                    </div>
                    <span className="text-[11px] font-bold text-[#C92A2A]">View Profile →</span>
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white rounded-3xl p-6 border border-[#AEBBCB]/35 space-y-4">
            <h2 className="font-heading font-bold text-lg text-[#14213D] flex items-center gap-2">
              <Star className="w-5 h-5 text-amber-500" /> Verified Customer Reviews ({reviews.length})
            </h2>
            {reviews.length === 0 ? (
              <p className="text-xs text-slate-500">No verified customer service reviews recorded yet.</p>
            ) : (
              <div className="space-y-3">
                {reviews.map((r) => (
                  <div key={r.id} className="p-3.5 rounded-2xl bg-[#F3F5F8] border border-slate-200 space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[#14213D]">{r.customerName}</span>
                      <span className="font-bold text-amber-600">{r.rating} / 5 ★</span>
                    </div>
                    <p className="text-xs text-slate-600">{r.comment}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
