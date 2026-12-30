import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, FileText, RefreshCw, ArrowLeft } from 'lucide-react';
import Breadcrumbs from '../../components/common/Breadcrumbs';

const POLICIES = {
  privacy: {
    title: 'Privacy Policy',
    breadcrumb: 'Privacy Policy',
    icon: ShieldCheck,
    updated: 'December 2026',
    intro:
      'PartsBondhu respects your privacy and handles account, marketplace, and workshop-booking data transparently for our Bangladesh automotive platform.',
    sections: [
      {
        heading: '1. Information We Collect',
        body:
          'When you register or place a request, PartsBondhu may store your name, email address, Bangladeshi mobile number, delivery addresses, saved vehicles, marketplace orders, and service bookings. Garage and mechanic applicants may upload verification documents stored inside a restricted private directory.',
      },
      {
        heading: '2. Authentication & Security',
        body:
          'Passwords are hashed using bcryptjs and never returned in API responses. Protected routes require signed JSON Web Tokens (JWT) and role-based access control. New visitors enter as guests until they explicitly sign in.',
      },
      {
        heading: '3. Meku Assistant & Location Data',
        body:
          'Meku chat sessions are stored client-side in your browser localStorage rather than in a server-side chat-history table. Device geolocation is requested only when you choose to sort nearby shops, garages, or mechanics by distance.',
      },
      {
        heading: '4. Contact & Prototype Notice',
        body:
          'This deployment operates as an academic full-stack prototype. External SMS, SMTP, cloud vision, payment, and courier providers may run in sandbox or unconfigured modes. For privacy questions, contact support@partsbondhu.com.',
      },
    ],
  },
  terms: {
    title: 'Terms of Service',
    breadcrumb: 'Terms of Service',
    icon: FileText,
    updated: 'December 2026',
    intro:
      'By browsing or using PartsBondhu, you agree to the following platform terms covering marketplace listings, provider verification, and service bookings.',
    sections: [
      {
        heading: '1. Account Accuracy & Roles',
        body:
          'Users must provide valid contact details (including a valid 11-digit Bangladeshi mobile number during registration) and keep login credentials confidential. Merchant, garage owner, and mechanic accounts undergo admin review before appearing publicly.',
      },
      {
        heading: '2. Listings, Orders & Pricing',
        body:
          'Part prices, stock quantities, and compatibility details are maintained by verified sellers and checked server-side during checkout. In sandbox/academic mode, online payment and courier integrations operate as simulated or manual workflows.',
      },
      {
        heading: '3. Service Bookings & Job Cards',
        body:
          'Service bookings, repair estimates, PDF invoices, and warranty records are coordinated directly between customers and approved garages or mechanics. Estimates require customer approval before final repair invoicing.',
      },
      {
        heading: '4. Meku Diagnostic Guidance Disclaimer',
        body:
          'Meku uses deterministic rule-based automotive triage to surface safety warnings and catalog matches. It is not a substitute for an on-site inspection by a qualified mechanic or safety-certified diagnostic equipment.',
      },
    ],
  },
  'fitment-warranty': {
    title: 'Fitment Warranty Policy',
    breadcrumb: 'Fitment Warranty Policy',
    icon: RefreshCw,
    updated: 'December 2026',
    intro:
      'PartsBondhu highlights structured vehicle-compatibility records and a 7-day fitment replacement guideline to reduce wrong-part orders across motorcycles, cars, and commercial vehicles.',
    sections: [
      {
        heading: '1. 7-Day Fitment Replacement Window',
        body:
          'If a spare part listed as compatible with your specified brand, model, and year does not fit as described, you may request a replacement review within 7 days of delivery through your order history or customer support.',
      },
      {
        heading: '2. Eligibility & Condition',
        body:
          'Parts submitted for fitment review should remain uninstalled (except where verified by an approved workshop), undamaged, and accompanied by original packaging, OEM/part number labels, and the order invoice.',
      },
      {
        heading: '3. Workshop Repair Warranties',
        body:
          'Completed repair job cards may include provider-issued warranty entries recorded digitally inside PartsBondhu. Coverage terms and claim eligibility follow the specific garage or mechanic warranty record attached to your job card.',
      },
      {
        heading: '4. Non-Covered Cases',
        body:
          'Damage caused by incorrect installation, unverified compatibility overrides, racing/extreme misuse, or normal wear-and-tear consumables is excluded from fitment replacement coverage.',
      },
    ],
  },
};

export default function PolicyPage({ type = 'privacy' }) {
  const policy = POLICIES[type] || POLICIES.privacy;
  const Icon = policy.icon;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <Breadcrumbs items={[{ label: policy.breadcrumb }]} />

      <div className="bg-navy-950 text-white rounded-3xl p-6 sm:p-10 border border-navy-800 shadow-xl space-y-3">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-navy-800 border border-brand-orange/40 text-brand-orange text-xs font-bold uppercase tracking-wider">
          <Icon className="w-3.5 h-3.5" />
          <span>PartsBondhu Policy</span>
        </div>
        <h1 className="font-heading font-black text-2xl sm:text-4xl text-white">
          {policy.title}
        </h1>
        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-2xl">
          {policy.intro}
        </p>
        <p className="text-[11px] text-slate-400">Last updated: {policy.updated}</p>
      </div>

      <div className="space-y-4">
        {policy.sections.map((section) => (
          <section
            key={section.heading}
            className="bg-white rounded-2xl p-6 border border-slate-200 shadow-card space-y-2"
          >
            <h2 className="font-heading font-bold text-base text-navy-950">
              {section.heading}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              {section.body}
            </p>
          </section>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-200 text-xs">
        <div className="flex flex-wrap items-center gap-4 font-semibold text-slate-600">
          <Link to="/privacy" className={`hover:text-brand-orange ${type === 'privacy' ? 'text-brand-orange' : ''}`}>
            Privacy Policy
          </Link>
          <Link to="/terms" className={`hover:text-brand-orange ${type === 'terms' ? 'text-brand-orange' : ''}`}>
            Terms of Service
          </Link>
          <Link to="/fitment-warranty" className={`hover:text-brand-orange ${type === 'fitment-warranty' ? 'text-brand-orange' : ''}`}>
            Fitment Warranty Policy
          </Link>
        </div>
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-navy-900 hover:bg-brand-orange text-white font-bold transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Home</span>
        </Link>
      </div>
    </div>
  );
}
