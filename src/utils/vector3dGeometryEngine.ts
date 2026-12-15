import { LottieLayer, LottieShapeItem, LottieTransform } from '../types/tgs';
import { hexToRgb, rgbToHex } from './tgsConverter';

export type Vector3DMaterialType = 
  | 'crystal'     // 💎 شفافیت، کریستال الماس، شکست نور و درخشش فیروزه‌ای/سفید
  | 'glass'       // 🪞 شیشه رفلکتیو با شفافیت و هایلایت نرم
  | 'gold'        // 👑 طلای لوکس متالیک با رفلکس‌های براق زرد و کهربایی
  | 'chrome'      // ⚡ کروم و نقره آینه‌ای فوق‌براق
  | 'ruby'        // ❤️ یاقوت سرخ شفاف با شکست نور کریستالی
  | 'emerald'     // 💚 زمرد درخشان با سطوح چندوجهی
  | 'inherit';    // 🎨 حفظ دقیق متریال و گرادیان‌های لایه قبلی

export interface Vector3DFacetOptions {
  material: Vector3DMaterialType;
  extrudeDepth: number; // 0 to 40 (3D thickness)
  bevelSize: number;    // 0 to 24 (bevel rim highlight width)
  facetCuts: boolean;   // Draw internal 3D diamond/gemstone facets
  enableShineSweep: boolean; // Moving specular reflection glint
  enable3DMotion: boolean;   // Subtle 3D tilt / wobble keyframes
  customColorHex?: string;   // Optional base color tint
}

export interface PathContour {
  v: number[][]; // Vertices [[x, y], ...]
  i: number[][]; // In tangents
  o: number[][]; // Out tangents
  c: boolean;    // Closed
  bounds: { minX: number; minY: number; maxX: number; maxY: number; width: number; height: number; cx: number; cy: number };
}

/**
 * Computes bounding box and center of a bezier path contour
 */
export function computeContourBounds(v: number[][]): {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
  cx: number;
  cy: number;
} {
  if (!v || v.length === 0) {
    return { minX: -100, minY: -100, maxX: 100, maxY: 100, width: 200, height: 200, cx: 0, cy: 0 };
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const pt of v) {
    if (pt && typeof pt[0] === 'number') {
      if (pt[0] < minX) minX = pt[0];
      if (pt[0] > maxX) maxX = pt[0];
      if (pt[1] < minY) minY = pt[1];
      if (pt[1] > maxY) maxY = pt[1];
    }
  }
  if (!isFinite(minX)) minX = -100;
  if (!isFinite(maxX)) maxX = 100;
  if (!isFinite(minY)) minY = -100;
  if (!isFinite(maxY)) maxY = 100;
  const width = Math.max(1, maxX - minX);
  const height = Math.max(1, maxY - minY);
  return {
    minX,
    minY,
    maxX,
    maxY,
    width,
    height,
    cx: (minX + maxX) / 2,
    cy: (minY + maxY) / 2,
  };
}

/**
 * Extracts primary vector path contour(s) from a collection of Lottie shape items
 */
export function extractVectorContoursFromShapes(shapes: LottieShapeItem[]): PathContour[] {
  const contours: PathContour[] = [];

  function scan(items: any[]) {
    if (!items || !Array.isArray(items)) return;
    for (const it of items) {
      if (!it) continue;
      // Native shape path 'sh'
      if (it.ty === 'sh' && it.ks && it.ks.k) {
        const rawK = it.ks.k.v ? it.ks.k : (Array.isArray(it.ks.k) ? it.ks.k[0]?.s?.[0] || it.ks.k[0] : null);
        if (rawK && Array.isArray(rawK.v) && rawK.v.length >= 3) {
          const v = rawK.v.map((pt: any) => [Number(pt[0]) || 0, Number(pt[1]) || 0]);
          const i = Array.isArray(rawK.i) ? rawK.i.map((pt: any) => [Number(pt[0]) || 0, Number(pt[1]) || 0]) : v.map(() => [0, 0]);
          const o = Array.isArray(rawK.o) ? rawK.o.map((pt: any) => [Number(pt[0]) || 0, Number(pt[1]) || 0]) : v.map(() => [0, 0]);
          contours.push({
            v,
            i,
            o,
            c: rawK.c !== undefined ? Boolean(rawK.c) : true,
            bounds: computeContourBounds(v),
          });
        }
      } else if (it.ty === 'rc') {
        // Rectangle
        const s = it.s?.k || [160, 160];
        const p = it.p?.k || [0, 0];
        const halfW = (s[0] || 160) / 2;
        const halfH = (s[1] || 160) / 2;
        const cx = p[0] || 0;
        const cy = p[1] || 0;
        const v = [
          [cx - halfW, cy - halfH],
          [cx + halfW, cy - halfH],
          [cx + halfW, cy + halfH],
          [cx - halfW, cy + halfH],
        ];
        contours.push({
          v,
          i: [[0, 0], [0, 0], [0, 0], [0, 0]],
          o: [[0, 0], [0, 0], [0, 0], [0, 0]],
          c: true,
          bounds: computeContourBounds(v),
        });
      } else if (it.ty === 'el') {
        // Ellipse
        const s = it.s?.k || [180, 180];
        const p = it.p?.k || [0, 0];
        const rx = (s[0] || 180) / 2;
        const ry = (s[1] || 180) / 2;
        const k = 0.552284749831;
        const cx = p[0] || 0;
        const cy = p[1] || 0;
        const v = [
          [cx, cy - ry],
          [cx + rx, cy],
          [cx, cy + ry],
          [cx - rx, cy],
        ];
        const i = [
          [-rx * k, 0],
          [0, -ry * k],
          [rx * k, 0],
          [0, ry * k],
        ];
        const o = [
          [rx * k, 0],
          [0, ry * k],
          [-rx * k, 0],
          [0, -ry * k],
        ];
        contours.push({
          v,
          i,
          o,
          c: true,
          bounds: computeContourBounds(v),
        });
      } else if (it.ty === 'gr' && it.it) {
        scan(it.it);
      }
    }
  }

  scan(shapes);

  // If no shape paths were found, provide diamond polygon fallback
  if (contours.length === 0) {
    const v = [[0, -110], [95, -20], [0, 110], [-95, -20]];
    contours.push({
      v,
      i: [[0, 0], [0, 0], [0, 0], [0, 0]],
      o: [[0, 0], [0, 0], [0, 0], [0, 0]],
      c: true,
      bounds: computeContourBounds(v),
    });
  }

  return contours;
}

/**
 * Scales, centers, and offsets a path contour
 */
export function transformContour(
  contour: PathContour,
  scale: number = 1.0,
  offsetX: number = 0,
  offsetY: number = 0,
  pivotX?: number,
  pivotY?: number
): PathContour {
  const px = pivotX !== undefined ? pivotX : contour.bounds.cx;
  const py = pivotY !== undefined ? pivotY : contour.bounds.cy;

  const newV = contour.v.map((pt) => [
    (pt[0] - px) * scale + px + offsetX,
    (pt[1] - py) * scale + py + offsetY,
  ]);
  const newI = contour.i.map((pt) => [pt[0] * scale, pt[1] * scale]);
  const newO = contour.o.map((pt) => [pt[0] * scale, pt[1] * scale]);

  return {
    v: newV,
    i: newI,
    o: newO,
    c: contour.c,
    bounds: computeContourBounds(newV),
  };
}

/**
 * Generates internal diamond facet division lines from a contour.
 * Like the user diagram:
 *       ◇
 *      / \
 *     /   \
 *    /_____\
 * Connecting the apex, side vertices, and table facets to create 3D gemstone refraction facets.
 */
export function generateFacetInternalPaths(contour: PathContour): LottieShapeItem[] {
  const { cx, cy, minX, maxX, minY, maxY, width, height } = contour.bounds;
  const facetShapes: LottieShapeItem[] = [];

  // 1. Inset Table facet contour (top facet of gemstone/bevel)
  const insetContour = transformContour(contour, 0.52, 0, -height * 0.08, cx, cy);

  facetShapes.push({
    ty: 'sh',
    nm: 'Facet Table Cut',
    ks: {
      a: 0,
      k: {
        i: insetContour.i,
        o: insetContour.o,
        v: insetContour.v,
        c: insetContour.c,
      },
    },
  });

  // 2. Facet Division Ribs (connecting outer vertices to inner table vertices)
  const vertexCount = Math.min(contour.v.length, insetContour.v.length);
  const ribVertices: number[][][] = [];

  for (let i = 0; i < vertexCount; i += Math.max(1, Math.floor(vertexCount / 8))) {
    const outerPt = contour.v[i];
    const innerPt = insetContour.v[i];
    if (outerPt && innerPt) {
      ribVertices.push([outerPt, innerPt]);
    }
  }

  for (let idx = 0; idx < ribVertices.length; idx++) {
    const [p1, p2] = ribVertices[idx];
    facetShapes.push({
      ty: 'sh',
      nm: `Facet Edge ${idx + 1}`,
      ks: {
        a: 0,
        k: {
          i: [[0, 0], [0, 0]],
          o: [[0, 0], [0, 0]],
          v: [p1, p2],
          c: false,
        },
      },
    });
  }

  return facetShapes;
}

/**
 * Detects whether a Lottie layer already contains 3D styling, facets, bevels, or material gradients
 */
export function detectLayer3DFeatures(layer: LottieLayer): {
  is3D: boolean;
  hasBevel: boolean;
  hasMaterialGradient: boolean;
  hasFacets: boolean;
  hasShineGlint: boolean;
  detectedMaterial: Vector3DMaterialType;
  primaryGradient?: any;
  summary: string;
} {
  let hasBevel = false;
  let hasMaterialGradient = false;
  let hasFacets = false;
  let hasShineGlint = false;
  let detectedMaterial: Vector3DMaterialType = 'crystal';
  let primaryGradient: any = null;

  if (layer.ddd === 1 || layer.ks?.rx || layer.ks?.ry || layer.ks?.rz) {
    hasBevel = true;
  }

  function inspect(items: any[]) {
    if (!items || !Array.isArray(items)) return;
    for (const it of items) {
      if (!it) continue;
      const nm = (it.nm || '').toLowerCase();
      if (/\b(facet|facets|crown|table|depth|rim)\b/i.test(nm) || /چندوجهی|ضخامت|عمق/.test(nm)) {
        hasFacets = true;
      }
      if (/\b(bevel|highlight|3d)\b/i.test(nm) || /پخ/.test(nm)) {
        if (it.ty === 'st' && (it.w?.k > 3 || (Array.isArray(it.w?.k) && it.w?.k[0] > 3))) {
          hasBevel = true;
        }
      }
      if (/\b(glint|shine|sparkle|highlight)\b/i.test(nm)) {
        hasShineGlint = true;
      }
      if (it.ty === 'gf' || it.ty === 'gs') {
        hasMaterialGradient = true;
        if (!primaryGradient) primaryGradient = it;
        const gArray = it.g?.k?.k || it.g?.k;
        if (Array.isArray(gArray)) {
          // Check for gold or chrome or crystal colors
          const r = gArray[1];
          const g = gArray[2];
          const b = gArray[3];
          if (r > 0.8 && g > 0.6 && b < 0.3) {
            detectedMaterial = 'gold';
          } else if (r < 0.3 && g > 0.7 && b > 0.8) {
            detectedMaterial = 'crystal';
          } else if (r > 0.8 && g < 0.3 && b < 0.4) {
            detectedMaterial = 'ruby';
          } else if (r < 0.3 && g > 0.8 && b < 0.5) {
            detectedMaterial = 'emerald';
          }
        }
      }
      if (it.ty === 'gr' && it.it) {
        inspect(it.it);
      }
    }
  }

  if (layer.shapes) {
    inspect(layer.shapes);
  }

  const is3D = hasFacets || hasBevel || hasMaterialGradient || layer.ddd === 1;

  let summary = 'لایه دو بعدی معمولی';
  if (hasFacets && hasMaterialGradient) {
    summary = 'هندسه سه‌بعدی چندوجهی (3D Faceted Mesh) با گرادیان متریال کریستال/فلز';
  } else if (hasBevel && hasMaterialGradient) {
    summary = 'دارای پخ لبه‌ها (3D Bevel) و متریال گرادیان نوری';
  } else if (hasMaterialGradient) {
    summary = 'متریال نوری با گرادیان انعکاس و شکست نور';
  } else if (is3D) {
    summary = 'لایه با تنظیمات زاویه و چرخش سه‌بعدی';
  }

  return {
    is3D,
    hasBevel,
    hasMaterialGradient,
    hasFacets,
    hasShineGlint,
    detectedMaterial,
    primaryGradient,
    summary,
  };
}

/**
 * Returns gradient stop array [pos, r, g, b, ...] for specific 3D materials
 */
export function getMaterialGradientStops(material: Vector3DMaterialType, customColorHex?: string): number[] {
  if (customColorHex && material === 'inherit') {
    const [r, g, b] = hexToRgb(customColorHex);
    return [
      0.0, Math.min(1, r * 1.3), Math.min(1, g * 1.3), Math.min(1, b * 1.3),
      0.4, r, g, b,
      0.7, Math.max(0, r * 0.75), Math.max(0, g * 0.75), Math.max(0, b * 0.75),
      1.0, Math.max(0, r * 0.4), Math.max(0, g * 0.4), Math.max(0, b * 0.4),
    ];
  }

  switch (material) {
    case 'crystal':
      // 💎 Diamond Crystal: pure refraction with cyan / ice white / specular peaks
      return [
        0.0, 1.0, 1.0, 1.0,          // Specular white apex highlight
        0.25, 0.88, 0.98, 1.0,       // Ice blue
        0.55, 0.35, 0.82, 0.95,      // Vibrant diamond cyan
        0.80, 0.12, 0.58, 0.82,      // Deep refraction blue
        1.0, 0.05, 0.32, 0.55,       // Crystal depth shadow
      ];
    case 'glass':
      // 🪞 Frosted / Reflective Glass: crisp high-specular rim, caustic soft gradient
      return [
        0.0, 1.0, 1.0, 1.0,
        0.3, 0.93, 0.96, 1.0,
        0.65, 0.82, 0.88, 0.95,
        1.0, 0.65, 0.75, 0.85,
      ];
    case 'gold':
      // 👑 3D Metallic Gold: high-contrast multi-stop specular chrome
      return [
        0.0, 1.0, 0.96, 0.72,        // Bright gold glint (#FFF5B8)
        0.25, 0.96, 0.76, 0.15,      // Rich amber gold (#F5C226)
        0.5, 0.82, 0.52, 0.05,       // Warm brass (#D1840D)
        0.75, 0.98, 0.85, 0.35,      // Secondary specular reflection (#FAE059)
        1.0, 0.52, 0.28, 0.02,       // Deep metallic groove (#854705)
      ];
    case 'chrome':
      // ⚡ Chrome / Mirror Silver: ultra-reflective horizon line
      return [
        0.0, 1.0, 1.0, 1.0,
        0.35, 0.82, 0.88, 0.95,
        0.48, 0.45, 0.52, 0.60,      // Horizon line cut
        0.52, 0.95, 0.98, 1.0,       // Ground bounce reflection
        1.0, 0.55, 0.62, 0.70,
      ];
    case 'ruby':
      // ❤️ Ruby Crystal: rich crimson with specular fire highlights
      return [
        0.0, 1.0, 0.85, 0.90,
        0.3, 0.95, 0.15, 0.28,
        0.7, 0.72, 0.05, 0.18,
        1.0, 0.35, 0.02, 0.08,
      ];
    case 'emerald':
      // 💚 Emerald Gem: deep vivid green with crystalline reflection
      return [
        0.0, 0.85, 1.0, 0.92,
        0.35, 0.12, 0.85, 0.42,
        0.7, 0.05, 0.58, 0.26,
        1.0, 0.02, 0.32, 0.12,
      ];
    default:
      return [
        0.0, 1.0, 1.0, 1.0,
        0.4, 0.25, 0.75, 0.95,
        0.8, 0.10, 0.50, 0.80,
        1.0, 0.05, 0.25, 0.50,
      ];
  }
}

/**
 * Builds a complete 3D Facet & Crystal Geometry Layer from ANY vector shape,
 * implementing the exact pipeline:
 * SVG Shape → Mesh / 3D Facets → Crystal Material → Lighting + Reflection → Camera Animation
 */
export function convertVectorTo3DFacetGeometry(
  vectorShapes: LottieShapeItem[],
  layerIndex: number,
  layerName: string,
  options: Vector3DFacetOptions
): LottieLayer {
  const contours = extractVectorContoursFromShapes(vectorShapes);
  const primaryContour = contours[0];
  const { minX, minY, maxX, maxY, cx, cy, width, height } = primaryContour.bounds;

  const extrudeDepth = Math.max(2, Math.min(40, options.extrudeDepth));
  const bevelSize = Math.max(1, Math.min(24, options.bevelSize));

  // Light angle: top-left Key Light (-45 degrees)
  const lightDirX = -Math.cos(Math.PI / 4);
  const lightDirY = -Math.sin(Math.PI / 4);
  const depthOffsetX = -lightDirX * (extrudeDepth * 0.7);
  const depthOffsetY = -lightDirY * (extrudeDepth * 0.7);

  // 1. DEPTH FACET (3D Extrusion Back Wall)
  const depthContour = transformContour(primaryContour, 0.98, depthOffsetX, depthOffsetY, cx, cy);
  const depthGradientStops = [
    0.0, 0.08, 0.15, 0.25,
    0.5, 0.04, 0.08, 0.15,
    1.0, 0.02, 0.04, 0.08,
  ];

  const depthGroup: LottieShapeItem = {
    ty: 'gr',
    nm: '3D Extrusion Depth (ضخامت و عمق)',
    it: [
      {
        ty: 'sh',
        nm: 'Depth Contour',
        ks: {
          a: 0,
          k: {
            i: depthContour.i,
            o: depthContour.o,
            v: depthContour.v,
            c: depthContour.c,
          },
        },
      },
      {
        ty: 'gf',
        nm: 'Depth Occlusion Fill',
        o: { a: 0, k: 90 },
        r: 1,
        g: {
          p: 3,
          k: {
            a: 0,
            k: depthGradientStops,
          },
        },
        s: { a: 0, k: [cx - width * 0.4, cy - height * 0.4] },
        e: { a: 0, k: [cx + width * 0.5, cy + height * 0.5] },
        t: 1, // Linear gradient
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
  };

  // 2. MAIN FRONT CRYSTAL / MATERIAL FACET
  const materialStops = getMaterialGradientStops(options.material, options.customColorHex);
  const pCount = materialStops.length / 4;

  const frontFaceGroup: LottieShapeItem = {
    ty: 'gr',
    nm: '3D Main Material Facet (بدنه و متریال اصلی)',
    it: [
      {
        ty: 'sh',
        nm: 'Front Face Contour',
        ks: {
          a: 0,
          k: {
            i: primaryContour.i,
            o: primaryContour.o,
            v: primaryContour.v,
            c: primaryContour.c,
          },
        },
      },
      {
        ty: 'gf',
        nm: '3D Crystal Material Gradient',
        o: { a: 0, k: options.material === 'glass' ? 82 : 96 },
        r: 1,
        g: {
          p: pCount,
          k: {
            a: 0,
            k: materialStops,
          },
        },
        s: { a: 0, k: [minX + width * 0.1, minY + height * 0.1] },
        e: { a: 0, k: [maxX - width * 0.05, maxY - height * 0.05] },
        t: 1, // Linear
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
  };

  // 3. INTERNAL DIAMOND FACET CUTS (if enabled)
  const internalFacets: LottieShapeItem[] = [];
  if (options.facetCuts) {
    const facetCutPaths = generateFacetInternalPaths(primaryContour);
    internalFacets.push({
      ty: 'gr',
      nm: '3D Gemstone Facet Cuts (برش‌های کریستالی)',
      it: [
        ...facetCutPaths,
        {
          ty: 'st',
          nm: 'Facet Refraction Edge Stroke',
          c: { a: 0, k: [1, 1, 1, 0.75] }, // White highlight facet lines
          o: { a: 0, k: 75 },
          w: { a: 0, k: Math.max(1.5, bevelSize * 0.25) },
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
    });
  }

  // 4. 3D BEVEL RIM (پخ لبه‌ها با نورپردازی هایلایت و سایه)
  const bevelHighlightGroup: LottieShapeItem = {
    ty: 'gr',
    nm: '3D Bevel Highlight (پخ لبه با بازتاب نوری)',
    it: [
      {
        ty: 'sh',
        nm: 'Bevel Contour',
        ks: {
          a: 0,
          k: {
            i: primaryContour.i,
            o: primaryContour.o,
            v: primaryContour.v,
            c: primaryContour.c,
          },
        },
      },
      {
        ty: 'st',
        nm: 'Bevel Specular Stroke',
        c: { a: 0, k: [1, 1, 1, 0.95] }, // White specular rim
        o: { a: 0, k: 90 },
        w: { a: 0, k: bevelSize },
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
  };

  // 5. SPECULAR LIGHTING SHINE SWEEP (انعکاس متحرک نور روی سطح)
  const shineSweepGroup: LottieShapeItem[] = [];
  if (options.enableShineSweep) {
    const shineWidth = Math.max(20, width * 0.25);
    const startX = minX - width * 0.4;
    const endX = maxX + width * 0.4;

    shineSweepGroup.push({
      ty: 'gr',
      nm: 'Specular Lighting Sweep (درخشش و بازتاب نور متحرک)',
      it: [
        {
          ty: 'sh',
          nm: 'Shine Beam Path',
          ks: {
            a: 0,
            k: {
              i: [[0, 0], [0, 0], [0, 0], [0, 0]],
              o: [[0, 0], [0, 0], [0, 0], [0, 0]],
              v: [
                [-shineWidth * 0.8, -height * 0.8],
                [shineWidth * 0.4, -height * 0.8],
                [shineWidth * 0.8, height * 0.8],
                [-shineWidth * 0.4, height * 0.8],
              ],
              c: true,
            },
          },
        },
        {
          ty: 'fl',
          nm: 'Shine Fill',
          c: { a: 0, k: [1, 1, 1, 0.4] },
          o: {
            a: 1,
            k: [
              { t: 0, s: [0], e: [45], i: { x: [0.3], y: [1] }, o: { x: [0.7], y: [0] } },
              { t: 25, s: [45], e: [0], i: { x: [0.3], y: [1] }, o: { x: [0.7], y: [0] } },
              { t: 50, s: [0] },
              { t: 60, s: [0] },
            ],
          },
          r: 1,
        },
        {
          ty: 'tr',
          p: {
            a: 1,
            k: [
              { t: 0, s: [startX, cy], e: [endX, cy], i: { x: [0.2], y: [1] }, o: { x: [0.8], y: [0] } },
              { t: 36, s: [endX, cy] },
              { t: 60, s: [endX, cy] },
            ],
          },
          a: { a: 0, k: [0, 0] },
          s: { a: 0, k: [100, 100] },
          r: { a: 0, k: -28 },
          o: { a: 0, k: 100 },
        },
      ],
    });

    // 4-Point Glint Star at the apex highlight
    shineSweepGroup.push({
      ty: 'gr',
      nm: 'Apex Glint Sparkle (ستاره درخشش)',
      it: [
        {
          ty: 'sr',
          nm: 'Star',
          sy: 1,
          pt: { a: 0, k: 4 },
          p: { a: 0, k: [0, 0] },
          r: { a: 0, k: 0 },
          or: { a: 0, k: Math.min(32, width * 0.16) },
          os: { a: 0, k: 0 },
          ir: { a: 0, k: Math.min(8, width * 0.04) },
          is: { a: 0, k: 0 },
        },
        {
          ty: 'fl',
          nm: 'Star Glow',
          c: { a: 0, k: [1, 1, 1, 1] },
          o: { a: 0, k: 100 },
          r: 1,
        },
        {
          ty: 'tr',
          p: { a: 0, k: [minX + width * 0.22, minY + height * 0.18] },
          a: { a: 0, k: [0, 0] },
          s: {
            a: 1,
            k: [
              { t: 0, s: [0, 0, 100], e: [120, 120, 100], i: { x: [0.2, 0.2, 0.2], y: [1, 1, 1] }, o: { x: [0.4, 0.4, 0.4], y: [0, 0, 0] } },
              { t: 18, s: [120, 120, 100], e: [0, 0, 100], i: { x: [0.6, 0.6, 0.6], y: [1, 1, 1] }, o: { x: [0.4, 0.4, 0.4], y: [0, 0, 0] } },
              { t: 36, s: [0, 0, 100] },
              { t: 60, s: [0, 0, 100] },
            ],
          },
          r: {
            a: 1,
            k: [
              { t: 0, s: [0], e: [90] },
              { t: 36, s: [90] },
              { t: 60, s: [90] },
            ],
          },
          o: { a: 0, k: 100 },
        },
      ],
    });
  }

  // Combine all 3D Facet groups into the shape hierarchy
  const allShapes: LottieShapeItem[] = [
    depthGroup,
    frontFaceGroup,
    ...internalFacets,
    bevelHighlightGroup,
    ...shineSweepGroup,
  ];

  // 3D Transform & Keyframed Motion
  const ks: LottieTransform = {
    a: { a: 0, k: [cx, cy, 0] },
    p: { a: 0, k: [256, 256, 0] },
    s: options.enable3DMotion
      ? {
          a: 1,
          k: [
            { t: 0, s: [100, 100, 100], e: [104, 98, 100], i: { x: [0.4, 0.4, 0.4], y: [1, 1, 1] }, o: { x: [0.6, 0.6, 0.6], y: [0, 0, 0] } },
            { t: 30, s: [104, 98, 100], e: [100, 100, 100], i: { x: [0.4, 0.4, 0.4], y: [1, 1, 1] }, o: { x: [0.6, 0.6, 0.6], y: [0, 0, 0] } },
            { t: 60, s: [100, 100, 100] },
          ],
        }
      : { a: 0, k: [100, 100, 100] },
    r: { a: 0, k: 0 },
    rx: options.enable3DMotion ? {
      a: 1,
      k: [
        { t: 0, s: [-6], e: [6], i: { x: [0.5], y: [1] }, o: { x: [0.5], y: [0] } },
        { t: 30, s: [6], e: [-6], i: { x: [0.5], y: [1] }, o: { x: [0.5], y: [0] } },
        { t: 60, s: [-6] },
      ],
    } : { a: 0, k: 0 },
    ry: options.enable3DMotion ? {
      a: 1,
      k: [
        { t: 0, s: [8], e: [-8], i: { x: [0.5], y: [1] }, o: { x: [0.5], y: [0] } },
        { t: 30, s: [-8], e: [8], i: { x: [0.5], y: [1] }, o: { x: [0.5], y: [0] } },
        { t: 60, s: [8] },
      ],
    } : { a: 0, k: 0 },
    rz: { a: 0, k: 0 },
    o: { a: 0, k: 100 },
  };

  return {
    ind: layerIndex,
    ty: 4, // Shape Layer
    nm: `${layerName} (3D ${options.material.toUpperCase()})`,
    ddd: 1, // 3D Layer Switch active
    ip: 0,
    op: 60,
    st: 0,
    bm: 0,
    ks,
    shapes: allShapes,
  };
}

/**
 * Replaces ONLY the vector contour geometry inside an existing 3D-styled layer,
 * PRESERVING 100% of:
 * - 3D Facets & Depth
 * - Bevel rims and highlight strokes
 * - Material gradients (crystal, glass, gold, chrome, etc.)
 * - Specular reflection shine sweeps & star glints
 * - 3D transforms & animation curves
 */
export function transfer3DVectorGeometry(
  originalLayer: LottieLayer,
  newVectorShapes: LottieShapeItem[],
  options?: Partial<Vector3DFacetOptions>
): LottieLayer {
  const cloned: LottieLayer = JSON.parse(JSON.stringify(originalLayer));
  const newContours = extractVectorContoursFromShapes(newVectorShapes);
  if (newContours.length === 0) return cloned;

  const targetContour = newContours[0];
  const { minX, minY, maxX, maxY, width, height, cx, cy } = targetContour.bounds;

  // CRITICAL: If replacement vector has multiple separate contours/sub-shapes (e.g., an SVG icon/logo/text
  // with multiple paths), NEVER truncate down to newContours[0]! Preserve ALL paths/groups and apply
  // the original layer's primary gradient/material styling across every contour.
  if (newContours.length > 1) {
    let globalMinX = Infinity, globalMinY = Infinity, globalMaxX = -Infinity, globalMaxY = -Infinity;
    for (const c of newContours) {
      globalMinX = Math.min(globalMinX, c.bounds.minX);
      globalMinY = Math.min(globalMinY, c.bounds.minY);
      globalMaxX = Math.max(globalMaxX, c.bounds.maxX);
      globalMaxY = Math.max(globalMaxY, c.bounds.maxY);
    }

    const detected = detectLayer3DFeatures(originalLayer);
    const clonedNewShapes: LottieShapeItem[] = JSON.parse(JSON.stringify(newVectorShapes));

    if (detected.primaryGradient) {
      const applyMatToGroups = (items: any[]) => {
        if (!Array.isArray(items)) return;
        for (const it of items) {
          if (!it || typeof it !== 'object') continue;
          if (it.ty === 'gr' && Array.isArray(it.it)) {
            const hasSubGroups = it.it.some((sub: any) => sub?.ty === 'gr');
            if (hasSubGroups) {
              applyMatToGroups(it.it);
            } else if (it.it.some((sub: any) => sub?.ty === 'sh' || sub?.ty === 'rc' || sub?.ty === 'el')) {
              const gfIdx = it.it.findIndex((sub: any) => sub?.ty === 'fl' || sub?.ty === 'gf');
              if (gfIdx !== -1 && it.it[gfIdx]?.ty === 'fl') {
                const matGrad = JSON.parse(JSON.stringify(detected.primaryGradient));
                if (matGrad.s) matGrad.s = { a: 0, k: [globalMinX, globalMinY] };
                if (matGrad.e) matGrad.e = { a: 0, k: [globalMaxX, globalMaxY] };
                it.it[gfIdx] = matGrad;
              }
            }
          }
        }
      };
      applyMatToGroups(clonedNewShapes);
    }

    cloned.shapes = clonedNewShapes;
    return cloned;
  }

  // If the original layer already has shape items, recursively update their path contours while keeping materials
  let pathsReplaced = 0;

  function mutateShapePaths(items: any[]) {
    if (!items || !Array.isArray(items)) return;

    for (const it of items) {
      if (!it) continue;

      if (it.ty === 'sh' && it.ks && it.ks.k) {
        const nm = (it.nm || '').toLowerCase();
        
        // Depth contour (offset slightly for 3D extrusion)
        if (nm.includes('depth') || nm.includes('shadow') || nm.includes('extru')) {
          const depthContour = transformContour(targetContour, 0.98, -6, 8, cx, cy);
          it.ks.k = {
            i: depthContour.i,
            o: depthContour.o,
            v: depthContour.v,
            c: depthContour.c,
          };
          pathsReplaced++;
        } else if (nm.includes('table') || nm.includes('facet cut') || nm.includes('inner')) {
          // Table / inner facet
          const tableContour = transformContour(targetContour, 0.52, 0, -height * 0.08, cx, cy);
          it.ks.k = {
            i: tableContour.i,
            o: tableContour.o,
            v: tableContour.v,
            c: tableContour.c,
          };
          pathsReplaced++;
        } else if (nm.includes('rib') || nm.includes('edge')) {
          // Leave or re-target edge ribs
        } else {
          // Main body or Bevel contour: assign exact new vector shape!
          it.ks.k = {
            i: targetContour.i,
            o: targetContour.o,
            v: targetContour.v,
            c: targetContour.c,
          };
          pathsReplaced++;
        }
      } else if (it.ty === 'gf') {
        // Adapt gradient start / end coordinates to match new shape's bounding box
        if (it.s && it.s.k && it.e && it.e.k) {
          it.s.k = [minX + width * 0.1, minY + height * 0.1];
          it.e.k = [maxX - width * 0.05, maxY - height * 0.05];
        }
      } else if (it.ty === 'gr' && it.it) {
        mutateShapePaths(it.it);
      }
    }
  }

  if (cloned.shapes && cloned.shapes.length > 0) {
    mutateShapePaths(cloned.shapes);
  }

  // If no shape paths were found to replace (e.g. original layer was a rect/ellipse primitive or simple flat),
  // generate the full 3D Faceted stack using the detected or requested material!
  if (pathsReplaced === 0) {
    const detected = detectLayer3DFeatures(originalLayer);
    const materialToUse = options?.material || (detected.is3D ? detected.detectedMaterial : 'crystal');
    const full3D = convertVectorTo3DFacetGeometry(
      newVectorShapes,
      originalLayer.ind,
      originalLayer.nm,
      {
        material: materialToUse,
        extrudeDepth: options?.extrudeDepth ?? 14,
        bevelSize: options?.bevelSize ?? 6,
        facetCuts: options?.facetCuts ?? true,
        enableShineSweep: options?.enableShineSweep ?? true,
        enable3DMotion: options?.enable3DMotion ?? true,
        customColorHex: options?.customColorHex,
      }
    );

    // Retain existing transforms and keyframes
    if (cloned.ks) {
      full3D.ks = JSON.parse(JSON.stringify(cloned.ks));
    }
    full3D.ip = cloned.ip;
    full3D.op = cloned.op;
    full3D.st = cloned.st;
    full3D.parent = cloned.parent;
    return full3D;
  }

  return cloned;
}
