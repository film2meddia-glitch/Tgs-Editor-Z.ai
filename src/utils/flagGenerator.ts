import { LottieAnimation, LottieLayer } from '../types/tgs';
import { hexToRgb } from './tgsConverter';

export type FlagBannerStyle = 
  | 'gonfalon-imperial' // 5-tooth Crenellated Imperial Shield (Like screenshot)
  | 'wavy-horizontal'   // Standard wavy horizontal flying flag
  | 'vertical-banner'   // Hanging banner
  | 'pennant-triangle'; // Triangular war pennant

export interface FlagCustomizerConfig {
  bannerStyle?: FlagBannerStyle;
  flagType: 'single' | 'tricolor-horizontal' | 'tricolor-vertical' | 'bicolor-horizontal' | 'bicolor-vertical' | 'circle-emblem';
  colors: string[]; // ['#B91C1C', '#DC2626', '#991B1B'] or tricolor
  borderColor?: string; // Border color for shield/banner (e.g. #7F1D1D or #F59E0B)
  borderWidth?: number;
  poleColor?: string;
  poleFinialColor?: string;
  hasPole?: boolean;
  hasBorder?: boolean;
  waveSpeed?: 'slow' | 'normal' | 'fast';
  emblemSvgOrType?: 'shahbaz' | 'faravahar' | 'lion-sun' | 'imperial-crown' | 'star' | 'crescent-star' | 'custom-image' | 'custom-svg' | 'text' | 'none';
  emblemColor?: string;
  emblemText?: string;
  emblemCustomSvg?: string; // Custom uploaded SVG string
  emblemImageDataUrl?: string; // Custom uploaded PNG/JPG data URL
  emblemScale?: number; // 50 - 150%
  emblemYOffset?: number; // -100 to +100 px
}

/**
 * Creates the majestic Imperial Gonfalon / Shield Banner with 5 serrated teeth at the bottom.
 * Exactly matches the Achaemenid Shahbaz War Banner geometry.
 */
function createImperialGonfalonLayers(config: FlagCustomizerConfig, opFrames: number = 60): LottieLayer[] {
  const layers: LottieLayer[] = [];
  let ind = 1;

  const baseClothColor = config.colors[0] || '#B91C1C';
  const [br, bg, bb] = hexToRgb(baseClothColor);

  const borderColor = config.borderColor || '#500707';
  const [bdr, bdg, bdb] = hexToRgb(borderColor);

  const goldAccentColor = '#F59E0B';
  const [gr, gg, gb] = hexToRgb(goldAccentColor);

  // Keyframes for breathing / waving motion of the royal banner
  // Swaying slightly in 3D wind
  const half = Math.floor(opFrames / 2);

  // Outer Banner Path (5 teeth at bottom)
  // Coordinates based on center [256, 230]
  const bannerOuterShape = {
    i: [
      [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0],
      [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0]
    ],
    o: [
      [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0],
      [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0]
    ],
    v: [
      [-160, -170], // Top Left
      [160, -170],  // Top Right
      [155, 60],    // Right Upper Edge
      [145, 115],   // Right Tooth 1 Tip
      [125, 85],    // Right Valley 1
      [105, 135],   // Right Tooth 2 Tip
      [80, 100],    // Right Valley 2
      [0, 190],     // Center Main Tooth Tip (Deepest point)
      [-80, 100],   // Left Valley 2
      [-105, 135],  // Left Tooth 2 Tip
      [-125, 85],   // Left Valley 1
      [-145, 115],  // Left Tooth 1 Tip
      [-155, 60],   // Left Upper Edge
    ],
    c: true,
  };

  // 1. TOP WOODEN HANGING ROD / POLE
  if (config.hasPole !== false) {
    layers.push({
      ind: ind++,
      ty: 4,
      nm: 'میله چوبی نگهدارنده درفش (Top Hanging Rod)',
      ip: 0,
      op: opFrames,
      st: 0,
      ks: {
        a: { a: 0, k: [0, 0, 0] },
        p: { a: 0, k: [256, 45, 0] },
        s: { a: 0, k: [100, 100, 100] },
        r: { a: 0, k: 0 },
        o: { a: 0, k: 100 },
      },
      shapes: [
        {
          ty: 'gr',
          nm: 'Wood Rod & Finials',
          it: [
            // Rod
            {
              ty: 'rc',
              nm: 'Rod',
              p: { a: 0, k: [0, 0] },
              s: { a: 0, k: [360, 14] },
              r: { a: 0, k: 7 },
            },
            {
              ty: 'fl',
              nm: 'Wood Fill',
              c: { a: 0, k: [0.35, 0.22, 0.14, 1] }, // Warm rich wood
              o: { a: 0, k: 100 },
              r: 1,
            },
            // Gold Left Finial
            {
              ty: 'el',
              nm: 'Left Finial',
              p: { a: 0, k: [-185, 0] },
              s: { a: 0, k: [22, 22] },
            },
            // Gold Right Finial
            {
              ty: 'el',
              nm: 'Right Finial',
              p: { a: 0, k: [185, 0] },
              s: { a: 0, k: [22, 22] },
            },
            {
              ty: 'fl',
              nm: 'Gold Fill',
              c: { a: 0, k: [gr, gg, gb, 1] },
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
      ],
    });
  }

  // 2. MAIN ROYAL BANNER CLOTH LAYER (With Swaying & 3D Wave Ripple Animation)
  layers.push({
    ind: ind++,
    ty: 4,
    nm: 'پارچه درفش حماسی هخامنشی (Royal Banner Cloth)',
    ip: 0,
    op: opFrames,
    st: 0,
    ks: {
      a: { a: 0, k: [0, -170, 0] },
      p: { a: 0, k: [256, 55, 0] },
      s: {
        a: 1,
        k: [
          { t: 0, s: [100, 100, 100], e: [102, 98, 100], i: { x: [0.4, 0.4, 0.4], y: [1, 1, 1] }, o: { x: [0.6, 0.6, 0.6], y: [0, 0, 0] } },
          { t: half, s: [102, 98, 100], e: [100, 100, 100], i: { x: [0.4, 0.4, 0.4], y: [1, 1, 1] }, o: { x: [0.6, 0.6, 0.6], y: [0, 0, 0] } },
          { t: opFrames, s: [100, 100, 100] },
        ],
      },
      r: {
        a: 1,
        k: [
          { t: 0, s: [-1.8], e: [1.8], i: { x: [0.4], y: [1] }, o: { x: [0.6], y: [0] } },
          { t: half, s: [1.8], e: [-1.8], i: { x: [0.4], y: [1] }, o: { x: [0.6], y: [0] } },
          { t: opFrames, s: [-1.8] },
        ],
      },
      o: { a: 0, k: 100 },
    },
    shapes: [
      {
        ty: 'gr',
        nm: 'Banner Body Group',
        it: [
          {
            ty: 'sh',
            nm: 'Gonfalon Shield Path',
            ks: { a: 0, k: bannerOuterShape },
          },
          // Main Cloth Fill
          {
            ty: 'fl',
            nm: 'Cloth Red Fill',
            c: { a: 0, k: [br, bg, bb, 1] },
            o: { a: 0, k: 100 },
            r: 1,
          },
          // Outer Thick Dark Stroke (just like image)
          {
            ty: 'st',
            nm: 'Outer Crimson Trim',
            c: { a: 0, k: [bdr, bdg, bdb, 1] },
            o: { a: 0, k: 100 },
            w: { a: 0, k: 12 },
            lc: 2,
            lj: 2,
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
      // Inner Fine Inset Border Line
      {
        ty: 'gr',
        nm: 'Inner Gold / Dark Inset Line',
        it: [
          {
            ty: 'sh',
            nm: 'Inner Inset Path',
            ks: { a: 0, k: bannerOuterShape },
          },
          {
            ty: 'st',
            nm: 'Inset Stroke',
            c: { a: 0, k: [0.4, 0.05, 0.05, 0.8] },
            o: { a: 0, k: 80 },
            w: { a: 0, k: 4 },
            lc: 2,
            lj: 2,
          },
          {
            ty: 'tr',
            p: { a: 0, k: [0, 0] },
            a: { a: 0, k: [0, 0] },
            s: { a: 0, k: [93, 93] },
            r: { a: 0, k: 0 },
            o: { a: 0, k: 100 },
          },
        ],
      },
    ],
  });

  return layers;
}

/**
 * Creates the exact iconic Shahbaz (Achaemenid Golden Falcon / Eagle of Cyrus)
 * in pure vector paths with golden feathers, solar disc, and claws.
 */
function createShahbazEmblemLayer(index: number, opFrames: number = 60, scale: number = 100, yOff: number = 0): LottieLayer {
  const goldColor = [0.96, 0.62, 0.07, 1]; // #F59E0B / Gold
  const darkGold = [0.80, 0.45, 0.04, 1];

  return {
    ind: index,
    ty: 4,
    nm: 'نشان زرین شهباز هخامنشی (Achaemenid Shahbaz Emblem)',
    ip: 0,
    op: opFrames,
    st: 0,
    ks: {
      a: { a: 0, k: [0, 0, 0] },
      p: {
        a: 1,
        k: [
          { t: 0, s: [256, 215 + yOff, 0], e: [256, 215 + yOff, 0] },
          { t: 30, s: [256, 215 + yOff, 0], e: [256, 215 + yOff, 0] },
          { t: opFrames, s: [256, 215 + yOff, 0] },
        ],
      },
      s: {
        a: 1,
        k: [
          { t: 0, s: [scale, scale, 100], e: [scale * 1.03, scale * 0.98, 100], i: { x: [0.4, 0.4, 0.4], y: [1, 1, 1] }, o: { x: [0.6, 0.6, 0.6], y: [0, 0, 0] } },
          { t: 30, s: [scale * 1.03, scale * 0.98, 100], e: [scale, scale, 100], i: { x: [0.4, 0.4, 0.4], y: [1, 1, 1] }, o: { x: [0.6, 0.6, 0.6], y: [0, 0, 0] } },
          { t: opFrames, s: [scale, scale, 100] },
        ],
      },
      r: {
        a: 1,
        k: [
          { t: 0, s: [-1.5], e: [1.5], i: { x: [0.4], y: [1] }, o: { x: [0.6], y: [0] } },
          { t: 30, s: [1.5], e: [-1.5], i: { x: [0.4], y: [1] }, o: { x: [0.6], y: [0] } },
          { t: opFrames, s: [-1.5] },
        ],
      },
      o: { a: 0, k: 100 },
    },
    shapes: [
      // 1. Solar Disc on top of head
      {
        ty: 'gr',
        nm: 'Solar Disc',
        it: [
          {
            ty: 'el',
            nm: 'Sun Sphere',
            p: { a: 0, k: [0, -112] },
            s: { a: 0, k: [26, 26] },
          },
          {
            ty: 'fl',
            nm: 'Sun Fill',
            c: { a: 0, k: goldColor },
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
      // 2. Falcon Head and Beak
      {
        ty: 'gr',
        nm: 'Falcon Head',
        it: [
          {
            ty: 'sh',
            nm: 'Head Path',
            ks: {
              a: 0,
              k: {
                i: [[0, 0], [4, -3], [0, 0], [-3, 4]],
                o: [[-4, 3], [0, 0], [3, -4], [0, 0]],
                v: [[0, -96], [16, -92], [14, -76], [-10, -76]],
                c: true,
              },
            },
          },
          {
            ty: 'fl',
            nm: 'Head Fill',
            c: { a: 0, k: goldColor },
            o: { a: 0, k: 100 },
            r: 1,
          },
          // Beak
          {
            ty: 'sh',
            nm: 'Beak Path',
            ks: {
              a: 0,
              k: {
                i: [[0, 0], [0, 0], [0, 0]],
                o: [[0, 0], [0, 0], [0, 0]],
                v: [[14, -90], [24, -86], [15, -82]],
                c: true,
              },
            },
          },
          {
            ty: 'fl',
            nm: 'Beak Fill',
            c: { a: 0, k: darkGold },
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
      // 3. Torso with horizontal banded ribbed plates
      {
        ty: 'gr',
        nm: 'Torso Bands',
        it: [
          {
            ty: 'rc',
            nm: 'Torso Base',
            p: { a: 0, k: [0, -32] },
            s: { a: 0, k: [38, 76] },
            r: { a: 0, k: 18 },
          },
          {
            ty: 'fl',
            nm: 'Torso Fill',
            c: { a: 0, k: goldColor },
            o: { a: 0, k: 100 },
            r: 1,
          },
          // Band lines on chest
          {
            ty: 'sh',
            nm: 'Bands',
            ks: {
              a: 0,
              k: {
                i: [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0]],
                o: [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0]],
                v: [[-18, -55], [18, -55], [-18, -40], [18, -40], [-18, -25], [18, -25]],
                c: false,
              },
            },
          },
          {
            ty: 'st',
            nm: 'Band Stroke',
            c: { a: 0, k: [0.6, 0.05, 0.05, 1] }, // Dark red accent
            o: { a: 0, k: 100 },
            w: { a: 0, k: 2.5 },
            lc: 2,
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
      // 4. Spread Horizontal Wings (Left & Right with layered feathers)
      {
        ty: 'gr',
        nm: 'Spread Wings',
        it: [
          // Right Wing
          {
            ty: 'sh',
            nm: 'Right Wing Arc',
            ks: {
              a: 0,
              k: {
                i: [[-10, 0], [0, -10], [15, 0], [0, 10]],
                o: [[10, 0], [0, 10], [-15, 0], [0, -10]],
                v: [[20, -70], [110, -85], [116, -42], [20, -42]],
                c: true,
              },
            },
          },
          // Left Wing
          {
            ty: 'sh',
            nm: 'Left Wing Arc',
            ks: {
              a: 0,
              k: {
                i: [[10, 0], [0, -10], [-15, 0], [0, 10]],
                o: [[-10, 0], [0, 10], [15, 0], [0, -10]],
                v: [[-20, -70], [-110, -85], [-116, -42], [-20, -42]],
                c: true,
              },
            },
          },
          {
            ty: 'fl',
            nm: 'Wings Fill',
            c: { a: 0, k: goldColor },
            o: { a: 0, k: 100 },
            r: 1,
          },
          // Feathered lines texture on wings
          {
            ty: 'sh',
            nm: 'Wing Feather Lines',
            ks: {
              a: 0,
              k: {
                i: [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0]],
                o: [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0]],
                v: [
                  [35, -74], [105, -76],
                  [35, -60], [112, -60],
                  [-35, -74], [-105, -76],
                  [-35, -60], [-112, -60],
                ],
                c: false,
              },
            },
          },
          {
            ty: 'st',
            nm: 'Feather Stroke',
            c: { a: 0, k: [0.6, 0.05, 0.05, 1] },
            o: { a: 0, k: 100 },
            w: { a: 0, k: 2 },
            lc: 2,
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
      // 5. Tail Feathers (Flared Fan with tiles)
      {
        ty: 'gr',
        nm: 'Tail Fan',
        it: [
          {
            ty: 'sh',
            nm: 'Tail Path',
            ks: {
              a: 0,
              k: {
                i: [[0, 0], [0, 0], [0, 0], [0, 0]],
                o: [[0, 0], [0, 0], [0, 0], [0, 0]],
                v: [[-12, 10], [12, 10], [28, 48], [-28, 48]],
                c: true,
              },
            },
          },
          {
            ty: 'fl',
            nm: 'Tail Fill',
            c: { a: 0, k: goldColor },
            o: { a: 0, k: 100 },
            r: 1,
          },
          {
            ty: 'sh',
            nm: 'Tail Ribs',
            ks: {
              a: 0,
              k: {
                i: [[0, 0], [0, 0], [0, 0], [0, 0]],
                o: [[0, 0], [0, 0], [0, 0], [0, 0]],
                v: [[-10, 22], [10, 22], [-18, 35], [18, 35]],
                c: false,
              },
            },
          },
          {
            ty: 'st',
            nm: 'Tail Stroke',
            c: { a: 0, k: [0.6, 0.05, 0.05, 1] },
            o: { a: 0, k: 100 },
            w: { a: 0, k: 2 },
            lc: 2,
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
      // 6. Flared Legs with Golden Spheres / Rings
      {
        ty: 'gr',
        nm: 'Falcon Legs & Spheres',
        it: [
          // Right Leg & Ring
          {
            ty: 'sh',
            nm: 'Right Leg',
            ks: {
              a: 0,
              k: {
                i: [[0, 0], [0, 0], [0, 0], [0, 0]],
                o: [[0, 0], [0, 0], [0, 0], [0, 0]],
                v: [[14, -10], [54, 26], [42, 38], [10, 6]],
                c: true,
              },
            },
          },
          // Left Leg & Ring
          {
            ty: 'sh',
            nm: 'Left Leg',
            ks: {
              a: 0,
              k: {
                i: [[0, 0], [0, 0], [0, 0], [0, 0]],
                o: [[0, 0], [0, 0], [0, 0], [0, 0]],
                v: [[-14, -10], [-54, 26], [-42, 38], [-10, 6]],
                c: true,
              },
            },
          },
          {
            ty: 'fl',
            nm: 'Legs Fill',
            c: { a: 0, k: goldColor },
            o: { a: 0, k: 100 },
            r: 1,
          },
          // Right Sphere
          {
            ty: 'el',
            nm: 'Right Sphere',
            p: { a: 0, k: [60, 36] },
            s: { a: 0, k: [22, 22] },
          },
          // Left Sphere
          {
            ty: 'el',
            nm: 'Left Sphere',
            p: { a: 0, k: [-60, 36] },
            s: { a: 0, k: [22, 22] },
          },
          {
            ty: 'fl',
            nm: 'Spheres Fill',
            c: { a: 0, k: goldColor },
            o: { a: 0, k: 100 },
            r: 1,
          },
          // Zigzag lines on legs (Achaemenid motif)
          {
            ty: 'sh',
            nm: 'Leg Zigzags',
            ks: {
              a: 0,
              k: {
                i: [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0]],
                o: [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0]],
                v: [[22, 0], [32, 10], [24, 18], [36, 26], [-22, 0], [-32, 10], [-24, 18], [-36, 26]],
                c: false,
              },
            },
          },
          {
            ty: 'st',
            nm: 'Zigzag Stroke',
            c: { a: 0, k: [0.6, 0.05, 0.05, 1] },
            o: { a: 0, k: 100 },
            w: { a: 0, k: 2 },
            lc: 2,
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
    ],
  };
}

/**
 * Creates Faravahar (Winged Sun / Man) Emblem Layer
 */
function createFaravaharEmblemLayer(index: number, opFrames: number = 60, scale: number = 100, yOff: number = 0): LottieLayer {
  const goldColor = [0.96, 0.62, 0.07, 1];

  return {
    ind: index,
    ty: 4,
    nm: 'نشان زرین فروهر (Faravahar Emblem)',
    ip: 0,
    op: opFrames,
    st: 0,
    ks: {
      a: { a: 0, k: [0, 0, 0] },
      p: { a: 0, k: [256, 210 + yOff, 0] },
      s: { a: 0, k: [scale, scale, 100] },
      r: { a: 0, k: 0 },
      o: { a: 0, k: 100 },
    },
    shapes: [
      {
        ty: 'gr',
        nm: 'Faravahar Group',
        it: [
          // Center Ring
          {
            ty: 'el',
            nm: 'Center Ring',
            p: { a: 0, k: [0, 0] },
            s: { a: 0, k: [46, 46] },
          },
          {
            ty: 'st',
            nm: 'Ring Stroke',
            c: { a: 0, k: goldColor },
            o: { a: 0, k: 100 },
            w: { a: 0, k: 6 },
          },
          // Left Wing
          {
            ty: 'sh',
            nm: 'Left Wing',
            ks: {
              a: 0,
              k: {
                i: [[0, 0], [0, 0], [0, 0]],
                o: [[0, 0], [0, 0], [0, 0]],
                v: [[-24, -10], [-120, -35], [-24, 18]],
                c: true,
              },
            },
          },
          // Right Wing
          {
            ty: 'sh',
            nm: 'Right Wing',
            ks: {
              a: 0,
              k: {
                i: [[0, 0], [0, 0], [0, 0]],
                o: [[0, 0], [0, 0], [0, 0]],
                v: [[24, -10], [120, -35], [24, 18]],
                c: true,
              },
            },
          },
          {
            ty: 'fl',
            nm: 'Wings Fill',
            c: { a: 0, k: goldColor },
            o: { a: 0, k: 100 },
            r: 1,
          },
          // Torso & Crown
          {
            ty: 'el',
            nm: 'Head',
            p: { a: 0, k: [0, -38] },
            s: { a: 0, k: [22, 22] },
          },
          {
            ty: 'fl',
            nm: 'Head Fill',
            c: { a: 0, k: goldColor },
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
    ],
  };
}

/**
 * Creates Custom Uploaded Image Emblem Layer inside the Lottie Flag
 */
function createCustomImageEmblemLayer(
  index: number,
  assetId: string,
  opFrames: number = 60,
  scale: number = 100,
  yOff: number = 0
): LottieLayer {
  return {
    ind: index,
    ty: 2, // Image Layer
    nm: 'تصویر / لوگوی اختصاصی روی پرچم (Custom Image)',
    cl: 'png',
    refId: assetId,
    ip: 0,
    op: opFrames,
    st: 0,
    ks: {
      a: { a: 0, k: [100, 100, 0] },
      p: {
        a: 1,
        k: [
          { t: 0, s: [256, 215 + yOff, 0], e: [256, 215 + yOff, 0] },
          { t: 30, s: [256, 215 + yOff, 0], e: [256, 215 + yOff, 0] },
          { t: opFrames, s: [256, 215 + yOff, 0] },
        ],
      },
      s: {
        a: 1,
        k: [
          { t: 0, s: [scale, scale, 100], e: [scale * 1.02, scale * 0.98, 100], i: { x: [0.4, 0.4, 0.4], y: [1, 1, 1] }, o: { x: [0.6, 0.6, 0.6], y: [0, 0, 0] } },
          { t: 30, s: [scale * 1.02, scale * 0.98, 100], e: [scale, scale, 100], i: { x: [0.4, 0.4, 0.4], y: [1, 1, 1] }, o: { x: [0.6, 0.6, 0.6], y: [0, 0, 0] } },
          { t: opFrames, s: [scale, scale, 100] },
        ],
      },
      r: {
        a: 1,
        k: [
          { t: 0, s: [-1.5], e: [1.5], i: { x: [0.4], y: [1] }, o: { x: [0.6], y: [0] } },
          { t: 30, s: [1.5], e: [-1.5], i: { x: [0.4], y: [1] }, o: { x: [0.6], y: [0] } },
          { t: opFrames, s: [-1.5] },
        ],
      },
      o: { a: 0, k: 100 },
    },
  };
}

/**
 * Creates standard wavy horizontal flying flag layer
 */
export function createWavyFlagLayer(
  name: string,
  colorHex: string,
  yOffset: number = 0,
  stripeHeight: number = 70,
  flagWidth: number = 280,
  index: number = 1,
  opFrames: number = 60
): LottieLayer {
  const [r, g, b] = hexToRgb(colorHex);

  const half = Math.floor(opFrames / 2);
  const topY = 140 + yOffset;
  const botY = topY + stripeHeight;
  const leftX = 140;
  const rightX = leftX + flagWidth;
  const midX = leftX + flagWidth * 0.5;

  const kf0 = {
    i: [[0, 0], [-30, 0], [0, 0], [0, 0], [30, 0], [0, 0]],
    o: [[0, 0], [30, 0], [0, 0], [0, 0], [-30, 0], [0, 0]],
    v: [[leftX, topY], [midX, topY - 14], [rightX, topY + 12], [rightX, botY + 12], [midX, botY - 14], [leftX, botY]],
    c: true,
  };

  const kf1 = {
    i: [[0, 0], [-30, 0], [0, 0], [0, 0], [30, 0], [0, 0]],
    o: [[0, 0], [30, 0], [0, 0], [0, 0], [-30, 0], [0, 0]],
    v: [[leftX, topY], [midX, topY + 14], [rightX, topY - 12], [rightX, botY - 12], [midX, botY + 14], [leftX, botY]],
    c: true,
  };

  const kf2 = {
    i: [[0, 0], [-30, 0], [0, 0], [0, 0], [30, 0], [0, 0]],
    o: [[0, 0], [30, 0], [0, 0], [0, 0], [-30, 0], [0, 0]],
    v: [[leftX, topY], [midX, topY - 14], [rightX, topY + 12], [rightX, botY + 12], [midX, botY - 14], [leftX, botY]],
    c: true,
  };

  return {
    ind: index,
    ty: 4,
    nm: name,
    ip: 0,
    op: opFrames,
    st: 0,
    ks: {
      a: { a: 0, k: [0, 0, 0] },
      p: { a: 0, k: [0, 0, 0] },
      s: { a: 0, k: [100, 100, 100] },
      r: { a: 0, k: 0 },
      o: { a: 0, k: 100 },
    },
    shapes: [
      {
        ty: 'gr',
        nm: 'Flag Stripe Group',
        it: [
          {
            ty: 'sh',
            nm: 'Wave Stripe Path',
            ks: {
              a: 1,
              k: [
                { t: 0, s: [kf0], e: [kf1], i: { x: [0.4], y: [1] }, o: { x: [0.6], y: [0] } },
                { t: half, s: [kf1], e: [kf2], i: { x: [0.4], y: [1] }, o: { x: [0.6], y: [0] } },
                { t: opFrames, s: [kf2] },
              ],
            },
          },
          {
            ty: 'fl',
            nm: 'Stripe Fill',
            c: { a: 0, k: [r, g, b, 1] },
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
    ],
  };
}

/**
 * Builds a complete Flag Animated Sticker Animation with customizable shapes (Imperial Gonfalon / Standard Flag),
 * colors, emblems (Shahbaz, Faravahar, Lion Sun, Star, Custom Image / Photo), and poles.
 */
export function buildAnimatedFlagSticker(config: FlagCustomizerConfig): LottieAnimation {
  const opFrames = 60;
  const layers: LottieLayer[] = [];
  const assets: any[] = [];
  let layerInd = 1;

  const style = config.bannerStyle || 'gonfalon-imperial';
  const emblemScale = config.emblemScale || 100;
  const emblemYOff = config.emblemYOffset || 0;

  // Handle Custom Uploaded Image / Photo Asset
  let customAssetId = '';
  if (config.emblemImageDataUrl && config.emblemSvgOrType === 'custom-image') {
    customAssetId = 'image_custom_flag_emblem';
    assets.push({
      id: customAssetId,
      w: 200,
      h: 200,
      u: '',
      p: config.emblemImageDataUrl,
      e: 1,
    });
  }

  if (style === 'gonfalon-imperial') {
    // 1. Imperial 5-Tooth Gonfalon Banner (Like User's Uploaded Screenshot!)
    const bannerLayers = createImperialGonfalonLayers(config, opFrames);
    layers.push(...bannerLayers);
    layerInd = layers.length + 1;

    // 2. Add Selected Emblem onto the banner
    const emblem = config.emblemSvgOrType || 'shahbaz';

    if (emblem === 'shahbaz') {
      layers.push(createShahbazEmblemLayer(layerInd++, opFrames, emblemScale, emblemYOff));
    } else if (emblem === 'faravahar') {
      layers.push(createFaravaharEmblemLayer(layerInd++, opFrames, emblemScale, emblemYOff));
    } else if (emblem === 'custom-image' && customAssetId) {
      layers.push(createCustomImageEmblemLayer(layerInd++, customAssetId, opFrames, emblemScale, emblemYOff));
    } else if (emblem === 'star') {
      const [er, eg, eb] = hexToRgb(config.emblemColor || '#F59E0B');
      layers.push({
        ind: layerInd++,
        ty: 4,
        nm: 'ستاره طلایی (Golden Star)',
        ip: 0,
        op: opFrames,
        st: 0,
        ks: {
          a: { a: 0, k: [0, 0, 0] },
          p: { a: 0, k: [256, 210 + emblemYOff, 0] },
          s: { a: 0, k: [emblemScale, emblemScale, 100] },
          r: { a: 0, k: 0 },
          o: { a: 0, k: 100 },
        },
        shapes: [
          {
            ty: 'gr',
            nm: 'Star',
            it: [
              {
                ty: 'sr',
                nm: 'Star',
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
                nm: 'Fill',
                c: { a: 0, k: [er, eg, eb, 1] },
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
        ],
      });
    } else if (emblem === 'text') {
      const text = config.emblemText || 'ایران';
      const [er, eg, eb] = hexToRgb(config.emblemColor || '#F59E0B');
      layers.push({
        ind: layerInd++,
        ty: 5,
        nm: `کتیبه: ${text}`,
        ip: 0,
        op: opFrames,
        st: 0,
        ks: {
          a: { a: 0, k: [0, 0, 0] },
          p: { a: 0, k: [256, 220 + emblemYOff, 0] },
          s: { a: 0, k: [emblemScale, emblemScale, 100] },
          r: { a: 0, k: 0 },
          o: { a: 0, k: 100 },
        },
        t: {
          d: {
            k: [
              {
                s: {
                  s: 32,
                  f: 'Vazirmatn, Arial, sans-serif',
                  t: text,
                  ca: 0,
                  j: 2,
                  tr: 0,
                  lh: 38,
                  ls: 0,
                  fc: [er, eg, eb],
                  sc: [0, 0, 0],
                  sw: 1,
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
  } else {
    // Standard Horizontal Wavy Flag
    const flagWidth = 270;
    const flagTotalHeight = 180;
    const leftX = 140;
    const topY = 140;

    // Pole
    if (config.hasPole !== false) {
      const [pr, pg, pb] = hexToRgb(config.poleColor || '#CBD5E1');
      const [gr, gg, gb] = hexToRgb(config.poleFinialColor || '#F59E0B');

      layers.push({
        ind: layerInd++,
        ty: 4,
        nm: 'میله پرچم (Flagpole)',
        ip: 0,
        op: opFrames,
        st: 0,
        ks: {
          a: { a: 0, k: [0, 0, 0] },
          p: { a: 0, k: [leftX - 6, 260, 0] },
          s: { a: 0, k: [100, 100, 100] },
          r: { a: 0, k: 0 },
          o: { a: 0, k: 100 },
        },
        shapes: [
          {
            ty: 'gr',
            nm: 'Pole Shaft',
            it: [
              {
                ty: 'rc',
                nm: 'Pole Base',
                p: { a: 0, k: [0, 0] },
                s: { a: 0, k: [12, 340] },
                r: { a: 0, k: 6 },
              },
              {
                ty: 'fl',
                nm: 'Pole Fill',
                c: { a: 0, k: [pr, pg, pb, 1] },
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
        ],
      });

      // Gold Finial
      layers.push({
        ind: layerInd++,
        ty: 4,
        nm: 'کلاهک طلایی (Finial)',
        ip: 0,
        op: opFrames,
        st: 0,
        ks: {
          a: { a: 0, k: [0, 0, 0] },
          p: { a: 0, k: [leftX - 6, topY - 50, 0] },
          s: { a: 0, k: [100, 100, 100] },
          r: { a: 0, k: 0 },
          o: { a: 0, k: 100 },
        },
        shapes: [
          {
            ty: 'gr',
            nm: 'Finial',
            it: [
              {
                ty: 'el',
                nm: 'Ball',
                p: { a: 0, k: [0, 0] },
                s: { a: 0, k: [26, 26] },
              },
              {
                ty: 'fl',
                nm: 'Gold Fill',
                c: { a: 0, k: [gr, gg, gb, 1] },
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
        ],
      });
    }

    // Flag stripes
    if (config.flagType === 'tricolor-horizontal') {
      const c1 = config.colors[0] || '#22C55E';
      const c2 = config.colors[1] || '#FFFFFF';
      const c3 = config.colors[2] || '#EF4444';
      const stripeH = flagTotalHeight / 3;

      layers.push(createWavyFlagLayer('نوار بالا', c1, 0, stripeH, flagWidth, layerInd++, opFrames));
      layers.push(createWavyFlagLayer('نوار میانه', c2, stripeH, stripeH, flagWidth, layerInd++, opFrames));
      layers.push(createWavyFlagLayer('نوار پایین', c3, stripeH * 2, stripeH, flagWidth, layerInd++, opFrames));
    } else {
      const c1 = config.colors[0] || '#B91C1C';
      layers.push(createWavyFlagLayer('پارچه پرچم', c1, 0, flagTotalHeight, flagWidth, layerInd++, opFrames));
    }

    // Emblem
    const emblem = config.emblemSvgOrType || 'shahbaz';
    if (emblem === 'shahbaz') {
      layers.push(createShahbazEmblemLayer(layerInd++, opFrames, 75, -20));
    } else if (emblem === 'custom-image' && customAssetId) {
      layers.push(createCustomImageEmblemLayer(layerInd++, customAssetId, opFrames, 70, -20));
    }
  }

  return {
    v: '5.7.4',
    fr: 60,
    ip: 0,
    op: opFrames,
    w: 512,
    h: 512,
    nm: 'Imperial Shahbaz Flag Banner',
    ddd: 0,
    assets,
    fonts: {
      list: [
        {
          fName: 'Vazirmatn',
          fFamily: 'Vazirmatn, Arial, sans-serif',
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
