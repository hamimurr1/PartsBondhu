import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { motion } from 'framer-motion';
import { useMarketplace } from '../../context/MarketplaceContext';

export default function CategoryCard({ category }) {
  const { language } = useMarketplace();

  return (
    <Link to={`/marketplace?category=${category.id}`} className="group block select-none">
      <motion.div
        whileHover={{ y: -5 }}
        transition={{ duration: 0.25 }}
        className="relative h-64 rounded-2xl overflow-hidden shadow-card hover:shadow-card-hover border border-[#AEBBCB]/35 hover:border-[#C92A2A]/50 bg-[#14213D] flex flex-col justify-end p-5 transition-all duration-300 font-sans"
      >
        {/* Background Image with Dark Gradient Overlay */}
        <img
          src={category.image}
          alt={category.name}
          className="absolute inset-0 w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-700 opacity-65 group-hover:opacity-80"
          loading="lazy"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#14213D] via-[#14213D]/65 to-transparent" />

        {/* Content */}
        <div className="relative z-10">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-mono font-semibold uppercase tracking-wider text-[#C92A2A]">
              {Number(category.productCount).toLocaleString()} {language === 'bn' ? 'পার্টস মজুত' : 'Parts Available'}
            </span>
            <div className="w-8 h-8 rounded-full bg-white/10 group-hover:bg-[#C92A2A] text-white flex items-center justify-center backdrop-blur-sm transition-colors duration-300 shadow-sm border border-white/15">
              <ArrowUpRight className="w-4 h-4 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
            </div>
          </div>

          <h3 className="font-heading font-bold text-xl text-[#F3F5F8] group-hover:text-white transition-colors">
            {language === 'bn' ? category.nameBn : category.name}
          </h3>

          <p className="text-xs text-[#AEBBCB] line-clamp-1 mt-1">
            {category.description}
          </p>
        </div>
      </motion.div>
    </Link>
  );
}
