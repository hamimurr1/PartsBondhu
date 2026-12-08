import React from 'react';
import { Link } from 'react-router-dom';
import { 
  ShieldCheck, Wrench, Truck, Sparkles, MapPin, 
  Users, CheckCircle2, ArrowRight, Store 
} from 'lucide-react';
import Breadcrumbs from '../../components/common/Breadcrumbs';

export default function AboutPage() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-12">
      {/* Breadcrumbs */}
      <Breadcrumbs items={[{ label: 'About PartsBondhu' }]} />

      {/* Hero Banner */}
      <div className="bg-navy-950 text-white rounded-3xl p-8 sm:p-14 border border-navy-800 shadow-2xl relative overflow-hidden">
        <div className="absolute right-0 top-0 w-96 h-96 bg-brand-orange/15 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 max-w-3xl space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-navy-800 border border-brand-orange/40 text-brand-orange text-xs font-bold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Find Every Part. Connect Every Seller.</span>
          </div>

          <h1 className="font-heading font-black text-3xl sm:text-5xl text-white tracking-tight leading-tight">
            Building the Digital Backbone for Bangladesh’s Automotive Industry
          </h1>

          <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
            PartsBondhu is a specialized automotive & agricultural spare-parts discovery marketplace. We bridge the gap between thousands of traditional physical merchants in historic hubs like Dholairkhal and Bangshal and vehicle owners, garage mechanics, fleet managers, and farmers across all 64 districts of Bangladesh.
          </p>
        </div>
      </div>

      {/* 3 Pillars */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-card space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-orange-50 text-brand-orange flex items-center justify-center font-bold">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h3 className="font-heading font-bold text-lg text-navy-950">100% Verified Merchant Yards</h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            Every merchant on PartsBondhu possesses a physical commercial shop and documented trade credentials. We verify stock authenticity before allowing bulk catalog publishing.
          </p>
        </div>

        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-card space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-cyan-50 text-brand-cyan flex items-center justify-center font-bold">
            <Wrench className="w-6 h-6" />
          </div>
          <h3 className="font-heading font-bold text-lg text-navy-950">Hierarchical Fitment Engine</h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            Our custom database maps spare parts precisely to vehicle make, model, production year and subsystem, preventing mechanical misfits and expensive returns.
          </p>
        </div>

        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-card space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
            <Truck className="w-6 h-6" />
          </div>
          <h3 className="font-heading font-bold text-lg text-navy-950">64 District Delivery Network</h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            Integrated courier logistics with Sundarban, Steadfast, and SA Paribahan ensure even heavy tractor hydraulic assemblies reach remote agricultural upazilas promptly.
          </p>
        </div>
      </div>

      {/* Nationwide Impact Section */}
      <div className="bg-white rounded-3xl p-8 sm:p-12 border border-slate-200 shadow-card flex flex-col md:flex-row items-center justify-between gap-8">
        <div className="space-y-3 max-w-xl">
          <h2 className="font-heading font-black text-2xl sm:text-3xl text-navy-950">
            Are You a Parts Importer or Local Shop Owner?
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            Join the PartsBondhu Merchant Alliance today. Digitize your physical shop's inventory, accept online payments via bKash, and receive instant orders from buyers nationwide.
          </p>
        </div>

        <Link
          to="/register?role=merchant"
          className="shrink-0 flex items-center gap-2 px-6 py-3.5 rounded-xl bg-brand-orange hover:bg-brand-orange-hover text-white text-xs font-bold shadow-glow-orange transition-all"
        >
          <Store className="w-4 h-4" />
          <span>Register as Merchant Shop</span>
        </Link>
      </div>

    </div>
  );
}
