import React from 'react';
import { Link } from 'react-router-dom';

export default function Logo({ size = 'default', light = true }) {
  const isLarge = size === 'lg';
  const isSmall = size === 'sm';

  return (
    <Link to="/" className="inline-flex items-center gap-1.5 sm:gap-2.5 group shrink-0 select-none">
      {/* Precision Motorsport Gear-Hub Emblem with Midnight Navy & Racing Red */}
      <div className={`relative flex items-center justify-center rounded-xl bg-gradient-to-br from-[#252D3A] via-[#14213D] to-[#14213D] text-white shadow-sm border border-[#AEBBCB]/30 transition-all duration-300 group-hover:scale-105 group-hover:border-[#C92A2A]/70 ${
        isLarge ? 'w-11 h-11' : isSmall ? 'w-7 h-7 sm:w-8 sm:h-8' : 'w-7 h-7 sm:w-9 sm:h-9'
      }`}>
        {/* Intricate Hub SVG */}
        <svg 
          viewBox="0 0 24 24" 
          fill="none" 
          stroke="currentColor" 
          strokeWidth="2.2" 
          strokeLinecap="round" 
          strokeLinejoin="round" 
          className={`transition-transform duration-700 ease-out group-hover:rotate-180 text-[#F3F5F8] ${
            isLarge ? 'w-6 h-6' : isSmall ? 'w-4 h-4' : 'w-4 h-4 sm:w-5 sm:h-5'
          }`}
        >
          {/* Outer Gear Teeth */}
          <path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.93 4.93l1.77 1.77M17.3 17.3l1.77 1.77M4.93 19.07l1.77-1.77M17.3 6.7l1.77-1.77" stroke="#AEBBCB" />
          {/* Inner Rotor Ring */}
          <circle cx="12" cy="12" r="5" className="opacity-90 stroke-[2]" stroke="#F3F5F8" />
          {/* Center Drive Shaft */}
          <circle cx="12" cy="12" r="2" fill="#C92A2A" className="stroke-none" />
        </svg>

        {/* Racing Red Telemetry Pip */}
        <span className="absolute -top-0.5 -right-0.5 w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full bg-[#C92A2A] ring-2 ring-[#14213D]" />
      </div>

      {/* Brand Typography */}
      <div className="flex flex-col">
        <div className={`font-heading font-bold tracking-tight flex items-baseline leading-none ${
          isLarge ? 'text-2xl' : isSmall ? 'text-base sm:text-lg' : 'text-base sm:text-xl'
        } ${light ? 'text-[#F3F5F8]' : 'text-[#14213D]'}`}>
          <span className="font-bold tracking-tight">Parts</span>
          <span className="text-[#C92A2A] font-bold">Bondhu</span>
          <span className="w-1.5 h-1.5 rounded-full bg-[#C92A2A] ml-0.5 inline-block" />
        </div>
        <span className={`text-[8px] sm:text-[9px] tracking-[0.2em] uppercase font-mono mt-0.5 hidden sm:block ${light ? 'text-[#AEBBCB]' : 'text-slate-500'}`}>
          Automotive Discovery
        </span>
      </div>
    </Link>
  );
}
