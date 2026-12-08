import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { 
  ArrowRight, ShieldCheck, MapPin, Sparkles, Store, 
  Search, CheckCircle, Clock, Truck, ChevronRight, 
  Layers, Disc, HelpCircle, Star, ThumbsUp, Wrench, 
  PhoneCall, Shield, Cpu, Flame, AlertTriangle, Zap
} from 'lucide-react';
import HeroSection from './HeroSection';
import SmartSearchPanel from './SmartSearchPanel';
import ProductCard from '../../components/products/ProductCard';
import CategoryCard from '../../components/categories/CategoryCard';
import SellerCard from '../../components/common/SellerCard';
import { MACHINE_TYPES, SHOPS, TESTIMONIALS, PLATFORM_STATS } from '../../data/mockData';
import { useMarketplace } from '../../context/MarketplaceContext';

export default function HomePage() {
  const { products, language, openAiWithQuery } = useMarketplace();

  // Filter popular products & used products
  const popularProducts = products.filter(p => p.isPopular || p.isFeatured).slice(0, 6);
  const usedProducts = products.filter(p => p.condition === 'used').slice(0, 4);

  return (
    <div className="space-y-16 lg:space-y-24 pb-16 font-sans bg-[#F3F5F8]">
      
      {/* SECTION 1: ANIMATED HERO SECTION */}
      <HeroSection />

      {/* SECTION 2: SMART SPARE PARTS SEARCH */}
      <SmartSearchPanel />

      {/* SECTION 3: BROWSE BY MACHINE TYPE */}
      <motion.section 
        initial={{ opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-40px" }}
        transition={{ duration: 0.55, ease: [0.25, 0.1, 0.25, 1.0] }}
        className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 pt-4"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono font-bold text-[#C92A2A] uppercase tracking-wider mb-1">
              <Layers className="w-4 h-4" />
              <span>{language === 'bn' ? 'মেশিন অনুসারে খুঁজুন' : 'MACHINE CLASSIFICATION'}</span>
            </div>
            <h2 className="font-heading font-bold text-2xl sm:text-3xl text-[#14213D]">
              {language === 'bn' ? 'মেশিনের ধরন অনুযায়ী ব্রাউজ করুন' : 'Browse by Machine Type'}
            </h2>
            <p className="text-sm text-[#5A667A] mt-1">
              Direct fitment catalog classified for Bangladesh transport, commercial and agricultural equipment
            </p>
          </div>

          <Link
            to="/categories"
            className="flex items-center gap-1.5 text-xs font-semibold text-[#14213D] hover:text-[#C92A2A] transition-colors group"
          >
            <span>{language === 'bn' ? 'হায়ারার্কিক্যাল ক্যাটালগ দেখুন' : 'Explore Hierarchical Catalog'}</span>
            <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
          </Link>
        </div>

        <motion.div 
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: "-40px" }}
          variants={{
            hidden: { opacity: 0 },
            visible: {
              opacity: 1,
              transition: { staggerChildren: 0.08 }
            }
          }}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6"
        >
          {MACHINE_TYPES.map((category) => (
            <motion.div
              key={category.id}
              variants={{
                hidden: { opacity: 0, y: 20 },
                visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.25, 0.1, 0.25, 1.0] } }
              }}
            >
              <CategoryCard category={category} />
            </motion.div>
          ))}
        </motion.div>
      </motion.section>

      {/* SECTION 4: POPULAR SPARE PARTS */}
      <motion.section 
        initial={{ opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-40px" }}
        transition={{ duration: 0.55, ease: [0.25, 0.1, 0.25, 1.0] }}
        className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono font-bold text-[#C92A2A] uppercase tracking-wider mb-1">
              <Flame className="w-4 h-4" />
              <span>{language === 'bn' ? 'সর্বাধিক বিক্রিত পার্টস' : 'TOP MOVING COMPONENTS'}</span>
            </div>
            <h2 className="font-heading font-bold text-2xl sm:text-3xl text-[#14213D]">
              {language === 'bn' ? 'জনপ্রিয় স্পেয়ার পার্টস' : 'Popular Spare Parts'}
            </h2>
            <p className="text-sm text-[#5A667A] mt-1">
              Fastest-selling genuine replacement parts with high verified buyer feedback
            </p>
          </div>

          <Link
            to="/marketplace"
            className="flex items-center gap-1.5 text-xs font-semibold text-[#14213D] hover:text-[#C92A2A] transition-colors group"
          >
            <span>{language === 'bn' ? 'সব পার্টস দেখুন' : 'View All Marketplace Parts'}</span>
            <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
          </Link>
        </div>

        <motion.div 
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: "-40px" }}
          variants={{
            hidden: { opacity: 0 },
            visible: {
              opacity: 1,
              transition: { staggerChildren: 0.08 }
            }
          }}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6"
        >
          {popularProducts.map((product) => (
            <motion.div
              key={product.id}
              variants={{
                hidden: { opacity: 0, y: 20 },
                visible: { opacity: 1, y: 0, transition: { duration: 0.45, ease: [0.25, 0.1, 0.25, 1.0] } }
              }}
            >
              <ProductCard product={product} />
            </motion.div>
          ))}
        </motion.div>
      </motion.section>

      {/* SECTION 5: HOW PARTSBONDHU WORKS */}
      <motion.section 
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={{ once: true, margin: "-40px" }}
        transition={{ duration: 0.6 }}
        className="bg-[#14213D] text-white py-18 border-y border-[#252D3A] relative overflow-hidden"
      >
        <div className="absolute inset-0 tech-grid-dark opacity-35 pointer-events-none" />
        <div className="absolute top-1/2 -right-32 w-96 h-96 rounded-full bg-[#C92A2A]/10 blur-[120px] pointer-events-none" />
        
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <span className="text-xs font-mono font-bold uppercase tracking-wider text-[#C92A2A]">
              {language === 'bn' ? 'সহজ চার ধাপের প্রক্রিয়া' : 'SEAMLESS 4-STEP PROCESS'}
            </span>
            <h2 className="font-heading font-bold text-2xl sm:text-4xl text-[#F3F5F8] mt-1">
              {language === 'bn' ? 'পার্টসবন্ধু কীভাবে কাজ করে?' : 'How PartsBondhu Works'}
            </h2>
            <p className="text-sm text-[#AEBBCB] mt-2">
              From finding the exact mechanical part number to receiving it at your garage door
            </p>
          </div>

          <motion.div 
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-40px" }}
            variants={{
              hidden: { opacity: 0 },
              visible: {
                opacity: 1,
                transition: { staggerChildren: 0.1 }
              }
            }}
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 relative"
          >
            
            {/* Step 1 */}
            <motion.div 
              variants={{
                hidden: { opacity: 0, y: 24 },
                visible: { opacity: 1, y: 0, transition: { duration: 0.5 } }
              }}
              whileHover={{ y: -4 }}
              className="relative p-6 rounded-2xl bg-[#252D3A]/70 border border-[#AEBBCB]/20 hover:border-[#C92A2A]/50 backdrop-blur-md space-y-3 transition-all group"
            >
              <div className="w-12 h-12 rounded-xl bg-[#C92A2A]/20 text-[#C92A2A] font-heading font-bold text-lg flex items-center justify-center border border-[#C92A2A]/40 group-hover:scale-105 transition-transform">
                01
              </div>
              <h3 className="font-heading font-bold text-lg text-white">Search for Your Part</h3>
              <p className="text-xs text-[#AEBBCB] leading-relaxed">
                Filter by machine type, vehicle model, OEM part number, or describe your part in Bangla via PartsBondhu AI.
              </p>
            </motion.div>

            {/* Step 2 */}
            <motion.div 
              variants={{
                hidden: { opacity: 0, y: 24 },
                visible: { opacity: 1, y: 0, transition: { duration: 0.5 } }
              }}
              whileHover={{ y: -4 }}
              className="relative p-6 rounded-2xl bg-[#252D3A]/70 border border-[#AEBBCB]/20 hover:border-[#C92A2A]/50 backdrop-blur-md space-y-3 transition-all group"
            >
              <div className="w-12 h-12 rounded-xl bg-[#14213D] text-[#F3F5F8] font-heading font-bold text-lg flex items-center justify-center border border-[#AEBBCB]/30 group-hover:scale-105 transition-transform">
                02
              </div>
              <h3 className="font-heading font-bold text-lg text-white">Compare Available Sellers</h3>
              <p className="text-xs text-[#AEBBCB] leading-relaxed">
                Check pricing, condition (brand new vs reconditioned), seller verification rating, and shop distance in Bangladesh.
              </p>
            </motion.div>

            {/* Step 3 */}
            <motion.div 
              variants={{
                hidden: { opacity: 0, y: 24 },
                visible: { opacity: 1, y: 0, transition: { duration: 0.5 } }
              }}
              whileHover={{ y: -4 }}
              className="relative p-6 rounded-2xl bg-[#252D3A]/70 border border-[#AEBBCB]/20 hover:border-[#C92A2A]/50 backdrop-blur-md space-y-3 transition-all group"
            >
              <div className="w-12 h-12 rounded-xl bg-[#C92A2A]/20 text-[#C92A2A] font-heading font-bold text-lg flex items-center justify-center border border-[#C92A2A]/40 group-hover:scale-105 transition-transform">
                03
              </div>
              <h3 className="font-heading font-bold text-lg text-white">Choose & Order Product</h3>
              <p className="text-xs text-[#AEBBCB] leading-relaxed">
                Add to your cart, select your preferred delivery courier, and pay securely via bKash, Nagad or Cash on Delivery.
              </p>
            </motion.div>

            {/* Step 4 */}
            <motion.div 
              variants={{
                hidden: { opacity: 0, y: 24 },
                visible: { opacity: 1, y: 0, transition: { duration: 0.5 } }
              }}
              whileHover={{ y: -4 }}
              className="relative p-6 rounded-2xl bg-[#252D3A]/70 border border-[#AEBBCB]/20 hover:border-[#C92A2A]/50 backdrop-blur-md space-y-3 transition-all group"
            >
              <div className="w-12 h-12 rounded-xl bg-[#14213D] text-[#F3F5F8] font-heading font-bold text-lg flex items-center justify-center border border-[#AEBBCB]/30 group-hover:scale-105 transition-transform">
                04
              </div>
              <h3 className="font-heading font-bold text-lg text-white">Receive Your Spare Part</h3>
              <p className="text-xs text-[#AEBBCB] leading-relaxed">
                Track your package from Dholairkhal or regional hubs with fitment guarantee and 7-day hassle-free replacement.
              </p>
            </motion.div>

          </motion.div>
        </div>
      </motion.section>

      {/* SECTION 6: FIND NEARBY SPARE PARTS SHOPS */}
      <motion.section
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-40px' }}
        transition={{ duration: 0.55, ease: [0.25, 0.1, 0.25, 1.0] }}
        className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono font-bold text-[#C92A2A] uppercase tracking-wider mb-1">
              <MapPin className="w-4 h-4 text-[#C92A2A]" />
              <span>{language === 'bn' ? 'স্থানীয় ওয়ার্কশপ ও হাব' : 'LOCAL SHOP DISCOVERY'}</span>
            </div>
            <h2 className="font-heading font-bold text-2xl sm:text-3xl text-[#14213D]">
              {language === 'bn' ? 'নিকটবর্তী স্পেয়ার পার্টসের দোকান খুঁজুন' : 'Find Nearby Spare Parts Shops'}
            </h2>
            <p className="text-sm text-[#5A667A] mt-1">
              Locate verified merchants and physical spare parts clusters in Dhaka, Bangshal, Dholairkhal, Narsingdi and Gazipur
            </p>
          </div>

          <Link
            to="/shops"
            className="flex items-center gap-1.5 text-xs font-semibold text-[#14213D] hover:text-[#C92A2A] transition-colors group"
          >
            <span>{language === 'bn' ? 'সব দোকান ও ম্যাপ দেখুন' : 'Explore All BD Hubs & Interactive Map'}</span>
            <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
          </Link>
        </div>

        {/* Map Placeholder Graphic & Shop Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* Visual Map Representation */}
          <div className="lg:col-span-5 rounded-2xl bg-[#14213D] border border-[#252D3A] p-6 text-white relative overflow-hidden shadow-card min-h-[380px] flex flex-col justify-between">
            <div className="absolute inset-0 tech-grid-dark opacity-35 pointer-events-none" />

            <div className="relative z-10">
              <div className="flex items-center gap-2 mb-2">
                <span className="w-2.5 h-2.5 rounded-full bg-[#C92A2A]" />
                <span className="text-xs font-mono font-bold uppercase tracking-wider text-[#C92A2A]">Live Merchant Radar</span>
              </div>
              <h3 className="font-heading font-bold text-xl text-white">Bangladesh Spare Parts Cluster Map</h3>
              <p className="text-xs text-[#AEBBCB] mt-1">Real-time inventory connected across 6 regional wholesale hubs</p>
            </div>

            {/* Stylized Node Cluster Pins */}
            <div className="relative h-44 my-4 border border-[#AEBBCB]/20 rounded-xl bg-[#0E172B] p-4">
              <div className="absolute top-6 left-12 flex items-center gap-1.5 bg-[#252D3A] border border-[#C92A2A]/70 px-3 py-1 rounded-full text-[11px] shadow-sm">
                <span className="w-2 h-2 rounded-full bg-[#C92A2A]" />
                <span className="font-bold text-[#F3F5F8]">Dholairkhal (1,250 parts)</span>
              </div>

              <div className="absolute top-16 right-8 flex items-center gap-1.5 bg-[#252D3A] border border-[#AEBBCB]/30 px-3 py-1 rounded-full text-[11px] shadow-sm">
                <span className="w-2 h-2 rounded-full bg-[#AEBBCB]" />
                <span className="font-bold text-[#F3F5F8]">Bangshal Hub (420 parts)</span>
              </div>

              <div className="absolute bottom-6 left-20 flex items-center gap-1.5 bg-[#252D3A] border border-[#C92A2A]/50 px-3 py-1 rounded-full text-[11px] shadow-sm">
                <span className="w-2 h-2 rounded-full bg-[#C92A2A]" />
                <span className="font-bold text-[#F3F5F8]">Narsingdi Agro (310 parts)</span>
              </div>
            </div>

            <div className="relative z-10 pt-2 flex items-center justify-between">
              <span className="text-xs text-[#AEBBCB]">Showing verified shops within 50km</span>
              <Link
                to="/shops"
                className="px-4 py-2 rounded-xl bg-[#C92A2A] hover:bg-[#A91F1F] text-white font-semibold text-xs shadow-sm transition-colors border border-[#C92A2A]/40"
              >
                Open Discovery Map
              </Link>
            </div>
          </div>

          {/* Nearby Shop Cards */}
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-5">
            {SHOPS.slice(0, 2).map((shop) => (
              <SellerCard key={shop.id} shop={shop} />
            ))}
          </div>

        </div>
      </motion.section>

      {/* SECTION 7: RARE PARTS REQUEST (HEROIC PROMO) */}
      <motion.section
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-40px' }}
        transition={{ duration: 0.55, ease: [0.25, 0.1, 0.25, 1.0] }}
        className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8"
      >
        <div className="relative rounded-3xl overflow-hidden bg-[#14213D] border border-[#252D3A] p-8 sm:p-12 text-white shadow-card">
          <div className="absolute -right-20 -bottom-20 w-80 h-80 rounded-full bg-[#C92A2A]/15 blur-3xl pointer-events-none" />
          
          <div className="relative z-10 max-w-2xl space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-[#252D3A] border border-[#AEBBCB]/20 text-[#C92A2A] text-xs font-mono font-bold uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{language === 'bn' ? 'বিশেষ সোর্সিং সেবা' : 'HARD-TO-FIND SOURCING NETWORK'}</span>
            </div>

            <h2 className="font-heading font-bold text-3xl sm:text-4xl text-[#F3F5F8] tracking-tight">
              {language === 'bn' ? 'প্রয়োজনীয় পার্টস কোথাও খুঁজে পাচ্ছেন না?' : "Can't Find the Part You Need?"}
            </h2>

            <p className="text-[#AEBBCB] text-sm sm:text-base leading-relaxed">
              {language === 'bn'
                ? 'যেকোনো দুর্লভ, ডিসকন্টিনিউড বা স্পেশাল মেশিনারি স্পেয়ার পার্টসের ছবি ও মডেল সাবমিট করুন। আমাদের ধোলাইখাল ও সারা দেশের অনুমোদিত মার্চেন্টরা সরাসরি আপনাকে অফার পাঠাবে।'
                : 'Request any rare, discontinued or hard-to-find spare part. Our dedicated merchant network across Bangladesh will search their physical inventory and submit direct price quotes to you.'}
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-4">
              <Link
                to="/rare-parts-request"
                className="flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#C92A2A] hover:bg-[#A91F1F] text-white font-semibold text-sm shadow-sm transition-all duration-200 transform hover:-translate-y-0.5 border border-[#C92A2A]/40"
              >
                <span>{language === 'bn' ? 'স্পেয়ার পার্টস রিকোয়েস্ট করুন' : 'Request a Spare Part Now'}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>

              <Link
                to="/rare-parts-request?tab=browse"
                className="flex items-center gap-2 px-5 py-3.5 rounded-xl bg-[#252D3A] hover:bg-[#323C4D] text-[#F3F5F8] text-sm font-semibold border border-[#AEBBCB]/25 transition-colors"
              >
                <span>Browse Customer Requests ({language === 'bn' ? '৩টি সক্রিয়' : '3 Active'})</span>
              </Link>
            </div>
          </div>
        </div>
      </motion.section>

      {/* SECTION 8: USED SPARE PARTS MARKETPLACE */}
      <motion.section
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-40px' }}
        transition={{ duration: 0.55, ease: [0.25, 0.1, 0.25, 1.0] }}
        className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono font-bold text-[#C92A2A] uppercase tracking-wider mb-1">
              <AlertTriangle className="w-4 h-4" />
              <span>{language === 'bn' ? 'সাশ্রয়ী রিকন্ডিশন স্পেয়ার্স' : 'CERTIFIED RECONDITIONED SPARES'}</span>
            </div>
            <h2 className="font-heading font-bold text-2xl sm:text-3xl text-[#14213D]">
              {language === 'bn' ? 'ব্যবহৃত ও রিকন্ডিশন্ড মার্কেটপ্লেস' : 'Used & Reconditioned Spares'}
            </h2>
            <p className="text-sm text-[#5A667A] mt-1">
              Grade-A tested original Japanese pull-outs, tractor components, and motorcycle salvage parts with testing warranty
            </p>
          </div>

          <Link
            to="/marketplace?condition=used"
            className="flex items-center gap-1.5 text-xs font-semibold text-[#14213D] hover:text-[#C92A2A] transition-colors group"
          >
            <span>{language === 'bn' ? 'সব রিকন্ডিশন্ড পার্টস' : 'View All Reconditioned'}</span>
            <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
          </Link>
        </div>

        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: '-40px' }}
          variants={{
            hidden: { opacity: 0 },
            visible: { opacity: 1, transition: { staggerChildren: 0.07 } },
          }}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6"
        >
          {usedProducts.map((product) => (
            <motion.div
              key={product.id}
              variants={{
                hidden: { opacity: 0, y: 16 },
                visible: { opacity: 1, y: 0, transition: { duration: 0.45, ease: [0.25, 0.1, 0.25, 1.0] } },
              }}
            >
              <ProductCard product={product} />
            </motion.div>
          ))}
        </motion.div>
      </motion.section>

      {/* SECTION 9: TRUSTED SELLERS */}
      <motion.section
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-40px' }}
        transition={{ duration: 0.55, ease: [0.25, 0.1, 0.25, 1.0] }}
        className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono font-bold text-[#C92A2A] uppercase tracking-wider mb-1">
              <ShieldCheck className="w-4 h-4 text-[#C92A2A]" />
              <span>{language === 'bn' ? 'যাচাইকৃত মার্চেন্ট নেটওয়ার্ক' : 'VERIFIED MERCHANT ROSTER'}</span>
            </div>
            <h2 className="font-heading font-bold text-2xl sm:text-3xl text-[#14213D]">
              {language === 'bn' ? 'আমাদের বিশ্বস্ত বিক্রেতারা' : 'Trusted Sellers Across Bangladesh'}
            </h2>
            <p className="text-sm text-[#5A667A] mt-1">
              Registered business entities with documented physical workshops and verified trade licenses
            </p>
          </div>

          <Link
            to="/shops"
            className="flex items-center gap-1.5 text-xs font-semibold text-[#14213D] hover:text-[#C92A2A] transition-colors group"
          >
            <span>{language === 'bn' ? 'সকল মার্চেন্ট প্রোফাইল' : 'View All Merchants'}</span>
            <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {SHOPS.slice(0, 3).map((shop) => (
            <SellerCard key={shop.id} shop={shop} />
          ))}
        </div>
      </motion.section>

      {/* SECTION 10: STATISTICS */}
      <motion.section
        initial={{ opacity: 0, y: 18 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-40px' }}
        transition={{ duration: 0.5, ease: [0.25, 0.1, 0.25, 1.0] }}
        className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8"
      >
        <div className="rounded-3xl bg-white border border-[#AEBBCB]/40 shadow-card p-8 sm:p-12">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center divide-y md:divide-y-0 md:divide-x divide-[#AEBBCB]/30">
            
            <div className="space-y-1 pt-4 md:pt-0">
              <div className="font-heading font-bold text-3xl sm:text-4xl text-[#14213D]">
                {PLATFORM_STATS.registeredCustomers}
              </div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#5A667A]">
                Registered Customers
              </p>
            </div>

            <div className="space-y-1 pt-4 md:pt-0">
              <div className="font-heading font-bold text-3xl sm:text-4xl text-[#C92A2A]">
                {PLATFORM_STATS.trustedSellers}
              </div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#5A667A]">
                Trusted BD Sellers
              </p>
            </div>

            <div className="space-y-1 pt-4 md:pt-0">
              <div className="font-heading font-bold text-3xl sm:text-4xl text-[#14213D]">
                {PLATFORM_STATS.sparePartsListed}
              </div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#5A667A]">
                Spare Parts Listed
              </p>
            </div>

            <div className="space-y-1 pt-4 md:pt-0">
              <div className="font-heading font-bold text-3xl sm:text-4xl text-[#252D3A]">
                {PLATFORM_STATS.successfulOrders}
              </div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#5A667A]">
                Successful Orders
              </p>
            </div>

          </div>
        </div>
      </motion.section>

      {/* SECTION 11: TESTIMONIALS */}
      <motion.section
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-40px' }}
        transition={{ duration: 0.55, ease: [0.25, 0.1, 0.25, 1.0] }}
        className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8"
      >
        <div className="text-center max-w-2xl mx-auto mb-12">
          <span className="text-xs font-mono font-bold uppercase tracking-wider text-[#C92A2A]">
            {language === 'bn' ? 'গ্রাহকদের মতামত' : 'CUSTOMER FEEDBACK'}
          </span>
          <h2 className="font-heading font-bold text-2xl sm:text-3xl text-[#14213D] mt-1">
            {language === 'bn' ? 'আমাদের ব্যবহারকারীরা কী বলছেন?' : 'Trusted by Garage Owners & Drivers'}
          </h2>
        </div>

        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: '-40px' }}
          variants={{
            hidden: { opacity: 0 },
            visible: { opacity: 1, transition: { staggerChildren: 0.08 } },
          }}
          className="grid grid-cols-1 md:grid-cols-3 gap-6"
        >
          {TESTIMONIALS.map((t) => (
            <motion.div
              key={t.id}
              variants={{
                hidden: { opacity: 0, y: 18 },
                visible: { opacity: 1, y: 0, transition: { duration: 0.45, ease: [0.25, 0.1, 0.25, 1.0] } },
              }}
              className="bg-white rounded-2xl border border-[#AEBBCB]/40 hover:border-[#C92A2A]/40 p-6 shadow-card hover:shadow-card-hover transition-all duration-300 flex flex-col justify-between"
            >
              <div className="space-y-3">
                <div className="flex items-center gap-1 text-[#C5A46D]">
                  {Array.from({ length: t.rating }).map((_, i) => (
                    <Star key={i} className="w-4 h-4 fill-current" />
                  ))}
                </div>
                <p className="text-xs sm:text-sm text-[#182235] leading-relaxed italic">
                  "{t.content}"
                </p>
              </div>

              <div className="flex items-center gap-3 pt-4 border-t border-[#AEBBCB]/30 mt-6">
                <img
                  src={t.image}
                  alt={t.name}
                  className="w-10 h-10 rounded-full object-cover ring-2 ring-[#C92A2A]/40"
                />
                <div>
                  <h4 className="font-heading font-bold text-xs text-[#14213D]">{t.name}</h4>
                  <p className="text-[11px] text-[#5A667A]">{t.role} • {t.location}</p>
                </div>
              </div>
            </motion.div>
          ))}
        </motion.div>
      </motion.section>

      {/* SECTION 12: CALL TO ACTION BANNER (Midnight Navy with Racing Red CTA) */}
      <motion.section
        initial={{ opacity: 0, y: 18 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-40px' }}
        transition={{ duration: 0.5, ease: [0.25, 0.1, 0.25, 1.0] }}
        className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8"
      >
        <div className="rounded-3xl bg-gradient-to-r from-[#14213D] via-[#252D3A] to-[#14213D] border border-[#AEBBCB]/20 p-8 sm:p-12 text-white shadow-card flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl text-center md:text-left">
            <h2 className="font-heading font-bold text-2xl sm:text-3xl text-white">
              Do You Own a Spare Parts Shop in Bangladesh?
            </h2>
            <p className="text-[#AEBBCB] text-sm leading-relaxed">
              Expand your customer base beyond your local bazaar. Connect with thousands of buyers across 64 districts looking for genuine automotive and agricultural machinery parts.
            </p>
          </div>

          <div className="shrink-0 flex items-center gap-3">
            <Link
              to="/register?role=merchant"
              className="px-6 py-3.5 rounded-xl bg-[#C92A2A] hover:bg-[#A91F1F] text-white font-bold text-sm shadow-glow-red transition-all duration-200 hover:-translate-y-0.5 border border-[#C92A2A]/50"
            >
              Become a Verified Seller
            </Link>
          </div>
        </div>
      </motion.section>

    </div>
  );
}
