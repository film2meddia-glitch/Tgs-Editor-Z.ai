import { LottieAnimation, LottieLayer } from '../types/tgs';
import { hexToRgb } from './tgsConverter';

export interface BadgeCustomizerConfig {
  badgeShape: 'rosette-8' | 'rosette-12' | 'smooth-circle' | 'shield-hex';
  badgeColor: string;
  checkmarkColor: string;
  hasCheckmark: boolean;
  centerSymbolType: 'check' | 'star' | 'crown' | 'custom-monogram' | 'none';
  centerMonogramText: string;
  // Text below or on badge
  hasCaptionText: boolean;
  captionText: string;
  captionPosition: 'below' | 'inside' | 'beside';
  captionFontSize: number;
  captionFontColor: string;
  captionFontFamily: string;
  captionStrokeColor?: string;
  captionStrokeWidth?: number;
  // Badge scale & position
  badgeScale: number;
  badgePosY: number;
  // Animation style
  animationStyle: 'pulse' | 'bounce-pop' | 'sparkle-spin' | 'float-breathe' | 'static';
}

/**
 * Builds an official Telegram-compliant 512x512 Animated Verified Badge with custom colors and text.
 */
export function buildAnimatedBadgeSticker(config: BadgeCustomizerConfig): LottieAnimation {
  const [br, bg, bb] = hexToRgb(config.badgeColor || '#24A1DE');
  const [cr, cg, cb] = hexToRgb(config.checkmarkColor || '#FFFFFF');
  const [tr, tg, tb] = hexToRgb(config.captionFontColor || '#FFFFFF');
  const [sr, sg, sb] = hexToRgb(config.captionStrokeColor || '#000000');

  const totalFrames = 60;
  const badgeBaseY = config.hasCaptionText && config.captionPosition === 'below' 
    ? 220 + config.badgePosY 
    : (config.captionPosition === 'inside' ? 256 + config.badgePosY : 256 + config.badgePosY);

  // Keyframed transforms based on animation style
  let scaleKeys: any = { a: 0, k: [config.badgeScale, config.badgeScale, 100] };
  let rotKeys: any = { a: 0, k: 0 };
  let posKeys: any = { a: 0, k: [256, badgeBaseY, 0] };

  if (config.animationStyle === 'bounce-pop') {
    // Elastic entrance pop and settle
    scaleKeys = {
      a: 1,
      k: [
        { t: 0, s: [0, 0, 100], e: [config.badgeScale * 1.15, config.badgeScale * 1.15, 100] },
        { t: 16, s: [config.badgeScale * 1.15, config.badgeScale * 1.15, 100], e: [config.badgeScale * 0.95, config.badgeScale * 0.95, 100] },
        { t: 28, s: [config.badgeScale * 0.95, config.badgeScale * 0.95, 100], e: [config.badgeScale * 1.04, config.badgeScale * 1.04, 100] },
        { t: 40, s: [config.badgeScale * 1.04, config.badgeScale * 1.04, 100], e: [config.badgeScale, config.badgeScale, 100] },
        { t: 60, s: [config.badgeScale, config.badgeScale, 100] },
      ],
    };
  } else if (config.animationStyle === 'pulse') {
    // Gentle heartbeat pulsing loop
    scaleKeys = {
      a: 1,
      k: [
        { t: 0, s: [config.badgeScale, config.badgeScale, 100], e: [config.badgeScale * 1.08, config.badgeScale * 1.08, 100] },
        { t: 30, s: [config.badgeScale * 1.08, config.badgeScale * 1.08, 100], e: [config.badgeScale, config.badgeScale, 100] },
        { t: 60, s: [config.badgeScale, config.badgeScale, 100] },
      ],
    };
  } else if (config.animationStyle === 'float-breathe') {
    // Float up and down smoothly
    posKeys = {
      a: 1,
      k: [
        { t: 0, s: [256, badgeBaseY, 0], e: [256, badgeBaseY - 14, 0] },
        { t: 30, s: [256, badgeBaseY - 14, 0], e: [256, badgeBaseY, 0] },
        { t: 60, s: [256, badgeBaseY, 0] },
      ],
    };
  } else if (config.animationStyle === 'sparkle-spin') {
    // Gentle rotation shimmer
    rotKeys = {
      a: 1,
      k: [
        { t: 0, s: [0], e: [45] },
        { t: 60, s: [45] },
      ],
    };
  }

  // 1. Badge Base Rosette / Shield Shape
  let rosetteShapeItem: any;
  if (config.badgeShape === 'rosette-8' || config.badgeShape === 'rosette-12' || config.badgeShape === 'shield-hex') {
    const numPetals = config.badgeShape === 'rosette-8' ? 8 : (config.badgeShape === 'rosette-12' ? 12 : 6);
    const outerRadius = config.badgeShape === 'rosette-8' ? 112 : (config.badgeShape === 'rosette-12' ? 114 : 115);
    const innerRadius = config.badgeShape === 'rosette-8' ? 90 : (config.badgeShape === 'rosette-12' ? 98 : 102);
    const roundness = config.badgeShape === 'shield-hex' ? 0.35 : 0.48;

    const rosetteData = generateRosettePoints(numPetals, outerRadius, innerRadius, roundness);
    
    rosetteShapeItem = {
      ty: 'sh',
      nm: `${numPetals}-Petal Telegram Rosette Path`,
      ks: {
        a: 0,
        k: {
          i: rosetteData.map(p => p.in),
          o: rosetteData.map(p => p.out),
          v: rosetteData.map(p => [p.x, p.y]),
          c: true,
        },
      },
    };
  } else {
    // Smooth Circle
    rosetteShapeItem = {
      ty: 'el',
      nm: 'Smooth Circle Badge',
      p: { a: 0, k: [0, 0] },
      s: { a: 0, k: [220, 220] },
    };
  }

  // 2. Center Symbol Shapes (Checkmark, Star, Crown, Monogram)
  const centerShapes: any[] = [];

  if (config.centerSymbolType === 'check') {
    centerShapes.push({
      ty: 'gr',
      nm: 'Verified Checkmark',
      it: [
        {
          ty: 'sh',
          nm: 'Check Path',
          ks: {
            a: 0,
            k: {
              i: [[0, 0], [0, 0], [0, 0]],
              o: [[0, 0], [0, 0], [0, 0]],
              v: [[-40, 5], [-12, 33], [42, -26]],
              c: false,
            },
          },
        },
        {
          ty: 'st',
          nm: 'Check Stroke',
          c: { a: 0, k: [cr, cg, cb, 1] },
          o: { a: 0, k: 100 },
          w: { a: 0, k: 19 },
          lc: 2, // Round cap
          lj: 2, // Round join
        },
        {
          ty: 'tr',
          p: { a: 0, k: [0, 0] },
          a: { a: 0, k: [0, 0] },
          s: { a: 0, k: [100, 100] },
          r: { a: 0, k: 0 },
          o: { a: 0, k: 100 },
        },
      ],
    });
  } else if (config.centerSymbolType === 'star') {
    centerShapes.push({
      ty: 'gr',
      nm: 'Gold Center Star',
      it: [
        {
          ty: 'sr',
          nm: 'Star 5 pt',
          sy: 1,
          pt: { a: 0, k: 5 },
          p: { a: 0, k: [0, 0] },
          r: { a: 0, k: 0 },
          or: { a: 0, k: 48 },
          os: { a: 0, k: 0 },
          ir: { a: 0, k: 22 },
          is: { a: 0, k: 0 },
        },
        {
          ty: 'fl',
          nm: 'Star Fill',
          c: { a: 0, k: [cr, cg, cb, 1] },
          o: { a: 0, k: 100 },
          r: 1,
        },
        {
          ty: 'tr',
          p: { a: 0, k: [0, 0] },
          a: { a: 0, k: [0, 0] },
          s: { a: 0, k: [100, 100] },
          r: { a: 0, k: 0 },
          o: { a: 0, k: 100 },
        },
      ],
    });
  } else if (config.centerSymbolType === 'crown') {
    centerShapes.push({
      ty: 'gr',
      nm: 'Crown Symbol',
      it: [
        {
          ty: 'sh',
          nm: 'Crown Path',
          ks: {
            a: 0,
            k: {
              i: [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0]],
              o: [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0]],
              v: [[-35, 20], [-45, -15], [-15, 0], [0, -30], [15, 0], [45, -15]],
              c: true,
            },
          },
        },
        {
          ty: 'fl',
          nm: 'Crown Fill',
          c: { a: 0, k: [cr, cg, cb, 1] },
          o: { a: 0, k: 100 },
          r: 1,
        },
        {
          ty: 'tr',
          p: { a: 0, k: [0, 0] },
          a: { a: 0, k: [0, 0] },
          s: { a: 0, k: [100, 100] },
          r: { a: 0, k: 0 },
          o: { a: 0, k: 100 },
        },
      ],
    });
  }

  // Assemble Layers List
  const layers: LottieLayer[] = [];

  // LAYER 1: Caption Text Layer (if enabled)
  if (config.hasCaptionText && config.captionText.trim()) {
    let textPosY = 405;
    let textPosX = 256;
    let fontSize = config.captionFontSize || 42;

    if (config.captionPosition === 'inside') {
      textPosY = badgeBaseY + 12;
      fontSize = Math.min(fontSize, 36);
    } else if (config.captionPosition === 'beside') {
      textPosX = 340;
      textPosY = badgeBaseY + 10;
    }

    layers.push({
      ind: 1,
      ty: 5, // Text Layer
      nm: `متن نشان: ${config.captionText.slice(0, 15)}`,
      ip: 0,
      op: totalFrames,
      st: 0,
      ks: {
        a: { a: 0, k: [0, 0, 0] },
        p: { a: 0, k: [textPosX, textPosY, 0] },
        s: { a: 0, k: [100, 100, 100] },
        r: { a: 0, k: 0 },
        o: { a: 0, k: 100 },
      },
      t: {
        d: {
          k: [
            {
              s: {
                s: fontSize,
                f: config.captionFontFamily || 'Vazirmatn, Arial, sans-serif',
                t: config.captionText,
                ca: 0,
                j: 2, // Center align
                tr: 0,
                lh: Math.round(fontSize * 1.3),
                ls: 0,
                fc: [tr, tg, tb],
                sc: config.captionStrokeWidth ? [sr, sg, sb] : undefined,
                sw: config.captionStrokeWidth || 0,
                of: true,
              },
              t: 0,
            },
          ],
        },
        p: {},
        m: { g: 1, a: { a: 0, k: [0, 0] } },
        a: [],
      },
    });
  }

  // LAYER 2: Monogram Center Text (if selected)
  if (config.centerSymbolType === 'custom-monogram' && config.centerMonogramText.trim()) {
    layers.push({
      ind: 2,
      ty: 5,
      nm: `حرف یا نماد مرکز: ${config.centerMonogramText}`,
      ip: 0,
      op: totalFrames,
      st: 0,
      ks: {
        a: { a: 0, k: [0, 0, 0] },
        p: posKeys,
        s: scaleKeys,
        r: rotKeys,
        o: { a: 0, k: 100 },
      },
      t: {
        d: {
          k: [
            {
              s: {
                s: 64,
                f: config.captionFontFamily || 'Impact, Vazirmatn, sans-serif',
                t: config.centerMonogramText,
                ca: 0,
                j: 2,
                tr: 0,
                lh: 70,
                ls: 0,
                fc: [cr, cg, cb],
                sc: [0, 0, 0],
                sw: 0,
                of: true,
              },
              t: 0,
            },
          ],
        },
        p: {},
        m: { g: 1, a: { a: 0, k: [0, 0] } },
        a: [],
      },
    });
  }

  // LAYER 3: The Main Badge Shape Layer (Rosette + Checkmark / Star)
  layers.push({
    ind: 3,
    ty: 4, // Shape Layer
    nm: `تیک تایید (${config.badgeColor})`,
    ip: 0,
    op: totalFrames,
    st: 0,
    ks: {
      a: { a: 0, k: [0, 0, 0] },
      p: posKeys,
      s: scaleKeys,
      r: rotKeys,
      o: { a: 0, k: 100 },
    },
    shapes: [
      // 1. Rosette Base
      {
        ty: 'gr',
        nm: 'Badge Rosette Base',
        it: [
          rosetteShapeItem,
          {
            ty: 'fl',
            nm: 'Badge Main Fill',
            c: { a: 0, k: [br, bg, bb, 1] },
            o: { a: 0, k: 100 },
            r: 1,
          },
          {
            ty: 'tr',
            p: { a: 0, k: [0, 0] },
            a: { a: 0, k: [0, 0] },
            s: { a: 0, k: [100, 100] },
            r: { a: 0, k: 0 },
            o: { a: 0, k: 100 },
          },
        ],
      },
      // 2. Center Shapes (Checkmark / Star / Crown)
      ...centerShapes,
    ],
  });

  return {
    v: '5.7.4',
    fr: 60,
    ip: 0,
    op: totalFrames,
    w: 512,
    h: 512,
    nm: `Telegram Badge (${config.badgeColor})`,
    ddd: 0,
    assets: [],
    fonts: {
      list: [
        {
          fName: config.captionFontFamily || 'Vazirmatn',
          fFamily: config.captionFontFamily || 'Vazirmatn, Arial, sans-serif',
          fStyle: 'Regular',
          ascent: 75,
        },
        {
          fName: 'Arial',
          fFamily: 'Arial, sans-serif',
          fStyle: 'Regular',
          ascent: 75,
        },
      ],
    },
    layers,
  };
}

export interface RosettePoint {
  x: number;
  y: number;
  in: [number, number];
  out: [number, number];
}

/**
 * Calculates mathematically exact, smooth Bezier curves for Telegram's scalloped rosette badge
 */
export function generateRosettePoints(
  numPetals: number = 8,
  outerRadius: number = 112,
  innerRadius: number = 90,
  roundness: number = 0.48
): RosettePoint[] {
  const points: RosettePoint[] = [];
  const totalVertices = numPetals * 2;

  for (let i = 0; i < totalVertices; i++) {
    const angle = (i * 2 * Math.PI) / totalVertices - Math.PI / 2;
    const isPeak = i % 2 === 0;
    const r = isPeak ? outerRadius : innerRadius;
    const x = Math.round(r * Math.cos(angle) * 100) / 100;
    const y = Math.round(r * Math.sin(angle) * 100) / 100;

    const tangAngle = angle + Math.PI / 2;
    const handleLen = ((2 * Math.PI * r) / totalVertices) * roundness;
    const hx = Math.round(handleLen * Math.cos(tangAngle) * 100) / 100;
    const hy = Math.round(handleLen * Math.sin(tangAngle) * 100) / 100;

    points.push({
      x,
      y,
      in: [-hx, -hy],
      out: [hx, hy],
    });
  }

  return points;
}

/**
 * Generates an SVG path `d` string for rendering the exact Telegram badge rosette shape in HTML/SVG
 */
export function generateRosetteSvgPath(
  numPetals: number = 8,
  outerRadius: number = 112,
  innerRadius: number = 90,
  roundness: number = 0.48
): string {
  const pts = generateRosettePoints(numPetals, outerRadius, innerRadius, roundness);
  if (pts.length === 0) return '';

  let d = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 0; i < pts.length; i++) {
    const curr = pts[i];
    const next = pts[(i + 1) % pts.length];
    
    const cp1x = curr.x + curr.out[0];
    const cp1y = curr.y + curr.out[1];
    const cp2x = next.x + next.in[0];
    const cp2y = next.y + next.in[1];

    d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${next.x.toFixed(2)} ${next.y.toFixed(2)}`;
  }
  d += ' Z';
  return d;
}
