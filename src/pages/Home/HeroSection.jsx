import React, { Suspense, lazy } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight, ShieldCheck, Store, MapPin, Wrench, Search
} from 'lucide-react';
import { useMarketplace } from '../../context/MarketplaceContext';

const ExplodedEngineCanvas = lazy(() => import('../../components/3d/ExplodedEngineCanvas'));

function EngineLoadingSkeleton() {
  return (
    <div className="relative w-full h-[500px] sm:h-[580px] lg:h-[630px] xl:h-[660px] rounded-3xl overflow-hidden bg-gradient-to-br from-[#12161E] via-[#14213D] to-[#0C121D] border border-[#AEBBCB]/20 flex flex-col items-center justify-center gap-3">
      <div className="w-12 h-12 rounded-full border-2 border-[#AEBBCB]/20 border-t-[#C5A15B] animate-spin" />
      <p className="text-xs font-mono text-[#AEBBCB] tracking-wider uppercase">
        Initializing 3D V8 Engine Studio...
      </p>
    </div>
  );
}

export default function HeroSection() {
  const { language } = useMarketplace();

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.11,
        delayChildren: 0.05,
      },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 18 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.55, ease: [0.25, 0.1, 0.25, 1.0] },
    },
  };

  return (
    <section className="relative overflow-hidden hero-motorsport-gradient text-white py-6 lg:py-10 border-b border-[#252D3A] select-none font-sans">
      {/* Precision Engineering Grid */}
      <div className="absolute inset-0 tech-grid-dark opacity-30 pointer-events-none" />

      {/* Subtle Ambient Background Lighting */}
      <motion.div
        animate={{
          opacity: [0.12, 0.20, 0.12],
          scale: [1, 1.08, 1],
        }}
        transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute top-1/4 -right-24 w-[520px] h-[520px] rounded-full bg-[#C92A2A]/15 blur-[150px] pointer-events-none"
      />
      <motion.div
        animate={{
          opacity: [0.06, 0.13, 0.06],
          scale: [1, 1.06, 1],
        }}
        transition={{ duration: 11, repeat: Infinity, ease: 'easeInOut', delay: 1.5 }}
        className="absolute bottom-8 right-1/3 w-[380px] h-[380px] rounded-full bg-[#C5A46D]/15 blur-[130px] pointer-events-none"
      />

      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        {/* Desktop 40% Left / 60% Right Dominant Engine Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">

          {/* Left Column: Brand Value Proposition & Staggered CTAs (5/12 = ~40%) */}
          <motion.div
            variants={containerVariants}
            initial="hidden"
            animate="visible"
            className="lg:col-span-5 space-y-5"
          >
            {/* Top Badge */}
            <motion.div
              variants={itemVariants}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#252D3A]/85 border border-[#AEBBCB]/25 text-[#F3F5F8] text-xs font-mono uppercase tracking-widest backdrop-blur-md shadow-sm"
            >
              <span className="w-2 h-2 rounded-full bg-[#C92A2A]" />
              <span className="tracking-wider text-[10px] sm:text-[11px] font-semibold text-[#AEBBCB]">
                {language === 'bn'
                  ? 'বাংলাদেশের প্রিমিয়াম অটোমোটিভ পার্টস নেটওয়ার্ক'
                  : "BANGLADESH'S AUTOMOTIVE PARTS NETWORK"}
              </span>
            </motion.div>

            {/* Cinematic Headline Reveal */}
            <motion.h1
              variants={itemVariants}
              className="font-heading font-bold text-3xl sm:text-4xl xl:text-[52px] text-[#F3F5F8] tracking-tight leading-[1.1]"
            >
              Find Every Part. <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#C92A2A] via-[#D4D8DD] to-[#F3F5F8]">
                Keep Every Machine Moving.
              </span>
            </motion.h1>

            {/* Sub-headline */}
            <motion.p
              variants={itemVariants}
              className="text-[#AEBBCB] text-sm sm:text-[15px] leading-relaxed max-w-lg font-normal"
            >
              {language === 'bn'
                ? 'সারা দেশের বিশ্বস্ত দোকান এবং ধোলাইখাল, বংশাল থেকে আসল, সাশ্রয়ী এবং হার্ড-টু-ফাইন্ড স্পেয়ার পার্টস আবিষ্কার করুন।'
                : 'Discover genuine OEM replacements, tested reconditioned components, and hard-to-find spare parts from certified merchants across Bangladesh.'}
            </motion.p>

            {/* Staggered CTA Entrance */}
            <motion.div variants={itemVariants} className="flex flex-wrap items-center gap-3.5 pt-1">
              <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }} transition={{ duration: 0.2 }}>
                <Link
                  to="/marketplace"
                  className="h-12 px-6 rounded-xl bg-[#C92A2A] hover:bg-[#A91F1F] text-white font-semibold text-xs uppercase tracking-wider shadow-glow-red hover:shadow-lg transition-all duration-200 flex items-center gap-2 group border border-[#C92A2A]/40"
                >
                  <Search className="w-4 h-4 group-hover:scale-105 transition-transform" />
                  <span>{language === 'bn' ? 'মার্কেটপ্লেস দেখুন' : 'Explore Marketplace'}</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </Link>
              </motion.div>

              <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }} transition={{ duration: 0.2 }}>
                <Link
                  to="/register?role=merchant"
                  className="h-12 px-6 rounded-xl bg-[#252D3A]/75 hover:bg-[#252D3A] text-[#F3F5F8] font-semibold text-xs uppercase tracking-wider border border-[#AEBBCB]/30 hover:border-[#C92A2A]/50 transition-all duration-200 flex items-center gap-2 group shadow-sm"
                >
                  <Store className="w-4 h-4 text-[#C92A2A]" />
                  <span>{language === 'bn' ? 'সেলার হিসেবে যোগ দিন' : 'Become a Seller'}</span>
                </Link>
              </motion.div>
            </motion.div>

            {/* Trust Metrics */}
            <motion.div variants={itemVariants} className="pt-5 border-t border-[#252D3A] grid grid-cols-3 gap-3 text-xs">
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-[#F3F5F8] font-semibold">
                  <ShieldCheck className="w-4 h-4 text-[#C92A2A] shrink-0" />
                  <span>Verified Sellers</span>
                </div>
                <p className="text-[#AEBBCB]/70 text-[11px]">1,280+ Garages & Hubs</p>
              </div>

              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-[#F3F5F8] font-semibold">
                  <Wrench className="w-4 h-4 text-[#C92A2A] shrink-0" />
                  <span>Thousands of Parts</span>
                </div>
                <p className="text-[#AEBBCB]/70 text-[11px]">85,000+ Cataloged OEM</p>
              </div>

              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-[#F3F5F8] font-semibold">
                  <MapPin className="w-4 h-4 text-[#C92A2A] shrink-0" />
                  <span>Nationwide Reach</span>
                </div>
                <p className="text-[#AEBBCB]/70 text-[11px]">All 64 BD Districts</p>
              </div>
            </motion.div>
          </motion.div>

          {/* Right Column: Dominant Complete V8 Car Engine Visualization (7/12 = ~58.3% Width) */}
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.15, ease: [0.25, 0.1, 0.25, 1.0] }}
            className="lg:col-span-7 relative w-full"
          >
            <Suspense fallback={<EngineLoadingSkeleton />}>
              <ExplodedEngineCanvas />
            </Suspense>
          </motion.div>

        </div>
      </div>
    </section>
  );
}
