import React, { useEffect, useRef, useState, useCallback, Component } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  Play, Pause, RotateCcw, ArrowRight, Layers, Eye, X, Wrench, Info
} from 'lucide-react';
import { Link } from 'react-router-dom';

/**
 * 10 VERIFIED V8 ENGINE COMPONENTS PRESENT IN v8-engine.glb (1,494 MESHES)
 * Mapped strictly to actual named subsystems inside Berkay2002/ignition-lab V8 (MIT)
 */
export const V8_COMPONENTS = [
  {
    id: 'engine_block',
    name: 'V8 Engine Block & Cylinder Banks',
    chipLabel: 'Engine Block',
    partNumber: 'PB-V8-1101',
    material: 'Graphite Cast Alloy Block (#292D32)',
    specs: '90° Crossplane V8 Architecture, Honed 8-Cylinder Banks & Integral Valley',
    marketCount: '24 in stock',
    avgPrice: '৳ 68,500',
  },
  {
    id: 'cylinder_head',
    name: 'Aluminum Cylinder Heads & Covers',
    chipLabel: 'Cylinder Head',
    partNumber: 'PB-V8-2210',
    material: 'Die-Cast Aluminum & Obsidian Rocker Covers (#151719)',
    specs: 'Dual Bank OHV Crossflow Heads, Service Ports & Twin Breather Covers',
    marketCount: '38 in stock',
    avgPrice: '৳ 34,200',
  },
  {
    id: 'piston',
    name: 'Forged Pistons & Compression Rings',
    chipLabel: 'Piston',
    partNumber: 'PB-V8-2341',
    material: 'Polished Forged Aluminum-Steel Crown (#D4D8DD)',
    specs: '8 Matched Dish-Top Pistons, Dual Compression & Oil Control Rings',
    marketCount: '112 in stock',
    avgPrice: '৳ 14,800',
  },
  {
    id: 'connecting_rod',
    name: 'Forged H-Beam Connecting Rods',
    chipLabel: 'Connecting Rod',
    partNumber: 'PB-V8-2351',
    material: 'Titanium Silver Forged Steel (#AEB4BC)',
    specs: '8 Articulated Forged Rods with Split Big-End Bearing Caps',
    marketCount: '86 in stock',
    avgPrice: '৳ 12,400',
  },
  {
    id: 'crankshaft',
    name: 'Cross-Plane V8 Crankshaft & Flywheel',
    chipLabel: 'Crankshaft',
    partNumber: 'PB-V8-2311',
    material: 'Polished Micro-Alloy Steel (#D4D8DD)',
    specs: '90° Cross-Plane 4-Throw Crankshaft, 8 Counterweights & Ring-Gear Flywheel',
    marketCount: '19 in stock',
    avgPrice: '৳ 42,000',
  },
  {
    id: 'camshaft',
    name: 'Central Camshaft & Valve Gear',
    chipLabel: 'Camshaft',
    partNumber: 'PB-V8-2410',
    material: 'Brushed Gold Accented Lobes (#C5A15B) & Silver Rockers',
    specs: '16-Lobe Central Valley Camshaft with Full Pushrod & Rocker Valve Gear',
    marketCount: '47 in stock',
    avgPrice: '৳ 19,600',
  },
  {
    id: 'intake_manifold',
    name: 'V8 Intake Plenum & EFI Runners',
    chipLabel: 'Intake Manifold',
    partNumber: 'PB-V8-2831',
    material: 'Graphite Housing (#292D32) with Gold Injector Collars',
    specs: 'Central Plenum, 8 Cross-Ram Runners, Dual Fuel Rails & Electronic Throttle',
    marketCount: '31 in stock',
    avgPrice: '৳ 26,500',
  },
  {
    id: 'exhaust_manifold',
    name: 'Tubular Exhaust Headers & Collectors',
    chipLabel: 'Exhaust Manifold',
    partNumber: 'PB-V8-2851',
    material: 'Titanium Silver Heat-Resistant Alloy (#AEB4BC)',
    specs: 'Equal-Length 4-into-1 Left & Right Tubular Runners with Weld Flanges',
    marketCount: '29 in stock',
    avgPrice: '৳ 21,800',
  },
  {
    id: 'oil_pan',
    name: 'Baffled Oil Pan, Pickup & Filter',
    chipLabel: 'Oil Pan',
    partNumber: 'PB-V8-2151',
    material: 'Graphite Sump (#292D32) with Brushed Gold Filter Boss',
    specs: 'Deep-Sump Windage Tray, High-Flow Pickup Screen & Spin-On Filter Assembly',
    marketCount: '64 in stock',
    avgPrice: '৳ 9,400',
  },
  {
    id: 'timing_assembly',
    name: 'Timing Chain, Sprockets & Drive Belt',
    chipLabel: 'Timing Assembly',
    partNumber: 'PB-V8-2432',
    material: 'Silver Roller Chain with Brushed Gold Sprocket Accents (#C5A15B)',
    specs: '2:1 Crank-to-Cam Timing Chain, Front Timing Cover & Serpentine Belt System',
    marketCount: '53 in stock',
    avgPrice: '৳ 11,200',
  },
];

/**
 * 10-STAGE EXPLODED VIEW DISASSEMBLY SEQUENCE
 */
const EXPLODE_STAGES = [
  { num: 1, title: 'Complete Assembled V8', desc: 'All 1,494 precision components seated in factory alignment' },
  { num: 2, title: 'External Covers & Intake', desc: 'Rocker covers, breathers, plenum, throttle & fuel rails retract' },
  { num: 3, title: 'Cylinder Heads & Exhaust', desc: 'Left & right heads and 4-into-1 headers clear along 45° banks' },
  { num: 4, title: 'Pistons & Connecting Rods', desc: '8 forged pistons and H-beam rods emerge along cylinder bores' },
  { num: 5, title: 'Crank, Cam & Timing Gear', desc: 'Crossplane crank, camshaft, valve gear & timing chain separate' },
  { num: 6, title: 'Oil Pan & Lower Assembly', desc: 'Baffled oil sump, windage tray & main bearing caps drop clear' },
  { num: 7, title: 'Peak Exploded Geometry', desc: 'All major subsystems positioned on true mechanical axes' },
  { num: 8, title: 'Inspection & Callout Hold', desc: 'Holding full exploded clearance for component identification' },
  { num: 9, title: 'Controlled Re-Assembly', desc: 'Subsystems glide smoothly back into alignment in reverse order' },
  { num: 10, title: 'Engine Assembly Restored', desc: 'Complete cross-plane V8 mechanical integrity verified' },
];

/**
 * EXCLUSIVE BLACK + SILVER + GOLD MATERIAL PALETTE (Section 2)
 */
const ENGINE_COLORS = {
  obsidianBlack: 0x151719,
  graphiteBlack: 0x292d32,
  titaniumSilver: 0xaeb4bc,
  polishedSteel: 0xd4d8dd,
  brushedGold: 0xc5a15b,
  darkGold: 0x80643a,
};

/**
 * Consistent mechanical progress ramp without prolonged tail crawl
 */
function linearClamp(edge0, edge1, x) {
  return Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
}

/**
 * Constant-velocity mechanical trapezoid ramp (smooth 8% entry/docking blend, steady linear core)
 * Prevents the final 25% of reassembly from crawling toward docking.
 */
function mechanicalEase(edge0, edge1, x) {
  const t = linearClamp(edge0, edge1, x);
  const k = 0.08;
  if (t <= k) return (t * t) / (2 * k * (1 - k));
  if (t >= 1 - k) return 1 - ((1 - t) * (1 - t)) / (2 * k * (1 - k));
  return (t - k / 2) / (1 - k);
}

/**
 * Classifies each of the 1,494 meshes into component group, material, cutaway rule, and explosion staging
 */
function classifyV8Mesh(mesh, pistonSubIndexMap) {
  const name = mesh.name || '';
  const low = name.toLowerCase();

  let compId = 'engine_block';
  let explodeVec = new THREE.Vector3(0, 0, 0);
  let stageWindow = [0.05, 0.72]; // [startProgress, endProgress] within 0..1 explosion factor
  let isStructuralCutaway = false;
  let hideInCutaway = false;
  let matKey = 'graphiteBlock';

  // Determine left (-X) vs right (+X) bank normal for 90-degree V8 (45 deg each side)
  const leftNormal = new THREE.Vector3(-0.7071, 0.7071, 0);
  const rightNormal = new THREE.Vector3(0.7071, 0.7071, 0);
  const isLeft = low.includes('left');
  const bankNormal = isLeft ? leftNormal : rightNormal;

  // 1. PISTONS & CONNECTING RODS (64 meshes across 8 cylinders)
  if (low.startsWith('piston_&_rod_')) {
    const match = name.match(/Piston_&_rod_(\d+)__(\d+)/i);
    const cylNum = match ? parseInt(match[1], 10) : 1;
    const isOddLeft = cylNum % 2 === 1;
    const cylNormal = isOddLeft ? leftNormal : rightNormal;

    if (!pistonSubIndexMap[cylNum]) pistonSubIndexMap[cylNum] = 0;
    const subIdx = pistonSubIndexMap[cylNum]++;

    if (subIdx >= 3) {
      // Piston crown, compression rings, wrist pin
      compId = 'piston';
      matKey = subIdx === 3 ? 'polishedSteel' : 'titaniumSilver';
      explodeVec = cylNormal.clone().multiplyScalar(0.32);
      stageWindow = [0.34, 0.56];
    } else {
      // Connecting rod & big-end cap/bearing
      compId = 'connecting_rod';
      matKey = subIdx === 2 ? 'brushedGold' : 'titaniumSilver'; // subtle gold bearing shell accent!
      explodeVec = cylNormal.clone().multiplyScalar(0.19);
      stageWindow = [0.38, 0.60];
    }
  }
  // 2. VALVE COVERS, BREATHERS & V8 NAMEPLATES
  else if (low.includes('rocker_cover') || low.includes('cover_breather') || low.includes('v8_nameplate')) {
    compId = 'cylinder_head';
    matKey = low.includes('v8_nameplate') ? 'brushedGold' : 'obsidianBlack';
    explodeVec = bankNormal.clone().multiplyScalar(0.42);
    stageWindow = [0.00, 0.22];
    if (isLeft) hideInCutaway = true;
  }
  // 3. IGNITION COILS & SPARK PLUGS
  else if (low.includes('ignition_coil') || low.includes('spark_plug')) {
    compId = 'cylinder_head';
    matKey = low.includes('spark_plug') ? 'polishedSteel' : 'obsidianBlack';
    const meshLeft = mesh.position.x < 0;
    explodeVec = (meshLeft ? leftNormal : rightNormal).clone().multiplyScalar(0.46);
    stageWindow = [0.02, 0.24];
    if (meshLeft) hideInCutaway = true;
  }
  // 4. INTAKE MANIFOLD, RUNNERS, THROTTLE & FUEL RAILS
  else if (low.includes('intake_plenum') || low.includes('intake_runner') || low.includes('throttle') || low.includes('fuel_rail') || low.includes('fuel_injector')) {
    compId = 'intake_manifold';
    if (low.includes('fuel_injector') || low.includes('throttle_actuator')) {
      matKey = 'brushedGold';
    } else if (low.includes('fuel_rail')) {
      matKey = 'titaniumSilver';
    } else {
      matKey = 'graphiteHousing';
    }

    if (low.includes('throttle')) {
      explodeVec = new THREE.Vector3(0, 0.34, -0.18);
    } else if (low.includes('left_intake') || low.includes('left_fuel')) {
      explodeVec = new THREE.Vector3(-0.08, 0.36, 0);
      hideInCutaway = true;
    } else if (low.includes('right_intake') || low.includes('right_fuel')) {
      explodeVec = new THREE.Vector3(0.08, 0.36, 0);
    } else {
      explodeVec = new THREE.Vector3(0, 0.40, 0);
      if (low.includes('intake_plenum')) isStructuralCutaway = true;
    }
    stageWindow = [0.02, 0.26];
  }
  // 5. EXHAUST MANIFOLDS & COLLECTORS
  else if (low.includes('exhaust_runner') || low.includes('exhaust_collector') || low.includes('header_flange')) {
    compId = 'exhaust_manifold';
    matKey = low.includes('header_flange') ? 'polishedSteel' : 'titaniumSilver';
    const meshLeft = isLeft || mesh.position.x < 0;
    explodeVec = new THREE.Vector3(meshLeft ? -0.34 : 0.34, -0.02, 0.04);
    stageWindow = [0.14, 0.34];
    if (meshLeft) hideInCutaway = true;
  }
  // 6. CYLINDER HEADS & SERVICE PORTS
  else if (low.includes('cylinder_head') || low.includes('head_service_ports')) {
    compId = 'cylinder_head';
    matKey = low.includes('service_ports') ? 'brushedGold' : 'graphiteBlock';
    explodeVec = bankNormal.clone().multiplyScalar(0.28);
    stageWindow = [0.16, 0.36];
    if (isLeft) isStructuralCutaway = true;
  }
  // 7. VALVE GEAR & CENTRAL CAMSHAFT
  else if (low.includes('valve_gear')) {
    compId = 'camshaft';
    matKey = 'polishedSteel';
    const meshLeft = mesh.position.x < 0;
    explodeVec = (meshLeft ? leftNormal : rightNormal).clone().multiplyScalar(0.34);
    stageWindow = [0.24, 0.44];
  }
  else if (low.includes('camshaft')) {
    compId = 'camshaft';
    // Central cam shaft silver, individual cam lobes brushed gold!
    matKey = low.endsWith('0419') ? 'polishedSteel' : 'brushedGold';
    explodeVec = new THREE.Vector3(0, 0.22, -0.14);
    stageWindow = [0.46, 0.66];
  }
  // 8. CROSS-PLANE CRANKSHAFT, MAIN BEARINGS & FLYWHEEL
  else if (low.includes('cross-plane_crankshaft')) {
    compId = 'crankshaft';
    matKey = 'polishedSteel';
    explodeVec = new THREE.Vector3(0, -0.18, 0);
    stageWindow = [0.48, 0.68];
  }
  else if (low.includes('main_bearing')) {
    compId = 'crankshaft';
    matKey = 'darkGold';
    explodeVec = new THREE.Vector3(0, -0.28, 0);
    stageWindow = [0.56, 0.74];
  }
  else if (low.includes('flywheel')) {
    compId = 'crankshaft';
    matKey = 'titaniumSilver';
    explodeVec = new THREE.Vector3(0, 0, 0.32);
    stageWindow = [0.48, 0.68];
  }
  // 9. TIMING ASSEMBLY, COVER, BELT & FRONT PULLEYS / ACCESSORIES
  else if (low.includes('timing_chain')) {
    compId = 'timing_assembly';
    // Sprockets in Brushed Gold, chain links in Polished Steel
    matKey = low.includes('sprocket') || parseInt(name.split('__')[1] || '0', 10) < 460 ? 'brushedGold' : 'titaniumSilver';
    explodeVec = new THREE.Vector3(0, 0, -0.26);
    stageWindow = [0.46, 0.66];
  }
  else if (low.includes('front_timing_cover')) {
    compId = 'timing_assembly';
    matKey = 'obsidianBlack';
    explodeVec = new THREE.Vector3(0, 0, -0.36);
    stageWindow = [0.10, 0.30];
    isStructuralCutaway = true;
  }
  else if (low.includes('serpentine_belt') || low.includes('crank_pulley') || low.includes('belt_tensioner') || low.includes('water_pump') || low.includes('alternator')) {
    compId = 'timing_assembly';
    if (low.includes('serpentine_belt')) matKey = 'obsidianRubber';
    else if (low.includes('pulley')) matKey = 'brushedGold';
    else matKey = 'graphiteHousing';

    if (low.includes('alternator')) {
      explodeVec = new THREE.Vector3(-0.14, 0.08, -0.34);
    } else if (low.includes('serpentine_belt') || low.includes('crank_pulley') || low.includes('tensioner')) {
      explodeVec = new THREE.Vector3(0, 0, -0.46);
    } else {
      explodeVec = new THREE.Vector3(0.05, 0.05, -0.34);
    }
    stageWindow = [0.06, 0.28];
  }
  // 10. OIL PAN, PICKUP, FILTER & STARTER
  else if (low.includes('oil_sump')) {
    compId = 'oil_pan';
    matKey = 'obsidianBlack';
    explodeVec = new THREE.Vector3(0, -0.38, 0);
    stageWindow = [0.54, 0.78];
    isStructuralCutaway = true;
  }
  else if (low.includes('oil_pickup') || low.includes('oil_filter')) {
    compId = 'oil_pan';
    matKey = low.includes('oil_filter') ? 'brushedGold' : 'titaniumSilver';
    explodeVec = low.includes('oil_filter') ? new THREE.Vector3(0.24, -0.14, -0.05) : new THREE.Vector3(0, -0.25, 0);
    stageWindow = [0.54, 0.76];
  }
  else if (low.includes('starter_motor')) {
    compId = 'engine_block';
    matKey = 'graphiteHousing';
    explodeVec = new THREE.Vector3(-0.26, -0.12, 0.10);
    stageWindow = [0.22, 0.42];
    hideInCutaway = true;
  }
  // 11. CYLINDER BLOCK & BANKS (CORE ANCHOR)
  else if (low.includes('cylinder_block') || low.includes('cylinder_bank') || low.includes('casting_ribs') || low.includes('end_casting')) {
    compId = 'engine_block';
    matKey = 'graphiteBlock';
    explodeVec = new THREE.Vector3(0, 0, 0);
    stageWindow = [0.0, 1.0];
    if (isLeft && (low.includes('casting_ribs') || low.includes('end_casting'))) {
      hideInCutaway = true;
    } else if (isLeft || low.includes('cylinder_block')) {
      isStructuralCutaway = true;
    }
  }

  return {
    compId,
    explodeVec,
    stageWindow,
    isStructuralCutaway,
    hideInCutaway,
    matKey,
  };
}

/**
 * Generates PBR Material library in Black + Silver + Gold
 */
function buildV8MaterialLibrary(cutawayPlane) {
  return {
    obsidianBlack: new THREE.MeshPhysicalMaterial({
      color: ENGINE_COLORS.obsidianBlack,
      metalness: 0.52,
      roughness: 0.28,
      clearcoat: 0.42,
      clearcoatRoughness: 0.22,
      envMapIntensity: 1.55,
    }),
    obsidianRubber: new THREE.MeshStandardMaterial({
      color: 0x111315,
      metalness: 0.08,
      roughness: 0.84,
      envMapIntensity: 0.65,
    }),
    graphiteBlock: new THREE.MeshStandardMaterial({
      color: ENGINE_COLORS.graphiteBlack,
      metalness: 0.72,
      roughness: 0.34,
      envMapIntensity: 1.65,
      side: THREE.DoubleSide,
    }),
    graphiteHousing: new THREE.MeshStandardMaterial({
      color: ENGINE_COLORS.graphiteBlack,
      metalness: 0.62,
      roughness: 0.34,
      envMapIntensity: 1.48,
    }),
    titaniumSilver: new THREE.MeshStandardMaterial({
      color: ENGINE_COLORS.titaniumSilver,
      metalness: 0.92,
      roughness: 0.19,
      envMapIntensity: 1.85,
    }),
    polishedSteel: new THREE.MeshStandardMaterial({
      color: ENGINE_COLORS.polishedSteel,
      metalness: 0.97,
      roughness: 0.10,
      envMapIntensity: 2.05,
    }),
    brushedGold: new THREE.MeshPhysicalMaterial({
      color: ENGINE_COLORS.brushedGold,
      metalness: 0.93,
      roughness: 0.18,
      clearcoat: 0.35,
      clearcoatRoughness: 0.18,
      envMapIntensity: 1.85,
    }),
    darkGold: new THREE.MeshStandardMaterial({
      color: ENGINE_COLORS.darkGold,
      metalness: 0.88,
      roughness: 0.26,
      envMapIntensity: 1.5,
    }),
    cutawayPlane,
  };
}

/**
 * Static Fallback Poster for reduced-motion or no-WebGL devices
 */
function EngineStaticFallback({ reason }) {
  return (
    <div className="relative w-full h-[460px] sm:h-[540px] lg:h-[640px] rounded-3xl overflow-hidden bg-gradient-to-br from-[#151719] via-[#14213D] to-[#0D1424] border border-[#AEBBCB]/20 p-6 sm:p-10 flex flex-col justify-between shadow-2xl">
      <div className="flex items-center justify-between">
        <span className="px-3 py-1 rounded-md bg-[#252D3A]/90 border border-[#C5A15B]/40 text-[#C5A15B] text-[11px] font-mono uppercase tracking-wider">
          90° Crossplane V8 Assembly
        </span>
        <span className="text-xs font-mono text-[#AEBBCB]">{reason}</span>
      </div>

      <div className="my-auto text-center space-y-4 max-w-md mx-auto">
        <div className="w-20 h-20 rounded-2xl bg-[#252D3A]/80 border border-[#C5A15B]/40 flex items-center justify-center mx-auto text-[#C5A15B]">
          <Wrench className="w-10 h-10" />
        </div>
        <h3 className="font-heading font-bold text-2xl text-white">
          Complete V8 Engineering Architecture
        </h3>
        <p className="text-xs text-[#AEBBCB] leading-relaxed">
          Precision DOHC/OHV crossplane V8 components finished in Obsidian Black, Titanium Silver, and Brushed Gold. Explore verified OEM replacements across Bangladesh.
        </p>
      </div>

      <div className="flex flex-wrap justify-center gap-2">
        {V8_COMPONENTS.slice(0, 6).map((c) => (
          <Link
            key={c.id}
            to={`/marketplace?search=${encodeURIComponent(c.chipLabel)}`}
            className="px-3 py-1.5 rounded-lg bg-[#252D3A] hover:bg-[#C92A2A] text-[#F3F5F8] text-xs font-medium border border-[#AEBBCB]/20 transition-colors"
          >
            {c.chipLabel}
          </Link>
        ))}
      </div>
    </div>
  );
}

function ExplodedEngineCanvasInner() {
  const mountRef = useRef(null);
  const canvasWrapRef = useRef(null);

  const [viewMode, setViewMode] = useState('exploded'); // 'exploded' | 'cutaway'
  const [isPlaying, setIsPlaying] = useState(true);
  const [explosionProgress, setExplosionProgress] = useState(0.0);
  const [cutawayDepth, setCutawayDepth] = useState(0.55); // 0..1 slicing position across left bank
  const [selectedComponent, setSelectedComponent] = useState(null);
  const [hoveredComponent, setHoveredComponent] = useState(null);
  const [currentStage, setCurrentStage] = useState(1);
  const [loadProgress, setLoadProgress] = useState(0);
  const [isLoaded, setIsLoaded] = useState(false);
  const [webGLError, setWebGLError] = useState(null);
  const [leaderCoords, setLeaderCoords] = useState(null); // { x, y, boxX, boxY }

  // Respect prefers-reduced-motion initial playback state
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (mq.matches) {
      setIsPlaying(false);
    }
  }, []);

  // Live mutable refs for smooth 60fps animation loop without React re-render overhead
  const sceneRef = useRef(null);
  const cameraRef = useRef(null);
  const rendererRef = useRef(null);
  const controlsRef = useRef(null);
  const rootGroupRef = useRef(null);
  const cutawayPlaneRef = useRef(new THREE.Plane(new THREE.Vector3(0.707, -0.707, 0), 0.04));
  const meshRecordsRef = useRef([]);
  const crankMeshesRef = useRef([]);
  const camMeshesRef = useRef([]);
  const pistonSimRef = useRef([]); // { cylNum, boreDir, rodMeshes, bigEndMesh, pistonMeshes, bigEndOrig, pistonOrig, rodOrig, alpha0, s0 }

  const viewModeRef = useRef('exploded');
  const isPlayingRef = useRef(true);
  const explosionRef = useRef(0.0);
  const timelineCycleRef = useRef(0.0); // 0..1 full 10-stage sequence
  const cutawayDepthRef = useRef(0.55);
  const crankAngleRef = useRef(0.0);
  const selectedCompRef = useRef(null);
  const hoveredCompRef = useRef(null);
  const modelBoundsRef = useRef(null);
  const camTransitionRef = useRef({
    active: false,
    targetPos: new THREE.Vector3(),
    targetLookAt: new THREE.Vector3(),
  });

  useEffect(() => { viewModeRef.current = viewMode; }, [viewMode]);
  useEffect(() => { isPlayingRef.current = isPlaying; }, [isPlaying]);
  useEffect(() => { cutawayDepthRef.current = cutawayDepth; }, [cutawayDepth]);
  useEffect(() => { selectedCompRef.current = selectedComponent; }, [selectedComponent]);
  useEffect(() => { hoveredCompRef.current = hoveredComponent; }, [hoveredComponent]);

  /**
   * Computes exact camera position and zoom limits from actual 3D engine bounding box
   */
  const computeCameraPose = useCallback((mode, bounds, aspect, fovDeg) => {
    const dir = mode === 'cutaway'
      ? new THREE.Vector3(-0.78, 0.30, -0.55).normalize()
      : new THREE.Vector3(-0.62, 0.34, -0.71).normalize();

    const center = bounds?.center ? bounds.center.clone() : new THREE.Vector3(0, 0, 0);
    const box = bounds?.box || new THREE.Box3(
      new THREE.Vector3(-0.48, -0.38, -0.53),
      new THREE.Vector3(0.48, 0.38, 0.53)
    );

    const worldUp = new THREE.Vector3(0, 1, 0);
    const camRight = new THREE.Vector3().crossVectors(worldUp, dir).normalize();
    const camUp = new THREE.Vector3().crossVectors(dir, camRight).normalize();

    const corners = [
      new THREE.Vector3(box.min.x, box.min.y, box.min.z),
      new THREE.Vector3(box.min.x, box.min.y, box.max.z),
      new THREE.Vector3(box.min.x, box.max.y, box.min.z),
      new THREE.Vector3(box.min.x, box.max.y, box.max.z),
      new THREE.Vector3(box.max.x, box.min.y, box.min.z),
      new THREE.Vector3(box.max.x, box.min.y, box.max.z),
      new THREE.Vector3(box.max.x, box.max.y, box.min.z),
      new THREE.Vector3(box.max.x, box.max.y, box.max.z),
    ];

    let halfW = 0;
    let halfH = 0;
    let halfD = 0;
    const rel = new THREE.Vector3();
    for (const c of corners) {
      rel.subVectors(c, center);
      halfW = Math.max(halfW, Math.abs(rel.dot(camRight)));
      halfH = Math.max(halfH, Math.abs(rel.dot(camUp)));
      halfD = Math.max(halfD, Math.abs(rel.dot(dir)));
    }

    const safeAspect = Math.max(0.5, aspect || 1.5);
    const tanHalfV = Math.tan(THREE.MathUtils.degToRad(fovDeg || 40) * 0.5);
    const tanHalfH = tanHalfV * safeAspect;

    // Slight upward look-at offset keeps upper exploded assemblies centered cleanly inside viewport
    const lookTarget = center.clone().add(new THREE.Vector3(0, mode === 'exploded' ? 0.035 : 0.0, 0));

    // Padding preserves studio breathing room around outer parts & prevents exploded top/bottom clipping
    const pad = mode === 'exploded'
      ? (safeAspect < 1.1 ? 1.36 : 1.40)
      : (safeAspect < 1.1 ? 1.28 : 1.30);
    const dV = (halfH * pad) / tanHalfV + halfD * 0.55;
    const dH = (halfW * pad) / tanHalfH + halfD * 0.55;
    const dist = Math.max(dV, dH);

    return {
      position: lookTarget.clone().addScaledVector(dir, dist),
      target: lookTarget,
      distance: dist,
      minDistance: dist * 0.52,
      maxDistance: dist * 1.85,
    };
  }, []);

  const resetCamera = useCallback(() => {
    if (!cameraRef.current || !controlsRef.current) return;
    const w = mountRef.current?.clientWidth || 760;
    const h = mountRef.current?.clientHeight || 500;
    const pose = computeCameraPose(viewModeRef.current, modelBoundsRef.current, w / h, cameraRef.current.fov);
    controlsRef.current.minDistance = pose.minDistance;
    controlsRef.current.maxDistance = pose.maxDistance;
    camTransitionRef.current = {
      active: true,
      targetPos: pose.position,
      targetLookAt: pose.target,
    };
  }, [computeCameraPose]);

  // Switch between Exploded and Cutaway cleanly
  const handleModeSwitch = useCallback((mode) => {
    setViewMode(mode);
    viewModeRef.current = mode;
    if (cameraRef.current && controlsRef.current) {
      const w = mountRef.current?.clientWidth || 760;
      const h = mountRef.current?.clientHeight || 500;
      const pose = computeCameraPose(mode, modelBoundsRef.current, w / h, cameraRef.current.fov);
      controlsRef.current.minDistance = pose.minDistance;
      controlsRef.current.maxDistance = pose.maxDistance;
      camTransitionRef.current = {
        active: true,
        targetPos: pose.position,
        targetLookAt: pose.target,
      };
    }
    if (mode === 'cutaway') {
      setIsPlaying(true);
    }
  }, [computeCameraPose]);

  // Main Three.js Scene + V8 Loader + Kinematics
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isMobile = window.innerWidth < 768;
    const width = container.clientWidth || 760;
    const height = container.clientHeight || 500;

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    // 40-deg studio perspective camera initialized cleanly at bounding-fit pose
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.05, 50);
    const initialPose = computeCameraPose('exploded', null, width / height, 40);
    camera.position.copy(initialPose.position);
    cameraRef.current = camera;

    let renderer;
    try {
      const probeCanvas = document.createElement('canvas');
      const glProbe = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
      if (!glProbe) {
        setWebGLError('WebGL context unavailable');
        return;
      }
      glProbe.getExtension('WEBGL_lose_context')?.loseContext();
      renderer = new THREE.WebGLRenderer({
        antialias: !isMobile || window.devicePixelRatio < 2,
        alpha: true,
        powerPreference: 'high-performance',
      });
      renderer.setSize(width, height);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobile ? 1.5 : 2));
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.25;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.localClippingEnabled = true;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      container.appendChild(renderer.domElement);
      rendererRef.current = renderer;
    } catch (err) {
      console.error('WebGL Error:', err);
      setWebGLError('WebGL context unavailable');
      return;
    }

    // Photorealistic Metallic Studio Environment Map via PMREM RoomEnvironment
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    // Studio Key + Fill + Brushed Gold Rim Lighting + Soft Ground Shadow Catcher
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.42);
    scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.35);
    keyLight.position.set(-2.5, 4.5, -3.5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = isMobile ? 512 : 1024;
    keyLight.shadow.mapSize.height = isMobile ? 512 : 1024;
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 12;
    keyLight.shadow.camera.left = -1.4;
    keyLight.shadow.camera.right = 1.4;
    keyLight.shadow.camera.top = 1.4;
    keyLight.shadow.camera.bottom = -1.4;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xd4d8dd, 1.35);
    fillLight.position.set(4, 2, 4);
    scene.add(fillLight);

    const goldRimLight = new THREE.DirectionalLight(0xc5a15b, 1.7);
    goldRimLight.position.set(2, 4, -5);
    scene.add(goldRimLight);

    const underLight = new THREE.PointLight(0xaeb4bc, 0.95, 6);
    underLight.position.set(0, -1.5, 0);
    scene.add(underLight);

    const shadowPlaneGeo = new THREE.PlaneGeometry(4, 4);
    const shadowPlaneMat = new THREE.ShadowMaterial({ opacity: 0.36 });
    const shadowPlane = new THREE.Mesh(shadowPlaneGeo, shadowPlaneMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = -0.52;
    shadowPlane.receiveShadow = true;
    scene.add(shadowPlane);

    // OrbitControls: smooth damping, controlled wheel zoom, mobile pinch-to-zoom
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enableZoom = true;
    controls.zoomSpeed = 0.85;
    controls.rotateSpeed = 0.75;
    controls.enablePan = false;
    controls.minDistance = initialPose.minDistance;
    controls.maxDistance = initialPose.maxDistance;
    controls.minPolarAngle = 0.25;
    controls.maxPolarAngle = Math.PI * 0.82;
    controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_ROTATE,
    };
    controls.target.copy(initialPose.target);
    controls.update();
    controlsRef.current = controls;

    // Cancel camera reset glide immediately if user interacts
    const cancelCamGlide = () => {
      camTransitionRef.current.active = false;
    };
    controls.addEventListener('start', cancelCamGlide);

    // Root Engine Group
    const rootGroup = new THREE.Group();
    scene.add(rootGroup);
    rootGroupRef.current = rootGroup;

    // Cutaway plane across the Left V8 cylinder bank normal (+0.707, -0.707, 0)
    const cutawayPlane = cutawayPlaneRef.current;
    const matLib = buildV8MaterialLibrary(cutawayPlane);

    // Load v8-engine.glb
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);

    loader.load(
      '/models/v8-engine.glb',
      (gltf) => {
        const model = gltf.scene;
        const records = [];
        const pistonSubIndexMap = {};
        const cylBuckets = {};

        // Compute overall bounding box to normalize centering
        const box = new THREE.Box3().setFromObject(model);
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        const targetScale = 1.05 / maxDim;

        model.position.set(-center.x, -center.y, -center.z);
        rootGroup.scale.set(targetScale, targetScale, targetScale);

        const crankMeshes = [];
        const camMeshes = [];

        model.traverse((child) => {
          if (!child.isMesh) return;
          const info = classifyV8Mesh(child, pistonSubIndexMap);
          const baseMat = matLib[info.matKey] || matLib.graphiteBlock;

          // Clone material for meshes that support section clipping so exploded mode stays unclipped
          const meshMat = info.isStructuralCutaway ? baseMat.clone() : baseMat;
          child.material = meshMat;
          child.castShadow = true;
          child.receiveShadow = true;

          const rec = {
            mesh: child,
            name: child.name,
            compId: info.compId,
            origPos: child.position.clone(),
            origRot: child.rotation.clone(),
            explodeVec: info.explodeVec,
            stageWindow: info.stageWindow,
            isStructuralCutaway: info.isStructuralCutaway,
            hideInCutaway: info.hideInCutaway,
            baseMat: meshMat,
            highlightMat: null,
          };
          records.push(rec);

          // Collect rotating / reciprocating kinematics groups
          const low = child.name.toLowerCase();
          if (low.includes('cross-plane_crankshaft') || low.includes('crank_pulley') || low.includes('flywheel')) {
            crankMeshes.push(rec);
          } else if (low.includes('camshaft')) {
            camMeshes.push(rec);
          } else if (low.startsWith('piston_&_rod_')) {
            const match = child.name.match(/Piston_&_rod_(\d+)__/i);
            const cylNum = match ? parseInt(match[1], 10) : 1;
            if (!cylBuckets[cylNum]) cylBuckets[cylNum] = [];
            cylBuckets[cylNum].push(rec);
          }
        });

        // Build per-cylinder slider-crank kinematic records
        const pistonSims = Object.entries(cylBuckets).map(([cylStr, items]) => {
          const cylNum = parseInt(cylStr, 10);
          const isOddLeft = cylNum % 2 === 1;
          const boreDir = new THREE.Vector2(isOddLeft ? -Math.SQRT1_2 : Math.SQRT1_2, Math.SQRT1_2);
          const rodMeshes = items.slice(0, 2);
          const bigEndRec = items[2];
          const pistonRecs = items.slice(3);

          const c0 = bigEndRec ? new THREE.Vector2(bigEndRec.origPos.x, bigEndRec.origPos.y) : new THREE.Vector2(-0.0304, 0.0304);
          const wristRec = pistonRecs[pistonRecs.length - 1] || pistonRecs[0];
          const w0 = wristRec ? new THREE.Vector2(wristRec.origPos.x, wristRec.origPos.y) : new THREE.Vector2(boreDir.x * 0.186, boreDir.y * 0.186);

          const rodLen = w0.distanceTo(c0) || 0.143;
          const s0 = w0.dot(boreDir);
          const alpha0 = Math.atan2(w0.y - c0.y, w0.x - c0.x);

          return {
            cylNum,
            boreDir,
            c0,
            rodLen,
            s0,
            alpha0,
            rodMeshes,
            bigEndRec,
            pistonRecs,
          };
        });

        meshRecordsRef.current = records;
        crankMeshesRef.current = crankMeshes;
        camMeshesRef.current = camMeshes;
        pistonSimRef.current = pistonSims;

        rootGroup.add(model);
        rootGroup.updateMatrixWorld(true);

        // Calculate exact world bounding box for accurate default camera distance & zoom bounds
        const worldBox = new THREE.Box3().setFromObject(rootGroup);
        const worldCenter = worldBox.getCenter(new THREE.Vector3());
        const bounds = { box: worldBox, center: worldCenter };
        modelBoundsRef.current = bounds;

        const wNow = container.clientWidth || width;
        const hNow = container.clientHeight || height;
        const fitPose = computeCameraPose(viewModeRef.current, bounds, wNow / hNow, camera.fov);
        camera.position.copy(fitPose.position);
        controls.target.copy(fitPose.target);
        controls.minDistance = fitPose.minDistance;
        controls.maxDistance = fitPose.maxDistance;
        controls.update();

        setIsLoaded(true);
      },
      (xhr) => {
        if (xhr.total > 0) setLoadProgress(Math.round((xhr.loaded / xhr.total) * 100));
        else setLoadProgress(75);
      },
      (err) => {
        console.error('Failed loading v8-engine.glb:', err);
        setWebGLError('Unable to load 3D V8 engine asset.');
      }
    );

    // Raycaster for direct 3D mesh hover & click component selection
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const findRecordByMesh = (obj) => meshRecordsRef.current.find((r) => r.mesh === obj);

    const onPointerDown = (e) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerMove = (e) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointer, camera);
      const visibleMeshes = meshRecordsRef.current.filter((r) => r.mesh.visible).map((r) => r.mesh);
      const intersects = raycaster.intersectObjects(visibleMeshes, false);

      if (intersects.length > 0) {
        const rec = findRecordByMesh(intersects[0].object);
        if (rec) {
          renderer.domElement.style.cursor = 'pointer';
          const comp = V8_COMPONENTS.find((c) => c.id === rec.compId);
          setHoveredComponent(comp || null);
          return;
        }
      }
      renderer.domElement.style.cursor = 'grab';
      setHoveredComponent(null);
    };

    const onPointerUp = (e) => {
      // Only treat as selection click if mouse barely moved (not an orbit drag)
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 6) return;

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointer, camera);
      const visibleMeshes = meshRecordsRef.current.filter((r) => r.mesh.visible).map((r) => r.mesh);
      const intersects = raycaster.intersectObjects(visibleMeshes, false);

      if (intersects.length > 0) {
        const rec = findRecordByMesh(intersects[0].object);
        if (rec) {
          const comp = V8_COMPONENTS.find((c) => c.id === rec.compId);
          if (comp) {
            setSelectedComponent((prev) => (prev?.id === comp.id ? null : comp));
          }
        }
      }
    };

    const domEl = renderer.domElement;
    domEl.addEventListener('pointerdown', onPointerDown);
    domEl.addEventListener('pointermove', onPointerMove);
    domEl.addEventListener('pointerup', onPointerUp);

    // Resize Observer: dynamically adjust aspect ratio & bounding zoom bounds across Desktop/Mobile
    const handleResize = () => {
      if (!container || !rendererRef.current || !cameraRef.current || !controlsRef.current) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w > 0 && h > 0) {
        const aspect = w / h;
        cameraRef.current.aspect = aspect;
        cameraRef.current.updateProjectionMatrix();
        rendererRef.current.setSize(w, h);

        if (modelBoundsRef.current) {
          const fitPose = computeCameraPose(viewModeRef.current, modelBoundsRef.current, aspect, cameraRef.current.fov);
          controlsRef.current.minDistance = fitPose.minDistance;
          controlsRef.current.maxDistance = fitPose.maxDistance;

          // Keep current camera distance comfortably clamped within valid desktop/mobile range
          const currentDist = cameraRef.current.position.distanceTo(controlsRef.current.target);
          if (currentDist < fitPose.minDistance || currentDist > fitPose.maxDistance) {
            const clampedDist = Math.max(fitPose.minDistance, Math.min(fitPose.maxDistance, currentDist));
            const dir = cameraRef.current.position.clone().sub(controlsRef.current.target).normalize();
            cameraRef.current.position.copy(controlsRef.current.target).addScaledVector(dir, clampedDist);
          }
          controlsRef.current.update();
        }
      }
    };
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);

    // Animation Loop
    let rafId;
    let lastTime = performance.now();
    const boxTmp = new THREE.Box3();
    const vecTmp = new THREE.Vector3();

    let lastStageReported = 1;
    let lastExpReported = 0;

    const animate = (now) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min((now - lastTime) / 1000, 0.08);
      lastTime = now;

      const mode = viewModeRef.current;
      const playing = isPlayingRef.current;

      // Gentle ambient rotation when idle
      if (playing && rootGroupRef.current) {
        rootGroupRef.current.rotation.y += mode === 'cutaway' ? 0.0012 : 0.0022;
      }

      // 1. EXPLODED VIEW 10-STAGE SEQUENTIAL CYCLE (11.2s balanced cadence, zero tail crawl)
      if (mode === 'exploded') {
        if (playing) {
          // 11.2s full cycle (20% faster than 14s) with uniform assembly speed through final docking
          timelineCycleRef.current = (timelineCycleRef.current + dt / 11.2) % 1.0;
          const t = timelineCycleRef.current;

          const stageNum = Math.min(10, Math.floor(t * 10) + 1);
          if (stageNum !== lastStageReported) {
            lastStageReported = stageNum;
            setCurrentStage(stageNum);
          }

          // Constant-rate master progression paired with trapezoid per-part easing removes final 25% slowdown
          let factor = 0;
          if (t < 0.04) factor = 0; // Stage 1: Assembled start
          else if (t < 0.46) factor = linearClamp(0.04, 0.46, t); // Stages 2..7 steady outward
          else if (t < 0.54) factor = 1.0; // Stage 8: Brief exploded inspection hold
          else if (t < 0.85) factor = 1.0 - linearClamp(0.54, 0.85, t); // Stage 9: Crisp consistent-speed assembly
          else factor = 0; // Stage 10: ~1.68s clean assembled display hold

          explosionRef.current = factor;
          if (Math.abs(factor - lastExpReported) >= 0.01 || factor === 0 || factor === 1) {
            lastExpReported = factor;
            setExplosionProgress(factor);
          }
        }

        const exp = explosionRef.current;

        // Reset cutaway kinematics & clipping planes
        meshRecordsRef.current.forEach((r) => {
          r.mesh.visible = true;
          if (r.isStructuralCutaway && r.mesh.material.clippingPlanes) {
            r.mesh.material.clippingPlanes = null;
            r.mesh.material.needsUpdate = true;
          }
          // Single balanced sinusoidal ease per component window keeps final docking crisp & responsive
          const [w0, w1] = r.stageWindow;
          const localT = mechanicalEase(w0, w1, exp);
          r.mesh.position.set(
            r.origPos.x + r.explodeVec.x * localT,
            r.origPos.y + r.explodeVec.y * localT,
            r.origPos.z + r.explodeVec.z * localT
          );
          r.mesh.rotation.copy(r.origRot);
        });
      }

      // 2. INTERACTIVE CUTAWAY VIEW WITH REAL SECTION CLIPPING & LIVE SLIDER-CRANK MOTION
      else {
        // Smoothly converge any residual explosion back to 0
        explosionRef.current = Math.max(0, explosionRef.current - dt * 2.5);

        // Position cutaway plane dynamically based on cutawayDepth slider (-0.08 to +0.16)
        const depthOffset = -0.06 + cutawayDepthRef.current * 0.22;
        cutawayPlane.constant = depthOffset;

        // Update crank rotation angle when playing
        if (playing) {
          crankAngleRef.current = (crankAngleRef.current + dt * 2.4) % (Math.PI * 2);
        }
        const theta = crankAngleRef.current;

        meshRecordsRef.current.forEach((r) => {
          r.mesh.visible = !r.hideInCutaway;
          if (r.isStructuralCutaway) {
            if (!r.mesh.material.clippingPlanes) {
              r.mesh.material.clippingPlanes = [cutawayPlane];
              r.mesh.material.needsUpdate = true;
            }
          }
          r.mesh.position.copy(r.origPos);
          r.mesh.rotation.copy(r.origRot);
        });

        // Rotate Cross-plane Crankshaft + Pulley + Flywheel around Z-axis
        const cosT = Math.cos(theta);
        const sinT = Math.sin(theta);
        crankMeshesRef.current.forEach((r) => {
          const x = r.origPos.x;
          const y = r.origPos.y;
          r.mesh.position.set(x * cosT - y * sinT, x * sinT + y * cosT, r.origPos.z);
          r.mesh.rotation.z = r.origRot.z + theta;
        });

        // Rotate Central Camshaft at 1:2 crankshaft speed around (0, 0.080, z)
        const camTheta = theta * 0.5;
        const cosC = Math.cos(camTheta);
        const sinC = Math.sin(camTheta);
        camMeshesRef.current.forEach((r) => {
          const dx = r.origPos.x;
          const dy = r.origPos.y - 0.080;
          r.mesh.position.set(dx * cosC - dy * sinC, 0.080 + (dx * sinC + dy * cosC), r.origPos.z);
          r.mesh.rotation.z = r.origRot.z + camTheta;
        });

        // Reciprocate all 8 Pistons & Articulate all 8 Connecting Rods
        pistonSimRef.current.forEach((sim) => {
          const cx = sim.c0.x * cosT - sim.c0.y * sinT;
          const cy = sim.c0.x * sinT + sim.c0.y * cosT;

          const dParallel = cx * sim.boreDir.x + cy * sim.boreDir.y;
          const dPerp = cx * (-sim.boreDir.y) + cy * sim.boreDir.x;
          const radArg = Math.max(0.0001, sim.rodLen * sim.rodLen - dPerp * dPerp);
          const s = dParallel + Math.sqrt(radArg);
          const ds = s - sim.s0;

          const wx = sim.boreDir.x * s;
          const wy = sim.boreDir.y * s;

          // Move piston crown, rings & pin along cylinder bore
          sim.pistonRecs.forEach((pr) => {
            pr.mesh.position.set(
              pr.origPos.x + sim.boreDir.x * ds,
              pr.origPos.y + sim.boreDir.y * ds,
              pr.origPos.z
            );
          });

          // Move big-end bearing with crankpin
          if (sim.bigEndRec) {
            sim.bigEndRec.mesh.position.set(cx, cy, sim.bigEndRec.origPos.z);
            sim.bigEndRec.mesh.rotation.z = sim.bigEndRec.origRot.z + theta;
          }

          // Articulate connecting rod shank between crankpin and wrist pin
          const midX = (cx + wx) * 0.5;
          const midY = (cy + wy) * 0.5;
          const alpha = Math.atan2(wy - cy, wx - cx);
          const dAlpha = alpha - sim.alpha0;
          sim.rodMeshes.forEach((rm) => {
            rm.mesh.position.set(midX, midY, rm.origPos.z);
            rm.mesh.rotation.z = rm.origRot.z + dAlpha;
          });
        });
      }

      // 3. MESH HIGHLIGHTING (Selected or Hovered Component -> Warm Brushed Gold Accent Highlight)
      const activeId = selectedCompRef.current?.id || hoveredCompRef.current?.id;
      let targetAnchorBox = null;

      meshRecordsRef.current.forEach((r) => {
        const isHighlighted = activeId && r.compId === activeId && r.mesh.visible;
        if (isHighlighted) {
          if (!r.highlightMat) {
            r.highlightMat = r.baseMat.clone();
            r.highlightMat.emissive = new THREE.Color(ENGINE_COLORS.brushedGold);
            r.highlightMat.emissiveIntensity = selectedCompRef.current?.id === activeId ? 0.55 : 0.30;
          }
          if (r.mesh.material !== r.highlightMat) {
            r.mesh.material = r.highlightMat;
          }
          // Compute combined world bounding box of selected component for accurate 3D leader line
          if (selectedCompRef.current?.id === activeId) {
            boxTmp.setFromObject(r.mesh);
            if (!targetAnchorBox) targetAnchorBox = boxTmp.clone();
            else targetAnchorBox.union(boxTmp);
          }
        } else if (r.mesh.material !== r.baseMat) {
          r.mesh.material = r.baseMat;
        }
      });

      // 4. PROJECT 3D LEADER LINE ANCHOR TO 2D CANVAS COORDINATES
      if (targetAnchorBox && canvasWrapRef.current) {
        targetAnchorBox.getCenter(vecTmp);
        vecTmp.project(camera);
        const w = canvasWrapRef.current.clientWidth;
        const h = canvasWrapRef.current.clientHeight;
        const sx = (vecTmp.x * 0.5 + 0.5) * w;
        const sy = (-vecTmp.y * 0.5 + 0.5) * h;

        if (vecTmp.z < 1 && sx >= 0 && sx <= w && sy >= 0 && sy <= h) {
          setLeaderCoords({ x: sx, y: sy, w, h });
        } else {
          setLeaderCoords(null);
        }
      } else if (!selectedCompRef.current) {
        setLeaderCoords(null);
      }

      // Smooth camera transition glide for Reset Camera & Mode Switches
      if (camTransitionRef.current.active) {
        const lerpAlpha = 1 - Math.exp(-8 * dt);
        camera.position.lerp(camTransitionRef.current.targetPos, lerpAlpha);
        controls.target.lerp(camTransitionRef.current.targetLookAt, lerpAlpha);
        if (camera.position.distanceTo(camTransitionRef.current.targetPos) < 0.005) {
          camera.position.copy(camTransitionRef.current.targetPos);
          controls.target.copy(camTransitionRef.current.targetLookAt);
          camTransitionRef.current.active = false;
        }
      }

      controls.update();
      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.removeEventListener('start', cancelCamGlide);
      domEl.removeEventListener('pointerdown', onPointerDown);
      domEl.removeEventListener('pointermove', onPointerMove);
      domEl.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (domEl.parentNode) domEl.parentNode.removeChild(domEl);
    };
  }, [computeCameraPose]);

  // Manual Exploded Slider Handler
  const handleScrub = useCallback((e) => {
    const val = parseFloat(e.target.value);
    setIsPlaying(false);
    explosionRef.current = val;
    setExplosionProgress(val);
    // Sync approximate timeline position (Stages 1..7)
    timelineCycleRef.current = 0.06 + val * 0.68;
    const stageNum = val <= 0.02 ? 1 : val >= 0.96 ? 8 : Math.min(7, Math.floor(val * 6) + 2);
    setCurrentStage(stageNum);
  }, []);

  // Select Component Chip
  const handleSelectComponent = useCallback((comp) => {
    setSelectedComponent((prev) => {
      const next = prev?.id === comp.id ? null : comp;
      if (next && viewModeRef.current === 'exploded' && explosionRef.current < 0.45) {
        // Automatically expand enough so internal components are visible
        explosionRef.current = 0.62;
        setExplosionProgress(0.62);
        timelineCycleRef.current = 0.48;
        setCurrentStage(5);
      }
      return next;
    });
  }, []);

  if (webGLError) {
    return <EngineStaticFallback reason={webGLError} />;
  }

  const stageInfo = EXPLODE_STAGES[currentStage - 1] || EXPLODE_STAGES[0];

  return (
    <div className="relative w-full h-[500px] sm:h-[580px] lg:h-[630px] xl:h-[660px] rounded-3xl overflow-hidden bg-gradient-to-br from-[#12161E] via-[#14213D] to-[#0C121D] border border-[#AEBBCB]/20 shadow-[0_25px_60px_rgba(0,0,0,0.65)] flex flex-col justify-between select-none">

      {/* Top Engineering Bar + Mode Switcher (EXPLODED VIEW | CUTAWAY VIEW) */}
      <div className="flex-shrink-0 px-3 py-2.5 sm:px-5 sm:py-3 border-b border-[#252D3A]/80 flex flex-wrap items-center justify-between gap-2 bg-[#111827]/95 backdrop-blur-md z-20">
        {/* Mode Switcher Pills */}
        <div className="flex items-center p-1 rounded-xl bg-[#0D131F] border border-[#AEBBCB]/20 gap-1">
          <button
            type="button"
            onClick={() => handleModeSwitch('exploded')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-mono font-semibold uppercase tracking-wider transition-all ${
              viewMode === 'exploded'
                ? 'bg-[#C92A2A] text-white shadow-sm'
                : 'text-[#AEBBCB] hover:text-white hover:bg-[#252D3A]/60'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Exploded View</span>
          </button>
          <button
            type="button"
            onClick={() => handleModeSwitch('cutaway')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-mono font-semibold uppercase tracking-wider transition-all ${
              viewMode === 'cutaway'
                ? 'bg-[#C5A15B] text-[#151719] shadow-sm font-bold'
                : 'text-[#AEBBCB] hover:text-white hover:bg-[#252D3A]/60'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Cutaway View</span>
          </button>
        </div>

        {/* Live Telemetry Status */}
        <div className="flex items-center gap-2 text-[10px] sm:text-xs font-mono">
          {viewMode === 'exploded' ? (
            <>
              <span className="px-2 py-0.5 rounded bg-[#252D3A] text-[#C5A15B] border border-[#C5A15B]/30 whitespace-nowrap">
                STAGE {currentStage}/10
              </span>
              <span className="hidden sm:inline text-[#F3F5F8] font-medium truncate max-w-[200px]">
                {stageInfo.title}
              </span>
            </>
          ) : (
            <span className="px-2.5 py-0.5 rounded bg-[#252D3A] text-[#C5A15B] border border-[#C5A15B]/30 whitespace-nowrap">
              LIVE SECTION CUTAWAY · 8-CYL SLIDER-CRANK
            </span>
          )}

          {/* Reset Camera Button */}
          <button
            type="button"
            onClick={resetCamera}
            title="Reset Camera Angle"
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#252D3A]/80 hover:bg-[#252D3A] text-[#AEBBCB] hover:text-white border border-[#AEBBCB]/20 transition-colors"
          >
            <RotateCcw className="w-3 h-3" />
            <span className="hidden md:inline text-[10px]">Reset Cam</span>
          </button>
        </div>
      </div>

      {/* Main 3D Viewport Area (min-h-0 ensures footer never gets clipped!) */}
      <div ref={canvasWrapRef} className="relative flex-1 w-full min-h-0 overflow-hidden">
        <div ref={mountRef} className="w-full h-full" />

        {/* Loading State */}
        {!isLoaded && (
          <div className="absolute inset-0 bg-[#12161E]/95 backdrop-blur-sm flex flex-col items-center justify-center gap-3 z-30 p-6 text-center">
            <div className="w-12 h-12 rounded-full border-2 border-[#AEBBCB]/20 border-t-[#C5A15B] animate-spin" />
            <p className="text-sm font-heading font-bold text-white tracking-wide">
              LOADING COMPLETE V8 ENGINE ASSEMBLY
            </p>
            <p className="text-[11px] font-mono text-[#AEBBCB]">
              1,494 Precision Meshes · Obsidian / Titanium / Brushed Gold ({loadProgress}%)
            </p>
            <div className="w-52 h-1.5 bg-[#252D3A] rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#C92A2A] to-[#C5A15B] transition-all duration-300"
                style={{ width: `${loadProgress}%` }}
              />
            </div>
          </div>
        )}

        {/* 3D-Projected SVG Technical Leader Line Overlay */}
        {selectedComponent && leaderCoords && (
          <svg className="absolute inset-0 w-full h-full pointer-events-none z-20">
            <defs>
              <filter id="goldGlow">
                <feGaussianBlur stdDeviation="1.5" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>
            {/* Anchor point directly on the 3D engine mesh */}
            <circle
              cx={leaderCoords.x}
              cy={leaderCoords.y}
              r="5"
              fill="#C5A15B"
              stroke="#151719"
              strokeWidth="2"
              filter="url(#goldGlow)"
            />
            <circle
              cx={leaderCoords.x}
              cy={leaderCoords.y}
              r="10"
              fill="none"
              stroke="#C5A15B"
              strokeWidth="1"
              strokeOpacity="0.6"
            />
            {/* Angled CAD elbow leader line connecting 3D mesh to right-side spec card */}
            <polyline
              points={`${leaderCoords.x},${leaderCoords.y} ${Math.min(leaderCoords.w - 310, leaderCoords.x + 55)},${Math.max(55, leaderCoords.y - 35)} ${leaderCoords.w - 295},${Math.max(55, leaderCoords.y - 35)}`}
              fill="none"
              stroke="#C5A15B"
              strokeWidth="1.5"
              strokeDasharray="4 2"
            />
          </svg>
        )}

        {/* Hover Tooltip Pill (when pointer passes over any V8 mesh) */}
        {hoveredComponent && hoveredComponent.id !== selectedComponent?.id && (
          <div className="absolute top-3 left-3 px-3 py-1.5 rounded-xl bg-[#151719]/90 border border-[#C5A15B]/50 backdrop-blur-md text-xs text-white pointer-events-none z-20 flex items-center gap-2 shadow-lg">
            <span className="w-2 h-2 rounded-full bg-[#C5A15B]" />
            <span className="font-semibold">{hoveredComponent.chipLabel}</span>
            <span className="text-[10px] font-mono text-[#AEBBCB]">Click to inspect</span>
          </div>
        )}

        {/* Selected Component Technical Specification Callout Card */}
        {selectedComponent && (
          <div className="absolute top-3 right-3 sm:top-4 sm:right-4 w-[270px] sm:w-[290px] bg-[#151719]/95 border border-[#C5A15B]/50 rounded-2xl p-4 shadow-2xl backdrop-blur-md z-30">
            <div className="flex items-start justify-between gap-2 mb-1.5">
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#C5A15B]" />
                <span className="text-[10px] font-mono tracking-widest text-[#C5A15B] uppercase">
                  V8 ENGINEERING SPEC
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedComponent(null)}
                className="text-[#AEBBCB] hover:text-white p-0.5 rounded transition-colors"
                aria-label="Close component label"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <h4 className="text-sm font-heading font-bold text-white leading-snug mb-0.5">
              {selectedComponent.name}
            </h4>
            <p className="text-[11px] font-mono text-[#AEBBCB] mb-2">
              OEM: <span className="text-white">{selectedComponent.partNumber}</span> · {selectedComponent.marketCount}
            </p>

            <div className="p-2.5 rounded-xl bg-[#292D32]/65 border border-[#AEBBCB]/15 text-[11px] text-[#D4D8DD] mb-3 space-y-1">
              <div><strong className="text-[#C5A15B] font-medium">Finish:</strong> {selectedComponent.material}</div>
              <div><strong className="text-[#C5A15B] font-medium">Detail:</strong> {selectedComponent.specs}</div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-[#292D32]">
              <div>
                <span className="text-[10px] text-[#AEBBCB] block">MARKET EST.</span>
                <span className="text-sm font-bold text-white font-mono">{selectedComponent.avgPrice}</span>
              </div>
              <Link
                to={`/marketplace?search=${encodeURIComponent(selectedComponent.chipLabel)}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#C92A2A] hover:bg-[#A91F1F] text-white text-xs font-semibold shadow-sm transition-all active:scale-95"
              >
                <span>Find Parts</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        )}

        {/* Bottom-left interaction hint */}
        <div className="absolute bottom-2.5 left-4 pointer-events-none text-[10px] font-mono text-[#AEBBCB]/65 flex items-center gap-2">
          <span className="hidden sm:inline">DRAG TO ORBIT • SCROLL TO ZOOM • CLICK ANY PART</span>
          <span className="sm:hidden">DRAG TO ORBIT • PINCH TO ZOOM • TAP PART</span>
        </div>
      </div>

      {/* Bottom Controls Bar (Play/Pause, Scrubber / Cutaway Depth, Component Chips) */}
      <div className="flex-shrink-0 px-3 py-2.5 sm:px-5 sm:py-3 border-t border-[#252D3A]/80 bg-[#111827]/95 backdrop-blur-md space-y-2.5 z-20">
        {/* Control Row */}
        <div className="flex items-center gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            className="flex-shrink-0 w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#252D3A] hover:bg-[#C92A2A] text-white flex items-center justify-center transition-all border border-[#AEBBCB]/20 active:scale-95"
            title={isPlaying ? 'Pause Animation' : 'Play Animation'}
            aria-label={isPlaying ? 'Pause' : 'Play'}
          >
            {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
          </button>

          {viewMode === 'exploded' ? (
            <>
              <span className="text-[10px] font-mono text-[#AEBBCB] hidden sm:inline">ASSEMBLED</span>
              <input
                type="range"
                min="0"
                max="1"
                step="0.005"
                value={explosionProgress}
                onChange={handleScrub}
                className="flex-1 h-1.5 bg-[#252D3A] rounded-lg appearance-none cursor-pointer accent-[#C92A2A]"
                aria-label="V8 Disassembly Scrubber"
              />
              <span className="text-[10px] font-mono text-[#AEBBCB] hidden sm:inline">EXPLODED</span>
              <span className="w-11 text-right text-xs font-mono font-bold text-white">
                {Math.round(explosionProgress * 100)}%
              </span>
            </>
          ) : (
            <>
              <span className="text-[10px] font-mono text-[#C5A15B] whitespace-nowrap">SECTION PLANE DEPTH</span>
              <input
                type="range"
                min="0"
                max="1"
                step="0.01"
                value={cutawayDepth}
                onChange={(e) => setCutawayDepth(parseFloat(e.target.value))}
                className="flex-1 h-1.5 bg-[#252D3A] rounded-lg appearance-none cursor-pointer accent-[#C5A15B]"
                aria-label="Cutaway Section Depth"
              />
              <span className="w-11 text-right text-xs font-mono font-bold text-[#C5A15B]">
                {Math.round(cutawayDepth * 100)}%
              </span>
            </>
          )}
        </div>

        {/* 10 Verified Component Selection Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
          <div className="flex-shrink-0 text-[10px] font-mono text-[#C5A15B] mr-1 uppercase tracking-wider flex items-center gap-1">
            <Wrench className="w-3 h-3" />
            <span>PARTS:</span>
          </div>
          {V8_COMPONENTS.map((comp) => {
            const active = selectedComponent?.id === comp.id;
            return (
              <button
                key={comp.id}
                type="button"
                onClick={() => handleSelectComponent(comp)}
                className={`flex-shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all whitespace-nowrap border ${
                  active
                    ? 'bg-[#C5A15B] border-[#C5A15B] text-[#151719] font-bold shadow-sm'
                    : 'bg-[#252D3A]/80 border-[#AEBBCB]/20 text-[#D4D8DD] hover:text-white hover:border-[#C5A15B]/50 hover:bg-[#252D3A]'
                }`}
              >
                {comp.chipLabel}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

class EngineErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(err) {
    console.error('3D V8 Engine ErrorBoundary:', err);
  }
  render() {
    if (this.state.hasError) {
      return <EngineStaticFallback reason="Hardware fallback active" />;
    }
    return this.props.children;
  }
}

export default function ExplodedEngineCanvas() {
  return (
    <EngineErrorBoundary>
      <ExplodedEngineCanvasInner />
    </EngineErrorBoundary>
  );
}
