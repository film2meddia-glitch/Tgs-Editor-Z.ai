/**
 * Generates SVG path data and visual preview representations for any Lottie Layer.
 * Accurately handles keyframed bezier paths, nested group transforms, layer transforms (ks),
 * animated fills, strokes, textures, texts, precomps, null controllers, and ensures the entire graphic is 100% visible.
 */
import { LottieLayer, LottieAnimation } from '../types/tgs';
import { rgbToHex, hexToRgb } from './tgsConverter';

export interface LayerPreviewInfo {
  type: 'image' | 'text' | 'shape' | 'solid' | 'precomp' | 'null' | 'unknown';
  imageUrl?: string;
  hasImageTexture?: boolean;
  textureImageUrl?: string;
  text?: string;
  fontColor?: string;
  strokeColor?: string;
  fillColor?: string;
  svgPaths?: Array<{
    d: string;
    fill?: string;
    stroke?: string;
    strokeWidth?: number;
    opacity?: number;
    transform?: string;
  }>;
  layerTransform?: string;
  bbox?: {
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
  };
  primaryColor?: string;
  descriptionFa: string;
  descriptionEn: string;
}

/**
 * Safely extracts a 2D vector [x, y] from any Lottie property (static, keyframed, separated px/py, etc.)
 */
export function extractVec2(prop: any, defaultVal: [number, number] = [0, 0]): [number, number] {
  if (!prop) return defaultVal;
  const k = prop.k !== undefined ? prop.k : prop;
  if (Array.isArray(k)) {
    if (typeof k[0] === 'number') {
      return [k[0], k[1] !== undefined ? k[1] : k[0]];
    }
    if (k[0] && typeof k[0] === 'object') {
      const s = k[0].s;
      if (Array.isArray(s) && typeof s[0] === 'number') {
        return [s[0], s[1] !== undefined ? s[1] : s[0]];
      }
    }
  }
  if (typeof k === 'number') return [k, k];
  return defaultVal;
}

/**
 * Safely extracts a scalar number from any Lottie property (static, keyframed, etc.)
 */
export function extractScalar(prop: any, defaultVal: number = 0): number {
  if (prop === undefined || prop === null) return defaultVal;
  const k = prop.k !== undefined ? prop.k : prop;
  if (typeof k === 'number') return k;
  if (Array.isArray(k)) {
    if (typeof k[0] === 'number') return k[0];
    if (k[0] && typeof k[0] === 'object') {
      if (typeof k[0].s === 'number') return k[0].s;
      if (Array.isArray(k[0].s) && typeof k[0].s[0] === 'number') return k[0].s[0];
    }
  }
  return defaultVal;
}

/**
 * Safely extracts RGB color hex string from any Lottie color property (static or keyframed)
 */
export function extractColorHex(prop: any, defaultHex: string = '#24A1DE'): string {
  if (!prop) return defaultHex;
  const k = prop.k !== undefined ? prop.k : prop;
  let raw: number[] | null = null;

  if (Array.isArray(k)) {
    if (typeof k[0] === 'number') {
      raw = k;
    } else if (k[0] && typeof k[0] === 'object') {
      const s = k[0].s;
      if (Array.isArray(s) && typeof s[0] === 'number') {
        raw = s;
      }
    }
  }

  if (raw && raw.length >= 3) {
    const r = raw[0] <= 1.0 ? raw[0] : raw[0] / 255;
    const g = raw[1] <= 1.0 ? raw[1] : raw[1] / 255;
    const b = raw[2] <= 1.0 ? raw[2] : raw[2] / 255;
    return rgbToHex(r, g, b);
  }
  return defaultHex;
}

/**
 * Safely extracts Bezier vertices, in/out tangents, and closed state from any Lottie shape (static or keyframed)
 */
export function extractBezierData(shapeData: any): { v: number[][]; i?: number[][]; o?: number[][]; c?: boolean } | null {
  if (!shapeData) return null;
  let target = shapeData;
  if (target.ks !== undefined) target = target.ks;
  if (target.k !== undefined) target = target.k;

  if (Array.isArray(target)) {
    if (target.length === 0) return null;
    const first = target[0];
    if (first && typeof first === 'object') {
      if (first.s !== undefined) {
        if (Array.isArray(first.s) && first.s[0] && Array.isArray(first.s[0].v)) {
          return first.s[0];
        } else if (first.s && Array.isArray(first.s.v)) {
          return first.s;
        }
      } else if (Array.isArray(first.v)) {
        return first;
      }
    }
  } else if (target && typeof target === 'object' && Array.isArray(target.v)) {
    return target;
  }
  return null;
}

/**
 * Applies a 2D affine transform matrix to a point [x, y]
 */
function transformPoint(
  x: number,
  y: number,
  p: number[] = [0, 0],
  a: number[] = [0, 0],
  s: number[] = [100, 100],
  r: number = 0
): [number, number] {
  // 1. Subtract anchor point
  let px = x - (a[0] || 0);
  let py = y - (a[1] || 0);

  // 2. Scale
  const sx = (s[0] !== undefined ? s[0] : 100) / 100;
  const sy = (s[1] !== undefined ? s[1] : 100) / 100;
  px *= sx;
  py *= sy;

  // 3. Rotate (degrees to radians)
  if (r !== 0) {
    const rad = (r * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const rx = px * cos - py * sin;
    const ry = px * sin + py * cos;
    px = rx;
    py = ry;
  }

  // 4. Translate by position
  px += p[0] || 0;
  py += p[1] || 0;

  return [px, py];
}

/**
 * Converts Lottie bezier point data (v, i, o, c) to standard SVG path 'd' string
 * Accurately supports both static shapes and animated keyframed shapes.
 * Transforms points directly with pointTransformer so paths and bounding boxes are unified.
 */
export function lottieBezierToSvgPath(
  shapeData: any,
  pointTransformer?: (x: number, y: number) => [number, number],
  bboxCollector?: { minX: number; minY: number; maxX: number; maxY: number }
): string {
  const bezier = extractBezierData(shapeData);
  if (!bezier || !Array.isArray(bezier.v) || bezier.v.length === 0) return '';

  const v: number[][] = bezier.v;
  const inPoints: number[][] = bezier.i || [];
  const outPoints: number[][] = bezier.o || [];
  const closed: boolean = Boolean(bezier.c);

  const tx = (x: number, y: number): [number, number] => {
    return pointTransformer ? pointTransformer(x, y) : [x, y];
  };

  const startPt = tx(v[0][0], v[0][1]);
  if (bboxCollector && Number.isFinite(startPt[0]) && Number.isFinite(startPt[1])) {
    bboxCollector.minX = Math.min(bboxCollector.minX, startPt[0]);
    bboxCollector.maxX = Math.max(bboxCollector.maxX, startPt[0]);
    bboxCollector.minY = Math.min(bboxCollector.minY, startPt[1]);
    bboxCollector.maxY = Math.max(bboxCollector.maxY, startPt[1]);
  }

  let d = `M ${startPt[0].toFixed(2)} ${startPt[1].toFixed(2)}`;

  for (let i = 1; i < v.length; i++) {
    const prevV = v[i - 1];
    const currV = v[i];
    const prevO = outPoints[i - 1] || [0, 0];
    const currI = inPoints[i] || [0, 0];

    const cp1 = tx(prevV[0] + (prevO[0] || 0), prevV[1] + (prevO[1] || 0));
    const cp2 = tx(currV[0] + (currI[0] || 0), currV[1] + (currI[1] || 0));
    const pt = tx(currV[0], currV[1]);

    if (bboxCollector && Number.isFinite(pt[0]) && Number.isFinite(pt[1])) {
      bboxCollector.minX = Math.min(bboxCollector.minX, pt[0], cp1[0], cp2[0]);
      bboxCollector.maxX = Math.max(bboxCollector.maxX, pt[0], cp1[0], cp2[0]);
      bboxCollector.minY = Math.min(bboxCollector.minY, pt[1], cp1[1], cp2[1]);
      bboxCollector.maxY = Math.max(bboxCollector.maxY, pt[1], cp1[1], cp2[1]);
    }

    if (!prevO[0] && !prevO[1] && !currI[0] && !currI[1]) {
      d += ` L ${pt[0].toFixed(2)} ${pt[1].toFixed(2)}`;
    } else {
      d += ` C ${cp1[0].toFixed(2)} ${cp1[1].toFixed(2)}, ${cp2[0].toFixed(2)} ${cp2[1].toFixed(2)}, ${pt[0].toFixed(2)} ${pt[1].toFixed(2)}`;
    }
  }

  if (closed && v.length > 1) {
    const lastV = v[v.length - 1];
    const firstV = v[0];
    const lastO = outPoints[v.length - 1] || [0, 0];
    const firstI = inPoints[0] || [0, 0];

    const cp1 = tx(lastV[0] + (lastO[0] || 0), lastV[1] + (lastO[1] || 0));
    const cp2 = tx(firstV[0] + (firstI[0] || 0), firstV[1] + (firstI[1] || 0));

    if (bboxCollector) {
      bboxCollector.minX = Math.min(bboxCollector.minX, cp1[0], cp2[0]);
      bboxCollector.maxX = Math.max(bboxCollector.maxX, cp1[0], cp2[0]);
      bboxCollector.minY = Math.min(bboxCollector.minY, cp1[1], cp2[1]);
      bboxCollector.maxY = Math.max(bboxCollector.maxY, cp1[1], cp2[1]);
    }

    if (!lastO[0] && !lastO[1] && !firstI[0] && !firstI[1]) {
      d += ' Z';
    } else {
      d += ` C ${cp1[0].toFixed(2)} ${cp1[1].toFixed(2)}, ${cp2[0].toFixed(2)} ${cp2[1].toFixed(2)}, ${startPt[0].toFixed(2)} ${startPt[1].toFixed(2)} Z`;
    }
  }

  return d;
}

/**
 * Extracts gradient color representation from gf (gradient fill) or gs (gradient stroke)
 */
function extractGradientColor(item: any): string | null {
  try {
    const raw = item.g?.k?.k || item.g?.k;
    const gData =
      Array.isArray(raw) && typeof raw[0] === 'object' && raw[0] !== null
        ? raw[0]?.s || []
        : raw;
    if (Array.isArray(gData) && gData.length >= 4) {
      const r = typeof gData[1] === 'number' ? gData[1] : 0.2;
      const g = typeof gData[2] === 'number' ? gData[2] : 0.6;
      const b = typeof gData[3] === 'number' ? gData[3] : 0.9;
      return rgbToHex(r, g, b);
    }
  } catch (e) {
    // fallback
  }
  return null;
}

/**
 * Parses all shapes and fills/strokes inside a Lottie shape layer and returns SVG path items & bounding box
 */
export function extractShapeSvgElements(
  shapes: any[],
  layerKs?: any,
  allLayers?: LottieLayer[],
  parentInd?: number
): {
  paths: Array<{
    d: string;
    fill?: string;
    stroke?: string;
    strokeWidth?: number;
    opacity?: number;
    transform?: string;
  }>;
  bbox: { minX: number; minY: number; maxX: number; maxY: number };
} {
  const result: Array<{
    d: string;
    fill?: string;
    stroke?: string;
    strokeWidth?: number;
    opacity?: number;
    transform?: string;
  }> = [];

  const bbox = {
    minX: Infinity,
    minY: Infinity,
    maxX: -Infinity,
    maxY: -Infinity,
  };

  const extractKsParams = (ks: any) => {
    let p = [0, 0];
    let a = [0, 0];
    let s = [100, 100];
    let r = 0;
    if (ks) {
      if (ks.p) {
        if (ks.p.s && (ks.px || ks.p.x) && (ks.py || ks.p.y)) {
          p = [extractScalar(ks.px || ks.p.x, 0), extractScalar(ks.py || ks.p.y, 0)];
        } else {
          p = extractVec2(ks.p, [0, 0]);
        }
      } else if (ks.px || ks.py) {
        p = [extractScalar(ks.px, 0), extractScalar(ks.py, 0)];
      }
      if (ks.a) a = extractVec2(ks.a, [0, 0]);
      if (ks.s) s = extractVec2(ks.s, [100, 100]);
      if (ks.r) r = extractScalar(ks.r, 0);
      else if (ks.rz) r = extractScalar(ks.rz, 0);
    }
    return { p, a, s, r };
  };

  // Layer level transform parameters
  const layerTr = extractKsParams(layerKs);

  // Build parent layer transform chain (from immediate parent up to root parent)
  const parentLayerTrs: Array<{ p: number[]; a: number[]; s: number[]; r: number }> = [];
  if (parentInd != null && Array.isArray(allLayers) && allLayers.length > 0) {
    let currParentId: number | undefined = parentInd;
    const visited = new Set<number>();
    while (currParentId != null && !visited.has(currParentId)) {
      visited.add(currParentId);
      const pLayer = allLayers.find((l) => Number(l.ind) === Number(currParentId));
      if (pLayer && pLayer.ks) {
        parentLayerTrs.push(extractKsParams(pLayer.ks));
        currParentId = pLayer.parent;
      } else {
        break;
      }
    }
  }

  function traverse(
    items: any[],
    currentFill = '#24A1DE',
    currentStroke = 'none',
    currentStrokeWidth = 0,
    parentTransforms: Array<{ p: number[]; a: number[]; s: number[]; r: number; str: string }> = []
  ) {
    if (!Array.isArray(items)) return;

    let fillHex = currentFill;
    let strokeHex = currentStroke;
    let strokeW = currentStrokeWidth;
    let localTr = { p: [0, 0], a: [0, 0], s: [100, 100], r: 0, str: '' };

    // Scan for styles & group transform in current group first
    for (const item of items) {
      if (!item) continue;
      if (item.ty === 'fl') {
        fillHex = extractColorHex(item.c, fillHex);
      } else if (item.ty === 'gf') {
        const gradCol = extractGradientColor(item);
        if (gradCol) fillHex = gradCol;
      } else if (item.ty === 'st') {
        strokeHex = extractColorHex(item.c, '#FFFFFF');
        if (item.w) {
          strokeW = extractScalar(item.w, 2);
        }
      } else if (item.ty === 'gs') {
        const gradCol = extractGradientColor(item);
        if (gradCol) strokeHex = gradCol;
      } else if (item.ty === 'tr') {
        // Group transform
        const p = extractVec2(item.p, [0, 0]);
        const s = extractVec2(item.s, [100, 100]);
        const a = extractVec2(item.a, [0, 0]);
        const r = extractScalar(item.r, 0);
        let t = '';
        if (p[0] !== 0 || p[1] !== 0) t += `translate(${p[0]} ${p[1]}) `;
        if (r !== 0) t += `rotate(${r}) `;
        if (s[0] !== 100 || s[1] !== 100) t += `scale(${s[0] / 100} ${s[1] / 100}) `;
        if (a[0] !== 0 || a[1] !== 0) t += `translate(${-a[0]} ${-a[1]}) `;
        localTr = { p, a, s, r, str: t.trim() };
      }
    }

    const currentChain = localTr.str ? [...parentTransforms, localTr] : parentTransforms;

    // Transformer function from shape local coordinate space to unified world space
    const toWorldCoord = (x: number, y: number): [number, number] => {
      let curX = x;
      let curY = y;
      // Apply group transforms from innermost group to outermost group
      for (let i = currentChain.length - 1; i >= 0; i--) {
        const tr = currentChain[i];
        [curX, curY] = transformPoint(curX, curY, tr.p, tr.a, tr.s, tr.r);
      }
      if (layerKs) {
        [curX, curY] = transformPoint(curX, curY, layerTr.p, layerTr.a, layerTr.s, layerTr.r);
      }
      for (const pTr of parentLayerTrs) {
        [curX, curY] = transformPoint(curX, curY, pTr.p, pTr.a, pTr.s, pTr.r);
      }
      return [curX, curY];
    };

    // Convert geometric elements
    for (const item of items) {
      if (!item) continue;
      if (item.ty === 'gr' && item.it) {
        traverse(item.it, fillHex, strokeHex, strokeW, currentChain);
      } else if (item.ty === 'sh' && (item.ks || item.v)) {
        const d = lottieBezierToSvgPath(item.ks || item, toWorldCoord, bbox);
        if (d) {
          result.push({
            d,
            fill: fillHex,
            stroke: strokeHex !== 'none' ? strokeHex : undefined,
            strokeWidth: strokeW > 0 ? strokeW : undefined,
          });
        }
      } else if (item.ty === 'rc') {
        // Rectangle
        const p = extractVec2(item.p, [0, 0]);
        const s = extractVec2(item.s, [100, 100]);
        const x = p[0] - s[0] / 2;
        const y = p[1] - s[1] / 2;
        const w = s[0];
        const h = s[1];

        // Convert 4 corners
        const p1 = toWorldCoord(x, y);
        const p2 = toWorldCoord(x + w, y);
        const p3 = toWorldCoord(x + w, y + h);
        const p4 = toWorldCoord(x, y + h);

        [p1, p2, p3, p4].forEach(([cx, cy]) => {
          if (Number.isFinite(cx) && Number.isFinite(cy)) {
            bbox.minX = Math.min(bbox.minX, cx);
            bbox.maxX = Math.max(bbox.maxX, cx);
            bbox.minY = Math.min(bbox.minY, cy);
            bbox.maxY = Math.max(bbox.maxY, cy);
          }
        });

        const d = `M ${p1[0].toFixed(2)} ${p1[1].toFixed(2)} L ${p2[0].toFixed(2)} ${p2[1].toFixed(2)} L ${p3[0].toFixed(2)} ${p3[1].toFixed(2)} L ${p4[0].toFixed(2)} ${p4[1].toFixed(2)} Z`;
        result.push({
          d,
          fill: fillHex,
          stroke: strokeHex !== 'none' ? strokeHex : undefined,
          strokeWidth: strokeW > 0 ? strokeW : undefined,
        });
      } else if (item.ty === 'el') {
        // Ellipse - 4 bezier cubic segments
        const p = extractVec2(item.p, [0, 0]);
        const s = extractVec2(item.s, [100, 100]);
        const cx = p[0];
        const cy = p[1];
        const rx = s[0] / 2;
        const ry = s[1] / 2;
        const kappa = 0.552284749831;
        const ox = rx * kappa;
        const oy = ry * kappa;

        // 4 cardinal points
        const ptTop = toWorldCoord(cx, cy - ry);
        const ptRight = toWorldCoord(cx + rx, cy);
        const ptBottom = toWorldCoord(cx, cy + ry);
        const ptLeft = toWorldCoord(cx - rx, cy);

        // Control points
        const cp1 = toWorldCoord(cx + ox, cy - ry);
        const cp2 = toWorldCoord(cx + rx, cy - oy);

        const cp3 = toWorldCoord(cx + rx, cy + oy);
        const cp4 = toWorldCoord(cx + ox, cy + ry);

        const cp5 = toWorldCoord(cx - ox, cy + ry);
        const cp6 = toWorldCoord(cx - rx, cy + oy);

        const cp7 = toWorldCoord(cx - rx, cy - oy);
        const cp8 = toWorldCoord(cx - ox, cy - ry);

        [ptTop, ptRight, ptBottom, ptLeft, cp1, cp2, cp3, cp4, cp5, cp6, cp7, cp8].forEach(([bx, by]) => {
          if (Number.isFinite(bx) && Number.isFinite(by)) {
            bbox.minX = Math.min(bbox.minX, bx);
            bbox.maxX = Math.max(bbox.maxX, bx);
            bbox.minY = Math.min(bbox.minY, by);
            bbox.maxY = Math.max(bbox.maxY, by);
          }
        });

        const d = `M ${ptTop[0].toFixed(2)} ${ptTop[1].toFixed(2)} C ${cp1[0].toFixed(2)} ${cp1[1].toFixed(2)}, ${cp2[0].toFixed(2)} ${cp2[1].toFixed(2)}, ${ptRight[0].toFixed(2)} ${ptRight[1].toFixed(2)} C ${cp3[0].toFixed(2)} ${cp3[1].toFixed(2)}, ${cp4[0].toFixed(2)} ${cp4[1].toFixed(2)}, ${ptBottom[0].toFixed(2)} ${ptBottom[1].toFixed(2)} C ${cp5[0].toFixed(2)} ${cp5[1].toFixed(2)}, ${cp6[0].toFixed(2)} ${cp6[1].toFixed(2)}, ${ptLeft[0].toFixed(2)} ${ptLeft[1].toFixed(2)} C ${cp7[0].toFixed(2)} ${cp7[1].toFixed(2)}, ${cp8[0].toFixed(2)} ${cp8[1].toFixed(2)}, ${ptTop[0].toFixed(2)} ${ptTop[1].toFixed(2)} Z`;

        result.push({
          d,
          fill: fillHex,
          stroke: strokeHex !== 'none' ? strokeHex : undefined,
          strokeWidth: strokeW > 0 ? strokeW : undefined,
        });
      } else if (item.ty === 'sr') {
        // Star / Polygon generator
        const p = extractVec2(item.p, [0, 0]);
        const pointsCount = Math.max(3, extractScalar(item.pt, 5));
        const outerRad = extractScalar(item.or, 50);
        const innerRad = extractScalar(item.ir, 25);
        const isStar = item.sy === 1;
        const cx = p[0];
        const cy = p[1];

        const total = isStar ? pointsCount * 2 : pointsCount;
        let d = '';
        for (let i = 0; i < total; i++) {
          const angle = (i * Math.PI) / (isStar ? pointsCount : pointsCount / 2) - Math.PI / 2;
          const r = isStar ? (i % 2 === 0 ? outerRad : innerRad) : outerRad;
          const px = cx + Math.cos(angle) * r;
          const py = cy + Math.sin(angle) * r;
          const [wx, wy] = toWorldCoord(px, py);
          if (Number.isFinite(wx) && Number.isFinite(wy)) {
            bbox.minX = Math.min(bbox.minX, wx);
            bbox.maxX = Math.max(bbox.maxX, wx);
            bbox.minY = Math.min(bbox.minY, wy);
            bbox.maxY = Math.max(bbox.maxY, wy);
          }

          if (i === 0) {
            d += `M ${wx.toFixed(2)} ${wy.toFixed(2)}`;
          } else {
            d += ` L ${wx.toFixed(2)} ${wy.toFixed(2)}`;
          }
        }
        d += ' Z';

        result.push({
          d,
          fill: fillHex,
          stroke: strokeHex !== 'none' ? strokeHex : undefined,
          strokeWidth: strokeW > 0 ? strokeW : undefined,
        });
      }
    }
  }

  traverse(shapes, '#24A1DE', 'none', 0);
  return { paths: result, bbox };
}

/**
 * Builds SVG transform string from a layer's ks object
 */
export function buildLayerTransformString(ks?: any): string {
  if (!ks) return '';
  let p = [0, 0];
  let a = [0, 0];
  let s = [100, 100];
  let r = 0;

  if (ks.p) {
    if (ks.p.s && ks.px && ks.py) {
      p = [extractScalar(ks.px, 0), extractScalar(ks.py, 0)];
    } else {
      p = extractVec2(ks.p, [0, 0]);
    }
  }
  if (ks.a) a = extractVec2(ks.a, [0, 0]);
  if (ks.s) s = extractVec2(ks.s, [100, 100]);
  if (ks.r) r = extractScalar(ks.r, 0);

  let t = '';
  if (p[0] !== 0 || p[1] !== 0) t += `translate(${p[0]} ${p[1]}) `;
  if (r !== 0) t += `rotate(${r}) `;
  if (s[0] !== 100 || s[1] !== 100) t += `scale(${s[0] / 100} ${s[1] / 100}) `;
  if (a[0] !== 0 || a[1] !== 0) t += `translate(${-a[0]} ${-a[1]}) `;
  return t.trim();
}

/**
 * Analyzes any layer in the Lottie file and returns a complete preview representation
 */
export function getLayerPreviewInfo(layer: LottieLayer, animation?: LottieAnimation): LayerPreviewInfo {
  const layerTransform = buildLayerTransformString(layer.ks);

  // 1. Image Layer (ty === 2)
  if (layer.ty === 2) {
    let imageUrl = '';
    if (animation && Array.isArray(animation.assets)) {
      const asset = animation.assets.find((a: any) => a.id === layer.refId);
      if (asset) {
        if (asset.p && (asset.p.startsWith('data:') || asset.p.startsWith('http:') || asset.p.startsWith('https:') || asset.p.startsWith('blob:'))) {
          imageUrl = asset.p;
        } else if (asset.p && asset.u) {
          imageUrl = `${asset.u}${asset.p}`;
        } else if (asset.p) {
          imageUrl = `data:image/png;base64,${asset.p}`;
        }
      }
    }
    if (!imageUrl && (layer as any).imageSrc) {
      imageUrl = (layer as any).imageSrc;
    }

    return {
      type: 'image',
      imageUrl: imageUrl || undefined,
      layerTransform,
      descriptionFa: 'عکس / تصویر رستر',
      descriptionEn: 'Raster Image',
    };
  }

  // 2. Text Layer (ty === 5 or has .t)
  if (layer.ty === 5 || Boolean(layer.t)) {
    const doc = layer.t?.d?.k?.[0]?.s;
    let text = 'Text';
    let fontColor = '#FFFFFF';
    let strokeColor = 'transparent';

    if (doc) {
      text = doc.t || 'Text';
      if (doc.fc && Array.isArray(doc.fc) && doc.fc.length >= 3) {
        fontColor = rgbToHex(doc.fc[0], doc.fc[1], doc.fc[2]);
      }
      if (doc.sc && Array.isArray(doc.sc) && doc.sc.length >= 3) {
        strokeColor = rgbToHex(doc.sc[0], doc.sc[1], doc.sc[2]);
      }
    }

    return {
      type: 'text',
      text,
      fontColor,
      strokeColor,
      primaryColor: fontColor,
      layerTransform,
      descriptionFa: `متن: "${text}"`,
      descriptionEn: `Text: "${text}"`,
    };
  }

  // 3. Solid Layer (ty === 1)
  if (layer.ty === 1) {
    const color = layer.sc || '#0088CC';
    return {
      type: 'solid',
      fillColor: color,
      primaryColor: color,
      layerTransform,
      descriptionFa: 'لایه رنگ یکدست',
      descriptionEn: 'Solid Color Layer',
    };
  }

  // 4. Null Layer (ty === 3) -> Controller/Parent layer (no shapes, used for transform animations)
  if (layer.ty === 3) {
    return {
      type: 'null',
      primaryColor: '#64748B',
      layerTransform,
      descriptionFa: 'لایه کمکی کنترلر (Null Object)',
      descriptionEn: 'Null Controller Object',
    };
  }

  // 5. Precomp Layer (ty === 0)
  if (layer.ty === 0) {
    if (animation && Array.isArray(animation.assets)) {
      const refId = layer.refId != null ? layer.refId : (layer as any).ref_id;
      const asset = animation.assets.find((a: any) => String(a.id) === String(refId));
      if (asset && Array.isArray(asset.layers)) {
        const allPaths: any[] = [];
        const combinedBbox = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };

        const collectFromAssetLayers = (subLayers: any[], depth = 0) => {
          if (depth > 5 || !Array.isArray(subLayers)) return;
          for (const subLayer of subLayers) {
            if (!subLayer || subLayer.hd) continue;
            if (subLayer.shapes && Array.isArray(subLayer.shapes)) {
              const { paths, bbox } = extractShapeSvgElements(
                subLayer.shapes,
                subLayer.ks,
                subLayers,
                subLayer.parent
              );
              allPaths.push(...paths);
              if (Number.isFinite(bbox.minX)) {
                combinedBbox.minX = Math.min(combinedBbox.minX, bbox.minX);
                combinedBbox.maxX = Math.max(combinedBbox.maxX, bbox.maxX);
                combinedBbox.minY = Math.min(combinedBbox.minY, bbox.minY);
                combinedBbox.maxY = Math.max(combinedBbox.maxY, bbox.maxY);
              }
            } else if (subLayer.ty === 0) {
              const subRef = subLayer.refId != null ? subLayer.refId : subLayer.ref_id;
              const subAsset = animation.assets?.find((a: any) => String(a.id) === String(subRef));
              if (subAsset && Array.isArray(subAsset.layers)) {
                collectFromAssetLayers(subAsset.layers, depth + 1);
              }
            }
          }
        };

        collectFromAssetLayers(asset.layers, 0);

        if (allPaths.length > 0) {
          const primaryColor = allPaths[0]?.fill || '#8B5CF6';
          return {
            type: 'shape',
            svgPaths: allPaths,
            bbox: combinedBbox,
            fillColor: primaryColor,
            primaryColor,
            layerTransform,
            descriptionFa: `پری‌کامپوزیت (${allPaths.length} بخش وکتور)`,
            descriptionEn: `Precomposition (${allPaths.length} shapes)`,
          };
        }
      }
    }

    return {
      type: 'precomp',
      primaryColor: '#8B5CF6',
      layerTransform,
      descriptionFa: 'پری‌کامپوزیت تو در تو',
      descriptionEn: 'Nested Precomposition',
    };
  }

  // 6. Shape Layer (ty === 4 or has shapes)
  if (layer.ty === 4 || layer.shapes) {
    const shapes = layer.shapes || [];
    const { paths: svgElements, bbox } = extractShapeSvgElements(
      shapes,
      layer.ks,
      animation?.layers,
      layer.parent
    );
    const primaryColor = svgElements[0]?.fill || svgElements[0]?.stroke || '#24A1DE';

    let hasImageTexture = false;
    let textureImageUrl: string | undefined = undefined;

    if (layer.td === 1 && animation && Array.isArray(animation.layers)) {
      const idx = animation.layers.findIndex((l) => l.ind === layer.ind);
      if (idx !== -1 && animation.layers[idx + 1] && animation.layers[idx + 1].tt === 1) {
        const texLayer = animation.layers[idx + 1];
        if (Array.isArray(animation.assets)) {
          const asset = animation.assets.find((a: any) => a.id === texLayer.refId);
          if (asset?.p) {
            hasImageTexture = true;
            textureImageUrl = asset.p;
          }
        }
      }
    }

    return {
      type: 'shape',
      svgPaths: svgElements,
      bbox,
      hasImageTexture,
      textureImageUrl,
      fillColor: primaryColor,
      primaryColor,
      layerTransform,
      descriptionFa: hasImageTexture 
        ? `وکتور با بافت تصویر (${svgElements.length} شکل)` 
        : svgElements.length > 0 
          ? `${svgElements.length} شکل وکتور` 
          : 'شکل برداری',
      descriptionEn: hasImageTexture 
        ? `Textured Vector (${svgElements.length} shapes)` 
        : `${svgElements.length} Vector Shapes`,
    };
  }

  return {
    type: 'unknown',
    descriptionFa: 'لایه گرافیکی',
    descriptionEn: 'Graphic Layer',
  };
}
