import { LottieAnimation, LottieLayer, LayerParticleEffectOptions, LayerParticleEffectType } from '../types/tgs';
import { hexToRgb, getLayerTransformValues } from './tgsConverter';
import { getLayerPreviewInfo } from './lottieShapePreview';

export interface LayerBoundingBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
  centerX: number;
  centerY: number;
}

/**
 * Computes the accurate visual bounding box of a target layer in canvas coordinates (0..512).
 */
export function getLayerVisualBounds(
  layer: LottieLayer,
  animation?: LottieAnimation
): LayerBoundingBox {
  const transform = getLayerTransformValues(layer);
  const posX = transform.posX;
  const posY = transform.posY;

  // Try extracting detailed vector bounds from shape previews
  try {
    const preview = getLayerPreviewInfo(layer, animation);
    if (preview.bbox && Number.isFinite(preview.bbox.minX) && Number.isFinite(preview.bbox.maxX)) {
      const w = Math.max(40, preview.bbox.maxX - preview.bbox.minX);
      const h = Math.max(40, preview.bbox.maxY - preview.bbox.minY);
      return {
        minX: preview.bbox.minX,
        minY: preview.bbox.minY,
        maxX: preview.bbox.maxX,
        maxY: preview.bbox.maxY,
        width: Math.round(w),
        height: Math.round(h),
        centerX: Math.round((preview.bbox.minX + preview.bbox.maxX) / 2),
        centerY: Math.round((preview.bbox.minY + preview.bbox.maxY) / 2),
      };
    }
  } catch (err) {
    console.warn('Could not extract preview bbox for layer:', err);
  }

  // Fallback based on layer transform position and typical sticker dimensions
  const defaultWidth = 200;
  const defaultHeight = 200;
  const minX = Math.max(10, posX - defaultWidth / 2);
  const maxX = Math.min(502, posX + defaultWidth / 2);
  const minY = Math.max(10, posY - defaultHeight / 2);
  const maxY = Math.min(502, posY + defaultHeight / 2);

  return {
    minX,
    minY,
    maxX,
    maxY,
    width: Math.round(maxX - minX),
    height: Math.round(maxY - minY),
    centerX: Math.round(posX),
    centerY: Math.round(posY),
  };
}

/**
 * Default color palettes for each particle effect type
 */
export const DEFAULT_PARTICLE_PALETTES: Record<LayerParticleEffectType, string[]> = {
  'autumn-leaves': ['#F59E0B', '#EA580C', '#D97706', '#DC2626', '#B45309', '#CA8A04'],
  'lightning-sparks': ['#06B6D4', '#FACC15', '#A855F7', '#38BDF8', '#FFFFFF', '#3B82F6'],
  'glowing-particles': ['#FDE047', '#38BDF8', '#34D399', '#C084FC', '#FB7185', '#F59E0B'],
  'magic-stars': ['#FBBF24', '#F472B6', '#67E8F9', '#A78BFA', '#FFFFFF', '#34D399'],
  'rain-drops': ['#38BDF8', '#60A5FA', '#93C5FD', '#BAE6FD', '#0284C7'],
  'winter-snow': ['#FFFFFF', '#E0F2FE', '#BAE6FD', '#F1F5F9', '#7DD3FC'],
  'floating-hearts': ['#EC4899', '#F43F5E', '#FB7185', '#EF4444', '#A855F7'],
};

/**
 * Pseudo-random generator with seed for deterministic and reproducible particle layouts
 */
class SimpleRandom {
  private seed: number;
  constructor(seed: number = 42) {
    this.seed = seed;
  }
  next(): number {
    this.seed = (this.seed * 9301 + 49297) % 233280;
    return this.seed / 233280;
  }
  range(min: number, max: number): number {
    return min + this.next() * (max - min);
  }
  pick<T>(arr: T[]): T {
    const idx = Math.floor(this.next() * arr.length);
    return arr[idx];
  }
}

/**
 * Creates an Autumn Leaf shape group with natural curved bezier contours.
 */
function createLeafShapeGroup(
  id: number,
  x: number,
  y: number,
  size: number,
  colorHex: string,
  totalFrames: number,
  animConfig: {
    startY: number;
    endY: number;
    swayAmp: number;
    swaySpeed: number;
    phase: number;
    startFrameOffset: number;
    flip3D: boolean;
  }
): any {
  const [r, g, b] = hexToRgb(colorHex);
  const halfS = size / 2;

  // Organic leaf contour with pointed stem & apex
  const leafPath = {
    ty: 'sh',
    nm: `Leaf Path ${id}`,
    ks: {
      a: 0,
      k: {
        i: [
          [0, 0],
          [-halfS * 0.4, -halfS * 0.6],
          [-halfS * 0.3, halfS * 0.6],
          [0, 0],
          [halfS * 0.3, halfS * 0.6],
          [halfS * 0.4, -halfS * 0.6],
        ],
        o: [
          [halfS * 0.4, -halfS * 0.6],
          [halfS * 0.3, halfS * 0.6],
          [0, 0],
          [-halfS * 0.3, halfS * 0.6],
          [-halfS * 0.4, -halfS * 0.6],
          [0, 0],
        ],
        v: [
          [0, -halfS * 1.3],
          [halfS * 0.9, -halfS * 0.2],
          [halfS * 0.6, halfS * 0.9],
          [0, halfS * 1.3],
          [-halfS * 0.6, halfS * 0.9],
          [-halfS * 0.9, -halfS * 0.2],
        ],
        c: true,
      },
    },
  };

  // Subtle central leaf vein line for realism
  const veinPath = {
    ty: 'sh',
    nm: `Leaf Vein ${id}`,
    ks: {
      a: 0,
      k: {
        i: [[0, 0], [0, 0]],
        o: [[0, 0], [0, 0]],
        v: [[0, -halfS * 1.1], [0, halfS * 1.1]],
        c: false,
      },
    },
  };

  const leafFill = {
    ty: 'fl',
    nm: `Leaf Fill ${id}`,
    c: { a: 0, k: [r, g, b, 1] },
    o: { a: 0, k: 95 },
    r: 1,
  };

  const veinStroke = {
    ty: 'st',
    nm: `Vein Stroke ${id}`,
    c: { a: 0, k: [Math.max(0, r - 0.15), Math.max(0, g - 0.15), Math.max(0, b - 0.15), 1] },
    o: { a: 0, k: 60 },
    w: { a: 0, k: Math.max(1, size * 0.08) },
    lc: 2,
    lj: 2,
  };

  // Falling motion keyframes with harmonic horizontal sway & 3D tumble
  const numSteps = 5;
  const pKeyframes: any[] = [];
  const sKeyframes: any[] = [];
  const rKeyframes: any[] = [];
  const oKeyframes: any[] = [];

  const { startY, endY, swayAmp, phase } = animConfig;
  const dy = endY - startY;

  for (let i = 0; i <= numSteps; i++) {
    const fraction = i / numSteps;
    const frame = Math.round(fraction * totalFrames);
    const currY = startY + dy * fraction;
    // Harmonic sinusoidal sway
    const currX = x + swayAmp * Math.sin(Math.PI * 2 * (fraction * 2 + phase));

    if (i < numSteps) {
      const nextFraction = (i + 1) / numSteps;
      const nextFrame = Math.round(nextFraction * totalFrames);
      const nextY = startY + dy * nextFraction;
      const nextX = x + swayAmp * Math.sin(Math.PI * 2 * (nextFraction * 2 + phase));

      pKeyframes.push({
        t: frame,
        s: [currX, currY, 0],
        e: [nextX, nextY, 0],
        i: { x: [0.4, 0.4], y: [1, 1] },
        o: { x: [0.6, 0.6], y: [0, 0] },
      });
    } else {
      pKeyframes.push({ t: frame, s: [currX, currY, 0] });
    }

    // 3D-like leaf tumbling through scaleX flip
    const flipFactor = Math.cos(Math.PI * 2 * (fraction * 3 + phase));
    const sx = 100 * flipFactor;
    const sy = 100;
    if (i < numSteps) {
      const nextFlip = Math.cos(Math.PI * 2 * (((i + 1) / numSteps) * 3 + phase));
      sKeyframes.push({
        t: frame,
        s: [sx, sy, 100],
        e: [100 * nextFlip, sy, 100],
        i: { x: [0.4, 0.4, 0.4], y: [1, 1, 1] },
        o: { x: [0.6, 0.6, 0.6], y: [0, 0, 0] },
      });
    } else {
      sKeyframes.push({ t: frame, s: [sx, sy, 100] });
    }

    // Gentle rotational drift
    const rot = Math.sin(Math.PI * 2 * (fraction * 1.5 + phase)) * 45;
    if (i < numSteps) {
      const nextRot = Math.sin(Math.PI * 2 * (((i + 1) / numSteps) * 1.5 + phase)) * 45;
      rKeyframes.push({
        t: frame,
        s: [rot],
        e: [nextRot],
        i: { x: [0.4], y: [1] },
        o: { x: [0.6], y: [0] },
      });
    } else {
      rKeyframes.push({ t: frame, s: [rot] });
    }

    // Fade in at top, fade out at bottom edge
    let op = 100;
    if (fraction < 0.15) op = Math.round((fraction / 0.15) * 100);
    else if (fraction > 0.85) op = Math.round(((1 - fraction) / 0.15) * 100);
    if (i < numSteps) {
      const nextFrac = (i + 1) / numSteps;
      let nextOp = 100;
      if (nextFrac < 0.15) nextOp = Math.round((nextFrac / 0.15) * 100);
      else if (nextFrac > 0.85) nextOp = Math.round(((1 - nextFrac) / 0.15) * 100);
      oKeyframes.push({
        t: frame,
        s: [op],
        e: [nextOp],
        i: { x: [0.5], y: [1] },
        o: { x: [0.5], y: [0] },
      });
    } else {
      oKeyframes.push({ t: frame, s: [op] });
    }
  }

  const tr = {
    ty: 'tr',
    p: { a: 1, k: pKeyframes },
    a: { a: 0, k: [0, 0] },
    s: { a: 1, k: sKeyframes },
    r: { a: 1, k: rKeyframes },
    o: { a: 1, k: oKeyframes },
  };

  return {
    ty: 'gr',
    nm: `Falling Leaf ${id}`,
    it: [leafPath, leafFill, veinPath, veinStroke, tr],
  };
}

/**
 * Creates an Electric Lightning Spark / Bolt shape with high-frequency flashes and crackles
 */
function createLightningSparkGroup(
  id: number,
  x: number,
  y: number,
  size: number,
  colorHex: string,
  totalFrames: number,
  rand: SimpleRandom
): any {
  const [r, g, b] = hexToRgb(colorHex);
  const halfS = size / 2;

  // Dynamic jagged lightning bolt polyline
  const numJoints = 5;
  const vertices: number[][] = [];
  let curY = -halfS * 1.4;
  vertices.push([rand.range(-4, 4), curY]);
  for (let j = 1; j < numJoints; j++) {
    curY += (size * 2.8) / numJoints;
    const curX = rand.range(-halfS * 0.9, halfS * 0.9);
    vertices.push([curX, curY]);
  }

  const boltPath = {
    ty: 'sh',
    nm: `Lightning Bolt ${id}`,
    ks: {
      a: 0,
      k: {
        i: vertices.map(() => [0, 0]),
        o: vertices.map(() => [0, 0]),
        v: vertices,
        c: false,
      },
    },
  };

  // Glowing stroke
  const glowStroke = {
    ty: 'st',
    nm: `Lightning Glow ${id}`,
    c: { a: 0, k: [r, g, b, 1] },
    o: { a: 0, k: 90 },
    w: { a: 0, k: Math.max(2, size * 0.22) },
    lc: 2,
    lj: 2,
  };

  // Pure white core stroke for intense electric plasma look
  const coreStroke = {
    ty: 'st',
    nm: `Lightning Core ${id}`,
    c: { a: 0, k: [1, 1, 1, 1] },
    o: { a: 0, k: 100 },
    w: { a: 0, k: Math.max(1, size * 0.1) },
    lc: 2,
    lj: 2,
  };

  // Crackling flash opacity keyframes (sparks burst on and off sharply)
  const oKeyframes: any[] = [];
  const pKeyframes: any[] = [];
  const sKeyframes: any[] = [];
  const burstInterval = Math.max(8, Math.floor(totalFrames / (rand.range(2, 4))));
  const startOffset = Math.floor(rand.range(0, totalFrames / 2));

  for (let f = 0; f <= totalFrames; f += 3) {
    const isBurst = (f + startOffset) % burstInterval < 4;
    const op = isBurst ? (rand.range(75, 100)) : 0;
    const nextF = Math.min(totalFrames, f + 3);
    const nextIsBurst = (nextF + startOffset) % burstInterval < 4;
    const nextOp = nextIsBurst ? (rand.range(75, 100)) : 0;

    if (f < totalFrames) {
      oKeyframes.push({
        t: f,
        s: [op],
        e: [nextOp],
      });
      // Micro-jitter in position during spark discharge
      const jx = isBurst ? rand.range(-6, 6) : 0;
      const jy = isBurst ? rand.range(-6, 6) : 0;
      const nextJx = nextIsBurst ? rand.range(-6, 6) : 0;
      const nextJy = nextIsBurst ? rand.range(-6, 6) : 0;
      pKeyframes.push({
        t: f,
        s: [x + jx, y + jy, 0],
        e: [x + nextJx, y + nextJy, 0],
      });
      // Micro-scale variation
      const sc = isBurst ? rand.range(90, 130) : 100;
      const nextSc = nextIsBurst ? rand.range(90, 130) : 100;
      sKeyframes.push({
        t: f,
        s: [sc, sc, 100],
        e: [nextSc, nextSc, 100],
      });
    } else {
      oKeyframes.push({ t: f, s: [op] });
      pKeyframes.push({ t: f, s: [x, y, 0] });
      sKeyframes.push({ t: f, s: [100, 100, 100] });
    }
  }

  const tr = {
    ty: 'tr',
    p: { a: 1, k: pKeyframes },
    a: { a: 0, k: [0, 0] },
    s: { a: 1, k: sKeyframes },
    r: { a: 0, k: rand.range(-30, 30) },
    o: { a: 1, k: oKeyframes },
  };

  return {
    ty: 'gr',
    nm: `Lightning Spark ${id}`,
    it: [boltPath, glowStroke, coreStroke, tr],
  };
}

/**
 * Creates a Glowing Orb / Firefly particle with soft radial aura and gentle breathing
 */
function createGlowingParticleGroup(
  id: number,
  x: number,
  y: number,
  size: number,
  colorHex: string,
  totalFrames: number,
  animConfig: {
    driftX: number;
    driftY: number;
    phase: number;
  }
): any {
  const [r, g, b] = hexToRgb(colorHex);
  const radius = Math.max(3, size * 0.4);

  // Outer radiant aura circle
  const auraCircle = {
    ty: 'el',
    nm: `Aura Circle ${id}`,
    d: 1,
    p: { a: 0, k: [0, 0] },
    s: { a: 0, k: [radius * 4.2, radius * 4.2] },
  };

  const auraFill = {
    ty: 'fl',
    nm: `Aura Fill ${id}`,
    c: { a: 0, k: [r, g, b, 1] },
    o: { a: 0, k: 25 },
    r: 1,
  };

  // Inner bright core circle
  const coreCircle = {
    ty: 'el',
    nm: `Core Circle ${id}`,
    d: 1,
    p: { a: 0, k: [0, 0] },
    s: { a: 0, k: [radius * 1.8, radius * 1.8] },
  };

  const coreFill = {
    ty: 'fl',
    nm: `Core Fill ${id}`,
    c: { a: 0, k: [Math.min(1, r + 0.3), Math.min(1, g + 0.3), Math.min(1, b + 0.3), 1] },
    o: { a: 0, k: 95 },
    r: 1,
  };

  // Floating Lissajous orbital motion + breathing pulse
  const numSteps = 4;
  const pKeyframes: any[] = [];
  const sKeyframes: any[] = [];
  const oKeyframes: any[] = [];
  const { driftX, driftY, phase } = animConfig;

  for (let i = 0; i <= numSteps; i++) {
    const fraction = i / numSteps;
    const frame = Math.round(fraction * totalFrames);
    const px = x + driftX * Math.sin(Math.PI * 2 * (fraction + phase));
    const py = y + driftY * Math.cos(Math.PI * 2 * (fraction * 1.2 + phase));

    // Breathing scale pulse
    const sc = 100 + 35 * Math.sin(Math.PI * 2 * (fraction * 2 + phase));
    // Soft glowing opacity pulse
    const op = 65 + 35 * Math.sin(Math.PI * 2 * (fraction * 2 + phase + 0.25));

    if (i < numSteps) {
      const nextFrac = (i + 1) / numSteps;
      const nextFrame = Math.round(nextFrac * totalFrames);
      const nextPx = x + driftX * Math.sin(Math.PI * 2 * (nextFrac + phase));
      const nextPy = y + driftY * Math.cos(Math.PI * 2 * (nextFrac * 1.2 + phase));
      const nextSc = 100 + 35 * Math.sin(Math.PI * 2 * (nextFrac * 2 + phase));
      const nextOp = 65 + 35 * Math.sin(Math.PI * 2 * (nextFrac * 2 + phase + 0.25));

      pKeyframes.push({
        t: frame,
        s: [px, py, 0],
        e: [nextPx, nextPy, 0],
        i: { x: [0.4, 0.4], y: [1, 1] },
        o: { x: [0.6, 0.6], y: [0, 0] },
      });
      sKeyframes.push({
        t: frame,
        s: [sc, sc, 100],
        e: [nextSc, nextSc, 100],
        i: { x: [0.4, 0.4, 0.4], y: [1, 1, 1] },
        o: { x: [0.6, 0.6, 0.6], y: [0, 0, 0] },
      });
      oKeyframes.push({
        t: frame,
        s: [op],
        e: [nextOp],
        i: { x: [0.4], y: [1] },
        o: { x: [0.6], y: [0] },
      });
    } else {
      pKeyframes.push({ t: frame, s: [px, py, 0] });
      sKeyframes.push({ t: frame, s: [sc, sc, 100] });
      oKeyframes.push({ t: frame, s: [op] });
    }
  }

  const tr = {
    ty: 'tr',
    p: { a: 1, k: pKeyframes },
    a: { a: 0, k: [0, 0] },
    s: { a: 1, k: sKeyframes },
    r: { a: 0, k: 0 },
    o: { a: 1, k: oKeyframes },
  };

  return {
    ty: 'gr',
    nm: `Glowing Particle ${id}`,
    it: [auraCircle, auraFill, coreCircle, coreFill, tr],
  };
}

/**
 * Creates a 4-Pointed Sparkle Star with spinning and expanding twinkle animation
 */
function createMagicStarGroup(
  id: number,
  x: number,
  y: number,
  size: number,
  colorHex: string,
  totalFrames: number,
  phase: number
): any {
  const [r, g, b] = hexToRgb(colorHex);
  const outerR = size;
  const innerR = size * 0.22;

  // Diamond 4-point star path
  const starPath = {
    ty: 'sh',
    nm: `Star Path ${id}`,
    ks: {
      a: 0,
      k: {
        i: [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0]],
        o: [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0]],
        v: [
          [0, -outerR],
          [innerR, -innerR],
          [outerR, 0],
          [innerR, innerR],
          [0, outerR],
          [-innerR, innerR],
          [-outerR, 0],
          [-innerR, -innerR],
        ],
        c: true,
      },
    },
  };

  const starFill = {
    ty: 'fl',
    nm: `Star Fill ${id}`,
    c: { a: 0, k: [r, g, b, 1] },
    o: { a: 0, k: 95 },
    r: 1,
  };

  // Twinkle cycle: 0% -> 130% -> 0% with 180deg spin
  const numCycles = 2;
  const sKeyframes: any[] = [];
  const rKeyframes: any[] = [];
  const oKeyframes: any[] = [];

  for (let c = 0; c < numCycles; c++) {
    const cycleStart = (c / numCycles) * totalFrames;
    const cycleMid = ((c + 0.5) / numCycles) * totalFrames;
    const cycleEnd = ((c + 1) / numCycles) * totalFrames;

    sKeyframes.push(
      { t: cycleStart, s: [0, 0, 100], e: [130, 130, 100], i: { x: [0.2, 0.2, 0.2], y: [1, 1, 1] }, o: { x: [0.8, 0.8, 0.8], y: [0, 0, 0] } },
      { t: cycleMid, s: [130, 130, 100], e: [0, 0, 100], i: { x: [0.2, 0.2, 0.2], y: [1, 1, 1] }, o: { x: [0.8, 0.8, 0.8], y: [0, 0, 0] } }
    );

    rKeyframes.push(
      { t: cycleStart, s: [0], e: [90], i: { x: [0.3], y: [1] }, o: { x: [0.7], y: [0] } },
      { t: cycleMid, s: [90], e: [180], i: { x: [0.3], y: [1] }, o: { x: [0.7], y: [0] } }
    );

    oKeyframes.push(
      { t: cycleStart, s: [0], e: [100], i: { x: [0.3], y: [1] }, o: { x: [0.7], y: [0] } },
      { t: cycleMid, s: [100], e: [0], i: { x: [0.3], y: [1] }, o: { x: [0.7], y: [0] } }
    );
  }

  sKeyframes.push({ t: totalFrames, s: [0, 0, 100] });
  rKeyframes.push({ t: totalFrames, s: [180 * numCycles] });
  oKeyframes.push({ t: totalFrames, s: [0] });

  const tr = {
    ty: 'tr',
    p: { a: 0, k: [x, y] },
    a: { a: 0, k: [0, 0] },
    s: { a: 1, k: sKeyframes },
    r: { a: 1, k: rKeyframes },
    o: { a: 1, k: oKeyframes },
  };

  return {
    ty: 'gr',
    nm: `Magic Star ${id}`,
    it: [starPath, starFill, tr],
  };
}

/**
 * Creates a Floating Love Heart with rising drift and gentle beat pulse
 */
function createFloatingHeartGroup(
  id: number,
  x: number,
  y: number,
  size: number,
  colorHex: string,
  totalFrames: number,
  animConfig: {
    startY: number;
    endY: number;
    swayAmp: number;
    phase: number;
  }
): any {
  const [r, g, b] = hexToRgb(colorHex);
  const hs = size / 2;

  // Elegant classic heart bezier contour
  const heartPath = {
    ty: 'sh',
    nm: `Heart Path ${id}`,
    ks: {
      a: 0,
      k: {
        i: [
          [0, 0],
          [-hs * 0.55, -hs * 0.55],
          [-hs * 0.55, hs * 0.55],
          [0, 0],
          [hs * 0.55, hs * 0.55],
          [hs * 0.55, -hs * 0.55],
        ],
        o: [
          [hs * 0.55, -hs * 0.55],
          [hs * 0.55, hs * 0.55],
          [0, 0],
          [-hs * 0.55, hs * 0.55],
          [-hs * 0.55, -hs * 0.55],
          [0, 0],
        ],
        v: [
          [0, -hs * 0.3],
          [hs * 0.8, -hs * 0.9],
          [hs * 0.9, 0],
          [0, hs * 1.1],
          [-hs * 0.9, 0],
          [-hs * 0.8, -hs * 0.9],
        ],
        c: true,
      },
    },
  };

  const heartFill = {
    ty: 'fl',
    nm: `Heart Fill ${id}`,
    c: { a: 0, k: [r, g, b, 1] },
    o: { a: 0, k: 90 },
    r: 1,
  };

  const { startY, endY, swayAmp, phase } = animConfig;
  const dy = endY - startY;
  const numSteps = 4;
  const pKeyframes: any[] = [];
  const sKeyframes: any[] = [];
  const oKeyframes: any[] = [];

  for (let i = 0; i <= numSteps; i++) {
    const frac = i / numSteps;
    const f = Math.round(frac * totalFrames);
    const currY = startY + dy * frac;
    const currX = x + swayAmp * Math.sin(Math.PI * 2 * (frac * 1.5 + phase));
    const sc = 100 + 20 * Math.sin(Math.PI * 2 * (frac * 3 + phase));

    let op = 90;
    if (frac < 0.2) op = Math.round((frac / 0.2) * 90);
    else if (frac > 0.8) op = Math.round(((1 - frac) / 0.2) * 90);

    if (i < numSteps) {
      const nextFrac = (i + 1) / numSteps;
      const nextF = Math.round(nextFrac * totalFrames);
      const nextY = startY + dy * nextFrac;
      const nextX = x + swayAmp * Math.sin(Math.PI * 2 * (nextFrac * 1.5 + phase));
      const nextSc = 100 + 20 * Math.sin(Math.PI * 2 * (nextFrac * 3 + phase));
      let nextOp = 90;
      if (nextFrac < 0.2) nextOp = Math.round((nextFrac / 0.2) * 90);
      else if (nextFrac > 0.8) nextOp = Math.round(((1 - nextFrac) / 0.2) * 90);

      pKeyframes.push({
        t: f,
        s: [currX, currY, 0],
        e: [nextX, nextY, 0],
        i: { x: [0.4, 0.4], y: [1, 1] },
        o: { x: [0.6, 0.6], y: [0, 0] },
      });
      sKeyframes.push({
        t: f,
        s: [sc, sc, 100],
        e: [nextSc, nextSc, 100],
      });
      oKeyframes.push({
        t: f,
        s: [op],
        e: [nextOp],
      });
    } else {
      pKeyframes.push({ t: f, s: [currX, currY, 0] });
      sKeyframes.push({ t: f, s: [sc, sc, 100] });
      oKeyframes.push({ t: f, s: [op] });
    }
  }

  const tr = {
    ty: 'tr',
    p: { a: 1, k: pKeyframes },
    a: { a: 0, k: [0, 0] },
    s: { a: 1, k: sKeyframes },
    r: { a: 0, k: 0 },
    o: { a: 1, k: oKeyframes },
  };

  return {
    ty: 'gr',
    nm: `Floating Heart ${id}`,
    it: [heartPath, heartFill, tr],
  };
}

/**
 * Creates Raindrop streaks falling fast downwards with splash
 */
function createRaindropGroup(
  id: number,
  x: number,
  startY: number,
  endY: number,
  size: number,
  colorHex: string,
  totalFrames: number,
  phase: number
): any {
  const [r, g, b] = hexToRgb(colorHex);
  const streakLength = Math.max(10, size * 1.5);

  const dropPath = {
    ty: 'sh',
    nm: `Raindrop Path ${id}`,
    ks: {
      a: 0,
      k: {
        i: [[0, 0], [0, 0]],
        o: [[0, 0], [0, 0]],
        v: [[-1, -streakLength / 2], [1, streakLength / 2]],
        c: false,
      },
    },
  };

  const dropStroke = {
    ty: 'st',
    nm: `Raindrop Stroke ${id}`,
    c: { a: 0, k: [r, g, b, 1] },
    o: { a: 0, k: 80 },
    w: { a: 0, k: Math.max(1.5, size * 0.18) },
    lc: 2,
    lj: 2,
  };

  const pKeyframes = [
    { t: 0, s: [x, startY, 0], e: [x - 8, endY, 0], i: { x: [0.3, 0.3], y: [1, 1] }, o: { x: [0.7, 0.7], y: [0, 0] } },
    { t: totalFrames, s: [x - 8, endY, 0] },
  ];

  const oKeyframes = [
    { t: 0, s: [0], e: [90] },
    { t: Math.floor(totalFrames * 0.15), s: [90], e: [90] },
    { t: Math.floor(totalFrames * 0.85), s: [90], e: [0] },
    { t: totalFrames, s: [0] },
  ];

  const tr = {
    ty: 'tr',
    p: { a: 1, k: pKeyframes },
    a: { a: 0, k: [0, 0] },
    s: { a: 0, k: [100, 100] },
    r: { a: 0, k: 8 },
    o: { a: 1, k: oKeyframes },
  };

  return {
    ty: 'gr',
    nm: `Raindrop ${id}`,
    it: [dropPath, dropStroke, tr],
  };
}

/**
 * Creates Snowflake group with crystal or soft round blur
 */
function createSnowflakeGroup(
  id: number,
  x: number,
  startY: number,
  endY: number,
  size: number,
  colorHex: string,
  totalFrames: number,
  phase: number,
  swayAmp: number = 10
): any {
  const [r, g, b] = hexToRgb(colorHex);

  const snowCircle = {
    ty: 'el',
    nm: `Snow Circle ${id}`,
    d: 1,
    p: { a: 0, k: [0, 0] },
    s: { a: 0, k: [size, size] },
  };

  const snowFill = {
    ty: 'fl',
    nm: `Snow Fill ${id}`,
    c: { a: 0, k: [r, g, b, 1] },
    o: { a: 0, k: 90 },
    r: 1,
  };

  const numSteps = 4;
  const pKeyframes: any[] = [];
  const oKeyframes: any[] = [];
  const dy = endY - startY;

  for (let i = 0; i <= numSteps; i++) {
    const frac = i / numSteps;
    const f = Math.round(frac * totalFrames);
    const currY = startY + dy * frac;
    const currX = x + swayAmp * Math.sin(Math.PI * 2 * (frac * 2 + phase));

    let op = 90;
    if (frac < 0.15) op = Math.round((frac / 0.15) * 90);
    else if (frac > 0.85) op = Math.round(((1 - frac) / 0.15) * 90);

    if (i < numSteps) {
      const nextFrac = (i + 1) / numSteps;
      const nextY = startY + dy * nextFrac;
      const nextX = x + swayAmp * Math.sin(Math.PI * 2 * (nextFrac * 2 + phase));
      let nextOp = 90;
      if (nextFrac < 0.15) nextOp = Math.round((nextFrac / 0.15) * 90);
      else if (nextFrac > 0.85) nextOp = Math.round(((1 - nextFrac) / 0.15) * 90);

      pKeyframes.push({
        t: f,
        s: [currX, currY, 0],
        e: [nextX, nextY, 0],
        i: { x: [0.4, 0.4], y: [1, 1] },
        o: { x: [0.6, 0.6], y: [0, 0] },
      });
      oKeyframes.push({
        t: f,
        s: [op],
        e: [nextOp],
        i: { x: [0.4], y: [1] },
        o: { x: [0.6], y: [0] },
      });
    } else {
      pKeyframes.push({ t: f, s: [currX, currY, 0] });
      oKeyframes.push({ t: f, s: [op] });
    }
  }

  const tr = {
    ty: 'tr',
    p: { a: 1, k: pKeyframes },
    a: { a: 0, k: [0, 0] },
    s: { a: 0, k: [100, 100] },
    r: { a: 0, k: 0 },
    o: { a: 1, k: oKeyframes },
  };

  return {
    ty: 'gr',
    nm: `Snowflake ${id}`,
    it: [snowCircle, snowFill, tr],
  };
}

/**
 * Procedurally generates all particle shape groups bounded strictly within the specified frame.
 */
export function generateParticleGroups(
  options: LayerParticleEffectOptions,
  bounds: LayerBoundingBox,
  totalFrames: number = 60
): any[] {
  const rand = new SimpleRandom(888);
  const groups: any[] = [];
  const palette = options.palette && options.palette.length > 0 
    ? options.palette 
    : DEFAULT_PARTICLE_PALETTES[options.effectType];

  const isStrictClip = options.clipToBounds !== false;
  const padding = options.boxPadding ?? 0;
  const minX = bounds.minX - padding;
  const maxX = bounds.maxX + padding;
  const minY = bounds.minY - padding;
  const maxY = bounds.maxY + padding;
  const boxW = Math.max(30, maxX - minX);
  const boxH = Math.max(30, maxY - minY);

  const density = Math.max(4, Math.min(45, options.density || 14));
  const baseSize = options.particleSize || 14;

  for (let i = 0; i < density; i++) {
    const color = palette[i % palette.length];
    const particleSize = rand.range(baseSize * 0.75, baseSize * 1.25);
    const phase = rand.range(0, 1);

    if (options.effectType === 'autumn-leaves') {
      const maxSway = isStrictClip 
        ? Math.min(rand.range(6, 16), Math.max(3, boxW * 0.12)) 
        : rand.range(12, 32);
      const safeMinX = minX + maxSway + particleSize * 0.5;
      const safeMaxX = maxX - maxSway - particleSize * 0.5;
      const spawnX = safeMinX < safeMaxX ? rand.range(safeMinX, safeMaxX) : (minX + maxX) / 2;
      const startY = isStrictClip ? (minY + particleSize * 0.6) : (minY - rand.range(5, 25));
      const endY = isStrictClip ? (maxY - particleSize * 0.6) : (maxY + rand.range(10, 30));

      groups.push(
        createLeafShapeGroup(i + 1, spawnX, startY, particleSize, color, totalFrames, {
          startY,
          endY,
          swayAmp: maxSway,
          swaySpeed: 1,
          phase,
          startFrameOffset: Math.floor(rand.range(0, totalFrames / 2)),
          flip3D: true,
        })
      );
    } else if (options.effectType === 'lightning-sparks') {
      const marginX = isStrictClip ? particleSize * 0.8 : 5;
      const marginY = isStrictClip ? particleSize * 1.1 : 5;
      const safeMinX = minX + marginX;
      const safeMaxX = maxX - marginX;
      const safeMinY = minY + marginY;
      const safeMaxY = maxY - marginY;
      const spawnX = safeMinX < safeMaxX ? rand.range(safeMinX, safeMaxX) : (minX + maxX) / 2;
      const spawnY = safeMinY < safeMaxY ? rand.range(safeMinY, safeMaxY) : (minY + maxY) / 2;

      groups.push(
        createLightningSparkGroup(i + 1, spawnX, spawnY, particleSize, color, totalFrames, rand)
      );
    } else if (options.effectType === 'glowing-particles') {
      const maxDriftX = isStrictClip ? Math.min(rand.range(6, 16), Math.max(3, boxW * 0.1)) : rand.range(10, 28);
      const maxDriftY = isStrictClip ? Math.min(rand.range(6, 14), Math.max(3, boxH * 0.1)) : rand.range(10, 24);
      const marginX = isStrictClip ? maxDriftX + particleSize * 0.6 : 5;
      const marginY = isStrictClip ? maxDriftY + particleSize * 0.6 : 5;
      const safeMinX = minX + marginX;
      const safeMaxX = maxX - marginX;
      const safeMinY = minY + marginY;
      const safeMaxY = maxY - marginY;
      const spawnX = safeMinX < safeMaxX ? rand.range(safeMinX, safeMaxX) : (minX + maxX) / 2;
      const spawnY = safeMinY < safeMaxY ? rand.range(safeMinY, safeMaxY) : (minY + maxY) / 2;

      groups.push(
        createGlowingParticleGroup(i + 1, spawnX, spawnY, particleSize, color, totalFrames, {
          driftX: maxDriftX,
          driftY: maxDriftY,
          phase,
        })
      );
    } else if (options.effectType === 'magic-stars') {
      const margin = isStrictClip ? particleSize * 1.1 : 5;
      const safeMinX = minX + margin;
      const safeMaxX = maxX - margin;
      const safeMinY = minY + margin;
      const safeMaxY = maxY - margin;
      const spawnX = safeMinX < safeMaxX ? rand.range(safeMinX, safeMaxX) : (minX + maxX) / 2;
      const spawnY = safeMinY < safeMaxY ? rand.range(safeMinY, safeMaxY) : (minY + maxY) / 2;

      groups.push(
        createMagicStarGroup(i + 1, spawnX, spawnY, particleSize, color, totalFrames, phase)
      );
    } else if (options.effectType === 'floating-hearts') {
      const maxSway = isStrictClip ? Math.min(rand.range(6, 16), Math.max(3, boxW * 0.1)) : rand.range(10, 24);
      const marginX = isStrictClip ? maxSway + particleSize * 0.6 : 5;
      const safeMinX = minX + marginX;
      const safeMaxX = maxX - marginX;
      const spawnX = safeMinX < safeMaxX ? rand.range(safeMinX, safeMaxX) : (minX + maxX) / 2;
      const startY = isStrictClip ? (maxY - particleSize * 0.7) : (maxY + rand.range(5, 20));
      const endY = isStrictClip ? (minY + particleSize * 0.7) : (minY - rand.range(10, 25));

      groups.push(
        createFloatingHeartGroup(i + 1, spawnX, startY, particleSize, color, totalFrames, {
          startY,
          endY,
          swayAmp: maxSway,
          phase,
        })
      );
    } else if (options.effectType === 'rain-drops') {
      const safeMinX = minX + (isStrictClip ? 8 : 4);
      const safeMaxX = maxX - (isStrictClip ? 8 : 4);
      const spawnX = safeMinX < safeMaxX ? rand.range(safeMinX, safeMaxX) : (minX + maxX) / 2;
      const startY = isStrictClip ? (minY + 4) : (minY - rand.range(5, 30));
      const endY = isStrictClip ? (maxY - 6) : (maxY + rand.range(10, 35));

      groups.push(
        createRaindropGroup(i + 1, spawnX, startY, endY, particleSize, color, totalFrames, phase)
      );
    } else if (options.effectType === 'winter-snow') {
      const maxSway = isStrictClip ? Math.min(10, Math.max(3, boxW * 0.08)) : 16;
      const marginX = isStrictClip ? maxSway + particleSize * 0.5 : 5;
      const safeMinX = minX + marginX;
      const safeMaxX = maxX - marginX;
      const spawnX = safeMinX < safeMaxX ? rand.range(safeMinX, safeMaxX) : (minX + maxX) / 2;
      const startY = isStrictClip ? (minY + particleSize * 0.6) : (minY - rand.range(5, 20));
      const endY = isStrictClip ? (maxY - particleSize * 0.6) : (maxY + rand.range(5, 25));

      groups.push(
        createSnowflakeGroup(i + 1, spawnX, startY, endY, particleSize, color, totalFrames, phase, maxSway)
      );
    }
  }

  // Visual Boundary helper (subtle outline in Lottie if requested)
  if (options.clipToBounds) {
    const clipRect = {
      ty: 'rc',
      nm: 'Bounding Box Clip Rect',
      d: 1,
      s: { a: 0, k: [boxW, boxH] },
      p: { a: 0, k: [bounds.centerX, bounds.centerY] },
      r: { a: 0, k: 8 },
    };
    groups.unshift(clipRect);
  }

  return groups;
}

/**
 * Applies particle atmosphere effect to the animation, either as a companion layer
 * positioned at the layer's frame or directly embedded inside the target layer's shapes.
 */
export function applyParticleEffectToAnimation(
  lottie: LottieAnimation,
  targetLayerInd: number,
  options: LayerParticleEffectOptions
): LottieAnimation {
  const clone: LottieAnimation = JSON.parse(JSON.stringify(lottie));
  const targetIdx = clone.layers.findIndex((l) => l.ind === targetLayerInd);
  if (targetIdx === -1) return clone;

  const targetLayer = clone.layers[targetIdx];
  const bounds = getLayerVisualBounds(targetLayer, clone);
  const totalFrames = Math.max(30, (clone.op || 60) - (clone.ip || 0));

  const particleGroups = generateParticleGroups(options, bounds, totalFrames);

  const effectNames: Record<LayerParticleEffectType, { fa: string; en: string; icon: string }> = {
    'autumn-leaves': { fa: 'برگ‌های خزانی پاییزی', en: 'Autumn Leaves', icon: '🍂' },
    'lightning-sparks': { fa: 'جرقه‌های صاعقه الکتریکی', en: 'Lightning Sparks', icon: '⚡' },
    'glowing-particles': { fa: 'ذرات نورانی شب‌تاب', en: 'Glowing Particles', icon: '✨' },
    'magic-stars': { fa: 'ستاره‌های جادویی درخشان', en: 'Magic Stars', icon: '⭐' },
    'rain-drops': { fa: 'باران و قطرات شبنم', en: 'Raindrops', icon: '🌧️' },
    'winter-snow': { fa: 'دانه‌های برف زمستانی', en: 'Winter Snow', icon: '❄️' },
    'floating-hearts': { fa: 'قلب‌های عاشقانه شناور', en: 'Floating Hearts', icon: '💖' },
  };

  const meta = effectNames[options.effectType];

  if (options.insertionMode === 'embed-in-shapes' && (targetLayer.ty === 4 || targetLayer.shapes)) {
    // Embed directly into layer shapes
    if (!Array.isArray(targetLayer.shapes)) {
      targetLayer.shapes = [];
    }
    // Append particle groups to layer shapes
    targetLayer.shapes.push(...particleGroups);
    return clone;
  }

  // DEFAULT & RECOMMENDED: Create a companion dedicated overlay layer positioned over the target layer
  // Determine next unique layer index
  let maxInd = 0;
  clone.layers.forEach((l) => {
    if (typeof l.ind === 'number' && l.ind > maxInd) maxInd = l.ind;
  });
  const companionInd = maxInd + 1;

  const companionLayer: LottieLayer = {
    ddd: 0,
    ind: companionInd,
    ty: 4, // Shape layer
    nm: `${meta.icon} ${meta.fa} (${targetLayer.nm || 'لایه'})`,
    sr: 1,
    ks: {
      o: { a: 0, k: 100 },
      r: { a: 0, k: 0 },
      p: { a: 0, k: [0, 0, 0] },
      a: { a: 0, k: [0, 0, 0] },
      s: { a: 0, k: [100, 100, 100] },
    },
    ao: 0,
    shapes: particleGroups,
    ip: clone.ip || 0,
    op: clone.op || 60,
    st: 0,
    bm: 0, // Normal blend mode
  };

  // STRICT LAYER CONFINEMENT MASK:
  // When clipToBounds is active (default), attach a strict vector mask (masksProperties)
  // so that Telegram Stickers (.tgs) and Lottie players hardware-clip every particle to the exact frame!
  if (options.clipToBounds !== false) {
    const pad = options.boxPadding ?? 0;
    const clipMinX = Math.round(bounds.minX - pad);
    const clipMaxX = Math.round(bounds.maxX + pad);
    const clipMinY = Math.round(bounds.minY - pad);
    const clipMaxY = Math.round(bounds.maxY + pad);

    companionLayer.hasMask = true;
    companionLayer.masksProperties = [
      {
        inv: false,
        mode: 'a', // 'a' = Add mode (hard vector mask clip in Lottie)
        pt: {
          a: 0,
          k: {
            i: [[0, 0], [0, 0], [0, 0], [0, 0]],
            o: [[0, 0], [0, 0], [0, 0], [0, 0]],
            v: [
              [clipMinX, clipMinY],
              [clipMaxX, clipMinY],
              [clipMaxX, clipMaxY],
              [clipMinX, clipMaxY],
            ],
            c: true,
          },
        },
        o: { a: 0, k: 100 },
        x: { a: 0, k: 0 },
        nm: `Strict Layer Mask: ${targetLayer.nm || 'Layer'}`,
      },
    ];
  }

  // Insert immediately in front of the target layer in the stack
  clone.layers.splice(targetIdx, 0, companionLayer);

  return clone;
}
