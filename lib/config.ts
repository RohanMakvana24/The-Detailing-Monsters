export const BRAND = {
  name: 'THE DETAILING MONSTERS',
  shortMark: 'MONSTERS',
  tagline: 'Premium Automotive Detailing Studio',
  location: 'Rajkot, Gujarat, India',
  city: 'Rajkot, Gujarat',
  colors: {
    deepBlack: '#080808',
    charcoal: '#171717',
    graphite: '#303030',
    metallicSilver: '#A1A1AA',
    offWhite: '#F5F5F5',
  },
  navItems: [
    { label: 'Home', href: '#hero-stage-1', stageProgress: 0 },
    { label: 'About', href: '#hero-stage-2', stageProgress: 0.36 },
    { label: 'Services', href: '#hero-stage-4', stageProgress: 0.96 },
    { label: 'Gallery', href: '#hero-stage-3', stageProgress: 0.65 },
    { label: 'Contact', href: '#book', stageProgress: null },
  ],
  ctaPrimary: 'BOOK DETAILING',
} as const;

export const MODEL_CONFIG = {
  glbPath: '/models/audi-r8.glb',
  textures: {
    aluminum2: '/models/r8.textures/Aluminum_2.jpg',
    grille: '/models/r8.textures/grille.jpg',
    trim: '/models/r8.textures/trim.jpg',
  },
  // Verified GLB dimensions in meters: 1.966m (X) x 1.200m (Y) x 4.424m (Z)
  dimensions: {
    width: 1.966,
    height: 1.2,
    length: 4.424,
  },
  // Verified individual mesh identifiers for precision brake hardware separation
  specificMeshes: {
    brakeDiscs: ['Mesh1', 'Mesh9', 'Mesh153', 'Mesh161'],
    brakeCalipers: ['Mesh2', 'Mesh10', 'Mesh154', 'Mesh162'],
  },
  // Verified material slots from the supplied Audi R8 asset
  materials: {
    bodyPaint: ['body_color'],
    carbonFiber: ['trim'],
    glossBlackTrim: ['black_gloss'],
    matteBlackTrim: ['black_matt'],
    wheels: ['rims_1'],
    tires: ['tyre'],
    chrome: ['chrome'],
    aluminum: ['Aluminium_1', 'Aluminum_2'],
    mechanicalMetal: ['metal_1', 'metal_2'],
    grille: ['grille'],
    windowGlass: ['glass_window'],
    lampGlass: ['glass_lamp'],
    projectorGlass: ['glass_projector'],
    headlightLed: ['light'],
    taillightRed: ['tail_light_red_1', 'tail_light_red_2', 'tail_light_red_3'],
    redBadge: ['logo_red'],
    interiorDark: ['interior_1', 'interior_roof'],
    interiorLight: ['interior_2'],
    accentWhite: ['FrontColor'],
  },
} as const;

export interface CameraKeyframe {
  progress: number;
  position: [number, number, number];
  target: [number, number, number];
  up: [number, number, number];
  fov: number;
}

/**
 * Scroll-driven continuous telephoto camera choreography around the grounded Audi R8.
 * Car orientation in normalized GLB:
 *   +Z = Front headlights / grille
 *   -Z = Rear diffuser / taillights
 *   +X = Driver-side profile (nose faces left on screen)
 *   Y = 0 = Ground plane (tires flush on studio floor)
 *
 * Calibrated for spacious luxury editorial framing with generous horizontal breathing room.
 */
export const CAMERA_KEYFRAMES: CameraKeyframe[] = [
  // STAGE 01 (0% - 25%): Spacious low telephoto side profile — The First Impression
  {
    progress: 0.0,
    position: [8.15, 1.06, 0.1],
    target: [0.0, 0.56, 0.0],
    up: [0, 1, 0],
    fov: 28.5,
  },
  {
    progress: 0.18,
    position: [7.45, 1.14, 2.05],
    target: [-0.08, 0.56, 0.08],
    up: [0, 1, 0],
    fov: 29,
  },
  // STAGE 02 (25% - 50%): Dramatic front three-quarter — Ceramic Coating (framed center-right for clean left typography)
  {
    progress: 0.36,
    position: [5.15, 1.32, 6.15],
    target: [-0.95, 0.52, 0.35],
    up: [0, 1, 0],
    fov: 29.5,
  },
  {
    progress: 0.49,
    position: [5.55, 2.45, 3.25],
    target: [-0.28, 0.5, 0.1],
    up: [0, 1, 0],
    fov: 30,
  },
  // STAGE 03 (50% - 75%): Elevated cinematic three-quarter orbit — Paint Protection Film
  {
    progress: 0.65,
    position: [4.05, 5.15, -2.85],
    target: [0.0, 0.44, 0.0],
    up: [0, 1, 0],
    fov: 31,
  },
  {
    progress: 0.79,
    position: [1.85, 10.2, -1.75],
    target: [0.0, 0.28, 0.0],
    up: [0, 0.72, 0.69],
    fov: 31,
  },
  // STAGE 04 (75% - 100%): Symmetrical top-down overhead — Complete Detailing Experience
  {
    progress: 0.91,
    position: [0.0, 14.0, -0.32],
    target: [0.0, 0.2, 0.0],
    up: [0, 0.1, 0.995],
    fov: 31,
  },
  {
    progress: 1.0,
    position: [0.0, 14.3, -0.24],
    target: [0.0, 0.2, 0.0],
    up: [0, 0.03, 0.999],
    fov: 31,
  },
];

export interface StageDefinition {
  id: string;
  index: string;
  label: string;
  range: [number, number];
  scrollTarget: number;
  headline: string;
  supporting: string;
  ctaLabel?: string;
}

export const HERO_STAGES: StageDefinition[] = [
  {
    id: 'first-impression',
    index: '01',
    label: 'The First Impression',
    range: [0.0, 0.25],
    scrollTarget: 0.0,
    headline: 'PERFECTION IN EVERY DETAIL.',
    supporting: 'Premium automotive detailing, protection and transformation.',
    ctaLabel: 'EXPLORE OUR SERVICES',
  },
  {
    id: 'ceramic-coating',
    index: '02',
    label: 'Ceramic Coating',
    range: [0.25, 0.5],
    scrollTarget: 0.36,
    headline: 'BEYOND THE SHINE.',
    supporting: 'Advanced ceramic coating for exceptional gloss and lasting protection.',
  },
  {
    id: 'paint-protection-film',
    index: '03',
    label: 'Paint Protection Film',
    range: [0.5, 0.75],
    scrollTarget: 0.65,
    headline: 'PROTECTION WITHOUT COMPROMISE.',
    supporting: "Premium paint protection film designed to preserve your vehicle's finish.",
  },
  {
    id: 'complete-experience',
    index: '04',
    label: 'Complete Experience',
    range: [0.75, 1.0],
    scrollTarget: 0.96,
    headline: 'BUILT FOR THE OBSESSED.',
    supporting: 'Comprehensive studio craftsmanship tailored to every surface of your vehicle.',
    ctaLabel: 'BOOK YOUR DETAILING EXPERIENCE',
  },
];

export interface DetailingService {
  id: string;
  side: 'left' | 'right';
  order: number;
  title: string;
  description: string;
  focusArea: string;
}

export const DETAILING_SERVICES: DetailingService[] = [
  {
    id: 'ceramic-coating',
    side: 'left',
    order: 0,
    title: 'Ceramic Coating',
    description: 'Hydrophobic nano-ceramic shield engineered for mirror depth and effortless maintenance.',
    focusArea: 'Paintwork & Clear Coat',
  },
  {
    id: 'paint-protection-film',
    side: 'left',
    order: 1,
    title: 'Paint Protection Film',
    description: 'Optically clear self-healing urethane barrier defending high-impact panels from road debris.',
    focusArea: 'Front Fascia & Body Panels',
  },
  {
    id: 'exterior-detailing',
    side: 'left',
    order: 2,
    title: 'Exterior Detailing',
    description: 'Precision decontamination, trim rejuvenation, and wheel barrel detailing to factory-grade poise.',
    focusArea: 'Bodywork, Trim & Alloys',
  },
  {
    id: 'interior-deep-cleaning',
    side: 'right',
    order: 0,
    title: 'Interior Deep Cleaning',
    description: 'pH-balanced leather conditioning, Alcantara care, and cabin sanitization with zero greasy residue.',
    focusArea: 'Cockpit, Leather & Trim',
  },
  {
    id: 'paint-correction',
    side: 'right',
    order: 1,
    title: 'Paint Correction',
    description: 'Multi-stage machine polishing to refine swirl marks, haze, and micro-marring for pure clarity.',
    focusArea: 'Clear Coat Refinement',
  },
  {
    id: 'premium-car-wash',
    side: 'right',
    order: 2,
    title: 'Premium Car Wash',
    description: 'Contact-safe pH-neutral snow foam wash, filtered deionized rinse, and touchless air drying.',
    focusArea: 'Full Studio Maintenance',
  },
];

export const QUALITY_SETTINGS = {
  desktopDpr: [1, 2] as [number, number],
  mobileDpr: [1, 1.5] as [number, number],
  softwareDpr: [1, 1] as [number, number],
  desktopScrollVh: 520,
  mobileScrollVh: 380,
  cameraDamping: 4.2,
  particleCountDesktop: 110,
  particleCountMobile: 52,
} as const;
