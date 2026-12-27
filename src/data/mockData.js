// PartsBondhu Mock Data - Bangladesh Automotive Spare Parts Discovery & Marketplace

export const MACHINE_TYPES = [
  {
    id: 'motorcycles',
    name: 'Motorcycles',
    nameBn: 'মোটরসাইকেল',
    description: 'Bikes, scooters, commuters & performance two-wheelers',
    productCount: 14280,
    image: 'https://images.unsplash.com/photo-1558981403-c5f9899a28bc?auto=format&fit=crop&w=800&q=80',
    icon: 'Bike'
  },
  {
    id: 'cars',
    name: 'Cars & Microbuses',
    nameBn: 'কার ও মাইক্রোবাস',
    description: 'Sedans, SUVs, hatchbacks, Noah, HiAce & private vehicles',
    productCount: 22150,
    image: 'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=800&q=80',
    icon: 'Car'
  },
  {
    id: 'tractors',
    name: 'Tractors & Agri Vehicles',
    nameBn: 'ট্রাক্টর ও কৃষি যান',
    description: 'Sonalika, Mahindra, Tafe, Belarus farm tractors & haulers',
    productCount: 8420,
    image: 'https://images.unsplash.com/photo-1500937386664-56d1dfef3854?auto=format&fit=crop&w=800&q=80',
    icon: 'Tractor'
  },
  {
    id: 'power_tillers',
    name: 'Power Tillers',
    nameBn: 'পাওয়ার টিলার',
    description: 'Dongfeng, Changfa, Golden Harvest 2-wheel cultivation tillers',
    productCount: 5120,
    image: 'https://images.unsplash.com/photo-1589923188900-85dae523342b?auto=format&fit=crop&w=800&q=80',
    icon: 'Wrench'
  },
  {
    id: 'industrial',
    name: 'Industrial Machinery & Generators',
    nameBn: 'শিল্প যন্ত্রপাতি ও জেনারেটর',
    description: 'Diesel engines, forklifts, generators, water pumps & compressors',
    productCount: 6890,
    image: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=800&q=80',
    icon: 'Cpu'
  },
  {
    id: 'commercial',
    name: 'Trucks, Pickups & Vans',
    nameBn: 'ট্রাক ও পিকআপ',
    description: 'Tata Ace, Mahindra Bolero, Ashok Leyland, Isuzu pickups',
    productCount: 11340,
    image: 'https://images.unsplash.com/photo-1601584115197-04ecc0da31d7?auto=format&fit=crop&w=800&q=80',
    icon: 'Truck'
  }
];

export const BRANDS_BY_MACHINE = {
  motorcycles: [
    { id: 'yamaha', name: 'Yamaha', origin: 'Japan', popularModels: ['FZ-S V2/V3', 'R15 V3/V4', 'MT-15', 'Saluto'] },
    { id: 'honda', name: 'Honda', origin: 'Japan', popularModels: ['CB Shine', 'X-Blade', 'Hornet 160R', 'Livo'] },
    { id: 'bajaj', name: 'Bajaj', origin: 'India', popularModels: ['Pulsar 150', 'Pulsar NS200', 'Discover 125', 'Platina'] },
    { id: 'suzuki', name: 'Suzuki', origin: 'Japan', popularModels: ['Gixxer SF', 'Gixxer Monotone', 'Hayate', 'GSX-R150'] },
    { id: 'tvs', name: 'TVS', origin: 'India', popularModels: ['Apache RTR 160 4V', 'Apache RTR 160 2V', 'Metro Plus', 'Stryker'] },
    { id: 'hero', name: 'Hero', origin: 'India', popularModels: ['Splendor Plus', 'Thriller 160R', 'Glamour', 'Hunk'] }
  ],
  cars: [
    { id: 'toyota', name: 'Toyota', origin: 'Japan', popularModels: ['Axio', 'Corolla', 'Premio', 'Allion', 'Hiace'] },
    { id: 'honda', name: 'Honda', origin: 'Japan', popularModels: ['Civic', 'Vezel', 'Grace', 'CR-V', 'Fit'] },
    { id: 'nissan', name: 'Nissan', origin: 'Japan', popularModels: ['X-Trail', 'Bluebird Sylphy', 'Sunny', 'Juke'] },
    { id: 'suzuki', name: 'Suzuki', origin: 'Japan', popularModels: ['Swift', 'WagonR', 'Baleno'] },
    { id: 'mitsubishi', name: 'Mitsubishi', origin: 'Japan', popularModels: ['Lancer', 'Pajero Sport', 'Outlander', 'Attrage'] },
    { id: 'hyundai', name: 'Hyundai', origin: 'South Korea', popularModels: ['Tucson', 'Creta', 'Santa Fe', 'Elantra'] }
  ],
  tractors: [
    { id: 'sonalika', name: 'Sonalika', origin: 'India', popularModels: ['DI 35', 'DI 750', 'Tiger DI 50', 'Sikander'] },
    { id: 'mahindra', name: 'Mahindra', origin: 'India', popularModels: ['575 DI', '275 DI TU', 'Yuvo 575'] },
    { id: 'tafe', name: 'Tafe / Massey Ferguson', origin: 'India', popularModels: ['MF 241 DI', 'MF 1035', 'Tafe 45 DI'] },
    { id: 'swaraj', name: 'Swaraj', origin: 'India', popularModels: ['744 FE', '855 FE', '735 FE'] }
  ],
  power_tillers: [
    { id: 'dongfeng', name: 'Dongfeng', origin: 'China', popularModels: ['DF-12', 'DF-15', 'DF-18'] },
    { id: 'changfa', name: 'Changfa', origin: 'China', popularModels: ['CF-12', 'CF-15N', 'CF-18'] },
    { id: 'sifang', name: 'Sifang', origin: 'China', popularModels: ['GN-121', 'GN-151'] }
  ],
  industrial: [
    { id: 'cummins', name: 'Cummins', origin: 'USA', popularModels: ['6BT 5.9', '4BT', 'QSK19'] },
    { id: 'perkins', name: 'Perkins', origin: 'UK', popularModels: ['1104A', '404D-22', '1106A'] },
    { id: 'yanmar', name: 'Yanmar', origin: 'Japan', popularModels: ['3TNV88', '4TNV98', 'TF120'] }
  ],
  commercial: [
    { id: 'tata', name: 'Tata Motors', origin: 'India', popularModels: ['Tata Ace 207', 'Super Ace', 'LP 407', '1613 Truck'] },
    { id: 'ashok_leyland', name: 'Ashok Leyland', origin: 'India', popularModels: ['Dost+', 'Ecomet', 'Captain', '2518'] },
    { id: 'isuzu', name: 'Isuzu', origin: 'Japan', popularModels: ['D-Max', 'Forward FVR', 'Elf NMR'] }
  ]
};

export const SUBSYSTEMS = [
  { id: 'engine', name: 'Engine Parts', nameBn: 'ইঞ্জিন পার্টস', icon: 'Cpu', count: 4320 },
  { id: 'braking', name: 'Brake System', nameBn: 'ব্রেক সিস্টেম', icon: 'Disc', count: 2890 },
  { id: 'suspension', name: 'Suspension & Steering', nameBn: 'সাসপেনশন ও স্টিয়ারিং', icon: 'Compass', count: 2140 },
  { id: 'electrical', name: 'Electrical & Electronics', nameBn: 'ইলেকট্রিক্যাল ও ইলেকট্রনিক্স', icon: 'Zap', count: 3950 },
  { id: 'filters_lubricants', name: 'Filters & Lubricants', nameBn: 'ফিল্টার ও লুব্রিক্যান্টস', icon: 'Wind', count: 2650 },
  { id: 'cooling', name: 'Cooling System', nameBn: 'কুলিং সিস্টেম', icon: 'Thermometer', count: 1240 },
  { id: 'transmission', name: 'Transmission & Clutch', nameBn: 'ট্রান্সমিশন ও ক্লাচ', icon: 'Cog', count: 3410 },
  { id: 'body_chassis', name: 'Body & Exterior', nameBn: 'বডি ও এক্সটেরিয়র', icon: 'Shield', count: 5120 },
  { id: 'interior', name: 'Interior Accessories', nameBn: 'ইন্টেরিয়র অ্যাক্সেসরিজ', icon: 'Layers', count: 1480 },
  { id: 'tyres_wheels', name: 'Tyres & Wheels', nameBn: 'টায়ার ও হুইল', icon: 'CircleDot', count: 1920 },
  { id: 'fuel_air', name: 'Fuel & Air System', nameBn: 'ফুয়েল ও এয়ার সিস্টেম', icon: 'Wind', count: 0 },
  { id: 'exhaust', name: 'Exhaust System', nameBn: 'এক্সহস্ট সিস্টেম', icon: 'Wind', count: 0 },
  { id: 'sensors_ecu', name: 'Sensors & ECU', nameBn: 'সেন্সর ও ইসিইউ', icon: 'Cpu', count: 0 }
];

export const SHOPS = [
  {
    id: 'shop-1',
    name: 'Bhai Bhai Motors & Spare Hub',
    nameBn: 'ভাই ভাই মোটরস অ্যান্ড স্পেয়ার হাব',
    verified: true,
    rating: 4.8,
    reviewsCount: 342,
    location: 'Bangshal, Old Dhaka',
    city: 'Dhaka',
    address: '142/B Bangshal Road, Dhaka-1100',
    distance: '2.4 km away',
    phone: '+880 1712-445566',
    specialty: 'Motorcycles & Scooters Genuine Parts',
    image: 'https://images.unsplash.com/photo-1580273916550-e323be2ae537?auto=format&fit=crop&w=600&q=80',
    coverImage: 'https://images.unsplash.com/photo-1619642751034-765dfdf7c58e?auto=format&fit=crop&w=1200&q=80',
    establishedYear: 2008,
    badge: 'Premier Merchant',
    productsCount: 420,
    openingHours: '9:00 AM - 9:00 PM (Sat-Thu)'
  },
  {
    id: 'shop-2',
    name: 'Dhaka Auto Syndicate (Dholairkhal)',
    nameBn: 'ঢাকা অটো সিন্ডিকেট (ধোলাইখাল)',
    verified: true,
    rating: 4.9,
    reviewsCount: 680,
    location: 'Dholairkhal, Old Dhaka',
    city: 'Dhaka',
    address: '58/1 Dholairkhal Main Road, Dhaka-1100',
    distance: '3.8 km away',
    phone: '+880 1819-998877',
    specialty: 'Engine Rebuild, Gearboxes, Rare & Used Parts',
    image: 'https://images.unsplash.com/photo-1619642751034-765dfdf7c58e?auto=format&fit=crop&w=600&q=80',
    coverImage: 'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=1200&q=80',
    establishedYear: 1996,
    badge: 'Legendary Shop',
    productsCount: 1250,
    openingHours: '8:30 AM - 9:30 PM (Daily)'
  },
  {
    id: 'shop-3',
    name: 'Sonar Bangla Agro Parts & Tillers',
    nameBn: 'সোনার বাংলা এগ্রো পার্টস',
    verified: true,
    rating: 4.7,
    reviewsCount: 189,
    location: 'Velanagar, Narsingdi',
    city: 'Narsingdi',
    address: 'Plot 12, Velanagar Bus Stand, Narsingdi Highway',
    distance: '48 km away',
    phone: '+880 1911-332211',
    specialty: 'Tractor Hydraulic Pumps, Tillers & Diesel Engines',
    image: 'https://images.unsplash.com/photo-1592878904946-b3cd8ae243d0?auto=format&fit=crop&w=600&q=80',
    coverImage: 'https://images.unsplash.com/photo-1589923188900-85dae523342b?auto=format&fit=crop&w=1200&q=80',
    establishedYear: 2014,
    badge: 'Agri Specialist',
    productsCount: 310,
    openingHours: '8:00 AM - 8:00 PM (Sat-Thu)'
  },
  {
    id: 'shop-4',
    name: 'Chattogram Port Auto Spares',
    nameBn: 'চট্টগ্রাম পোর্ট অটো স্পেয়ার্স',
    verified: true,
    rating: 4.6,
    reviewsCount: 215,
    location: 'Kadamtali, Chattogram',
    city: 'Chattogram',
    address: '88 Sheikh Mujib Road, Kadamtali, Chattogram',
    distance: '240 km away',
    phone: '+880 1814-554433',
    specialty: 'Commercial Trucks, Pickups & Japanese Reconditioned Imports',
    image: 'https://images.unsplash.com/photo-1549317661-bd32c8ce0db2?auto=format&fit=crop&w=600&q=80',
    coverImage: 'https://images.unsplash.com/photo-1601584115197-04ecc0da31d7?auto=format&fit=crop&w=1200&q=80',
    establishedYear: 2011,
    badge: 'Import Specialist',
    productsCount: 580,
    openingHours: '9:30 AM - 8:30 PM (Sat-Thu)'
  },
  {
    id: 'shop-5',
    name: 'Gazipur Highway Diesel & Parts Center',
    nameBn: 'গাজীপুর হাইওয়ে ডিজেল অ্যান্ড পার্টস',
    verified: true,
    rating: 4.7,
    reviewsCount: 145,
    location: 'Joydebpur Chowrasta, Gazipur',
    city: 'Gazipur',
    address: 'Near Chowrasta Flyover, Gazipur Sadar',
    distance: '28 km away',
    phone: '+880 1622-778899',
    specialty: 'Industrial Compressors, Heavy Transport, Filters & Clutches',
    image: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=600&q=80',
    coverImage: 'https://images.unsplash.com/photo-1619642751034-765dfdf7c58e?auto=format&fit=crop&w=1200&q=80',
    establishedYear: 2017,
    badge: 'Verified Merchant',
    productsCount: 290,
    openingHours: '8:30 AM - 9:00 PM (Everyday)'
  },
  {
    id: 'shop-6',
    name: 'Mirpur Master Mechanics & Spares',
    nameBn: 'মিরপুর মাস্টার মেকানিক্স অ্যান্ড স্পেয়ার্স',
    verified: true,
    rating: 4.8,
    reviewsCount: 312,
    location: 'Mirpur 10, Dhaka',
    city: 'Dhaka',
    address: 'Block-C, Road 4, Mirpur 10 Roundabout, Dhaka-1216',
    distance: '7.1 km away',
    phone: '+880 1733-112244',
    specialty: 'Toyota & Honda Car Braking, Suspension & Sensor Solutions',
    image: 'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=600&q=80',
    coverImage: 'https://images.unsplash.com/photo-1619642751034-765dfdf7c58e?auto=format&fit=crop&w=1200&q=80',
    establishedYear: 2015,
    badge: 'Car Master Hub',
    productsCount: 460,
    openingHours: '9:00 AM - 10:00 PM (Sat-Thu)'
  }
];

export const PRODUCTS = [
  {
    id: 'pb-001',
    name: 'Yamaha FZ-S V2/V3 Genuine Rear Disc Brake Pad Set',
    nameBn: 'ইয়ামাহা এফজেড-এস রিয়ার ব্রেক প্যাড সেট',
    machineType: 'motorcycles',
    brand: 'yamaha',
    model: 'FZ-S V2/V3',
    subsystem: 'braking',
    condition: 'new', // 'new' | 'used'
    partNumber: '2FB-W0046-00',
    price: 1350,
    originalPrice: 1550,
    inStock: true,
    stockCount: 34,
    rating: 4.9,
    reviewsCount: 128,
    seller: {
      id: 'shop-1',
      name: 'Bhai Bhai Motors & Spare Hub',
      location: 'Bangshal, Dhaka',
      verified: true
    },
    images: [
      'https://images.unsplash.com/photo-1600705722908-bab1e61c0b4d?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1619642751034-765dfdf7c58e?auto=format&fit=crop&w=800&q=80'
    ],
    description: 'Original Yamaha factory genuine rear disc brake pad set engineered with semi-metallic heat-resistant friction compound. Delivers superior stopping power, zero squealing noise, and extended rotor longevity even in high monsoon humidity in Bangladesh.',
    specifications: {
      'OEM Part Number': '2FB-W0046-00',
      'Material': 'High-Carbon Semi-Metallic Compound',
      'Compatible Models': 'Yamaha FZ V2, FZ-S V3, Fazer FI, MT-15 (Rear)',
      'Operating Temp Range': '-10°C to 450°C',
      'Country of Origin': 'India (Yamaha Genuine Parts)',
      'Warranty': '6 Months Replacement Warranty'
    },
    isFeatured: true,
    isPopular: true
  },
  {
    id: 'pb-002',
    name: 'Bajaj Pulsar 150 / 180 Heavy-Duty Clutch Plate Kit (5 Pcs)',
    nameBn: 'বাজাজ পালসার ক্লাচ প্লেট কিট',
    machineType: 'motorcycles',
    brand: 'bajaj',
    model: 'Pulsar 150',
    subsystem: 'transmission',
    condition: 'new',
    partNumber: 'DH-101-081',
    price: 1850,
    originalPrice: 2100,
    inStock: true,
    stockCount: 22,
    rating: 4.8,
    reviewsCount: 94,
    seller: {
      id: 'shop-1',
      name: 'Bhai Bhai Motors & Spare Hub',
      location: 'Bangshal, Dhaka',
      verified: true
    },
    images: [
      'https://images.unsplash.com/photo-1580273916550-e323be2ae537?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1558981403-c5f9899a28bc?auto=format&fit=crop&w=800&q=80'
    ],
    description: 'Authentic Bajaj Endurance high-friction clutch friction plates with steel drive plates. Eliminates clutch slippage, enhances throttle pickup, and maintains smooth gear engagement even in severe Dhaka traffic jams.',
    specifications: {
      'OEM Part Number': 'DH-101-081',
      'Pack Contents': '5 Friction Plates + 4 Steel Drive Plates',
      'Compatible Models': 'Bajaj Pulsar 150 UG4/Twin Disc, Pulsar 180',
      'Clutch Type': 'Wet Multi-Plate',
      'Origin': 'Bajaj Auto Ltd., Pune, India',
      'Warranty': '3 Months Limited Warranty'
    },
    isFeatured: true,
    isPopular: true
  },
  {
    id: 'pb-003',
    name: 'Honda CB Hornet / Shine Dual Tone Loud Waterproof Electric Horn',
    nameBn: 'হন্ডা সিবি হর্ন ডুয়াল টোন ওয়াটারপ্রুফ',
    machineType: 'motorcycles',
    brand: 'honda',
    model: 'CB Shine',
    subsystem: 'electrical',
    condition: 'new',
    partNumber: '38110-KVE-901',
    price: 780,
    originalPrice: 950,
    inStock: true,
    stockCount: 65,
    rating: 4.7,
    reviewsCount: 204,
    seller: {
      id: 'shop-2',
      name: 'Dhaka Auto Syndicate (Dholairkhal)',
      location: 'Dholairkhal, Dhaka',
      verified: true
    },
    images: [
      'https://images.unsplash.com/photo-1549317661-bd32c8ce0db2?auto=format&fit=crop&w=800&q=80'
    ],
    description: 'High decibel (115dB) copper-coiled waterproof horn designed for maximum acoustic penetration on congested roads and highways. Direct plug-and-play fitment with zero battery drain.',
    specifications: {
      'Voltage': '12V DC',
      'Sound Level': '115 dB at 2 meters',
      'Current Draw': '1.5 Amp max',
      'Connector': 'Standard 2-Pin Spade Terminal',
      'IP Rating': 'IP67 Waterproof & Dustproof'
    },
    isFeatured: false,
    isPopular: true
  },
  {
    id: 'pb-004',
    name: 'Suzuki Gixxer 155 / SF High Airflow Washable Air Filter Element',
    nameBn: 'সুজুকি জিক্সার এয়ার ফিল্টার এলিমেন্ট',
    machineType: 'motorcycles',
    brand: 'suzuki',
    model: 'Gixxer SF',
    subsystem: 'fuel_air',
    condition: 'new',
    partNumber: '13780-34J00',
    price: 650,
    originalPrice: 750,
    inStock: true,
    stockCount: 40,
    rating: 4.9,
    reviewsCount: 88,
    seller: {
      id: 'shop-1',
      name: 'Bhai Bhai Motors & Spare Hub',
      location: 'Bangshal, Dhaka',
      verified: true
    },
    images: [
      'https://images.unsplash.com/photo-1619642751034-765dfdf7c58e?auto=format&fit=crop&w=800&q=80'
    ],
    description: 'Multi-layer micro-fiber pleated air filter ensuring 99.4% particulate filtration down to 5 microns while maximizing air velocity into the throttle body.',
    specifications: {
      'Filter Material': 'Oiled Pleated Synthetic Micro-fiber',
      'Frame': 'High impact ABS sealing gasket',
      'Compatibility': 'Suzuki Gixxer 155 Carb & FI, Gixxer SF 2015-2024'
    },
    isFeatured: false,
    isPopular: true
  },
  {
    id: 'pb-005',
    name: 'Sonalika DI 35/750 High-Pressure Tractor Hydraulic Lift Pump',
    nameBn: 'সোনালিকা ট্রাক্টর হাইড্রোলিক লিফট পাম্প',
    machineType: 'tractors',
    brand: 'sonalika',
    model: 'DI 35',
    subsystem: 'engine',
    condition: 'new',
    partNumber: 'SON-HYD-5502',
    price: 18500,
    originalPrice: 20500,
    inStock: true,
    stockCount: 8,
    rating: 4.9,
    reviewsCount: 41,
    seller: {
      id: 'shop-3',
      name: 'Sonar Bangla Agro Parts & Tillers',
      location: 'Narsingdi',
      verified: true
    },
    images: [
      'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=800&q=80'
    ],
    description: 'Heavy cast-iron hydraulic gear pump for Sonalika and Solis tractors. Rated for 210 bar continuous working pressure for effortless plough, rotavator, and trolley lifting.',
    specifications: {
      'Displacement': '22 cc/rev',
      'Max Pressure': '250 Bar (3625 PSI)',
      'Shaft Type': '11 Spline DIN Standard',
      'Weight': '9.4 kg solid ductile iron'
    },
    isFeatured: true,
    isPopular: true
  },
  {
    id: 'pb-006',
    name: 'Motorcycle Heavy Duty Brass Rolled Chain & Sprocket Kit (428H-128L)',
    nameBn: 'মোটরসাইকেল গোল্ডেন চেইন ও স্প্রকেট কিট',
    machineType: 'motorcycles',
    brand: 'yamaha',
    model: 'FZ-S V2/V3',
    subsystem: 'transmission',
    condition: 'new',
    partNumber: 'KIT-CSP-428H',
    price: 2650,
    originalPrice: 3100,
    inStock: true,
    stockCount: 19,
    rating: 4.8,
    reviewsCount: 110,
    seller: {
      id: 'shop-2',
      name: 'Dhaka Auto Syndicate (Dholairkhal)',
      location: 'Dholairkhal, Dhaka',
      verified: true
    },
    images: [
      'https://images.unsplash.com/photo-1600705722908-bab1e61c0b4d?auto=format&fit=crop&w=800&q=80'
    ],
    description: 'Induction heat-treated rear 41T sprocket, 14T front countershaft sprocket, and heavy gauge solid-bushing golden drive chain. Rated for 35,000+ km longevity.',
    specifications: {
      'Chain Pitch': '428 Heavy Duty (Thickness 2.0mm)',
      'Links': '128 Links with master clip link',
      'Rear Sprocket': '41 Teeth C49 High Carbon Steel',
      'Front Sprocket': '14 Teeth SCM420 Chromoly Alloy'
    },
    isFeatured: true,
    isPopular: true
  },
  {
    id: 'pb-007',
    name: 'Toyota Axio / Allion 1NZ-FE Reconditioned Complete Engine Head (Dholairkhal Grade A)',
    nameBn: 'টয়োটা এক্সিও রিকন্ডিশন্ড ইঞ্জিন হেড',
    machineType: 'cars',
    brand: 'toyota',
    model: 'Axio',
    subsystem: 'engine',
    condition: 'used',
    partNumber: '11101-21030',
    price: 32000,
    originalPrice: 38000,
    inStock: true,
    stockCount: 3,
    rating: 4.9,
    reviewsCount: 56,
    seller: {
      id: 'shop-2',
      name: 'Dhaka Auto Syndicate (Dholairkhal)',
      location: 'Dholairkhal, Dhaka',
      verified: true
    },
    images: [
      'https://images.unsplash.com/photo-1619642751034-765dfdf7c58e?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1580273916550-e323be2ae537?auto=format&fit=crop&w=800&q=80'
    ],
    description: 'Grade-A tested cylinder head extracted from low-mileage Japanese scrap imports. Fully pressure-tested for zero warp, cleaned valves, original camshafts and tight valve seals.',
    specifications: {
      'Engine Code': '1NZ-FE 1.5L VVT-i DOHC 16-Valve',
      'Condition Grade': 'Grade A Reconditioned (Tested)',
      'Fitment': 'Toyota Axio NZE141/161, Allion NZT240/260, Probox NCP51',
      'Compression Test': '185 PSI across all cylinders',
      'Warranty': '1 Month Inspection Testing Warranty'
    },
    isFeatured: true,
    isPopular: false
  },
  {
    id: 'pb-008',
    name: 'Dongfeng DF-12 / DF-15 Power Tiller Fuel Injection Pump Assembly',
    nameBn: 'ডংফেং পাওয়ার টিলার ফুয়েল ইনজেকশন পাম্প',
    machineType: 'power_tillers',
    brand: 'dongfeng',
    model: 'DF-12',
    subsystem: 'fuel_air',
    condition: 'new',
    partNumber: 'DF-INJ-195N',
    price: 3400,
    originalPrice: 3900,
    inStock: true,
    stockCount: 15,
    rating: 4.7,
    reviewsCount: 37,
    seller: {
      id: 'shop-3',
      name: 'Sonar Bangla Agro Parts & Tillers',
      location: 'Narsingdi',
      verified: true
    },
    images: [
      'https://images.unsplash.com/photo-1589923188900-85dae523342b?auto=format&fit=crop&w=800&q=80'
    ],
    description: 'Precision plunger diesel fuel injection pump designed for single cylinder S195/S1100 agricultural engines. Guarantees clean atomization, reduced smoke, and consistent horsepower.',
    specifications: {
      'Engine Fitment': 'Changfa / Dongfeng S195, S1100, S1115 Diesel',
      'Plunger Diameter': '9.5 mm hardened alloy',
      'Body Material': 'Forged aluminum alloy'
    },
    isFeatured: false,
    isPopular: true
  },
  {
    id: 'pb-009',
    name: 'Toyota Premio / Allion NZT260 LED Projector Headlight Unit (Right Side)',
    nameBn: 'টয়োটা প্রিমিও প্রজেক্টর হেডলাইট ইউনিট',
    machineType: 'cars',
    brand: 'toyota',
    model: 'Premio',
    subsystem: 'electrical',
    condition: 'used',
    partNumber: 'KOITO 20-438',
    price: 24500,
    originalPrice: 28000,
    inStock: true,
    stockCount: 2,
    rating: 4.8,
    reviewsCount: 29,
    seller: {
      id: 'shop-6',
      name: 'Mirpur Master Mechanics & Spares',
      location: 'Mirpur 10, Dhaka',
      verified: true
    },
    images: [
      'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=800&q=80'
    ],
    description: 'Original Koito Japan LED headlamp unit with integrated day-running lights. Crystal-clear polycarbonate lens with zero cracks or yellowing, all mounting brackets 100% intact.',
    specifications: {
      'Manufacturer': 'Koito Japan OEM',
      'Condition': '9/10 Mint Japanese Imported Condition',
      'Side': 'Driver / Right Hand Side (RHS)',
      'Bulb Tech': 'Factory Bi-LED Projector with auto-leveling motor'
    },
    isFeatured: false,
    isPopular: false
  },
  {
    id: 'pb-010',
    name: 'Tata Ace 207 / Mega Pickup Oversize Piston & Ring Assembly Kit',
    nameBn: 'টাটা এইস পিস্টন ও রিং কিট',
    machineType: 'commercial',
    brand: 'tata',
    model: 'Tata Ace 207',
    subsystem: 'engine',
    condition: 'new',
    partNumber: 'TATA-PST-702D',
    price: 6800,
    originalPrice: 7500,
    inStock: true,
    stockCount: 12,
    rating: 4.6,
    reviewsCount: 48,
    seller: {
      id: 'shop-4',
      name: 'Chattogram Port Auto Spares',
      location: 'Kadamtali, Chattogram',
      verified: true
    },
    images: [
      'https://images.unsplash.com/photo-1601584115197-04ecc0da31d7?auto=format&fit=crop&w=800&q=80'
    ],
    description: 'Complete 2-cylinder piston set with Goetze graphite-coated compression rings, oil scrapers, gudgeon pins and circlips. Engineered for maximum torque under heavy cargo loads.',
    specifications: {
      'Bore Size': 'Standard (78.0 mm) & 0.5mm oversize available',
      'Piston Material': 'Al-Si Hypereutectic casting',
      'Application': 'Tata Ace 700cc DICOR & Carburetor Pickups'
    },
    isFeatured: false,
    isPopular: true
  },
  {
    id: 'pb-011',
    name: 'Yamaha R15 V3 / MT-15 Reconditioned Original Fuel Tank Shell (Racing Blue)',
    nameBn: 'ইয়ামাহা আর১৫ ভি৩ ফুয়েল ট্যাংক শেল',
    machineType: 'motorcycles',
    brand: 'yamaha',
    model: 'R15 V3/V4',
    subsystem: 'body_chassis',
    condition: 'used',
    partNumber: 'BK6-F4110-00',
    price: 7500,
    originalPrice: 9000,
    inStock: true,
    stockCount: 4,
    rating: 4.7,
    reviewsCount: 33,
    seller: {
      id: 'shop-2',
      name: 'Dhaka Auto Syndicate (Dholairkhal)',
      location: 'Dholairkhal, Dhaka',
      verified: true
    },
    images: [
      'https://images.unsplash.com/photo-1558981403-c5f9899a28bc?auto=format&fit=crop&w=800&q=80'
    ],
    description: 'Genuine Yamaha factory painted outer tank cover in immaculate Racing Blue condition. Zero dent, minor clear-coat buffing required. Direct bolt-on replacement.',
    specifications: {
      'Color': 'Yamaha Racing Blue with factory decals',
      'Material': 'High-density Virgin ABS plastic',
      'Fitment': 'Yamaha R15 Version 3 (Indonesian & Indian version)'
    },
    isFeatured: false,
    isPopular: false
  },
  {
    id: 'pb-012',
    name: 'Cummins 6BT 5.9L Turbocharger Holset HX35W Assembly',
    nameBn: 'কামিন্স ৬বিটি টার্বোচার্জার',
    machineType: 'industrial',
    brand: 'cummins',
    model: '6BT 5.9',
    subsystem: 'engine',
    condition: 'new',
    partNumber: 'HOLSET-3539697',
    price: 44000,
    originalPrice: 49500,
    inStock: true,
    stockCount: 5,
    rating: 5.0,
    reviewsCount: 18,
    seller: {
      id: 'shop-5',
      name: 'Gazipur Highway Diesel & Parts Center',
      location: 'Joydebpur Chowrasta, Gazipur',
      verified: true
    },
    images: [
      'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=800&q=80'
    ],
    description: 'Original equipment Holset wastegate turbocharger for Cummins industrial generator sets and heavy transport. Precision dynamically balanced turbine for instant boost response.',
    specifications: {
      'Flange Type': 'Standard T3 Exhaust Flange',
      'Turbine Housing': '12 cm² dual twin scroll cast iron',
      'Lubrication': 'Oil cooled bronze sleeve bearing'
    },
    isFeatured: true,
    isPopular: false
  }
];

export const RARE_PARTS_REQUESTS = [
  {
    id: 'REQ-8801',
    customerName: 'Ashikur Rahman',
    customerCity: 'Bogura',
    customerPhone: '+880 1711-889900',
    machineType: 'Tractors',
    brand: 'Belarus',
    model: 'MTZ-50 (1988 Model)',
    partName: 'Power Steering Orbital Control Valve (Hydrostatic unit)',
    partNumber: '100-1416020-A',
    description: 'Looking for genuine Russian or OEM replacement hydrostatic steering control unit for 1988 Belarus MTZ-50. Cannot find in Bogura local markets.',
    referenceImage: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=600&q=80',
    date: '2026-11-27',
    status: 'offers_received', // 'pending' | 'offers_received' | 'fulfilled'
    offers: [
      {
        id: 'OFF-101',
        sellerId: 'shop-2',
        sellerName: 'Dhaka Auto Syndicate (Dholairkhal)',
        price: 16500,
        availability: 'In Stock (Reconditioned)',
        deliveryDays: '2 Business Days via Sundarban Courier',
        condition: 'Reconditioned Russian original unit tested at 120 bar',
        date: '2026-11-28'
      },
      {
        id: 'OFF-102',
        sellerId: 'shop-3',
        sellerName: 'Sonar Bangla Agro Parts & Tillers',
        price: 18200,
        availability: 'Brand New Aftermarket (India imported)',
        deliveryDays: '3 Business Days via SA Paribahan',
        condition: 'Brand new with 6-month warranty card',
        date: '2026-11-28'
      }
    ]
  },
  {
    id: 'REQ-8802',
    customerName: 'Tanvir Hossain',
    customerCity: 'Dhaka',
    customerPhone: '+880 1912-334455',
    machineType: 'Motorcycles',
    brand: 'Honda',
    model: 'CBR 250R ABS (2014)',
    partName: 'ABS Modulator Hydraulic ECU Control Unit',
    partNumber: '57110-KYJ-901',
    description: 'Blinking ABS error code 52. Need tested working ABS pump modulator for 2014 CBR 250R single cylinder.',
    referenceImage: 'https://images.unsplash.com/photo-1558981403-c5f9899a28bc?auto=format&fit=crop&w=600&q=80',
    date: '2026-11-28',
    status: 'offers_received',
    offers: [
      {
        id: 'OFF-201',
        sellerId: 'shop-2',
        sellerName: 'Dhaka Auto Syndicate (Dholairkhal)',
        price: 14000,
        availability: 'Available in Dholairkhal warehouse',
        deliveryDays: 'Same-day pickup / 24 hr Dhaka delivery',
        condition: 'Tested clean pull from accident-free scrap bike',
        date: '2026-11-29'
      }
    ]
  },
  {
    id: 'REQ-8803',
    customerName: 'Mohammad Faruq',
    customerCity: 'Chattogram',
    customerPhone: '+880 1819-223344',
    machineType: 'Cars',
    brand: 'Toyota',
    model: 'Crown Royal Saloon JZS171 (2001)',
    partName: '1JZ-GE Electronic Throttle Body Assembly with TPS sensor',
    partNumber: '22030-46130',
    description: 'Idle fluctuation issue, looking for clean throttle body with functional stepper motor for 1JZ engine.',
    referenceImage: 'https://images.unsplash.com/photo-1619642751034-765dfdf7c58e?auto=format&fit=crop&w=600&q=80',
    date: '2026-11-29',
    status: 'pending',
    offers: []
  }
];

export const TESTIMONIALS = [
  {
    id: 't-1',
    name: 'Kamrul Hasan',
    role: 'Motorcycle Workshop Owner',
    location: 'Mirpur, Dhaka',
    image: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80',
    content: 'PartsBondhu saved my garage! I was searching for an original Yamaha MT-15 rear caliper for 3 weeks across local shops. Found a verified merchant in Bangshal through this site and received it within 24 hours. Incredible platform for mechanics.',
    rating: 5
  },
  {
    id: 't-2',
    name: 'Al-Amin Sikder',
    role: 'Commercial Fleet Manager',
    location: 'Gazipur Industrial Zone',
    image: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=200&q=80',
    content: 'Managing 18 Tata Ace delivery vans across Dhaka highways requires instant parts replacement. PartsBondhu lets us compare pricing between Dholairkhal and Chattogram vendors instantly with verified quality ratings.',
    rating: 5
  },
  {
    id: 't-3',
    name: 'Matiur Rahman',
    role: 'Agro Machinery Operator',
    location: 'Sherpur, Bogura',
    image: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=200&q=80',
    content: 'The "Rare Parts Request" feature helped us revive an old Dongfeng tiller in harvest season. A Dholairkhal shop made an offer with full photos and shipped it directly via SA Paribahan. Very trustworthy service.',
    rating: 5
  }
];

export const PLATFORM_STATS = {
  registeredCustomers: '48,500+',
  trustedSellers: '1,280+',
  sparePartsListed: '85,000+',
  successfulOrders: '142,000+',
  districtsCovered: '64 Districts'
};
