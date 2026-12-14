import {
  BoostPadDef,
  BumperDef,
  CoinDef,
  MovingObstacleDef,
  RampDef,
  SceneryPropDef,
  SplineSample,
  TrackConfig,
  TrackId,
} from '../types/game';

interface Waypoint {
  x: number;
  y: number;
  width?: number;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function catmullRom(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

function buildSplineSamples(
  waypoints: Waypoint[],
  baseHalfWidth: number,
  stepsPerSeg = 32
): {
  samples: SplineSample[];
  totalLength: number;
} {
  const pts: Array<{ x: number; y: number; halfWidth: number }> = [];
  const n = waypoints.length;

  for (let i = 0; i < n - 1; i++) {
    const w0 = waypoints[Math.max(0, i - 1)];
    const w1 = waypoints[i];
    const w2 = waypoints[i + 1];
    const w3 = waypoints[Math.min(n - 1, i + 2)];

    const hw1 = w1.width ?? baseHalfWidth;
    const hw2 = w2.width ?? baseHalfWidth;

    const count = i === n - 2 ? stepsPerSeg + 1 : stepsPerSeg;
    for (let step = 0; step < count; step++) {
      const t = step / stepsPerSeg;
      const x = catmullRom(w0.x, w1.x, w2.x, w3.x, t);
      const y = catmullRom(w0.y, w1.y, w2.y, w3.y, t);
      const halfWidth = hw1 + (hw2 - hw1) * t;
      pts.push({ x, y, halfWidth });
    }
  }

  const samples: SplineSample[] = [];
  let cumulativeS = 0;

  for (let i = 0; i < pts.length; i++) {
    const prev = pts[Math.max(0, i - 1)];
    const curr = pts[i];
    const next = pts[Math.min(pts.length - 1, i + 1)];

    if (i > 0) {
      cumulativeS += Math.hypot(curr.x - prev.x, curr.y - prev.y);
    }

    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    const tx = dx / len;
    const ty = dy / len;

    samples.push({
      x: curr.x,
      y: curr.y,
      tx,
      ty,
      nx: -ty,
      ny: tx,
      s: cumulativeS,
      halfWidth: curr.halfWidth,
    });
  }

  return { samples, totalLength: cumulativeS };
}

export function sampleTrackAtS(track: TrackConfig, s: number): SplineSample {
  const clamped = Math.max(0, Math.min(track.totalLength, s));
  const samples = track.samples;
  let lo = 0;
  let hi = samples.length - 1;

  while (lo < hi - 1) {
    const mid = (lo + hi) >> 1;
    if (samples[mid].s <= clamped) lo = mid;
    else hi = mid;
  }

  const a = samples[lo];
  const b = samples[hi];
  const span = b.s - a.s;
  if (span <= 0.0001) return a;

  const t = (clamped - a.s) / span;
  const tx = a.tx + (b.tx - a.tx) * t;
  const ty = a.ty + (b.ty - a.ty) * t;
  const tLen = Math.hypot(tx, ty) || 1;
  const utx = tx / tLen;
  const uty = ty / tLen;

  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    tx: utx,
    ty: uty,
    nx: -uty,
    ny: utx,
    s: clamped,
    halfWidth: a.halfWidth + (b.halfWidth - a.halfWidth) * t,
  };
}

interface TrackBlueprint {
  id: TrackId;
  name: string;
  subtitle: string;
  difficulty: TrackConfig['difficulty'];
  description: string;
  friction: number;
  grip: number;
  baseHalfWidth: number;
  theme: TrackConfig['theme'];
  waypoints: Waypoint[];
  boostFractions: Array<{ frac: number; offset: number; power?: number }>;
  rampFractions: Array<{ frac: number; offset: number; launchZVel?: number }>;
  bumperFractions: Array<{ frac: number; offset: number; radius?: number }>;
  obstacleFractions: Array<{
    frac: number;
    radius: number;
    amp: number;
    speed: number;
    phase: number;
    kind: MovingObstacleDef['kind'];
  }>;
  coinCount: number;
}

const TRACK_BLUEPRINTS: TrackBlueprint[] = [
  {
    id: 'candy-kingdom',
    name: 'Candy Kingdom',
    subtitle: 'Sugar Frosted Speedway',
    difficulty: 'Easy',
    description:
      'Race across frosted strawberry lanes lined with candy-cane curbs, lollipop bumpers, and playful gummy sweepers.',
    friction: 0.972,
    grip: 0.158,
    baseHalfWidth: 168,
    theme: {
      bgPrimary: '#1A0B24',
      bgSecondary: '#2C123B',
      surfaceColor: '#3B1E4E',
      surfaceStripe: '#4E2966',
      curbColorA: '#F472B6',
      curbColorB: '#FDE68A',
      borderGlow: '#F472B6',
      wallColor: '#F9A8D4',
      accentColor: '#F472B6',
      gridColor: 'rgba(244, 114, 182, 0.08)',
      weather: 'sprinkles',
      musicPreset: 0,
    },
    waypoints: [
      { x: 0, y: 0, width: 178 },
      { x: 560, y: 0, width: 175 },
      { x: 1140, y: -180, width: 170 },
      { x: 1690, y: -520, width: 166 },
      { x: 2290, y: -540, width: 166 },
      { x: 2820, y: -190, width: 170 },
      { x: 3320, y: 280, width: 168 },
      { x: 3940, y: 360, width: 168 },
      { x: 4540, y: 90, width: 172 },
      { x: 5180, y: -60, width: 176 },
      { x: 5720, y: -60, width: 182 },
    ],
    boostFractions: [
      { frac: 0.11, offset: -0.35 },
      { frac: 0.28, offset: 0.3 },
      { frac: 0.45, offset: 0 },
      { frac: 0.62, offset: -0.34 },
      { frac: 0.78, offset: 0.32 },
      { frac: 0.9, offset: 0, power: 14 },
    ],
    rampFractions: [
      { frac: 0.21, offset: 0 },
      { frac: 0.54, offset: 0.22 },
      { frac: 0.83, offset: -0.15 },
    ],
    bumperFractions: [
      { frac: 0.17, offset: 0.45 },
      { frac: 0.34, offset: -0.44 },
      { frac: 0.49, offset: 0.46 },
      { frac: 0.66, offset: 0.36 },
      { frac: 0.73, offset: -0.42 },
      { frac: 0.87, offset: 0.48 },
    ],
    obstacleFractions: [
      { frac: 0.38, radius: 24, amp: 0.6, speed: 2.0, phase: 0, kind: 'gummy' },
      { frac: 0.58, radius: 25, amp: 0.64, speed: 2.3, phase: 1.5, kind: 'gummy' },
      { frac: 0.76, radius: 24, amp: 0.64, speed: 2.5, phase: 3.1, kind: 'gummy' },
    ],
    coinCount: 30,
  },
  {
    id: 'fast-food-city',
    name: 'Fast Food City',
    subtitle: 'Midnight Diner Boulevard',
    difficulty: 'Easy',
    description:
      'Dash down neon-lit asphalt avenues past glowing drive-thru signs, ketchup-mustard curbs, and burger crate sweepers.',
    friction: 0.974,
    grip: 0.156,
    baseHalfWidth: 162,
    theme: {
      bgPrimary: '#0B1120',
      bgSecondary: '#161F36',
      surfaceColor: '#1E293B',
      surfaceStripe: '#293548',
      curbColorA: '#EF4444',
      curbColorB: '#FACC15',
      borderGlow: '#FACC15',
      wallColor: '#FBBF24',
      accentColor: '#FACC15',
      gridColor: 'rgba(250, 204, 21, 0.08)',
      weather: 'city-lights',
      musicPreset: 1,
    },
    waypoints: [
      { x: 0, y: 0, width: 172 },
      { x: 600, y: 0, width: 168 },
      { x: 1180, y: 280, width: 162 },
      { x: 1760, y: 420, width: 158 },
      { x: 2360, y: 180, width: 160 },
      { x: 2740, y: -300, width: 158 },
      { x: 3320, y: -480, width: 162 },
      { x: 3940, y: -220, width: 160 },
      { x: 4520, y: 180, width: 162 },
      { x: 5160, y: 180, width: 168 },
      { x: 5760, y: 40, width: 175 },
    ],
    boostFractions: [
      { frac: 0.1, offset: 0.3 },
      { frac: 0.25, offset: -0.3 },
      { frac: 0.42, offset: 0 },
      { frac: 0.57, offset: 0.34 },
      { frac: 0.74, offset: -0.3 },
      { frac: 0.89, offset: 0, power: 14.2 },
    ],
    rampFractions: [
      { frac: 0.19, offset: -0.15 },
      { frac: 0.5, offset: 0.2 },
      { frac: 0.81, offset: 0 },
    ],
    bumperFractions: [
      { frac: 0.15, offset: -0.45 },
      { frac: 0.31, offset: 0.45 },
      { frac: 0.47, offset: -0.45 },
      { frac: 0.64, offset: -0.42 },
      { frac: 0.71, offset: 0.44 },
      { frac: 0.86, offset: -0.45 },
    ],
    obstacleFractions: [
      { frac: 0.29, radius: 25, amp: 0.65, speed: 2.2, phase: 0.4, kind: 'crate' },
      { frac: 0.54, radius: 26, amp: 0.66, speed: 2.5, phase: 2.1, kind: 'crate' },
      { frac: 0.68, radius: 25, amp: 0.66, speed: 2.6, phase: 3.6, kind: 'crate' },
      { frac: 0.84, radius: 26, amp: 0.65, speed: 2.7, phase: 1.1, kind: 'crate' },
    ],
    coinCount: 32,
  },
  {
    id: 'dessert-desert',
    name: 'Dessert Desert',
    subtitle: 'Golden Cookie Dunes',
    difficulty: 'Medium',
    description:
      'Carve through warm wafer dunes lined with giant sundae mounds, donut boulders, and swirling sugar-sand winds.',
    friction: 0.97,
    grip: 0.145,
    baseHalfWidth: 156,
    theme: {
      bgPrimary: '#241409',
      bgSecondary: '#3B210E',
      surfaceColor: '#4A2C16',
      surfaceStripe: '#5E381D',
      curbColorA: '#F59E0B',
      curbColorB: '#FEF3C7',
      borderGlow: '#FBBF24',
      wallColor: '#FDE68A',
      accentColor: '#FBBF24',
      gridColor: 'rgba(251, 191, 36, 0.08)',
      weather: 'sand-dust',
      musicPreset: 2,
    },
    waypoints: [
      { x: 0, y: 0, width: 168 },
      { x: 540, y: 0, width: 162 },
      { x: 1080, y: -320, width: 154 },
      { x: 1680, y: -560, width: 152 },
      { x: 2280, y: -340, width: 154 },
      { x: 2740, y: 180, width: 152 },
      { x: 3260, y: 520, width: 154 },
      { x: 3920, y: 380, width: 156 },
      { x: 4480, y: -80, width: 156 },
      { x: 5120, y: -220, width: 162 },
      { x: 5760, y: -80, width: 170 },
    ],
    boostFractions: [
      { frac: 0.09, offset: -0.3 },
      { frac: 0.24, offset: 0.34 },
      { frac: 0.41, offset: -0.2 },
      { frac: 0.56, offset: 0.3 },
      { frac: 0.72, offset: -0.32 },
      { frac: 0.88, offset: 0.15, power: 14.5 },
    ],
    rampFractions: [
      { frac: 0.18, offset: 0.15, launchZVel: 7.6 },
      { frac: 0.48, offset: -0.15, launchZVel: 7.9 },
      { frac: 0.67, offset: 0.2, launchZVel: 7.8 },
      { frac: 0.91, offset: 0, launchZVel: 8.3 },
    ],
    bumperFractions: [
      { frac: 0.14, offset: 0.45 },
      { frac: 0.3, offset: -0.46 },
      { frac: 0.37, offset: 0.45 },
      { frac: 0.53, offset: -0.45 },
      { frac: 0.63, offset: 0.46 },
      { frac: 0.78, offset: -0.45 },
      { frac: 0.85, offset: 0.45 },
    ],
    obstacleFractions: [
      { frac: 0.22, radius: 26, amp: 0.66, speed: 2.4, phase: 0, kind: 'donut-boulder' },
      { frac: 0.35, radius: 27, amp: 0.68, speed: 2.7, phase: 1.8, kind: 'donut-boulder' },
      { frac: 0.59, radius: 26, amp: 0.68, speed: 2.9, phase: 3.1, kind: 'donut-boulder' },
      { frac: 0.75, radius: 27, amp: 0.7, speed: 3.1, phase: 0.9, kind: 'donut-boulder' },
      { frac: 0.84, radius: 26, amp: 0.68, speed: 3.2, phase: 2.4, kind: 'donut-boulder' },
    ],
    coinCount: 32,
  },
  {
    id: 'kitchen-speedway',
    name: 'Kitchen Speedway',
    subtitle: 'Stainless Countertop Circuit',
    difficulty: 'Medium',
    description:
      'Sizzle past glowing stove-burner boost pads, spinning kitchen whisks, frying-pan bumpers, and rising steam clouds.',
    friction: 0.976,
    grip: 0.155,
    baseHalfWidth: 152,
    theme: {
      bgPrimary: '#0F172A',
      bgSecondary: '#1E293B',
      surfaceColor: '#334155',
      surfaceStripe: '#475569',
      curbColorA: '#38BDF8',
      curbColorB: '#F8FAFC',
      borderGlow: '#38BDF8',
      wallColor: '#E2E8F0',
      accentColor: '#38BDF8',
      gridColor: 'rgba(226, 232, 240, 0.08)',
      weather: 'steam',
      musicPreset: 3,
    },
    waypoints: [
      { x: 0, y: 0, width: 165 },
      { x: 580, y: 0, width: 160 },
      { x: 1120, y: 260, width: 152 },
      { x: 1640, y: 520, width: 148 },
      { x: 2220, y: 260, width: 148 },
      { x: 2560, y: -260, width: 148 },
      { x: 3120, y: -520, width: 152 },
      { x: 3720, y: -280, width: 150 },
      { x: 4220, y: 180, width: 150 },
      { x: 4840, y: 320, width: 156 },
      { x: 5460, y: 80, width: 162 },
      { x: 5980, y: 80, width: 170 },
    ],
    boostFractions: [
      { frac: 0.08, offset: 0 },
      { frac: 0.22, offset: -0.34 },
      { frac: 0.39, offset: 0.32 },
      { frac: 0.54, offset: -0.28 },
      { frac: 0.7, offset: 0.3 },
      { frac: 0.85, offset: -0.2 },
      { frac: 0.93, offset: 0.15, power: 14.5 },
    ],
    rampFractions: [
      { frac: 0.16, offset: 0, launchZVel: 7.7 },
      { frac: 0.45, offset: -0.2, launchZVel: 8.0 },
      { frac: 0.65, offset: 0.15, launchZVel: 7.8 },
      { frac: 0.89, offset: 0, launchZVel: 8.2 },
    ],
    bumperFractions: [
      { frac: 0.13, offset: 0.46 },
      { frac: 0.28, offset: -0.45 },
      { frac: 0.35, offset: 0.45 },
      { frac: 0.5, offset: 0.46 },
      { frac: 0.61, offset: -0.45 },
      { frac: 0.76, offset: 0.46 },
      { frac: 0.82, offset: -0.45 },
    ],
    obstacleFractions: [
      { frac: 0.2, radius: 26, amp: 0.68, speed: 2.5, phase: 0, kind: 'whisk' },
      { frac: 0.33, radius: 27, amp: 0.68, speed: 2.8, phase: 1.5, kind: 'whisk' },
      { frac: 0.48, radius: 26, amp: 0.7, speed: 3.0, phase: 3.1, kind: 'whisk' },
      { frac: 0.6, radius: 28, amp: 0.68, speed: 3.1, phase: 0.8, kind: 'whisk' },
      { frac: 0.73, radius: 26, amp: 0.7, speed: 3.2, phase: 2.4, kind: 'whisk' },
      { frac: 0.87, radius: 27, amp: 0.68, speed: 3.3, phase: 4.1, kind: 'whisk' },
    ],
    coinCount: 34,
  },
  {
    id: 'ice-cream-island',
    name: 'Ice Cream Island',
    subtitle: 'Frozen Glacier Scoops',
    difficulty: 'Hard',
    description:
      'Low-friction mint-glacier ice turns every turn into a drift battle! Dodge sliding ice pillars in falling snow.',
    friction: 0.989,
    grip: 0.076,
    baseHalfWidth: 158,
    theme: {
      bgPrimary: '#06182C',
      bgSecondary: '#0C2D4D',
      surfaceColor: '#123A61',
      surfaceStripe: '#1B4D7E',
      curbColorA: '#67E8F9',
      curbColorB: '#FBCFE8',
      borderGlow: '#67E8F9',
      wallColor: '#BAE6FD',
      accentColor: '#67E8F9',
      gridColor: 'rgba(186, 230, 253, 0.09)',
      weather: 'snow',
      musicPreset: 4,
    },
    waypoints: [
      { x: 0, y: 0, width: 170 },
      { x: 580, y: 0, width: 164 },
      { x: 1140, y: 340, width: 160 },
      { x: 1740, y: 600, width: 156 },
      { x: 2360, y: 400, width: 154 },
      { x: 2860, y: -100, width: 154 },
      { x: 3400, y: -560, width: 154 },
      { x: 4060, y: -500, width: 156 },
      { x: 4640, y: -100, width: 156 },
      { x: 5220, y: 260, width: 158 },
      { x: 5840, y: 200, width: 162 },
      { x: 6400, y: 100, width: 172 },
    ],
    boostFractions: [
      { frac: 0.09, offset: -0.25, power: 13.2 },
      { frac: 0.21, offset: 0.3, power: 13.2 },
      { frac: 0.35, offset: 0, power: 13.5 },
      { frac: 0.49, offset: -0.3, power: 13.8 },
      { frac: 0.63, offset: 0.28, power: 14 },
      { frac: 0.77, offset: -0.25, power: 14 },
      { frac: 0.89, offset: 0.15, power: 14.5 },
    ],
    rampFractions: [
      { frac: 0.16, offset: 0.1, launchZVel: 8.1 },
      { frac: 0.42, offset: 0, launchZVel: 8.4 },
      { frac: 0.7, offset: -0.1, launchZVel: 8.4 },
      { frac: 0.92, offset: 0, launchZVel: 8.8 },
    ],
    bumperFractions: [
      { frac: 0.13, offset: 0.48 },
      { frac: 0.26, offset: -0.48 },
      { frac: 0.31, offset: 0.48 },
      { frac: 0.46, offset: 0.46 },
      { frac: 0.55, offset: -0.46 },
      { frac: 0.66, offset: -0.46 },
      { frac: 0.74, offset: 0.48 },
      { frac: 0.83, offset: -0.46 },
      { frac: 0.87, offset: 0.46 },
    ],
    obstacleFractions: [
      { frac: 0.2, radius: 26, amp: 0.68, speed: 2.4, phase: 0, kind: 'ice-pillar' },
      { frac: 0.33, radius: 27, amp: 0.7, speed: 2.7, phase: 1.5, kind: 'ice-pillar' },
      { frac: 0.48, radius: 28, amp: 0.7, speed: 3.0, phase: 3.1, kind: 'ice-pillar' },
      { frac: 0.6, radius: 26, amp: 0.72, speed: 3.1, phase: 0.9, kind: 'ice-pillar' },
      { frac: 0.73, radius: 28, amp: 0.7, speed: 3.3, phase: 2.2, kind: 'ice-pillar' },
      { frac: 0.85, radius: 28, amp: 0.72, speed: 3.5, phase: 4.0, kind: 'ice-pillar' },
    ],
    coinCount: 36,
  },
  {
    id: 'pizza-volcano',
    name: 'Pizza Volcano',
    subtitle: 'Molten Marinara Crater',
    difficulty: 'Hard',
    description:
      'Race across crispy charred crust above bubbling marinara lava, dodging giant meatball boulders and rising volcano embers.',
    friction: 0.974,
    grip: 0.148,
    baseHalfWidth: 148,
    theme: {
      bgPrimary: '#1D0906',
      bgSecondary: '#351009',
      surfaceColor: '#2B1713',
      surfaceStripe: '#3E2019',
      curbColorA: '#FF5E3A',
      curbColorB: '#FDE047',
      borderGlow: '#FF5E3A',
      wallColor: '#FB923C',
      accentColor: '#FF5E3A',
      gridColor: 'rgba(255, 94, 58, 0.09)',
      weather: 'embers',
      musicPreset: 5,
    },
    waypoints: [
      { x: 0, y: 0, width: 162 },
      { x: 520, y: 0, width: 158 },
      { x: 1040, y: -300, width: 148 },
      { x: 1580, y: -520, width: 144 },
      { x: 2120, y: -220, width: 144 },
      { x: 2480, y: 310, width: 144 },
      { x: 3060, y: 540, width: 148 },
      { x: 3640, y: 240, width: 145 },
      { x: 4140, y: -260, width: 146 },
      { x: 4740, y: -340, width: 152 },
      { x: 5340, y: -60, width: 158 },
      { x: 5860, y: -60, width: 168 },
    ],
    boostFractions: [
      { frac: 0.09, offset: 0.34 },
      { frac: 0.24, offset: -0.32 },
      { frac: 0.4, offset: 0.3 },
      { frac: 0.56, offset: -0.25 },
      { frac: 0.71, offset: 0.32 },
      { frac: 0.85, offset: -0.2 },
      { frac: 0.92, offset: 0.2, power: 14.5 },
    ],
    rampFractions: [
      { frac: 0.19, offset: 0, launchZVel: 7.8 },
      { frac: 0.47, offset: -0.2, launchZVel: 8.0 },
      { frac: 0.67, offset: 0.1, launchZVel: 7.8 },
      { frac: 0.88, offset: 0, launchZVel: 8.4 },
    ],
    bumperFractions: [
      { frac: 0.15, offset: -0.48 },
      { frac: 0.29, offset: 0.45 },
      { frac: 0.36, offset: -0.45 },
      { frac: 0.51, offset: 0.46 },
      { frac: 0.62, offset: -0.45 },
      { frac: 0.75, offset: 0.45 },
      { frac: 0.82, offset: -0.46 },
    ],
    obstacleFractions: [
      { frac: 0.22, radius: 26, amp: 0.68, speed: 2.6, phase: 0, kind: 'meatball' },
      { frac: 0.34, radius: 28, amp: 0.68, speed: 2.9, phase: 1.8, kind: 'meatball' },
      { frac: 0.44, radius: 26, amp: 0.7, speed: 3.0, phase: 3.1, kind: 'meatball' },
      { frac: 0.59, radius: 28, amp: 0.68, speed: 3.2, phase: 0.7, kind: 'meatball' },
      { frac: 0.74, radius: 26, amp: 0.72, speed: 3.3, phase: 2.4, kind: 'meatball' },
      { frac: 0.84, radius: 28, amp: 0.68, speed: 3.4, phase: 4.2, kind: 'meatball' },
    ],
    coinCount: 34,
  },
  {
    id: 'chocolate-mountain',
    name: 'Chocolate Mountain',
    subtitle: 'Fudge Peak Switchbacks',
    difficulty: 'Hard',
    description:
      'Descend rich dark-cocoa mountain switchbacks flanked by caramel rivers, wafer bumpers, and tumbling truffle boulders.',
    friction: 0.976,
    grip: 0.142,
    baseHalfWidth: 146,
    theme: {
      bgPrimary: '#160B08',
      bgSecondary: '#29150E',
      surfaceColor: '#361D14',
      surfaceStripe: '#4A281C',
      curbColorA: '#D97706',
      curbColorB: '#FDE68A',
      borderGlow: '#F59E0B',
      wallColor: '#FBBF24',
      accentColor: '#F59E0B',
      gridColor: 'rgba(245, 158, 11, 0.08)',
      weather: 'cocoa-mist',
      musicPreset: 6,
    },
    waypoints: [
      { x: 0, y: 0, width: 162 },
      { x: 560, y: 0, width: 156 },
      { x: 1080, y: 360, width: 146 },
      { x: 1620, y: 580, width: 144 },
      { x: 2180, y: 360, width: 142 },
      { x: 2560, y: -160, width: 142 },
      { x: 3040, y: -560, width: 144 },
      { x: 3680, y: -540, width: 144 },
      { x: 4240, y: -160, width: 146 },
      { x: 4840, y: 220, width: 148 },
      { x: 5460, y: 180, width: 154 },
      { x: 6040, y: 40, width: 165 },
    ],
    boostFractions: [
      { frac: 0.09, offset: -0.3 },
      { frac: 0.21, offset: 0.3 },
      { frac: 0.34, offset: 0 },
      { frac: 0.48, offset: -0.3 },
      { frac: 0.62, offset: 0.3 },
      { frac: 0.76, offset: -0.25 },
      { frac: 0.89, offset: 0.2, power: 14.8 },
    ],
    rampFractions: [
      { frac: 0.16, offset: 0, launchZVel: 8.0 },
      { frac: 0.41, offset: 0.15, launchZVel: 8.2 },
      { frac: 0.68, offset: -0.15, launchZVel: 8.2 },
      { frac: 0.91, offset: 0, launchZVel: 8.6 },
    ],
    bumperFractions: [
      { frac: 0.13, offset: 0.46 },
      { frac: 0.26, offset: -0.46 },
      { frac: 0.38, offset: 0.45 },
      { frac: 0.52, offset: -0.45 },
      { frac: 0.65, offset: 0.45 },
      { frac: 0.79, offset: -0.46 },
      { frac: 0.86, offset: 0.46 },
    ],
    obstacleFractions: [
      { frac: 0.19, radius: 26, amp: 0.68, speed: 2.6, phase: 0.2, kind: 'truffle' },
      { frac: 0.31, radius: 27, amp: 0.7, speed: 2.9, phase: 1.7, kind: 'truffle' },
      { frac: 0.45, radius: 26, amp: 0.7, speed: 3.1, phase: 3.0, kind: 'truffle' },
      { frac: 0.58, radius: 28, amp: 0.7, speed: 3.2, phase: 0.9, kind: 'truffle' },
      { frac: 0.72, radius: 27, amp: 0.72, speed: 3.4, phase: 2.5, kind: 'truffle' },
      { frac: 0.84, radius: 28, amp: 0.7, speed: 3.5, phase: 4.1, kind: 'truffle' },
    ],
    coinCount: 36,
  },
  {
    id: 'neon-food-city',
    name: 'Neon Food City',
    subtitle: 'Cybernetic Synth Highway',
    difficulty: 'Extreme',
    description:
      'Maximum velocity cyber-metropolis with chained overdrive strips, laser delivery drones, neon rain, and razor-sharp chicanes.',
    friction: 0.979,
    grip: 0.162,
    baseHalfWidth: 146,
    theme: {
      bgPrimary: '#06081A',
      bgSecondary: '#101438',
      surfaceColor: '#111838',
      surfaceStripe: '#1A2452',
      curbColorA: '#00F0FF',
      curbColorB: '#A855F7',
      borderGlow: '#00F0FF',
      wallColor: '#00F0FF',
      accentColor: '#A855F7',
      gridColor: 'rgba(0, 240, 255, 0.11)',
      weather: 'neon-rain',
      musicPreset: 7,
    },
    waypoints: [
      { x: 0, y: 0, width: 164 },
      { x: 640, y: 0, width: 155 },
      { x: 1240, y: -320, width: 148 },
      { x: 1860, y: -620, width: 145 },
      { x: 2520, y: -420, width: 144 },
      { x: 2840, y: 120, width: 142 },
      { x: 3340, y: 540, width: 144 },
      { x: 4000, y: 480, width: 145 },
      { x: 4480, y: 20, width: 144 },
      { x: 5080, y: -260, width: 150 },
      { x: 5720, y: -120, width: 156 },
      { x: 6320, y: -120, width: 166 },
    ],
    boostFractions: [
      { frac: 0.08, offset: 0, power: 14.5 },
      { frac: 0.18, offset: -0.35, power: 14 },
      { frac: 0.31, offset: 0.32, power: 14.5 },
      { frac: 0.43, offset: 0, power: 15 },
      { frac: 0.55, offset: -0.32, power: 14.5 },
      { frac: 0.68, offset: 0.34, power: 15 },
      { frac: 0.81, offset: 0, power: 15.2 },
      { frac: 0.91, offset: -0.25, power: 15.5 },
    ],
    rampFractions: [
      { frac: 0.14, offset: 0.2, launchZVel: 8.0 },
      { frac: 0.37, offset: 0, launchZVel: 8.4 },
      { frac: 0.62, offset: -0.15, launchZVel: 8.2 },
      { frac: 0.77, offset: 0.22, launchZVel: 8.5 },
      { frac: 0.93, offset: 0, launchZVel: 8.8 },
    ],
    bumperFractions: [
      { frac: 0.22, offset: 0.46 },
      { frac: 0.27, offset: -0.46 },
      { frac: 0.48, offset: 0.44 },
      { frac: 0.52, offset: -0.44 },
      { frac: 0.65, offset: 0.46 },
      { frac: 0.73, offset: -0.46 },
      { frac: 0.86, offset: 0.45 },
      { frac: 0.89, offset: -0.45 },
    ],
    obstacleFractions: [
      { frac: 0.24, radius: 24, amp: 0.72, speed: 3.1, phase: 0, kind: 'laser-drone' },
      { frac: 0.34, radius: 24, amp: 0.72, speed: 3.4, phase: 2.0, kind: 'laser-drone' },
      { frac: 0.46, radius: 26, amp: 0.72, speed: 3.5, phase: 1.0, kind: 'laser-drone' },
      { frac: 0.58, radius: 24, amp: 0.74, speed: 3.6, phase: 3.5, kind: 'laser-drone' },
      { frac: 0.71, radius: 26, amp: 0.72, speed: 3.7, phase: 0.5, kind: 'laser-drone' },
      { frac: 0.84, radius: 25, amp: 0.75, speed: 3.8, phase: 2.7, kind: 'laser-drone' },
    ],
    coinCount: 38,
  },
];

function buildTrackFromBlueprint(bp: TrackBlueprint, seed = 101): TrackConfig {
  const rng = mulberry32(seed);
  const { samples, totalLength } = buildSplineSamples(bp.waypoints, bp.baseHalfWidth);
  const startS = 220;
  const finishS = totalLength - 220;
  const raceLen = finishS - startS;

  // Race variety: gently vary boost pad lanes, obstacle phases, and coin lines using deterministic seed
  const boostPads: BoostPadDef[] = bp.boostFractions.map((b) => {
    const jitter = (rng() - 0.5) * 0.24;
    const lat = Math.max(-0.55, Math.min(0.55, b.offset + jitter));
    return {
      s: startS + raceLen * Math.min(0.95, Math.max(0.06, b.frac + (rng() - 0.5) * 0.02)),
      lateralOffset: lat,
      length: 112,
      width: 70,
      power: b.power ?? 13.0,
    };
  });

  const ramps: RampDef[] = bp.rampFractions.map((r) => ({
    s: startS + raceLen * r.frac,
    lateralOffset: Math.max(-0.4, Math.min(0.4, r.offset + (rng() - 0.5) * 0.16)),
    length: 96,
    width: 84,
    launchZVel: r.launchZVel ?? 7.4,
    speedBoost: 4.8,
  }));

  const bumpers: BumperDef[] = bp.bumperFractions.map((bm) => ({
    s: startS + raceLen * bm.frac,
    lateralOffset: bm.offset,
    radius: bm.radius ?? 26,
    bounceForce: 10.6,
  }));

  const movingObstacles: MovingObstacleDef[] = bp.obstacleFractions.map((ob) => ({
    s: startS + raceLen * Math.min(0.92, Math.max(0.1, ob.frac + (rng() - 0.5) * 0.018)),
    radius: ob.radius,
    amplitudeFraction: ob.amp,
    speed: ob.speed * (0.94 + rng() * 0.14),
    phase: ob.phase + rng() * Math.PI * 2,
    kind: ob.kind,
  }));

  // Varied coin arcs
  const coinWaveFreq = 0.65 + rng() * 0.55;
  const coinPhase = rng() * Math.PI * 2;
  const coins: CoinDef[] = [];
  const usableStart = startS + 250;
  const usableEnd = finishS - 210;
  const step = (usableEnd - usableStart) / bp.coinCount;
  for (let i = 0; i < bp.coinCount; i++) {
    const s = usableStart + i * step;
    const wave = Math.sin(i * coinWaveFreq + coinPhase) * 0.56;
    coins.push({
      id: `${bp.id}-coin-${i}`,
      s,
      lateralOffset: wave,
    });
  }

  // Varied trackside scenery props placed safely outside the track walls
  const scenery: SceneryPropDef[] = [];
  const propCount = 46;
  for (let i = 0; i < propCount; i++) {
    const sPos = (i / propCount) * totalLength;
    const sam =
      samples[Math.min(samples.length - 1, Math.floor((sPos / totalLength) * samples.length))];
    const side = i % 2 === 0 ? 1 : -1;
    const distOut = sam.halfWidth + 75 + rng() * 145;
    scenery.push({
      x: sam.x + sam.nx * side * distOut,
      y: sam.y + sam.ny * side * distOut,
      size: 28 + rng() * 34,
      rotation: rng() * Math.PI * 2,
      variant: Math.floor(rng() * 3),
    });
  }

  return {
    id: bp.id,
    name: bp.name,
    subtitle: bp.subtitle,
    difficulty: bp.difficulty,
    description: bp.description,
    friction: bp.friction,
    grip: bp.grip,
    baseHalfWidth: bp.baseHalfWidth,
    theme: bp.theme,
    waypoints: bp.waypoints,
    boostPads,
    ramps,
    bumpers,
    movingObstacles,
    coins,
    scenery,
    samples,
    totalLength,
    startS,
    finishS,
  };
}

// Static base previews for UI cards & track selector
export const TRACKS: TrackConfig[] = TRACK_BLUEPRINTS.map((bp, idx) =>
  buildTrackFromBlueprint(bp, 1000 + idx * 77)
);

export function getTrackById(id: TrackId, raceSeed?: number): TrackConfig {
  const bp = TRACK_BLUEPRINTS.find((t) => t.id === id) ?? TRACK_BLUEPRINTS[0];
  if (raceSeed !== undefined) {
    return buildTrackFromBlueprint(bp, raceSeed);
  }
  return TRACKS.find((t) => t.id === bp.id) ?? TRACKS[0];
}

export function pickRandomTrack(
  lastTrackId: TrackId | null,
  recentTracks: TrackId[]
): { trackId: TrackId; nextRecent: TrackId[] } {
  const allIds = TRACK_BLUEPRINTS.map((b) => b.id);
  // Prefer tracks not played recently AND never the exact same track twice in a row
  let pool = allIds.filter((id) => id !== lastTrackId && !recentTracks.includes(id));
  if (pool.length === 0) {
    pool = allIds.filter((id) => id !== lastTrackId);
  }
  const chosen = pool[Math.floor(Math.random() * pool.length)];

  const updatedRecent = [...recentTracks.filter((id) => id !== chosen), chosen];
  // Reset cycle once all 8 have been visited so every track gets played fairly
  const nextRecent = updatedRecent.length >= allIds.length ? [chosen] : updatedRecent;

  return { trackId: chosen, nextRecent };
}
