import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';

const CATEGORY_META = {
  engine: {
    title: 'Engine Assembly Kinematics',
    titleBn: 'ইঞ্জিন ও পিস্টন মেকানিজম',
    subtitle: 'Synchronized reciprocating piston, connecting rod & crankshaft timing',
    accent: '#C92A2A',
  },
  braking: {
    title: 'Ventilated Disc & Caliper Clamping',
    titleBn: 'ব্রেক ডিস্ক ও ক্যালিপার অ্যাকশন',
    subtitle: 'Rotating ventilated rotor with hydraulic ceramic pad actuation',
    accent: '#EF4444',
  },
  suspension: {
    title: 'Coilover Compression & Rebound',
    titleBn: 'শক অ্যাবজরবার ও সাসপেনশন স্ট্রোক',
    subtitle: 'Hydraulic twin-tube damping absorbing vertical road impact',
    accent: '#F59E0B',
  },
  electrical: {
    title: 'Alternator & Ignition Pulse Flow',
    titleBn: 'ইলেকট্রিক্যাল সার্কিট ও চার্জিং ফ্লো',
    subtitle: '12V regulated current bus powering ignition coils & ECU sensors',
    accent: '#38BDF8',
  },
  filters_lubricants: {
    title: 'Multi-Stage Filtration & Flow',
    titleBn: 'ফিল্টার ও লুব্রিক্যান্ট প্রবাহ',
    subtitle: 'Micron-grade particulate trap separating dust & carbon contaminants',
    accent: '#10B981',
  },
  fuel_air: {
    title: 'Intake Airflow & Atomization',
    titleBn: 'এয়ার ইনটেক ও ফুয়েল প্রবাহ',
    subtitle: 'Laminar intake air filtration optimizing combustion efficiency',
    accent: '#10B981',
  },
  cooling: {
    title: 'Radiator Thermal Dissipation',
    titleBn: 'রেডিয়েটর ও কুল্যান্ট সার্কুলেশন',
    subtitle: 'Dual-channel coolant heat transfer cooled by axial airflow',
    accent: '#06B6D4',
  },
  transmission: {
    title: 'Meshed Gearbox & Clutch Torque',
    titleBn: 'গিয়ারবক্স ও ক্লাচ ট্রান্সমিশন',
    subtitle: 'Counter-rotating helical gear ratios & smooth clutch lockup',
    accent: '#C5A46D',
  },
  body_chassis: {
    title: 'OEM Exterior Fitment & Specular Sweep',
    titleBn: 'বডি প্যানেল ও এক্সটেরিয়র ফিটমেন্ট',
    subtitle: 'Aerodynamic body alignment & weather-sealed panel contours',
    accent: '#94A3B8',
  },
  exhaust: {
    title: 'Acoustic Exhaust Flow & Baffle',
    titleBn: 'এক্সজস্ট ফ্লো ও সাইলেন্সার',
    subtitle: 'Controlled manifold pressure wave & clean emission routing',
    accent: '#F97316',
  },
  interior: {
    title: 'Cabin Ergonomics & Trim Fitment',
    titleBn: 'ইন্টেরিয়র ও কেবিন অ্যাক্সেসরিজ',
    subtitle: 'Contoured RHD cabin trim, console grip & all-weather floor seal',
    accent: '#C5A46D',
  },
  tyres_wheels: {
    title: 'All-Season Tread & Alloy Hub Rotation',
    titleBn: 'টায়ার গ্রিপ ও হুইল ব্যালেন্সিং',
    subtitle: 'Symmetric wet-grip drainage channels & balanced hub torque',
    accent: '#E2E8F0',
  },
};

export default function CategoryMechanicalVisualizer({ categoryId = 'engine', compact = false }) {
  const prefersReduced = useReducedMotion();
  const key = CATEGORY_META[categoryId] ? categoryId : 'engine';
  const meta = CATEGORY_META[key];

  const renderSvg = () => {
    switch (key) {
      case 'engine':
        return (
          <svg viewBox="0 0 260 140" className="w-full h-full">
            <rect x="40" y="18" width="180" height="104" rx="14" fill="rgba(255,255,255,0.03)" stroke="rgba(174,187,203,0.22)" />
            {/* Cylinders */}
            {[75, 130, 185].map((cx, i) => (
              <g key={cx}>
                <rect x={cx - 16} y="26" width="32" height="58" rx="4" fill="#0F172A" stroke="#475569" strokeWidth="1.5" />
                <motion.g
                  animate={prefersReduced ? undefined : { y: [0, 18, 0] }}
                  transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut', delay: i * 0.45 }}
                >
                  <rect x={cx - 12} y="34" width="24" height="18" rx="3" fill="#CBD5E1" stroke="#F8FAFC" strokeWidth="1" />
                  <line x1={cx} y1="52" x2={cx} y2="86" stroke="#C5A46D" strokeWidth="4" strokeLinecap="round" />
                </motion.g>
                <motion.circle
                  cx={cx}
                  cy="31"
                  r="4"
                  fill="#C92A2A"
                  animate={prefersReduced ? undefined : { opacity: [0.2, 1, 0.2], scale: [0.8, 1.35, 0.8] }}
                  transition={{ duration: 1.4, repeat: Infinity, delay: i * 0.45 }}
                />
              </g>
            ))}
            {/* Crankshaft */}
            <line x1="56" y1="100" x2="204" y2="100" stroke="#94A3B8" strokeWidth="6" strokeLinecap="round" />
          </svg>
        );

      case 'braking':
        return (
          <svg viewBox="0 0 260 140" className="w-full h-full">
            <motion.g
              style={{ transformOrigin: '120px 70px' }}
              animate={prefersReduced ? undefined : { rotate: 360 }}
              transition={{ duration: 5.5, repeat: Infinity, ease: 'linear' }}
            >
              <circle cx="120" cy="70" r="48" fill="#1E293B" stroke="#CBD5E1" strokeWidth="4" />
              <circle cx="120" cy="70" r="34" fill="none" stroke="#64748B" strokeWidth="1.5" strokeDasharray="5 7" />
              <circle cx="120" cy="70" r="20" fill="#0F172A" stroke="#94A3B8" strokeWidth="2.5" />
              {[0, 60, 120, 180, 240, 300].map((deg) => {
                const rad = (deg * Math.PI) / 180;
                return (
                  <circle
                    key={deg}
                    cx={120 + Math.cos(rad) * 38}
                    cy={70 + Math.sin(rad) * 38}
                    r="2.4"
                    fill="#0F172A"
                  />
                );
              })}
            </motion.g>
            {/* Red Hydraulic Caliper clamping */}
            <motion.path
              d="M150 28 C176 36, 182 88, 152 104 L138 92 C156 80, 156 48, 138 40 Z"
              fill="#C92A2A"
              stroke="#FCA5A5"
              strokeWidth="1.5"
              animate={prefersReduced ? undefined : { x: [0, -3, 0] }}
              transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
            />
          </svg>
        );

      case 'suspension':
        return (
          <svg viewBox="0 0 260 140" className="w-full h-full">
            <rect x="75" y="14" width="110" height="8" rx="4" fill="#64748B" />
            <motion.g
              animate={prefersReduced ? undefined : { y: [0, 14, 0] }}
              transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
            >
              {/* Coil spring zigzag */}
              <path
                d="M108 24 L152 34 L108 44 L152 54 L108 64 L152 74 L130 82"
                fill="none"
                stroke="#F59E0B"
                strokeWidth="4.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <rect x="122" y="24" width="16" height="58" rx="3" fill="#CBD5E1" opacity="0.85" />
            </motion.g>
            {/* Lower Damper Tube */}
            <rect x="116" y="72" width="28" height="48" rx="6" fill="#1E293B" stroke="#AEBBCB" strokeWidth="2" />
            <circle cx="130" cy="126" r="6" fill="#C92A2A" stroke="#FFFFFF" strokeWidth="2" />
          </svg>
        );

      case 'electrical':
        return (
          <svg viewBox="0 0 260 140" className="w-full h-full">
            <rect x="30" y="34" width="44" height="72" rx="8" fill="#1E293B" stroke="#38BDF8" strokeWidth="2" />
            <text x="52" y="74" textAnchor="middle" fill="#38BDF8" fontSize="13" fontWeight="bold">12V</text>
            <path d="M74 52 H186 M74 88 H186" stroke="rgba(56,189,248,0.28)" strokeWidth="3" strokeDasharray="6 6" />
            <motion.circle
              cx="80"
              cy="52"
              r="5"
              fill="#38BDF8"
              animate={prefersReduced ? undefined : { cx: [76, 184] }}
              transition={{ duration: 1.5, repeat: Infinity, ease: 'linear' }}
            />
            <motion.circle
              cx="180"
              cy="88"
              r="5"
              fill="#F59E0B"
              animate={prefersReduced ? undefined : { cx: [184, 76] }}
              transition={{ duration: 1.5, repeat: Infinity, ease: 'linear' }}
            />
            <rect x="186" y="34" width="44" height="72" rx="8" fill="#1E293B" stroke="#C5A46D" strokeWidth="2" />
            <text x="208" y="74" textAnchor="middle" fill="#FDE68A" fontSize="12" fontWeight="bold">ECU</text>
          </svg>
        );

      case 'filters_lubricants':
      case 'fuel_air':
        return (
          <svg viewBox="0 0 260 140" className="w-full h-full">
            {/* Pleated Filter Core */}
            <rect x="106" y="24" width="48" height="92" rx="8" fill="#1E293B" stroke="#10B981" strokeWidth="2" />
            {[36, 48, 60, 72, 84, 96, 108].map((y) => (
              <line key={y} x1="112" y1={y} x2="148" y2={y} stroke="#6EE7B7" strokeWidth="2" opacity="0.65" />
            ))}
            {[42, 70, 98].map((y, idx) => (
              <motion.path
                key={y}
                d={`M26 ${y} H100 M160 ${y} H234`}
                stroke={idx === 1 ? '#6EE7B7' : '#38BDF8'}
                strokeWidth="2.5"
                strokeDasharray="8 6"
                animate={prefersReduced ? undefined : { strokeDashoffset: [28, 0] }}
                transition={{ duration: 1.3, repeat: Infinity, ease: 'linear' }}
              />
            ))}
          </svg>
        );

      case 'cooling':
        return (
          <svg viewBox="0 0 260 140" className="w-full h-full">
            <rect x="52" y="22" width="156" height="96" rx="10" fill="#0F172A" stroke="#06B6D4" strokeWidth="2" />
            <motion.path
              d="M68 42 H192 M68 70 H192 M68 98 H192"
              stroke="#06B6D4"
              strokeWidth="4"
              strokeDasharray="10 8"
              animate={prefersReduced ? undefined : { strokeDashoffset: [36, 0] }}
              transition={{ duration: 1.4, repeat: Infinity, ease: 'linear' }}
            />
            <motion.g
              style={{ transformOrigin: '130px 70px' }}
              animate={prefersReduced ? undefined : { rotate: 360 }}
              transition={{ duration: 2.6, repeat: Infinity, ease: 'linear' }}
            >
              <circle cx="130" cy="70" r="24" fill="rgba(6,182,212,0.16)" stroke="#67E8F9" strokeWidth="1.5" />
              <path d="M130 48 L136 70 L130 92 L124 70 Z" fill="#67E8F9" />
              <path d="M108 70 L130 64 L152 70 L130 76 Z" fill="#67E8F9" />
            </motion.g>
          </svg>
        );

      case 'transmission':
        return (
          <svg viewBox="0 0 260 140" className="w-full h-full">
            <motion.g
              style={{ transformOrigin: '96px 70px' }}
              animate={prefersReduced ? undefined : { rotate: 360 }}
              transition={{ duration: 4.5, repeat: Infinity, ease: 'linear' }}
            >
              <circle cx="96" cy="70" r="32" fill="#1E293B" stroke="#C5A46D" strokeWidth="5" strokeDasharray="9 5" />
              <circle cx="96" cy="70" r="12" fill="#0F172A" stroke="#CBD5E1" strokeWidth="2.5" />
            </motion.g>
            <motion.g
              style={{ transformOrigin: '164px 70px' }}
              animate={prefersReduced ? undefined : { rotate: -360 }}
              transition={{ duration: 3.4, repeat: Infinity, ease: 'linear' }}
            >
              <circle cx="164" cy="70" r="24" fill="#1E293B" stroke="#C92A2A" strokeWidth="5" strokeDasharray="7 5" />
              <circle cx="164" cy="70" r="9" fill="#0F172A" stroke="#CBD5E1" strokeWidth="2" />
            </motion.g>
          </svg>
        );

      case 'tyres_wheels':
        return (
          <svg viewBox="0 0 260 140" className="w-full h-full">
            <motion.g
              style={{ transformOrigin: '130px 68px' }}
              animate={prefersReduced ? undefined : { rotate: 360 }}
              transition={{ duration: 4, repeat: Infinity, ease: 'linear' }}
            >
              <circle cx="130" cy="68" r="44" fill="#0F172A" stroke="#334155" strokeWidth="14" />
              <circle cx="130" cy="68" r="28" fill="#1E293B" stroke="#CBD5E1" strokeWidth="3" />
              {[0, 72, 144, 216, 288].map((deg) => {
                const rad = (deg * Math.PI) / 180;
                return (
                  <line
                    key={deg}
                    x1="130"
                    y1="68"
                    x2={130 + Math.cos(rad) * 26}
                    y2={68 + Math.sin(rad) * 26}
                    stroke="#E2E8F0"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                  />
                );
              })}
              <circle cx="130" cy="68" r="7" fill="#C92A2A" />
            </motion.g>
            <line x1="40" y1="120" x2="220" y2="120" stroke="#475569" strokeWidth="3" strokeDasharray="10 6" />
          </svg>
        );

      default:
        // body_chassis, exhaust, interior — sleek automotive profile reveal sweep
        return (
          <svg viewBox="0 0 260 140" className="w-full h-full">
            <path
              d="M36 92 L58 64 L96 48 H162 L198 66 L224 74 V92 H36 Z"
              fill="rgba(255,255,255,0.05)"
              stroke="#AEBBCB"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            <circle cx="78" cy="96" r="14" fill="#0F172A" stroke="#CBD5E1" strokeWidth="2.5" />
            <circle cx="182" cy="96" r="14" fill="#0F172A" stroke="#CBD5E1" strokeWidth="2.5" />
            <motion.rect
              x="20"
              y="32"
              width="28"
              height="80"
              rx="10"
              fill="url(#pbSweep)"
              animate={prefersReduced ? undefined : { x: [20, 220, 20] }}
              transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
            />
            <defs>
              <linearGradient id="pbSweep" x1="0" x2="1" y1="0" y2="0">
                <stop offset="0%" stopColor="transparent" />
                <stop offset="50%" stopColor={meta.accent} stopOpacity="0.38" />
                <stop offset="100%" stopColor="transparent" />
              </linearGradient>
            </defs>
          </svg>
        );
    }
  };

  return (
    <div
      className={`rounded-2xl bg-[#14213D] text-white border border-[#AEBBCB]/25 overflow-hidden ${
        compact ? 'p-3.5' : 'p-5'
      }`}
    >
      <div className="flex items-start justify-between gap-2 mb-2">
        <div>
          <span
            className="text-[10px] font-bold uppercase tracking-wider block"
            style={{ color: meta.accent }}
          >
            Interactive System Preview
          </span>
          <h4 className="font-heading font-bold text-sm text-white leading-snug">
            {meta.title}
          </h4>
          {!compact && (
            <p className="text-[11px] text-[#AEBBCB] mt-0.5">{meta.subtitle}</p>
          )}
        </div>
        <span className="px-2 py-0.5 rounded-md bg-white/10 text-[10px] font-mono text-[#F3F5F8] shrink-0">
          {prefersReduced ? 'Static (Reduced Motion)' : 'Live Motion'}
        </span>
      </div>

      <div className={`${compact ? 'h-28' : 'h-36'} w-full rounded-xl bg-[#0B1325] border border-white/10 flex items-center justify-center`}>
        {renderSvg()}
      </div>
    </div>
  );
}
