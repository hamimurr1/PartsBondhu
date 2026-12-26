import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  MapPin, ShieldCheck, Star, Phone, Award, Calendar, ArrowLeft, Clock, Wrench, Building2,
} from 'lucide-react';
import { marketplaceApi } from '../../services/marketplaceApi';
import { useMarketplace } from '../../context/MarketplaceContext';

export default function MechanicDetailPage() {
  const { id } = useParams();
  const { formatPrice } = useMarketplace();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    setError('');
    marketplaceApi.getMechanicDetail(id)
      .then((res) => setData(res?.data || null))
      .catch((err) => setError(err.message || 'Mechanic profile unavailable or pending verification.'))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-12 space-y-6">
        <div className="h-52 bg-white rounded-3xl border border-slate-200 animate-pulse" />
        <div className="h-80 bg-white rounded-3xl border border-slate-200 animate-pulse" />
      </div>
    );
  }

  if (error || !data?.mechanic) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <h2 className="font-heading font-bold text-2xl text-[#14213D]">Mechanic Profile Unavailable</h2>
        <p className="text-xs text-slate-500">{error || 'Unable to load mechanic details.'}</p>
        <Link to="/mechanics" className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#14213D] text-white text-xs font-bold">
          <ArrowLeft className="w-4 h-4" /> Back to Mechanics
        </Link>
      </div>
    );
  }

  const { mechanic, skills = [], availability = [], affiliatedGarages = [], reviews = [] } = data;

  return (
    <div className="bg-[#F3F5F8] min-h-screen py-8">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <Link to="/mechanics" className="inline-flex items-center gap-1.5 text-xs font-bold text-[#14213D] hover:text-[#C92A2A]">
          <ArrowLeft className="w-4 h-4" /> All Verified Mechanics
        </Link>

        {/* Header Profile Card */}
        <div className="bg-[#14213D] text-white rounded-3xl p-6 sm:p-8 border border-[#AEBBCB]/25 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
            <img
              src={mechanic.profilePhotoUrl || 'https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=240&q=80'}
              alt={mechanic.fullName}
              className="w-24 h-24 rounded-2xl object-cover border-2 border-[#C5A46D]/60 shrink-0"
            />
            <div className="space-y-2">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="font-heading font-bold text-2xl sm:text-3xl">{mechanic.fullName}</h1>
                {mechanic.isVerified && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500 text-white text-[10px] font-bold uppercase">
                    <ShieldCheck className="w-3 h-3" /> Verified Mechanic
                  </span>
                )}
                {mechanic.isDemo && (
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-400 text-[#14213D] text-[10px] font-black uppercase">
                    DEMO / SAMPLE
                  </span>
                )}
              </div>
              <p className="text-sm text-[#C5A46D] font-semibold">{mechanic.headline || 'Automotive Technician'}</p>
              <div className="flex flex-wrap items-center gap-4 text-xs text-[#AEBBCB]">
                <span className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5 text-[#C92A2A]" /> {mechanic.area}, {mechanic.city}</span>
                <span className="flex items-center gap-1"><Phone className="w-3.5 h-3.5 text-[#C92A2A]" /> {mechanic.phone}</span>
                <span>{mechanic.experienceYears} years hands-on experience</span>
              </div>
            </div>
          </div>

          <Link
            to={`/book-service?providerType=mechanic&mechanicId=${mechanic.id}`}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#C92A2A] hover:bg-[#A91F1F] text-white text-xs font-bold shadow-lg transition-colors shrink-0"
          >
            <Calendar className="w-4 h-4" /> Request Appointment
          </Link>
        </div>

        {/* Bio, Qualifications & Brands */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white rounded-3xl p-6 border border-[#AEBBCB]/35 space-y-4">
            <h2 className="font-heading font-bold text-lg text-[#14213D]">Experience &amp; Technical Summary</h2>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{mechanic.bio || 'Specialized automotive maintenance and troubleshooting technician.'}</p>

            {mechanic.qualifications?.length > 0 && (
              <div className="pt-2">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">Qualifications &amp; Certificates</h3>
                <div className="flex flex-wrap gap-2">
                  {mechanic.qualifications.map((q) => (
                    <span key={q} className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 text-xs font-semibold">
                      <Award className="w-3.5 h-3.5 text-amber-600" /> {q}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {(mechanic.supportedCategories?.length > 0 || mechanic.supportedBrands?.length > 0) && (
              <div className="pt-3 border-t border-slate-100 text-xs text-slate-600 space-y-1">
                {mechanic.supportedCategories?.length > 0 && (
                  <p><strong className="text-[#14213D]">Vehicle Categories:</strong> {mechanic.supportedCategories.join(', ')}</p>
                )}
                {mechanic.supportedBrands?.length > 0 && (
                  <p><strong className="text-[#14213D]">Supported Brands:</strong> {mechanic.supportedBrands.join(', ')}</p>
                )}
              </div>
            )}
          </div>

          {/* Weekly Availability */}
          <div className="bg-white rounded-3xl p-6 border border-[#AEBBCB]/35 space-y-3">
            <h2 className="font-heading font-bold text-lg text-[#14213D] flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#C92A2A]" /> Weekly Schedule
            </h2>
            {availability.length === 0 ? (
              <p className="text-xs text-slate-500">Status: {mechanic.isAvailable ? 'Available on request' : 'Currently busy'}</p>
            ) : (
              <div className="space-y-2 text-xs">
                {availability.map((a) => (
                  <div key={a.dayOfWeek} className="flex items-center justify-between py-1.5 border-b border-slate-100 last:border-none">
                    <span className="font-semibold text-[#14213D]">{a.dayName}</span>
                    {a.isAvailable ? (
                      <span className="text-emerald-700 font-bold">{a.startTime} – {a.endTime}</span>
                    ) : (
                      <span className="text-slate-400">Off</span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Skills & Pricing */}
        <div className="bg-white rounded-3xl p-6 border border-[#AEBBCB]/35 space-y-4">
          <h2 className="font-heading font-bold text-lg text-[#14213D] flex items-center gap-2">
            <Wrench className="w-5 h-5 text-[#C92A2A]" /> Specialized Services &amp; Rates ({skills.length})
          </h2>
          {skills.length === 0 ? (
            <p className="text-xs text-slate-500">No itemized skill pricing added yet. Request custom diagnosis above.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {skills.map((sk) => (
                <div key={sk.id} className="p-4 rounded-2xl border border-slate-200 flex items-center justify-between gap-4">
                  <div>
                    <h4 className="font-bold text-sm text-[#14213D]">{sk.skillName}</h4>
                    <p className="text-[11px] text-slate-500 mt-0.5 capitalize">
                      {sk.proficiencyLevel} level • {sk.yearsExperience} yrs exp
                    </p>
                  </div>
                  <div className="text-right space-y-1.5 shrink-0">
                    <div className="font-heading font-bold text-sm text-[#C92A2A]">
                      {sk.pricingType === 'quotation'
                        ? 'Custom Quote'
                        : `${formatPrice(sk.baseFee)}${sk.pricingType === 'hourly' ? '/hr' : ''}`}
                    </div>
                    <Link
                      to={`/book-service?providerType=mechanic&mechanicId=${mechanic.id}&skillId=${sk.id}`}
                      className="inline-block px-3 py-1 rounded-lg bg-[#14213D] text-white text-[11px] font-bold hover:bg-[#C92A2A] transition-colors"
                    >
                      Book Skill
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Affiliated Garages & Verified Reviews */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-3xl p-6 border border-[#AEBBCB]/35 space-y-3">
            <h2 className="font-heading font-bold text-lg text-[#14213D] flex items-center gap-2">
              <Building2 className="w-5 h-5 text-[#C92A2A]" /> Affiliated Garages ({affiliatedGarages.length})
            </h2>
            {affiliatedGarages.length === 0 ? (
              <p className="text-xs text-slate-500">Operates independently as a mobile/on-call specialist.</p>
            ) : (
              affiliatedGarages.map((g) => (
                <Link
                  key={g.id}
                  to={`/garages/${g.id}`}
                  className="flex items-center justify-between p-3 rounded-2xl border border-slate-200 hover:bg-slate-50"
                >
                  <div>
                    <p className="font-bold text-xs text-[#14213D]">{g.name}</p>
                    <p className="text-[11px] text-slate-500">{g.roleTitle} • {g.area}, {g.city}</p>
                  </div>
                  <span className="text-[11px] font-bold text-[#C92A2A]">Visit Garage →</span>
                </Link>
              ))
            )}
          </div>

          <div className="bg-white rounded-3xl p-6 border border-[#AEBBCB]/35 space-y-3">
            <h2 className="font-heading font-bold text-lg text-[#14213D] flex items-center gap-2">
              <Star className="w-5 h-5 text-amber-500" /> Verified Customer Reviews ({reviews.length})
            </h2>
            {reviews.length === 0 ? (
              <p className="text-xs text-slate-500">No verified service reviews yet.</p>
            ) : (
              reviews.map((rv) => (
                <div key={rv.id} className="p-3.5 rounded-2xl bg-[#F3F5F8] border border-slate-200 space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#14213D]">{rv.customerName}</span>
                    <span className="font-bold text-amber-600">{rv.rating} / 5 ★</span>
                  </div>
                  <p className="text-xs text-slate-600">{rv.comment}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
