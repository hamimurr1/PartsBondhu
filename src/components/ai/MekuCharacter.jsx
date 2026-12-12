import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import mekuIdleImg from '../../assets/meku/meku-idle.jpg';
import mekuGreetingImg from '../../assets/meku/meku-greeting.jpg';
import mekuThinkingImg from '../../assets/meku/meku-thinking.jpg';

/**
 * MEKU (মেকু) — PartsBondhu's Friendly Bangladeshi AI Workshop Mechanic
 *
 * Presented via locally bundled, high-resolution waist-up 3D-rendered multi-state
 * character portraits (`meku-idle.jpg`, `meku-greeting.jpg`, `meku-thinking.jpg`)
 * paired with Framer Motion breathing, state-synced posture transitions, natural
 * subtle blinks, hover depth parallax, and honest audio-gated speaking pulses.
 *
 * Architectural Note: Uses synchronized 2.5D multi-pose artwork rather than a
 * real-time skeletal rigged GLB/VRM mesh (no suitable open-source rigged GLB existed
 * matching mature proportions, groomed beard/moustache, red mechanic cap & wrench).
 */

export const MEKU_STATES = {
  idle: {
    label: 'Ready to Help',
    labelBn: 'প্রস্তুত',
    badgeClass: 'bg-[#252D3A] text-[#AEBBCB] border-[#AEBBCB]/30',
  },
  greeting: {
    label: 'Greeting',
    labelBn: 'স্বাগতম',
    badgeClass: 'bg-[#C92A2A]/25 text-white border-[#C92A2A]/60',
  },
  listening: {
    label: 'Listening',
    labelBn: 'শুনছি',
    badgeClass: 'bg-[#C92A2A] text-white border-[#C92A2A]',
  },
  thinking: {
    label: 'Thinking',
    labelBn: 'ভাবছি',
    badgeClass: 'bg-[#C5A46D]/20 text-[#C5A46D] border-[#C5A46D]/50',
  },
  searching: {
    label: 'Searching Catalog',
    labelBn: 'পার্টস খুঁজছি',
    badgeClass: 'bg-[#14213D] text-[#C5A46D] border-[#C5A46D]/60',
  },
  success: {
    label: 'Parts Found',
    labelBn: 'পার্টস পাওয়া গেছে',
    badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50',
  },
  'not-found': {
    label: 'No Exact Match',
    labelBn: 'মিল পাওয়া যায়নি',
    badgeClass: 'bg-amber-500/20 text-amber-200 border-amber-400/45',
  },
  speaking: {
    label: 'Speaking',
    labelBn: 'বলছি',
    badgeClass: 'bg-[#14213D] text-white border-[#C92A2A]/60',
  },
};

function resolvePoseKey(state) {
  if (state === 'greeting' || state === 'success') return 'greeting';
  if (state === 'thinking' || state === 'searching' || state === 'not-found') return 'thinking';
  return 'idle';
}

export default function MekuCharacter({
  state = 'idle',
  isAudioSpeaking = false,
  size = 'lg', // 'xs' | 'sm' | 'md' | 'drawer' | 'lg'
  className = '',
}) {
  const prefersReducedMotion = useReducedMotion();
  const containerRef = useRef(null);
  const [isVisible, setIsVisible] = useState(true);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const [blinkDim, setBlinkDim] = useState(false);

  // Pause idle motion offscreen
  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      ([entry]) => setIsVisible(entry.isIntersecting),
      { threshold: 0.05 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Natural gentle randomized eye blink rhythm (desktop/drawer visual vitality)
  useEffect(() => {
    if (prefersReducedMotion || !isVisible || size === 'xs') return undefined;
    let timerId;
    let closeId;
    const scheduleBlink = () => {
      const waitMs = 2800 + Math.random() * 2600;
      timerId = setTimeout(() => {
        setBlinkDim(true);
        closeId = setTimeout(() => {
          setBlinkDim(false);
          scheduleBlink();
        }, 125);
      }, waitMs);
    };
    scheduleBlink();
    return () => {
      clearTimeout(timerId);
      clearTimeout(closeId);
    };
  }, [prefersReducedMotion, isVisible, size]);

  const animateActive = !prefersReducedMotion && isVisible;
  const poseKey = resolvePoseKey(state);

  // Compact square / avatar badges (Floating pill launcher, chat message icon, drawer header)
  if (size === 'xs' || size === 'sm' || size === 'drawer') {
    const imgSrc =
      poseKey === 'greeting'
        ? mekuGreetingImg
        : poseKey === 'thinking'
          ? mekuThinkingImg
          : mekuIdleImg;

    const frameClass =
      size === 'xs'
        ? 'w-9 h-9'
        : size === 'sm'
          ? 'w-12 h-12'
          : 'w-20 h-20';

    return (
      <div
        ref={containerRef}
        className={`relative overflow-hidden bg-[#0F192E] select-none ${frameClass} ${className}`}
        aria-label={`Meku AI Mechanic (${state})`}
      >
        <motion.img
          src={imgSrc}
          alt="Meku AI Mechanic"
          draggable={false}
          animate={
            animateActive
              ? {
                  scale: size === 'xs' ? 1.55 : (state === 'listening' ? 1.32 : 1.25),
                  y: [0, -1, 0],
                }
              : { scale: size === 'xs' ? 1.55 : 1.25 }
          }
          transition={{
            y: { duration: 3.4, repeat: Infinity, ease: 'easeInOut' },
            scale: { duration: 0.35 },
          }}
          className="w-full h-full object-cover object-[50%_18%]"
        />
        {isAudioSpeaking && (
          <span
            className="absolute bottom-1 right-1 w-2.5 h-2.5 rounded-full bg-[#C92A2A] ring-2 ring-[#0F192E] animate-ping"
            aria-hidden="true"
          />
        )}
      </div>
    );
  }

  // Subtle conversational posture targets (no exaggerated cartoon bounce)
  const stateMotion = {
    idle: { y: [0, -2.5, 0], scale: [1, 1.009, 1], rotate: 0 },
    greeting: { y: [0, -3, 0], scale: 1.015, rotate: -0.6 },
    listening: { y: -1.5, scale: 1.025, rotate: -1.2 },
    thinking: { y: -1, scale: 1.012, rotate: 1.1 },
    searching: { y: [0, -2, 0], scale: 1.016, rotate: 0.8 },
    success: { y: [0, -3.5, 0], scale: 1.022, rotate: -0.8 },
    'not-found': { y: 1, scale: 1.0, rotate: 1.4 },
    speaking: { y: [0, -2, 0], scale: [1.012, 1.02, 1.012], rotate: [-0.4, 0.4, -0.4] },
  };

  const handleMouseMove = (e) => {
    if (prefersReducedMotion || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: -ny * 4.5, ry: nx * 5.5 });
  };

  const resetTilt = () => setTilt({ rx: 0, ry: 0 });

  const activeTransition =
    state === 'idle' || state === 'searching' || state === 'speaking'
      ? { duration: state === 'speaking' ? 1.8 : 3.8, repeat: Infinity, ease: 'easeInOut' }
      : { duration: 0.45, ease: 'easeOut' };

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={resetTilt}
      className={`relative w-full overflow-hidden rounded-2xl bg-gradient-to-b from-[#13203B] via-[#0F192E] to-[#0A1120] border border-[#AEBBCB]/15 select-none ${
        size === 'md' ? 'h-72 sm:h-80' : 'h-[330px] sm:h-[395px] lg:h-[445px]'
      } ${className}`}
      role="img"
      aria-label={`Meku AI Mechanic (${state})`}
    >
      {/* Subtle Workshop Lighting Vignette */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 52% 32%, rgba(201,42,42,0.12) 0%, rgba(197,164,109,0.06) 36%, transparent 72%)',
        }}
      />

      {/* Interactive Waist-Up Multi-State Portrait Rig */}
      <motion.div
        style={{
          transformStyle: 'preserve-3d',
          perspective: 900,
        }}
        animate={
          animateActive
            ? {
                ...(stateMotion[state] || stateMotion.idle),
                rotateX: tilt.rx,
                rotateY: tilt.ry,
              }
            : { rotateX: 0, rotateY: 0 }
        }
        transition={activeTransition}
        className="relative w-full h-full flex items-end justify-center will-change-transform"
      >
        <div
          className="relative w-full h-full max-w-[390px] mx-auto"
          style={{
            WebkitMaskImage: 'radial-gradient(ellipse 88% 94% at 50% 48%, #000 66%, transparent 100%)',
            maskImage: 'radial-gradient(ellipse 88% 94% at 50% 48%, #000 66%, transparent 100%)',
          }}
        >
          {[
            { key: 'idle', src: mekuIdleImg },
            { key: 'greeting', src: mekuGreetingImg },
            { key: 'thinking', src: mekuThinkingImg },
          ].map((pose) => {
            const isActive = poseKey === pose.key;
            return (
              <img
                key={pose.key}
                src={pose.src}
                alt={`Meku AI Mechanic - ${pose.key}`}
                draggable={false}
                className={`absolute inset-0 w-full h-full object-contain object-center transition-opacity duration-300 ease-out ${
                  isActive ? 'opacity-100' : 'opacity-0 pointer-events-none'
                }`}
              />
            );
          })}

          {/* Subtle Eyelid Blink Softness Pulse */}
          {blinkDim && (
            <div
              className="absolute left-1/2 -translate-x-1/2 top-[23%] w-[18%] h-[4%] rounded-full bg-[#1a120d]/15 blur-[2px] pointer-events-none transition-opacity duration-75"
              aria-hidden="true"
            />
          )}
        </div>
      </motion.div>

      {/* Bottom Waist Fade into Stage Card */}
      <div
        className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#0A1120] via-[#0A1120]/55 to-transparent pointer-events-none"
        aria-hidden="true"
      />

      {/* Active Audio-Only Speaking Wave Pill */}
      {isAudioSpeaking && (
        <div className="absolute bottom-3 right-3 z-10 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#14213D]/90 border border-[#C92A2A]/60 backdrop-blur-sm">
          <span className="w-1.5 h-3 rounded-full bg-[#C92A2A] animate-pulse" />
          <span className="w-1.5 h-4 rounded-full bg-[#C5A46D] animate-pulse" style={{ animationDelay: '120ms' }} />
          <span className="w-1.5 h-2.5 rounded-full bg-[#C92A2A] animate-pulse" style={{ animationDelay: '240ms' }} />
          <span className="text-[10px] font-mono text-white font-semibold ml-0.5">AUDIO</span>
        </div>
      )}
    </div>
  );
}
