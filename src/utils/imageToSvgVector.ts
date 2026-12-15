/**
 * Image to SVG Vectorizer & Lottie Pure Vector Integration
 * Converts any raster photo / bitmap into 100% pure SVG Vector paths & Lottie Shape Layers.
 * This guarantees that Telegram's rlottie engine (.tgs) will NEVER delete or drop the image colors,
 * because the photo is converted into native vector geometry (ty: 4 shape layer).
 */

import { gzip } from 'pako';
import { LottieAnimation, LottieLayer, LottieShapeItem } from '../types/tgs';
import {
  hexToRgb,
  rgbToHex,
  detectGradientStopCount,
  ensureLottieUnder50KB,
  compactLottieLossless,
  compactLottieToPreserveSize,
  sanitizeLottieForPlayer,
  attachShapeModifiers,
  extractShapeModifiersAndEffects,
  findLayerInLottie,
  fitShapesToTargetBounds,
  getLayerShapeBounds,
  getLayerVisualBounds,
  isPropertyAnimated,
  stripExpressionsFromObject,
  anchorAdjacentMattes,
  normalizeCanvasFitLayerTransform,
  normalizeGroupTransformForCenteredShapes,
  rescaleGradientCoordinates,
  applyWaveDeformationToShapes,
  promoteSubcompLayerToRoot,
  hasMultipleDistinctColors,
  offsetShapeVertices,
} from './tgsConverter';
import {
  parseSvgPathToLottieSubpaths,
  subpathsToLottieShapes,
  resolveElementSvgStyle,
  parseSvgColor,
  convertSvgToUnifiedLottieShapes,
} from './svgToLottie';

export interface VectorizeOptions {
  colorCount?: number; // 2 to 24 colors
  resolution?: number; // 48 to 180 grid resolution
  smoothing?: number; // Ramer-Douglas-Peucker tolerance (0.5 to 3.0)
  minArea?: number; // Minimum pixel area to ignore noise (1 to 10)
  mode?: 'detailed' | 'flat' | 'poster' | 'silhouette';
  targetWidth?: number;
  targetHeight?: number;
}

export interface VectorizeResult {
  svgString: string;
  svgDataUrl: string;
  palette: string[];
  pathCount: number;
  shapeCount: number;
  width: number;
  height: number;
}

interface ColorBin {
  sumR: number;
  sumG: number;
  sumB: number;
  weight: number;
  pureSumR: number;
  pureSumG: number;
  pureSumB: number;
  pureWeight: number;
  count: number;
  r: number;
  g: number;
  b: number;
}

function perceptualDistSq(r1: number, g1: number, b1: number, r2: number, g2: number, b2: number): number {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return 0.299 * dr * dr + 0.587 * dg * dg + 0.114 * db * db;
}

/**
 * Un-halo semi-transparent edge pixels and build clean weighted color quantization.
 * Automatically detects crisp flat logos (exact palette preservation) vs photographic gradients.
 */
function quantizeImageData(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  colorCount: number,
  mode: 'detailed' | 'flat' | 'poster' | 'silhouette' = 'detailed'
): { pixelMap: number[][]; palette: string[] } {
  const totalPixels = width * height;
  const alphaThresh = 96;

  // Handle silhouette mode cleanly (single solid foreground shape)
  if (mode === 'silhouette') {
    let hasTransparency = false;
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] < alphaThresh) {
        hasTransparency = true;
        break;
      }
    }

    let bgR = 255, bgG = 255, bgB = 255;
    if (!hasTransparency) {
      // Sample 4 corners to estimate opaque background
      const corners = [
        0,
        (width - 1) * 4,
        (height - 1) * width * 4,
        (height * width - 1) * 4,
      ];
      let cR = 0, cG = 0, cB = 0;
      for (const idx of corners) {
        cR += data[idx];
        cG += data[idx + 1];
        cB += data[idx + 2];
      }
      bgR = Math.round(cR / 4);
      bgG = Math.round(cG / 4);
      bgB = Math.round(cB / 4);
    }

    const pixelMap: number[][] = Array.from({ length: height }, () => Array(width).fill(-1));
    let fgR = 0, fgG = 0, fgB = 0, fgCount = 0;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const idx = (y * width + x) * 4;
        const a = data[idx + 3];
        if (hasTransparency) {
          if (a >= alphaThresh) {
            pixelMap[y][x] = 0;
            fgR += data[idx];
            fgG += data[idx + 1];
            fgB += data[idx + 2];
            fgCount++;
          }
        } else {
          const dist = Math.sqrt(perceptualDistSq(data[idx], data[idx + 1], data[idx + 2], bgR, bgG, bgB));
          if (dist > 28) {
            pixelMap[y][x] = 0;
            fgR += data[idx];
            fgG += data[idx + 1];
            fgB += data[idx + 2];
            fgCount++;
          }
        }
      }
    }

    if (fgCount === 0) {
      return { pixelMap: Array.from({ length: height }, () => Array(width).fill(-1)), palette: ['#24A1DE'] };
    }
    const hex = rgbToHex(
      Math.round(fgR / fgCount) / 255,
      Math.round(fgG / fgCount) / 255,
      Math.round(fgB / fgCount) / 255
    );
    return { pixelMap, palette: [hex] };
  }

  // Copy RGB and snap semi-transparent anti-aliased edge pixels toward nearest solid opaque neighbor
  // to eliminate black/gray matte fringes on transparent PNG logos
  const cleanRgb = new Uint8ClampedArray(totalPixels * 3);
  const opaqueMask = new Uint8Array(totalPixels);
  let opaqueCount = 0;

  for (let i = 0; i < totalPixels; i++) {
    const pIdx = i * 4;
    const a = data[pIdx + 3];
    if (a >= alphaThresh) {
      opaqueMask[i] = 1;
      opaqueCount++;
    }
    cleanRgb[i * 3] = data[pIdx];
    cleanRgb[i * 3 + 1] = data[pIdx + 1];
    cleanRgb[i * 3 + 2] = data[pIdx + 2];
  }

  if (opaqueCount === 0) {
    return { pixelMap: Array.from({ length: height }, () => Array(width).fill(-1)), palette: ['#24A1DE'] };
  }

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      if (!opaqueMask[i]) continue;
      const a = data[i * 4 + 3];
      if (a < 230) {
        let bestA = a;
        let bestIdx = i;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            const nx = x + dx;
            const ny = y + dy;
            if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
              const ni = ny * width + nx;
              const na = data[ni * 4 + 3];
              if (na > bestA && na >= 230) {
                bestA = na;
                bestIdx = ni;
              }
            }
          }
        }
        if (bestIdx !== i) {
          cleanRgb[i * 3] = data[bestIdx * 4];
          cleanRgb[i * 3 + 1] = data[bestIdx * 4 + 1];
          cleanRgb[i * 3 + 2] = data[bestIdx * 4 + 2];
        }
      }
    }
  }

  // 1. Build 7-bit-per-channel color histogram, weighting solid interior pixels (a >= 245) higher
  // than anti-aliased fringe pixels so vibrant colors never look muddy or faded
  const binMap = new Map<number, ColorBin>();
  for (let i = 0; i < totalPixels; i++) {
    if (!opaqueMask[i]) continue;
    const r = cleanRgb[i * 3];
    const g = cleanRgb[i * 3 + 1];
    const b = cleanRgb[i * 3 + 2];
    const isSolidInterior = data[i * 4 + 3] >= 245;
    const w = isSolidInterior ? 4 : 1;
    const key = ((r >> 1) << 14) | ((g >> 1) << 7) | (b >> 1);
    let bin = binMap.get(key);
    if (!bin) {
      bin = {
        sumR: r * w,
        sumG: g * w,
        sumB: b * w,
        weight: w,
        pureSumR: isSolidInterior ? r : 0,
        pureSumG: isSolidInterior ? g : 0,
        pureSumB: isSolidInterior ? b : 0,
        pureWeight: isSolidInterior ? 1 : 0,
        count: 1,
        r,
        g,
        b,
      };
      binMap.set(key, bin);
    } else {
      bin.sumR += r * w;
      bin.sumG += g * w;
      bin.sumB += b * w;
      bin.weight += w;
      if (isSolidInterior) {
        bin.pureSumR += r;
        bin.pureSumG += g;
        bin.pureSumB += b;
        bin.pureWeight += 1;
      }
      bin.count++;
    }
  }

  const bins = Array.from(binMap.values());
  for (const bin of bins) {
    if (bin.pureWeight > 0) {
      bin.r = Math.round(bin.pureSumR / bin.pureWeight);
      bin.g = Math.round(bin.pureSumG / bin.pureWeight);
      bin.b = Math.round(bin.pureSumB / bin.pureWeight);
    } else {
      bin.r = Math.round(bin.sumR / (bin.weight || 1));
      bin.g = Math.round(bin.sumG / (bin.weight || 1));
      bin.b = Math.round(bin.sumB / (bin.weight || 1));
    }
  }
  bins.sort((a, b) => b.count - a.count);

  const clampedColors = Math.max(1, Math.min(24, colorCount));
  let centroids: [number, number, number][] = [];

  // 2. Crisp Logo Fast-Path: detect if image consists of <= clampedColors dominant solid colors
  // Preserves even small vibrant multi-color details (>= 0.05% opaque area) accurately!
  const majorThreshold = Math.max(2, Math.floor(opaqueCount * 0.0005));
  const crispPeaks: { r: number; g: number; b: number; count: number }[] = [];
  const mergeDistSq = mode === 'flat' ? 18 * 18 : 10 * 10;

  for (const bin of bins) {
    if (bin.count < majorThreshold && crispPeaks.length > 0) break;
    let merged = false;
    for (const pk of crispPeaks) {
      if (perceptualDistSq(bin.r, bin.g, bin.b, pk.r, pk.g, pk.b) <= mergeDistSq) {
        if (bin.count > pk.count) {
          // Keep the stronger interior peak RGB
          pk.r = bin.r;
          pk.g = bin.g;
          pk.b = bin.b;
        }
        pk.count += bin.count;
        merged = true;
        break;
      }
    }
    if (!merged) {
      crispPeaks.push({ r: bin.r, g: bin.g, b: bin.b, count: bin.count });
      if (crispPeaks.length > clampedColors) break;
    }
  }

  // Only short-circuit when >= 96% of opaque pixels fall cleanly around crispPeaks AND no significant accent was skipped
  if (crispPeaks.length > 0 && crispPeaks.length <= clampedColors) {
    let totalNearPeaks = 0;
    let hasUncoveredAccent = false;
    for (const bin of bins) {
      let minD = Infinity;
      for (const pk of crispPeaks) {
        const d = perceptualDistSq(bin.r, bin.g, bin.b, pk.r, pk.g, pk.b);
        if (d < minD) minD = d;
      }
      if (minD <= 24 * 24) {
        totalNearPeaks += bin.count;
      } else if (bin.count >= majorThreshold) {
        hasUncoveredAccent = true;
      }
    }
    if (!hasUncoveredAccent && totalNearPeaks / opaqueCount >= 0.96) {
      centroids = crispPeaks.map((pk) => [pk.r, pk.g, pk.b]);
    }
  }

  // 3. Weighted Median Cut + High-Contrast Accent Seeding + Weighted K-Means for gradients/photos
  if (centroids.length === 0) {
    let boxes: ColorBin[][] = [bins];
    const targetSplitCount = Math.max(1, Math.min(clampedColors, bins.length));

    while (boxes.length < targetSplitCount) {
      let bestScore = -1;
      let bestIdx = -1;
      let splitChannel: 'r' | 'g' | 'b' = 'r';

      for (let b = 0; b < boxes.length; b++) {
        const box = boxes[b];
        if (box.length <= 1) continue;

        let minR = 255, maxR = 0, minG = 255, maxG = 0, minB = 255, maxB = 0;
        let boxWeight = 0;
        for (const p of box) {
          if (p.r < minR) minR = p.r;
          if (p.r > maxR) maxR = p.r;
          if (p.g < minG) minG = p.g;
          if (p.g > maxG) maxG = p.g;
          if (p.b < minB) minB = p.b;
          if (p.b > maxB) maxB = p.b;
          boxWeight += p.count;
        }

        const rangeR = (maxR - minR) * 0.9;
        const rangeG = (maxG - minG) * 1.15;
        const rangeB = (maxB - minB) * 0.75;
        const maxRange = Math.max(rangeR, rangeG, rangeB);
        const score = maxRange * Math.log2(boxWeight + 2);

        if (maxRange > 2 && score > bestScore) {
          bestScore = score;
          bestIdx = b;
          splitChannel = rangeR >= rangeG && rangeR >= rangeB ? 'r' : (rangeG >= rangeB ? 'g' : 'b');
        }
      }

      if (bestIdx === -1) break;
      const box = boxes[bestIdx].slice().sort((a, b) => a[splitChannel] - b[splitChannel]);
      let totalW = 0;
      for (const p of box) totalW += p.weight;
      let accW = 0;
      let splitAt = 1;
      for (let i = 0; i < box.length - 1; i++) {
        accW += box[i].weight;
        if (accW >= totalW / 2) {
          splitAt = Math.max(1, i + 1);
          break;
        }
      }
      boxes.splice(bestIdx, 1, box.slice(0, splitAt), box.slice(splitAt));
    }

    centroids = boxes.map((box) => {
      let sR = 0, sG = 0, sB = 0, w = 0;
      for (const p of box) {
        sR += p.sumR;
        sG += p.sumG;
        sB += p.sumB;
        w += p.weight;
      }
      return [
        Math.round(sR / (w || 1)),
        Math.round(sG / (w || 1)),
        Math.round(sB / (w || 1)),
      ];
    });

    // Preserve distinct high-contrast accent colors (even small badges/highlights >= 0.04%)
    const minAccentWeight = Math.max(2, Math.floor(opaqueCount * 0.0004));
    while (centroids.length < clampedColors) {
      let farthestBin: ColorBin | null = null;
      let bestDist = 20 * 20;
      for (const bin of bins) {
        if (bin.count < minAccentWeight) continue;
        let minD = Infinity;
        for (const c of centroids) {
          const d = perceptualDistSq(bin.r, bin.g, bin.b, c[0], c[1], c[2]);
          if (d < minD) minD = d;
        }
        if (minD > bestDist) {
          bestDist = minD;
          farthestBin = bin;
        }
      }
      if (!farthestBin) break;
      centroids.push([farthestBin.r, farthestBin.g, farthestBin.b]);
    }

    // Weighted K-Means refinement prioritizing solid interior pixels
    for (let iter = 0; iter < 8; iter++) {
      const sums = centroids.map(() => [0, 0, 0, 0]);
      for (const bin of bins) {
        let bestIdx = 0;
        let minD = Infinity;
        for (let k = 0; k < centroids.length; k++) {
          const c = centroids[k];
          const d = perceptualDistSq(bin.r, bin.g, bin.b, c[0], c[1], c[2]);
          if (d < minD) {
            minD = d;
            bestIdx = k;
          }
        }
        sums[bestIdx][0] += bin.sumR;
        sums[bestIdx][1] += bin.sumG;
        sums[bestIdx][2] += bin.sumB;
        sums[bestIdx][3] += bin.weight;
      }
      for (let k = 0; k < centroids.length; k++) {
        if (sums[k][3] > 0) {
          centroids[k] = [
            Math.round(sums[k][0] / sums[k][3]),
            Math.round(sums[k][1] / sums[k][3]),
            Math.round(sums[k][2] / sums[k][3]),
          ];
        }
      }
    }
  }

  // Merge nearly duplicate centroids without collapsing distinct adjacent hues
  const dedupedCentroids: [number, number, number][] = [];
  const dedupeDistSq = mode === 'flat' ? 12 * 12 : 6 * 6;
  for (const c of centroids) {
    if (!dedupedCentroids.some((dc) => perceptualDistSq(c[0], c[1], c[2], dc[0], dc[1], dc[2]) < dedupeDistSq)) {
      dedupedCentroids.push(c);
    }
  }
  if (dedupedCentroids.length > 0) {
    centroids = dedupedCentroids;
  }

  // 4. Assign every opaque pixel to its closest centroid & count pixels per centroid
  const pixelMap: number[][] = Array.from({ length: height }, () => Array(width).fill(-1));
  const counts = new Array(centroids.length).fill(0);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      if (!opaqueMask[i]) continue;
      const r = cleanRgb[i * 3];
      const g = cleanRgb[i * 3 + 1];
      const b = cleanRgb[i * 3 + 2];

      let bestIdx = 0;
      let minDist = Infinity;
      for (let k = 0; k < centroids.length; k++) {
        const c = centroids[k];
        const d = perceptualDistSq(r, g, b, c[0], c[1], c[2]);
        if (d < minDist) {
          minDist = d;
          bestIdx = k;
        }
      }
      pixelMap[y][x] = bestIdx;
      counts[bestIdx]++;
    }
  }

  // Drop completely empty centroids cleanly and remap indices
  const usedIndices: number[] = [];
  for (let k = 0; k < centroids.length; k++) {
    if (counts[k] > 0) usedIndices.push(k);
  }
  // Sort largest area first so base/background regions sit behind foreground details
  usedIndices.sort((a, b) => counts[b] - counts[a]);

  const remap = new Int32Array(centroids.length).fill(-1);
  const palette: string[] = [];
  usedIndices.forEach((oldIdx, newIdx) => {
    remap[oldIdx] = newIdx;
    const c = centroids[oldIdx];
    palette.push(rgbToHex(c[0] / 255, c[1] / 255, c[2] / 255));
  });

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const val = pixelMap[y][x];
      if (val >= 0) pixelMap[y][x] = remap[val];
    }
  }

  // 5. Despeckle pure isolated 1x1 dots (0 matching pixels in all 8 neighbors -> clean without hurting 1px strokes)
  const snapshot = pixelMap.map((r) => r.slice());
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const cur = snapshot[y][x];
      if (cur < 0) continue;
      let hasSame8 = false;
      const freq = new Map<number, number>();
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const n = snapshot[y + dy][x + dx];
          if (n === cur) {
            hasSame8 = true;
            break;
          }
          if (n >= 0) {
            freq.set(n, (freq.get(n) || 0) + 1);
          }
        }
        if (hasSame8) break;
      }
      if (!hasSame8 && freq.size > 0) {
        let bestN = cur;
        let bestCnt = 0;
        freq.forEach((cnt, color) => {
          if (cnt > bestCnt) {
            bestCnt = cnt;
            bestN = color;
          }
        });
        if (bestCnt >= 3) {
          pixelMap[y][x] = bestN;
        }
      }
    }
  }

  return { pixelMap, palette };
}

/**
 * Ramer-Douglas-Peucker (RDP) Polyline Simplification
 */
function rdpSimplify(points: [number, number][], tolerance: number): [number, number][] {
  if (points.length <= 2) return points;

  let maxDist = 0;
  let index = 0;
  const start = points[0];
  const end = points[points.length - 1];

  const dx = end[0] - start[0];
  const dy = end[1] - start[1];
  const lenSq = dx * dx + dy * dy;

  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i];
    let dist = 0;
    if (lenSq === 0) {
      dist = Math.hypot(p[0] - start[0], p[1] - start[1]);
    } else {
      const t = Math.max(0, Math.min(1, ((p[0] - start[0]) * dx + (p[1] - start[1]) * dy) / lenSq));
      const projX = start[0] + t * dx;
      const projY = start[1] + t * dy;
      dist = Math.hypot(p[0] - projX, p[1] - projY);
    }

    if (dist > maxDist) {
      maxDist = dist;
      index = i;
    }
  }

  if (maxDist > tolerance) {
    const left = rdpSimplify(points.slice(0, index + 1), tolerance);
    const right = rdpSimplify(points.slice(index), tolerance);
    return left.slice(0, left.length - 1).concat(right);
  } else {
    return [start, end];
  }
}

/**
 * Closed-loop RDP simplification splitting at the two farthest vertices
 */
function rdpSimplifyClosed(points: [number, number][], tolerance: number): [number, number][] {
  if (points.length <= 4) return points;
  let idxA = 0;
  let idxB = Math.floor(points.length / 2);
  let maxDistSq = -1;

  // Find farthest vertex from points[0]
  for (let i = 1; i < points.length; i++) {
    const d2 = (points[i][0] - points[0][0]) ** 2 + (points[i][1] - points[0][1]) ** 2;
    if (d2 > maxDistSq) {
      maxDistSq = d2;
      idxA = i;
    }
  }
  // Find farthest vertex from points[idxA]
  maxDistSq = -1;
  for (let i = 0; i < points.length; i++) {
    const d2 = (points[i][0] - points[idxA][0]) ** 2 + (points[i][1] - points[idxA][1]) ** 2;
    if (d2 > maxDistSq) {
      maxDistSq = d2;
      idxB = i;
    }
  }
  if (idxA === idxB) return points;
  const first = Math.min(idxA, idxB);
  const second = Math.max(idxA, idxB);

  const chain1 = points.slice(first, second + 1);
  const chain2 = points.slice(second).concat(points.slice(0, first + 1));

  const simp1 = rdpSimplify(chain1, tolerance);
  const simp2 = rdpSimplify(chain2, tolerance);

  return simp1.slice(0, simp1.length - 1).concat(simp2.slice(0, simp2.length - 1));
}

/**
 * Exact Sub-Pixel Grid-Crack Contour Tracing with Connected-Component Area Filtering & Hole Support.
 * Walks pixel boundary edges on the (W+1)x(H+1) lattice so outer shapes wind CW and inner holes wind CCW,
 * eliminating concentric duplicate rings and self-intersections.
 */
function traceColorPolygons(
  pixelMap: number[][],
  colorIdx: number,
  width: number,
  height: number,
  smoothing: number = 0.8,
  minArea: number = 3
): [number, number][][] {
  const total = width * height;
  const mask = new Uint8Array(total);
  let colorPixels = 0;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (pixelMap[y][x] === colorIdx) {
        mask[y * width + x] = 1;
        colorPixels++;
      }
    }
  }
  if (colorPixels === 0) return [];

  // 1. Connected component area filtering (discard tiny noise below minArea pixels)
  if (minArea > 1) {
    const visited = new Uint8Array(total);
    const queue = new Int32Array(total);
    for (let i = 0; i < total; i++) {
      if (!mask[i] || visited[i]) continue;
      let head = 0;
      let tail = 0;
      queue[tail++] = i;
      visited[i] = 1;
      while (head < tail) {
        const cur = queue[head++];
        const cx = cur % width;
        const cy = Math.floor(cur / width);
        if (cx + 1 < width) {
          const ni = cur + 1;
          if (mask[ni] && !visited[ni]) { visited[ni] = 1; queue[tail++] = ni; }
        }
        if (cx - 1 >= 0) {
          const ni = cur - 1;
          if (mask[ni] && !visited[ni]) { visited[ni] = 1; queue[tail++] = ni; }
        }
        if (cy + 1 < height) {
          const ni = cur + width;
          if (mask[ni] && !visited[ni]) { visited[ni] = 1; queue[tail++] = ni; }
        }
        if (cy - 1 >= 0) {
          const ni = cur - width;
          if (mask[ni] && !visited[ni]) { visited[ni] = 1; queue[tail++] = ni; }
        }
      }
      if (tail < minArea) {
        for (let k = 0; k < tail; k++) {
          mask[queue[k]] = 0;
        }
      }
    }
  }

  // 2. Collect directed crack edges on (W+1)x(H+1) vertex grid
  // Directions: 0 = Right (+x), 1 = Down (+y), 2 = Left (-x), 3 = Up (-y)
  interface HalfEdge {
    sx: number;
    sy: number;
    ex: number;
    ey: number;
    dir: number;
    used: boolean;
  }

  const stride = width + 1;
  const outEdges = new Map<number, HalfEdge[]>();
  const allEdges: HalfEdge[] = [];

  const addEdge = (sx: number, sy: number, ex: number, ey: number, dir: number) => {
    const edge: HalfEdge = { sx, sy, ex, ey, dir, used: false };
    allEdges.push(edge);
    const key = sy * stride + sx;
    const arr = outEdges.get(key);
    if (arr) arr.push(edge);
    else outEdges.set(key, [edge]);
  };

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!mask[y * width + x]) continue;
      if (y === 0 || !mask[(y - 1) * width + x]) addEdge(x, y, x + 1, y, 0);
      if (x === width - 1 || !mask[y * width + (x + 1)]) addEdge(x + 1, y, x + 1, y + 1, 1);
      if (y === height - 1 || !mask[(y + 1) * width + x]) addEdge(x + 1, y + 1, x, y + 1, 2);
      if (x === 0 || !mask[y * width + (x - 1)]) addEdge(x, y + 1, x, y, 3);
    }
  }

  if (allEdges.length === 0) return [];

  // 3. Stitch half-edges into closed loops (turn-left at saddle points avoids pinch bowties)
  const rawLoops: [number, number][][] = [];
  for (const startEdge of allEdges) {
    if (startEdge.used) continue;
    const loop: [number, number][] = [];
    let cur: HalfEdge | undefined = startEdge;
    let safety = 0;
    const maxIter = allEdges.length + 2;

    while (cur && !cur.used && safety++ < maxIter) {
      cur.used = true;
      loop.push([cur.sx, cur.sy]);
      const nextKey = cur.ey * stride + cur.ex;
      const candidates = outEdges.get(nextKey);
      if (!candidates || candidates.length === 0) break;

      const unused = candidates.filter((e) => !e.used);
      if (unused.length === 0) break;

      if (unused.length === 1) {
        cur = unused[0];
      } else {
        // At 4-way saddle vertices, turn left relative to incoming direction so shapes remain cleanly non-self-intersecting
        const preferredLeftDir = (cur.dir + 3) % 4;
        cur = unused.find((e) => e.dir === preferredLeftDir) || unused[0];
      }

      if (cur.sx === startEdge.sx && cur.sy === startEdge.sy && cur.used) break;
    }

    if (loop.length >= 4) {
      rawLoops.push(loop);
    }
  }

  // 4. Collinear merge + Unit staircase anti-pixelation + Closed RDP simplification
  const polygons: [number, number][][] = [];
  const rdpTol = Math.max(0.22, Math.min(2.2, smoothing * 0.42));

  for (const rawLoop of rawLoops) {
    // Merge strictly collinear intermediate grid vertices
    const collinearMerged: [number, number][] = [];
    const nRaw = rawLoop.length;
    for (let i = 0; i < nRaw; i++) {
      const prev = rawLoop[(i - 1 + nRaw) % nRaw];
      const curr = rawLoop[i];
      const next = rawLoop[(i + 1) % nRaw];
      const dx1 = curr[0] - prev[0];
      const dy1 = curr[1] - prev[1];
      const dx2 = next[0] - curr[0];
      const dy2 = next[1] - curr[1];
      // Keep vertex only if direction changes
      if (dx1 * dy2 - dy1 * dx2 !== 0) {
        collinearMerged.push(curr);
      }
    }
    if (collinearMerged.length < 3) continue;

    // Gentle staircase anti-aliasing ONLY on consecutive 1-pixel staircase steps
    // Long straight runs (>= 2px) stay 100% crisp at their corners!
    let smoothedVerts = collinearMerged;
    const nCol = collinearMerged.length;
    if (nCol >= 6 && smoothing >= 0.35) {
      smoothedVerts = collinearMerged.map((pt, i) => {
        const prev = collinearMerged[(i - 1 + nCol) % nCol];
        const next = collinearMerged[(i + 1) % nCol];
        const lenPrev = Math.hypot(pt[0] - prev[0], pt[1] - prev[1]);
        const lenNext = Math.hypot(next[0] - pt[0], next[1] - pt[1]);
        if (lenPrev <= 1.15 && lenNext <= 1.15) {
          return [
            0.25 * prev[0] + 0.5 * pt[0] + 0.25 * next[0],
            0.25 * prev[1] + 0.5 * pt[1] + 0.25 * next[1],
          ] as [number, number];
        }
        return pt;
      });
    }

    const simplified = rdpSimplifyClosed(smoothedVerts, rdpTol);
    if (simplified.length >= 3) {
      polygons.push(simplified);
    }
  }

  return polygons;
}

/**
 * Corner-Preserving Closed Path Generator:
 * Sharp geometric corners (squares, stars, typography, crisp logo edges) emit exact crisp `L` vertices,
 * while smooth curved segments seamlessly fit closed C1 Quadratic Bezier (`Q`) arcs with zero skipped vertices.
 */
function polygonToSvgPath(
  points: [number, number][],
  scale: number,
  offsetX: number,
  offsetY: number
): string {
  const n = points.length;
  if (n < 3) return '';

  const pts: [number, number][] = points.map(([x, y]) => [
    Number((offsetX + x * scale).toFixed(2)),
    Number((offsetY + y * scale).toFixed(2)),
  ]);

  const mid = (a: [number, number], b: [number, number]): [number, number] => [
    Number(((a[0] + b[0]) / 2).toFixed(2)),
    Number(((a[1] + b[1]) / 2).toFixed(2)),
  ];

  // Detect sharp corners vs smooth curve vertices
  const isCorner: boolean[] = new Array(n).fill(false);
  for (let i = 0; i < n; i++) {
    const prev = pts[(i - 1 + n) % n];
    const curr = pts[i];
    const next = pts[(i + 1) % n];

    const v1x = curr[0] - prev[0];
    const v1y = curr[1] - prev[1];
    const v2x = next[0] - curr[0];
    const v2y = next[1] - curr[1];
    const len1 = Math.hypot(v1x, v1y);
    const len2 = Math.hypot(v2x, v2y);

    if (len1 < 0.01 || len2 < 0.01) {
      isCorner[i] = true;
      continue;
    }

    const dot = (v1x * v2x + v1y * v2y) / (len1 * len2);
    // cos(52deg) ≈ 0.615 -> sharp corner; also preserve turns > ~28deg (cos < 0.88) when touching long straight edges
    const minSeg = Math.min(len1, len2);
    const maxSeg = Math.max(len1, len2);
    if (dot < 0.62 || (maxSeg > 12 * scale && dot < 0.88) || minSeg > 18 * scale) {
      isCorner[i] = true;
    }
  }

  const entry = (i: number): [number, number] => {
    const idx = ((i % n) + n) % n;
    if (isCorner[idx]) return pts[idx];
    return mid(pts[(idx - 1 + n) % n], pts[idx]);
  };

  const exit = (i: number): [number, number] => {
    const idx = ((i % n) + n) % n;
    if (isCorner[idx]) return pts[idx];
    return mid(pts[idx], pts[(idx + 1) % n]);
  };

  const startPt = entry(0);
  const segs: string[] = [`M ${startPt[0]} ${startPt[1]}`];

  for (let i = 0; i < n; i++) {
    const nextEntry = entry((i + 1) % n);
    if (isCorner[i]) {
      segs.push(`L ${nextEntry[0]} ${nextEntry[1]}`);
    } else {
      const ctrl = pts[i];
      const end = exit(i);
      segs.push(`Q ${ctrl[0]} ${ctrl[1]} ${end[0]} ${end[1]}`);
    }
  }

  segs.push('Z');
  return segs.join(' ');
}

/**
 * Pure RGBA buffer vectorization (usable both in Browser Canvas and Node headless tests)
 */
export function vectorizeImageDataToSvg(
  data: Uint8ClampedArray,
  gridW: number,
  gridH: number,
  options: VectorizeOptions = {}
): VectorizeResult {
  const {
    colorCount = 12,
    smoothing = 0.8,
    minArea = 2,
    mode = 'detailed',
    targetWidth = 512,
    targetHeight = 512,
  } = options;

  const effectiveColors = mode === 'flat' ? Math.min(colorCount, 8) : colorCount;
  const effectiveMinArea = mode === 'flat' ? Math.max(4, minArea) : Math.max(1, minArea);

  const { pixelMap, palette } = quantizeImageData(data, gridW, gridH, effectiveColors, mode);

  // Preserve exact aspect ratio centered cleanly inside targetWidth x targetHeight
  const scale = Math.min(targetWidth / gridW, targetHeight / gridH);
  const offsetX = (targetWidth - gridW * scale) / 2;
  const offsetY = (targetHeight - gridH * scale) / 2;

  let svgPaths = '';
  let totalPathCount = 0;
  let totalShapeCount = 0;
  const renderedPalette: string[] = [];

  for (let c = 0; c < palette.length; c++) {
    const colorHex = palette[c];
    const polygons = traceColorPolygons(pixelMap, c, gridW, gridH, smoothing, effectiveMinArea);
    if (polygons.length === 0) continue;

    let combinedD = '';
    for (const poly of polygons) {
      const pathD = polygonToSvgPath(poly, scale, offsetX, offsetY);
      if (pathD) {
        combinedD += (combinedD ? ' ' : '') + pathD;
        totalShapeCount++;
      }
    }

    if (combinedD) {
      svgPaths += `\n  <path d="${combinedD}" fill="${colorHex}" fill-rule="evenodd" />`;
      totalPathCount++;
      renderedPalette.push(colorHex);
    }
  }

  const svgString = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${targetWidth} ${targetHeight}" width="${targetWidth}" height="${targetHeight}" shape-rendering="geometricPrecision">${svgPaths}\n</svg>`;
  const svgDataUrl = `data:image/svg+xml;utf8,${encodeURIComponent(svgString)}`;

  return {
    svgString,
    svgDataUrl,
    palette: renderedPalette.length > 0 ? renderedPalette : palette,
    pathCount: totalPathCount,
    shapeCount: totalShapeCount,
    width: targetWidth,
    height: targetHeight,
  };
}

/**
 * Core Vectorization Engine: Converts any Image Source (dataUrl / Canvas / Image) into pure SVG Vector
 */
export async function vectorizeImageToSvg(
  imageSource: HTMLImageElement | string,
  options: VectorizeOptions = {}
): Promise<VectorizeResult> {
  const {
    resolution = 220,
  } = options;

  return new Promise((resolve, reject) => {
    const processImg = (img: HTMLImageElement) => {
      try {
        const origW = img.naturalWidth || img.width || 512;
        const origH = img.naturalHeight || img.height || 512;
        const maxOrig = Math.max(origW, origH);
        const maxGrid = Math.max(32, Math.min(360, resolution));

        let gridW: number;
        let gridH: number;

        // If native image fits inside target grid, trace at native pixel dimensions to avoid bilinear blur
        if (maxOrig <= maxGrid && maxOrig >= 16) {
          gridW = origW;
          gridH = origH;
        } else if (origW >= origH) {
          gridW = maxGrid;
          gridH = Math.max(8, Math.round((origH / origW) * maxGrid));
        } else {
          gridH = maxGrid;
          gridW = Math.max(8, Math.round((origW / origH) * maxGrid));
        }

        const canvas = document.createElement('canvas');
        canvas.width = gridW;
        canvas.height = gridH;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) throw new Error('Canvas context unavailable');

        ctx.clearRect(0, 0, gridW, gridH);
        ctx.imageSmoothingEnabled = gridW !== origW || gridH !== origH;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, gridW, gridH);

        const imgData = ctx.getImageData(0, 0, gridW, gridH);
        resolve(vectorizeImageDataToSvg(imgData.data, gridW, gridH, options));
      } catch (err) {
        reject(err);
      }
    };

    if (typeof imageSource === 'string') {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => processImg(img);
      img.onerror = () => reject(new Error('خطا در بارگذاری تصویر جهت تبدیل به وکتور'));
      img.src = imageSource;
    } else {
      processImg(imageSource);
    }
  });
}

/**
 * Converts vectorized SVG into Lottie Shape Groups suitable for a native Shape Layer (ty: 4)
 * Supports all SVG element types (path, rect, circle, ellipse, polygon, polyline)
 */
export function convertVectorizedSvgToLottieShapes(
  svgString: string,
  scale: number = 1.0,
  centerX: number = 256,
  centerY: number = 256
): LottieShapeItem[] {
  const groups: LottieShapeItem[] = [];

  if (typeof DOMParser !== 'undefined') {
    const parser = new DOMParser();
    const doc = parser.parseFromString(svgString, 'image/svg+xml');
    const elements = doc.querySelectorAll('path, rect, circle, ellipse, polygon, polyline');

    elements.forEach((el, idx) => {
      let d = el.getAttribute('d') || '';
      const tag = el.tagName.toLowerCase();

      if (tag === 'rect') {
        const x = parseFloat(el.getAttribute('x') || '0');
        const y = parseFloat(el.getAttribute('y') || '0');
        const w = parseFloat(el.getAttribute('width') || '0');
        const h = parseFloat(el.getAttribute('height') || '0');
        const rx = parseFloat(el.getAttribute('rx') || '0');
        const ry = parseFloat(el.getAttribute('ry') || '0') || rx;
        if (w > 0 && h > 0) {
          if (rx > 0 || ry > 0) {
            d = `M ${x + rx} ${y} H ${x + w - rx} Q ${x + w} ${y} ${x + w} ${y + ry} V ${y + h - ry} Q ${x + w} ${y + h} ${x + w - rx} ${y + h} H ${x + rx} Q ${x} ${y + h} ${x} ${y + h - ry} V ${y + ry} Q ${x} ${y} ${x + rx} ${y} Z`;
          } else {
            d = `M ${x} ${y} H ${x + w} V ${y + h} H ${x} Z`;
          }
        }
      } else if (tag === 'circle') {
        const cx = parseFloat(el.getAttribute('cx') || '0');
        const cy = parseFloat(el.getAttribute('cy') || '0');
        const r = parseFloat(el.getAttribute('r') || '0');
        if (r > 0) {
          d = `M ${cx - r} ${cy} A ${r} ${r} 0 1 0 ${cx + r} ${cy} A ${r} ${r} 0 1 0 ${cx - r} ${cy} Z`;
        }
      } else if (tag === 'ellipse') {
        const cx = parseFloat(el.getAttribute('cx') || '0');
        const cy = parseFloat(el.getAttribute('cy') || '0');
        const rx = parseFloat(el.getAttribute('rx') || '0');
        const ry = parseFloat(el.getAttribute('ry') || '0');
        if (rx > 0 && ry > 0) {
          d = `M ${cx - rx} ${cy} A ${rx} ${ry} 0 1 0 ${cx + rx} ${cy} A ${rx} ${ry} 0 1 0 ${cx - rx} ${cy} Z`;
        }
      } else if (tag === 'polygon' || tag === 'polyline') {
        const pts = (el.getAttribute('points') || '').trim().split(/[\s,]+/).map(Number).filter((n) => !isNaN(n));
        if (pts.length >= 4) {
          let pStr = `M ${pts[0]} ${pts[1]}`;
          for (let p = 2; p < pts.length; p += 2) {
            pStr += ` L ${pts[p]} ${pts[p + 1]}`;
          }
          if (tag === 'polygon') pStr += ' Z';
          d = pStr;
        }
      }

      if (!d) return;

      // Resolve accurate fill color from style or attribute
      let fillHex = el.getAttribute('fill');
      if (!fillHex && el.getAttribute('style')) {
        const styleStr = el.getAttribute('style') || '';
        const match = styleStr.match(/fill:\s*([^;]+)/i);
        if (match) fillHex = match[1].trim();
      }
      const cleanFill = fillHex ? parseSvgColor(fillHex, doc, '#24A1DE') : '#24A1DE';
      const fillRuleAttr = el.getAttribute('fill-rule')?.toLowerCase();
      const fillRule: 'nonzero' | 'evenodd' = fillRuleAttr === 'nonzero' ? 'nonzero' : 'evenodd';

      const subpaths = parseSvgPathToLottieSubpaths(d, scale, centerX, centerY);
      if (subpaths.length === 0) return;

      const shapes = subpathsToLottieShapes(
        subpaths,
        cleanFill === 'none' ? null : cleanFill,
        null,
        0,
        100,
        100,
        fillRule
      );

      groups.unshift({
        ty: 'gr',
        nm: `Color Group ${idx + 1} (${cleanFill})`,
        it: shapes,
      });
    });
  } else {
    // Regex-based Node fallback (preserves per-path fill & evenodd rule)
    const pathTagRegex = /<path\b([^>]*)>/gi;
    let match;
    let idx = 0;
    while ((match = pathTagRegex.exec(svgString)) !== null) {
      const attrs = match[1];
      const dMatch = attrs.match(/\bd=["']([^"']+)["']/i);
      if (!dMatch) continue;
      const fillMatch = attrs.match(/\bfill=["']([^"']+)["']/i);
      const fillRuleMatch = attrs.match(/\bfill-rule=["']([^"']+)["']/i);
      const fillColor = fillMatch ? (parseSvgColor(fillMatch[1], null, '#24A1DE') || '#24A1DE') : '#24A1DE';
      const fillRule: 'nonzero' | 'evenodd' =
        fillRuleMatch?.[1]?.toLowerCase() === 'nonzero' ? 'nonzero' : 'evenodd';

      const subpaths = parseSvgPathToLottieSubpaths(dMatch[1], scale, centerX, centerY);
      if (subpaths.length > 0) {
        const shapes = subpathsToLottieShapes(
          subpaths,
          fillColor === 'none' ? null : fillColor,
          null,
          0,
          100,
          100,
          fillRule
        );
        groups.unshift({
          ty: 'gr',
          nm: `Path Group ${++idx}`,
          it: shapes,
        });
      }
    }
  }

  return groups;
}

/**
 * Extracts all color and palette information from the original layer
 * (including nested precomp layers ty: 0, multi-stop gradients gf/gs, and keyframed fills/strokes).
 */
export function extractOriginalLayerColors(layer: LottieLayer, lottie?: LottieAnimation): {
  primaryFillHex: string;
  primaryStrokeHex?: string;
  strokeWidth?: number;
  palette: string[];
  hasGradient: boolean;
  gradientColors?: string[];
  gradients?: any[];
  hasAnimatedColors: boolean;
  keyframesCount: number;
} {
  const palette: string[] = [];
  let primaryFillHex = '';
  let primaryStrokeHex: string | undefined = undefined;
  let strokeWidth: number | undefined = undefined;
  let hasGradient = false;
  let hasAnimatedColors = false;
  let keyframesCount = 0;
  const gradientColors: string[] = [];
  const gradients: any[] = [];

  function addPal(hex: string) {
    if (!hex) return;
    const clean = hex.toUpperCase();
    if (!palette.includes(clean)) palette.push(clean);
  }

  function scanColorProp(propK: any, isStroke: boolean) {
    if (!Array.isArray(propK) || propK.length === 0) return;
    if (typeof propK[0] === 'object' && propK[0] !== null && ('s' in propK[0] || 't' in propK[0])) {
      hasAnimatedColors = true;
      keyframesCount += propK.length;
      propK.forEach((kf: any) => {
        if (Array.isArray(kf?.s) && typeof kf.s[0] === 'number') {
          const h = rgbToHex(kf.s[0], kf.s[1], kf.s[2]);
          addPal(h);
          if (isStroke && !primaryStrokeHex) primaryStrokeHex = h;
          else if (!isStroke && !primaryFillHex) primaryFillHex = h;
        }
        if (Array.isArray(kf?.e) && typeof kf.e[0] === 'number') {
          const h = rgbToHex(kf.e[0], kf.e[1], kf.e[2]);
          addPal(h);
        }
      });
    } else {
      const c = Array.isArray(propK[0]) ? propK[0] : propK;
      if (typeof c[0] === 'number') {
        const h = rgbToHex(c[0], c[1], c[2]);
        addPal(h);
        if (isStroke && !primaryStrokeHex) primaryStrokeHex = h;
        else if (!isStroke && !primaryFillHex) primaryFillHex = h;
      }
    }
  }

  function scanShapes(items: any[]) {
    if (!Array.isArray(items)) return;
    for (const item of items) {
      if (!item) continue;
      if (item.ty === 'fl' && item.c?.k) {
        scanColorProp(item.c.k, false);
      } else if (item.ty === 'st' && item.c?.k) {
        scanColorProp(item.c.k, true);
        if (strokeWidth === undefined && item.w?.k !== undefined) {
          strokeWidth = typeof item.w.k === 'number' ? item.w.k : item.w.k?.[0];
        }
      } else if (item.ty === 'gf' || item.ty === 'gs') {
        hasGradient = true;
        gradients.push(item);
        const gRaw = item.g?.k?.k ?? item.g?.k;
        const firstArr = Array.isArray(gRaw) && typeof gRaw[0] === 'object' && gRaw[0] !== null ? gRaw[0]?.s : gRaw;
        const stopCount = typeof item.g?.p === 'number' ? item.g.p : detectGradientStopCount(firstArr);
        const extractStopsFromArr = (arr: any[]) => {
          if (!Array.isArray(arr)) return;
          const limit = stopCount > 0 ? Math.min(arr.length, stopCount * 4) : arr.length;
          for (let gi = 0; gi + 3 < limit; gi += 4) {
            if (typeof arr[gi + 1] === 'number' && typeof arr[gi + 2] === 'number' && typeof arr[gi + 3] === 'number') {
              const h = rgbToHex(arr[gi + 1], arr[gi + 2], arr[gi + 3]).toUpperCase();
              addPal(h);
              if (!gradientColors.includes(h)) gradientColors.push(h);
              if (!primaryFillHex) primaryFillHex = h;
            }
          }
        };
        if (Array.isArray(gRaw) && typeof gRaw[0] === 'object' && gRaw[0] !== null) {
          hasAnimatedColors = true;
          keyframesCount += gRaw.length;
          gRaw.forEach((kf: any) => {
            if (Array.isArray(kf?.s)) extractStopsFromArr(kf.s);
            if (Array.isArray(kf?.e)) extractStopsFromArr(kf.e);
          });
        } else if (Array.isArray(gRaw)) {
          extractStopsFromArr(gRaw);
        }
        if (item.g?.a === 1 || item.g?.k?.a === 1) {
          hasAnimatedColors = true;
        }
      } else if (item.ty === 'gr' && item.it) {
        scanShapes(item.it);
      }
    }
  }

  const visitedAssets = new Set<string>();
  function scanLayer(targetLayer: LottieLayer) {
    if (!targetLayer || targetLayer.hd) return;
    if (targetLayer.ty === 1 && targetLayer.sc) {
      if (!primaryFillHex) primaryFillHex = targetLayer.sc;
      addPal(targetLayer.sc);
    }
    if (targetLayer.ty === 5 || targetLayer.t) {
      const doc = targetLayer.t?.d?.k?.[0]?.s;
      if (doc?.fc && Array.isArray(doc.fc)) {
        const fcHex = rgbToHex(doc.fc[0], doc.fc[1], doc.fc[2]);
        if (!primaryFillHex) primaryFillHex = fcHex;
        addPal(fcHex);
      }
      if (doc?.sc && Array.isArray(doc.sc) && doc.sw > 0) {
        const scHex = rgbToHex(doc.sc[0], doc.sc[1], doc.sc[2]);
        if (!primaryStrokeHex) primaryStrokeHex = scHex;
        strokeWidth = doc.sw;
        addPal(scHex);
      }
    }
    if (targetLayer.shapes) {
      scanShapes(targetLayer.shapes);
    }
    if ((targetLayer.ty === 0 || targetLayer.refId != null) && lottie?.assets) {
      const refStr = String(targetLayer.refId);
      if (!visitedAssets.has(refStr)) {
        visitedAssets.add(refStr);
        const asset = lottie.assets.find((a: any) => a && String(a.id) === refStr);
        if (asset && Array.isArray(asset.layers)) {
          asset.layers.forEach((sub: LottieLayer) => scanLayer(sub));
        }
      }
    }
  }

  scanLayer(layer);
  if (!primaryFillHex) primaryFillHex = palette[0] || '#24A1DE';

  return {
    primaryFillHex,
    primaryStrokeHex,
    strokeWidth,
    palette: palette.length > 0 ? palette : [primaryFillHex],
    hasGradient,
    gradientColors,
    gradients,
    hasAnimatedColors,
    keyframesCount,
  };
}

function getHexLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex);
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

/**
 * Transfers and applies the exact colors (static multi-colors, gradients, or keyframed color cycles)
 * from the original layer onto newly vectorized shapes keeping colors accurate while replacing geometry.
 */
export function applyOriginalColorsToShapes(
  newShapes: any[],
  originalLayer: LottieLayer,
  lottie?: LottieAnimation
): any[] {
  const clonedShapes: any[] = JSON.parse(JSON.stringify(newShapes));
  const targetBounds = getLayerShapeBounds(clonedShapes);
  const oldBounds = getLayerVisualBounds(originalLayer, lottie);

  const getVecLum = (vec: any): number => {
    if (!Array.isArray(vec) || vec.length < 3) return 0.5;
    return 0.299 * (vec[0] ?? 0) + 0.587 * (vec[1] ?? 0) + 0.114 * (vec[2] ?? 0);
  };

  const getStaticOrFirstColorVec = (cProp: any): [number, number, number] | null => {
    if (!cProp?.k) return null;
    if (Array.isArray(cProp.k) && typeof cProp.k[0] === 'number') {
      return [cProp.k[0] ?? 0, cProp.k[1] ?? 0, cProp.k[2] ?? 0];
    }
    if (Array.isArray(cProp.k) && Array.isArray(cProp.k[0]?.s) && typeof cProp.k[0].s[0] === 'number') {
      return [cProp.k[0].s[0] ?? 0, cProp.k[0].s[1] ?? 0, cProp.k[0].s[2] ?? 0];
    }
    return null;
  };

  // Sample individual keyframed solid fill tracks (`ty: 'fl'`) from a gradient (`gf`/`gs`)
  const deriveFillTracksFromGradient = (gradItem: any): Array<{ lum: number; fl: any }> => {
    const gRaw = gradItem?.g?.k?.k ?? gradItem?.g?.k;
    const isAnim =
      Array.isArray(gRaw) && gRaw.length > 0 && typeof gRaw[0] === 'object' && gRaw[0] !== null;
    const sampleArr = isAnim ? (gRaw[0]?.s || []) : (Array.isArray(gRaw) ? gRaw : []);
    const pCount = typeof gradItem?.g?.p === 'number' && gradItem.g.p > 0
      ? gradItem.g.p
      : detectGradientStopCount(sampleArr);
    const out: Array<{ lum: number; fl: any }> = [];

    for (let si = 0; si < pCount && si * 4 + 3 < sampleArr.length; si++) {
      const baseRgb: [number, number, number] = [
        sampleArr[si * 4 + 1] ?? 0.5,
        sampleArr[si * 4 + 2] ?? 0.5,
        sampleArr[si * 4 + 3] ?? 0.5,
      ];
      let cProp: any;
      if (isAnim) {
        const kfs = gRaw.map((kf: any) => {
          const nextKf: any = { t: kf.t ?? 0 };
          if (kf.i) nextKf.i = JSON.parse(JSON.stringify(kf.i));
          if (kf.o) nextKf.o = JSON.parse(JSON.stringify(kf.o));
          if (Array.isArray(kf.s) && kf.s.length >= si * 4 + 4) {
            nextKf.s = [kf.s[si * 4 + 1], kf.s[si * 4 + 2], kf.s[si * 4 + 3], 1];
          }
          if (Array.isArray(kf.e) && kf.e.length >= si * 4 + 4) {
            nextKf.e = [kf.e[si * 4 + 1], kf.e[si * 4 + 2], kf.e[si * 4 + 3], 1];
          }
          return nextKf;
        });
        cProp = { a: 1, k: kfs };
      } else {
        cProp = { a: 0, k: [...baseRgb, 1] };
      }
      out.push({
        lum: getVecLum(baseRgb),
        fl: {
          ty: 'fl',
          nm: `Gradient Stop Fill ${si + 1}`,
          c: cProp,
          o: gradItem.o ? JSON.parse(JSON.stringify(gradItem.o)) : { a: 0, k: 100 },
          r: gradItem.r || 1,
        },
      });
    }
    return out;
  };

  // Extract all animated + static paints across layer & nested Precomps cleanly
  const extracted = extractShapeModifiersAndEffects(originalLayer.shapes || [], originalLayer, lottie);
  const origColors = extractOriginalLayerColors(originalLayer, lottie);

  // Collect all distinct fills/strokes/gradients in newShapes and bucket them by hex
  const newColors: string[] = [];
  let newFillCount = 0;
  function scanNew(items: any[]) {
    if (!Array.isArray(items)) return;
    for (const item of items) {
      if (!item) continue;
      if (item.ty === 'fl' && item.c?.k) {
        newFillCount++;
        const vec = getStaticOrFirstColorVec(item.c);
        if (vec) {
          const h = rgbToHex(vec[0], vec[1], vec[2]).toUpperCase();
          if (!newColors.includes(h)) newColors.push(h);
        }
      } else if (item.ty === 'st' && item.c?.k) {
        const vec = getStaticOrFirstColorVec(item.c);
        if (vec) {
          const h = rgbToHex(vec[0], vec[1], vec[2]).toUpperCase();
          if (!newColors.includes(h)) newColors.push(h);
        }
      } else if ((item.ty === 'gf' || item.ty === 'gs') && item.g) {
        if (item.ty === 'gf') newFillCount++;
        const gRaw = item.g.k?.k ?? item.g.k ?? [];
        const gArr = Array.isArray(gRaw) && typeof gRaw[0] === 'object' && gRaw[0] !== null ? (gRaw[0]?.s || []) : gRaw;
        const stopCount = typeof item.g.p === 'number' ? item.g.p : detectGradientStopCount(gArr);
        const limit = Math.min(gArr.length, stopCount * 4);
        for (let gi = 0; gi + 3 < limit; gi += 4) {
          const h = rgbToHex(gArr[gi + 1], gArr[gi + 2], gArr[gi + 3]).toUpperCase();
          if (!newColors.includes(h)) newColors.push(h);
        }
      } else if (item.ty === 'gr' && item.it) {
        scanNew(item.it);
      }
    }
  }
  scanNew(clonedShapes);

  // Build ordered source fill/gradient tracks preserving both animated & static multi-color palettes!
  if (extracted.hasAnimatedColor) {
    type PaintTrack = { kind: 'fl' | 'gf'; lum: number; item: any; signature: string };
    const tracks: PaintTrack[] = [];
    const seenSig = new Set<string>();

    const addTrack = (kind: 'fl' | 'gf', lum: number, item: any, sig: string) => {
      if (seenSig.has(sig)) return;
      seenSig.add(sig);
      tracks.push({ kind, lum, item: JSON.parse(JSON.stringify(item)), signature: sig });
    };

    // Add animated and static fills together so dark outlines/white accents aren't clobbered!
    [...extracted.animatedFills, ...extracted.staticFills].forEach((fl) => {
      const vec = getStaticOrFirstColorVec(fl.c) || [0.5, 0.5, 0.5];
      const sig = `${Math.round(vec[0] * 255)},${Math.round(vec[1] * 255)},${Math.round(vec[2] * 255)}_${isPropertyAnimated(fl.c) ? 'a' : 's'}`;
      addTrack('fl', getVecLum(vec), fl, sig);
    });

    const allGrads = [...extracted.animatedGradients, ...extracted.staticGradients];
    if (allGrads.length > 0 && newFillCount <= 1 && newColors.length <= 1 && extracted.animatedFills.length === 0) {
      // Single-fill replacement onto animated/static gradient: transfer full scaled gradient directly!
      const templateGrad = allGrads[0];
      const replaceSingleWithGrad = (items: any[]): boolean => {
        for (let idx = 0; idx < items.length; idx++) {
          const it = items[idx];
          if (!it) continue;
          if (it.ty === 'fl' || it.ty === 'gf') {
            const groupBounds = getLayerShapeBounds(items) || targetBounds;
            const scaled = rescaleGradientCoordinates(templateGrad, groupBounds, oldBounds);
            scaled.ty = 'gf';
            scaled.r = it.r || scaled.r || 1;
            items[idx] = scaled;
            return true;
          }
          if (it.ty === 'gr' && Array.isArray(it.it) && replaceSingleWithGrad(it.it)) return true;
        }
        return false;
      };
      if (replaceSingleWithGrad(clonedShapes)) {
        return clonedShapes;
      }
    } else if (allGrads.length > 0) {
      // Multi-color replacement onto animated gradient(s): sample animated per-stop fill tracks!
      allGrads.forEach((grad, gIdx) => {
        if (tracks.length === 0 || newColors.length > tracks.length) {
          const derived = deriveFillTracksFromGradient(grad);
          derived.forEach((d, dIdx) => {
            const vec = getStaticOrFirstColorVec(d.fl.c) || [0.5, 0.5, 0.5];
            addTrack('fl', d.lum, d.fl, `grad_${gIdx}_${dIdx}_${Math.round(vec[0] * 255)}`);
          });
        }
      });
    }

    if (tracks.length > 0 && newColors.length > 0) {
      const sortedNew = [...newColors].sort((a, b) => getHexLuminance(a) - getHexLuminance(b));
      const sortedTracks = [...tracks].sort((a, b) => a.lum - b.lum);
      const trackByNewHex = new Map<string, PaintTrack>();
      if (sortedTracks.length === 1 || sortedNew.length === 1) {
        // Prefer an animated track if available
        const preferred = sortedTracks.find((t) => isPropertyAnimated(t.item.c) || isPropertyAnimated(t.item.o)) || sortedTracks[0];
        sortedNew.forEach((nc) => trackByNewHex.set(nc, preferred));
      } else {
        sortedNew.forEach((nc, idx) => {
          const tIdx = Math.round((idx / Math.max(1, sortedNew.length - 1)) * (sortedTracks.length - 1));
          trackByNewHex.set(nc, sortedTracks[Math.min(sortedTracks.length - 1, Math.max(0, tIdx))]);
        });
      }

      const strokeTrack = extracted.animatedStrokes[0] || extracted.staticStrokes[0] || null;
      const applyMultiAnim = (items: any[]) => {
        if (!Array.isArray(items)) return;
        for (let idx = 0; idx < items.length; idx++) {
          const it = items[idx];
          if (!it) continue;
          if (it.ty === 'fl') {
            const vec = getStaticOrFirstColorVec(it.c);
            const hex = vec ? rgbToHex(vec[0], vec[1], vec[2]).toUpperCase() : sortedNew[0];
            const mapped = trackByNewHex.get(hex) || sortedTracks[0];
            if (mapped?.item) {
              if (mapped.kind === 'fl') {
                it.c = JSON.parse(JSON.stringify(mapped.item.c));
                if (mapped.item.o && isPropertyAnimated(mapped.item.o)) {
                  it.o = JSON.parse(JSON.stringify(mapped.item.o));
                }
              } else {
                const groupBounds = getLayerShapeBounds(items) || targetBounds;
                const scaled = rescaleGradientCoordinates(mapped.item, groupBounds, oldBounds);
                scaled.ty = 'gf';
                scaled.r = it.r || scaled.r || 1;
                items[idx] = scaled;
              }
            }
          } else if (it.ty === 'gf' && extracted.animatedGradients.length > 0) {
            const groupBounds = getLayerShapeBounds(items) || targetBounds;
            const scaled = rescaleGradientCoordinates(extracted.animatedGradients[0], groupBounds, oldBounds);
            scaled.ty = 'gf';
            scaled.r = it.r || scaled.r || 1;
            items[idx] = scaled;
          } else if (it.ty === 'st') {
            if (strokeTrack) {
              if (strokeTrack.c) it.c = JSON.parse(JSON.stringify(strokeTrack.c));
              if (strokeTrack.o && isPropertyAnimated(strokeTrack.o)) {
                it.o = JSON.parse(JSON.stringify(strokeTrack.o));
              }
            } else {
              const vec = getStaticOrFirstColorVec(it.c);
              const hex = vec ? rgbToHex(vec[0], vec[1], vec[2]).toUpperCase() : sortedNew[0];
              const mapped = trackByNewHex.get(hex) || sortedTracks[0];
              if (mapped?.kind === 'fl' && mapped.item?.c) {
                it.c = JSON.parse(JSON.stringify(mapped.item.c));
              }
            }
          } else if (it.ty === 'gr' && Array.isArray(it.it)) {
            applyMultiAnim(it.it);
          }
        }
      };

      applyMultiAnim(clonedShapes);
      return clonedShapes;
    }
  }

  const palette = origColors.palette;

  // If original layer was static gradient-based and new artwork is a single-fill shape, transfer the gradient cleanly
  if (origColors.hasGradient && origColors.gradients && origColors.gradients.length > 0 && newFillCount <= 1 && newColors.length <= 1) {
    const templateGrad = origColors.gradients[0];
    const replaceSingleFillWithGrad = (items: any[]): boolean => {
      for (let idx = 0; idx < items.length; idx++) {
        const it = items[idx];
        if (!it) continue;
        if (it.ty === 'fl') {
          const groupBounds = getLayerShapeBounds(items) || targetBounds;
          const clonedGrad = rescaleGradientCoordinates(templateGrad, groupBounds, oldBounds);
          clonedGrad.ty = 'gf';
          clonedGrad.r = it.r || clonedGrad.r || 1;
          items[idx] = clonedGrad;
          return true;
        }
        if (it.ty === 'gr' && Array.isArray(it.it) && replaceSingleFillWithGrad(it.it)) return true;
      }
      return false;
    };
    if (replaceSingleFillWithGrad(clonedShapes)) {
      return clonedShapes;
    }
  }

  // Luminance-matched multi-color mapping (darks map to darks, midtones to midtones, brights to brights)
  const colorMap = new Map<string, string>();
  if (palette.length === 1 || newColors.length <= 1) {
    newColors.forEach((nc) => {
      colorMap.set(nc, palette[0]);
    });
  } else {
    const sortedNew = [...newColors].sort((a, b) => getHexLuminance(a) - getHexLuminance(b));
    const sortedPal = [...palette].sort((a, b) => getHexLuminance(a) - getHexLuminance(b));
    sortedNew.forEach((nc, idx) => {
      const pIdx = Math.round((idx / Math.max(1, sortedNew.length - 1)) * (sortedPal.length - 1));
      colorMap.set(nc, sortedPal[Math.min(sortedPal.length - 1, Math.max(0, pIdx))]);
    });
  }

  function apply(items: any[]) {
    if (!Array.isArray(items)) return;
    for (const item of items) {
      if (!item) continue;
      if (item.ty === 'fl' && item.c?.k) {
        let oldHex = '#24A1DE';
        const c = Array.isArray(item.c.k[0]) ? item.c.k[0] : item.c.k;
        if (typeof c[0] === 'number') {
          oldHex = rgbToHex(c[0], c[1], c[2]).toUpperCase();
        }
        const targetHex = colorMap.get(oldHex) || origColors.primaryFillHex;
        const [r, g, b] = hexToRgb(targetHex);
        if (Array.isArray(item.c.k[0])) {
          item.c.k[0] = [r, g, b, 1];
        } else {
          item.c.k = [r, g, b, 1];
        }
      } else if ((item.ty === 'gf' || item.ty === 'gs') && item.g) {
        const gRaw = item.g.k?.k ?? item.g.k;
        const mapStopArray = (arr: any[]) => {
          if (!Array.isArray(arr)) return;
          const stopCount = typeof item.g.p === 'number' ? item.g.p : detectGradientStopCount(arr);
          const limit = Math.min(arr.length, stopCount * 4);
          for (let gi = 0; gi + 3 < limit; gi += 4) {
            const oldHex = rgbToHex(arr[gi + 1], arr[gi + 2], arr[gi + 3]).toUpperCase();
            const targetHex = colorMap.get(oldHex) || origColors.primaryFillHex;
            const [r, g, b] = hexToRgb(targetHex);
            arr[gi + 1] = r;
            arr[gi + 2] = g;
            arr[gi + 3] = b;
          }
        };
        if (Array.isArray(gRaw) && typeof gRaw[0] === 'object' && gRaw[0] !== null) {
          gRaw.forEach((kf: any) => {
            if (Array.isArray(kf?.s)) mapStopArray(kf.s);
            if (Array.isArray(kf?.e)) mapStopArray(kf.e);
          });
        } else if (Array.isArray(gRaw)) {
          mapStopArray(gRaw);
        }
      } else if (item.ty === 'st' && item.c?.k) {
        if (origColors.primaryStrokeHex && newColors.length <= 1) {
          const [r, g, b] = hexToRgb(origColors.primaryStrokeHex);
          if (Array.isArray(item.c.k[0])) {
            item.c.k[0] = [r, g, b, 1];
          } else {
            item.c.k = [r, g, b, 1];
          }
          if (origColors.strokeWidth && item.w) {
            item.w.k = origColors.strokeWidth;
          }
        } else {
          let oldHex = '#24A1DE';
          const c = Array.isArray(item.c.k[0]) ? item.c.k[0] : item.c.k;
          if (typeof c[0] === 'number') {
            oldHex = rgbToHex(c[0], c[1], c[2]).toUpperCase();
          }
          const targetHex = colorMap.get(oldHex) || origColors.primaryStrokeHex || origColors.primaryFillHex;
          const [r, g, b] = hexToRgb(targetHex);
          if (Array.isArray(item.c.k[0])) {
            item.c.k[0] = [r, g, b, 1];
          } else {
            item.c.k = [r, g, b, 1];
          }
        }
      } else if (item.ty === 'gr' && item.it) {
        apply(item.it);
      }
    }
  }

  apply(clonedShapes);
  return clonedShapes;
}

/**
 * Applies original layer colors to a newly created Lottie Layer
 */
export function applyOriginalColorsToNewLayer(
  newLayer: LottieLayer,
  originalLayer: LottieLayer,
  lottie?: LottieAnimation
): LottieLayer {
  const cloned: LottieLayer = JSON.parse(JSON.stringify(newLayer));
  if (cloned.shapes && Array.isArray(cloned.shapes)) {
    cloned.shapes = applyOriginalColorsToShapes(cloned.shapes, originalLayer, lottie);
  }
  return cloned;
}

/**
 * Replaces a layer with 100% Pure Vector Shapes converted from an image (SVG Vectorized).
 * Absolutely preserves 100% of layer position, scale, rotation, keyframe animations, timing,
 * masks, parent relationships, effects, wave deformations, and blend modes.
 * Since this creates a native Lottie Shape Layer (ty: 4), Telegram's rlottie engine (.tgs)
 * will NEVER drop it!
 */
export function replaceLayerWithVectorizedImage(
  lottie: LottieAnimation,
  targetLayerInd: number,
  svgString: string,
  imageName: string = 'وکتور عکس',
  preserveAnimation: boolean = true,
  preserveColors: boolean = false,
  removeClipping: boolean = false,
  bringToFront: boolean = false
): LottieAnimation {
  const beforeBytes = gzip(JSON.stringify(compactLottieLossless(lottie, 2)), { level: 9 }).length;
  const clone: LottieAnimation = JSON.parse(JSON.stringify(lottie));
  const found = findLayerInLottie(clone, targetLayerInd);
  if (!found) return clone;

  const { layer: oldLayer, layerList, index: targetIdx, parentAsset } = found;

  // Preserve index-based adjacent track mattes before reordering/mutating layerList
  anchorAdjacentMattes(layerList);

  const willPromoteSubcompToRoot = Boolean(
    parentAsset && layerList !== clone.layers && removeClipping && bringToFront
  );
  const targetAreaW = willPromoteSubcompToRoot ? (clone.w || 512) : ((parentAsset?.w) || clone.w || 512);
  const targetAreaH = willPromoteSubcompToRoot ? (clone.h || 512) : ((parentAsset?.h) || clone.h || 512);
  const targetCanvasCenterX = targetAreaW / 2;
  const targetCanvasCenterY = targetAreaH / 2;

  let px = 256, py = 256, ax = 0, ay = 0;
  if (oldLayer.ks?.p) {
    const pk = oldLayer.ks.p.k;
    if (Array.isArray(pk) && typeof pk[0] === 'number') {
      px = pk[0];
      py = pk[1] ?? pk[0];
    } else if (Array.isArray(pk) && pk[0]?.s && Array.isArray(pk[0].s)) {
      px = pk[0].s[0];
      py = pk[0].s[1] ?? pk[0].s[0];
    }
  }
  if (oldLayer.ks?.a) {
    const ak = oldLayer.ks.a.k;
    if (Array.isArray(ak) && typeof ak[0] === 'number') {
      ax = ak[0];
      ay = ak[1] ?? ak[0];
    } else if (Array.isArray(ak) && ak[0]?.s && Array.isArray(ak[0].s)) {
      ax = ak[0].s[0];
      ay = ak[0].s[1] ?? ak[0].s[0];
    }
  }
  const centerX = px - ax;
  const centerY = py - ay;

  // Convert SVG into native Lottie Vector Shape items with clean forward DOM order
  let vectorShapes = convertSvgToUnifiedLottieShapes(svgString);
  if (!vectorShapes || vectorShapes.length === 0) {
    vectorShapes = convertVectorizedSvgToLottieShapes(svgString, 1.0, centerX, centerY);
  }

  // Extract shape modifiers, keyframed wave paths, Precomp effects, animated group transforms, and animated colors
  const extracted = extractShapeModifiersAndEffects(oldLayer.shapes || [], oldLayer, clone);
  const oldBounds = getLayerVisualBounds(oldLayer, clone);

  // Fit replacement vector strictly to original layer's visual bounds when available
  const useCanvasFallback = Boolean(removeClipping && !oldBounds);
  const newBounds = getLayerShapeBounds(vectorShapes);
  if (newBounds && isFinite(newBounds.minX) && isFinite(newBounds.maxX)) {
    if (oldBounds && isFinite(oldBounds.minX) && isFinite(oldBounds.maxX) && !useCanvasFallback) {
      vectorShapes = fitShapesToTargetBounds(vectorShapes, newBounds, oldBounds, 'aspect-fit');
    } else if (useCanvasFallback) {
      const radius = Math.min(targetAreaW, targetAreaH) * 0.42;
      const canvasTargetBounds = {
        minX: -radius,
        minY: -radius,
        maxX: radius,
        maxY: radius,
      };
      vectorShapes = fitShapesToTargetBounds(vectorShapes, newBounds, canvasTargetBounds, 'aspect-fit');
    } else {
      const newCx = (newBounds.minX + newBounds.maxX) / 2;
      const newCy = (newBounds.minY + newBounds.maxY) / 2;
      const shiftX = ax - newCx;
      const shiftY = ay - newCy;
      if (Math.abs(shiftX) > 0.05 || Math.abs(shiftY) > 0.05) {
        vectorShapes = offsetShapeVertices(vectorShapes, shiftX, shiftY);
      }
    }
  }

  // Apply wave / wind / morph deformation if original layer had animated vertex morphs
  if (preserveAnimation && extracted.animatedPaths.length > 0) {
    vectorShapes = applyWaveDeformationToShapes(vectorShapes, extracted.animatedPaths, oldBounds);
  }

  if (preserveColors) {
    vectorShapes = applyOriginalColorsToShapes(vectorShapes, oldLayer, clone);
  }

  // Clone ALL existing layer properties, timing, masks, parent, 3D, blend modes, effects, styles
  const newLayer: LottieLayer = JSON.parse(JSON.stringify(oldLayer));
  if (newLayer.ks) {
    newLayer.ks = stripExpressionsFromObject(newLayer.ks);
  }
  newLayer.nm = `وکتور: ${imageName.replace(/\.[^/.]+$/, '')}`;
  newLayer.ty = 4; // Shape layer
  newLayer.hd = false;
  newLayer.bm = oldLayer.bm !== undefined ? oldLayer.bm : 0;

  const isReplMultiColor = !preserveColors && hasMultipleDistinctColors(vectorShapes);
  if (Array.isArray(oldLayer.ef)) {
    const filteredEf = oldLayer.ef
      .filter((ef: any) => {
        if (!ef) return false;
        if (removeClipping && ef.ty === 28) return false;
        if (isReplMultiColor) {
          if (ef.ty === 20 || ef.ty === 21 || ef.ty === 22 || ef.ty === 23 || ef.ty === 24) return false;
          const mn = (ef?.mn || '').toLowerCase();
          const nm = (ef?.nm || '').toLowerCase();
          if (mn.includes('fill') || mn.includes('tint') || mn.includes('toner') || mn.includes('tritone') || mn.includes('levels')) return false;
          if (nm.includes('fill') || nm.includes('tint') || nm.includes('رنگ')) return false;
        }
        if (removeClipping) {
          const mn = (ef?.mn || '').toLowerCase();
          const nm = (ef?.nm || '').toLowerCase();
          if (nm.includes('matte') || mn.includes('matte')) return false;
        }
        return true;
      })
      .map((ef: any) => {
        const efCopy = JSON.parse(JSON.stringify(ef));
        // If original layer had Drop Shadow (ty: 25) with Shadow Only === 1, keep the drop shadow but reveal the multi-color artwork
        if (isReplMultiColor && efCopy?.ty === 25 && Array.isArray(efCopy.ef) && efCopy.ef[4]?.v?.k === 1) {
          efCopy.ef[4].v.k = 0;
        }
        return efCopy;
      });
    if (filteredEf.length > 0) newLayer.ef = filteredEf;
    else delete (newLayer as any).ef;
  }
  if (Array.isArray((oldLayer as any).sy)) {
    const filteredSy = isReplMultiColor
      ? (oldLayer as any).sy.filter((s: any) => s && s.ty !== 7 && s.ty !== 8)
      : (oldLayer as any).sy;
    if (filteredSy.length > 0) (newLayer as any).sy = JSON.parse(JSON.stringify(filteredSy));
    else delete (newLayer as any).sy;
  }

  delete (newLayer as any).sc;
  delete (newLayer as any).sw;
  delete (newLayer as any).sh;
  delete (newLayer as any).w;
  delete (newLayer as any).h;
  delete (newLayer as any).refId;
  delete (newLayer as any).t;

  if (removeClipping) {
    delete newLayer.td;
    delete newLayer.masksProperties;
    newLayer.hasMask = false;
    delete newLayer.tt;
    delete (newLayer as any).tp;
    if (useCanvasFallback) {
      normalizeCanvasFitLayerTransform(
        newLayer,
        oldLayer,
        targetCanvasCenterX,
        targetCanvasCenterY,
        preserveAnimation,
        true,
        1.0
      );
    }

    const prevMatte = targetIdx > 0 ? layerList[targetIdx - 1] : null;
    const stillUsedByOthers =
      prevMatte?.td === 1 &&
      layerList.some(
        (l, idx) =>
          idx !== targetIdx &&
          !l.hd &&
          ((l as any).tp === prevMatte.ind ||
            (Array.isArray((l as any).ef) &&
              (l as any).ef.some(
                (ef: any) => ef?.ty === 28 && ef?.ef?.[0]?.v?.k === prevMatte.ind
              )))
      );
    if (prevMatte?.td === 1 && !stillUsedByOthers) {
      prevMatte.td = undefined;
      prevMatte.hd = true;
    }

    const nextLayer = targetIdx + 1 < layerList.length ? layerList[targetIdx + 1] : null;
    if (nextLayer && (nextLayer.tt || (nextLayer as any).tp === oldLayer.ind)) {
      if ((nextLayer as any).tp === undefined || (nextLayer as any).tp === oldLayer.ind) {
        delete nextLayer.tt;
        delete (nextLayer as any).tp;
        if (nextLayer.ty === 1) nextLayer.hd = true;
      }
    }
    layerList.forEach((l) => {
      if ((l as any).tp === oldLayer.ind) {
        delete (l as any).tp;
        delete l.tt;
        if (l.ty === 1) l.hd = true;
      }
      if (Array.isArray((l as any).ef)) {
        const hadSetMatte = (l as any).ef.some(
          (ef: any) => ef?.ty === 28 && ef?.ef?.[0]?.v?.k === oldLayer.ind
        );
        if (hadSetMatte) {
          (l as any).ef = (l as any).ef.filter(
            (ef: any) => !(ef?.ty === 28 && ef?.ef?.[0]?.v?.k === oldLayer.ind)
          );
          if (l.ty === 1) l.hd = true;
        }
      }
    });
  }

  const normalizedTransforms = preserveAnimation
    ? (useCanvasFallback
        ? extracted.animatedTransforms.map((tr) => normalizeGroupTransformForCenteredShapes(tr, false))
        : extracted.animatedTransforms)
    : [];

  const fittedBounds = getLayerShapeBounds(vectorShapes);
  newLayer.shapes = attachShapeModifiers(
    vectorShapes,
    preserveAnimation ? extracted.modifiers : [],
    normalizedTransforms,
    extracted.animatedFills,
    extracted.animatedStrokes,
    extracted.animatedGradients,
    preserveColors,
    !removeClipping,
    oldBounds,
    fittedBounds
  );
  delete (newLayer as any).t;
  delete (newLayer as any).refId;

  if (!preserveAnimation) {
    newLayer.ks = {
      a: { a: 0, k: [0, 0, 0] },
      p: { a: 0, k: [targetCanvasCenterX, targetCanvasCenterY, 0] },
      s: { a: 0, k: [100, 100, 100] },
      r: { a: 0, k: 0 },
      o: { a: 0, k: 100 },
    };
  }

  layerList[targetIdx] = newLayer;

  if (bringToFront) {
    if (willPromoteSubcompToRoot) {
      promoteSubcompLayerToRoot(clone, newLayer, layerList, parentAsset);
    } else {
      delete newLayer.tt;
      delete (newLayer as any).tp;
      delete newLayer.td;
      const placedIdx = layerList.indexOf(newLayer);
      if (placedIdx > 0) {
        layerList.splice(placedIdx, 1);
        layerList.unshift(newLayer);
      }
    }
  }

  // Prune unreferenced assets (dead images & orphaned precomps) recursively from root layers
  if (Array.isArray(clone.assets)) {
    const referencedAssetIds = new Set<string>();
    const collectRefs = (layersList: LottieLayer[]) => {
      if (!Array.isArray(layersList)) return;
      for (const l of layersList) {
        if (!l) continue;
        const rId = l.refId != null ? l.refId : (l as any).ref_id;
        if (rId != null) {
          const rStr = String(rId);
          if (!referencedAssetIds.has(rStr)) {
            referencedAssetIds.add(rStr);
            const subAsset = clone.assets.find((a: any) => a && String(a.id) === rStr);
            if (subAsset && Array.isArray(subAsset.layers)) {
              collectRefs(subAsset.layers);
            }
          }
        }
      }
    };
    collectRefs(clone.layers || []);
    clone.assets = clone.assets.filter((a: any) => a && referencedAssetIds.has(String(a.id)));
  }

  const sanitized = sanitizeLottieForPlayer(clone);
  const compacted = compactLottieToPreserveSize(sanitized, beforeBytes, { allowLossyUnder50KB: false });
  const compactedBytes = gzip(JSON.stringify(compacted), { level: 9 }).length;
  if (compactedBytes > 48.5 * 1024) {
    return ensureLottieUnder50KB(compacted, 48.5);
  }
  return compacted;
}
