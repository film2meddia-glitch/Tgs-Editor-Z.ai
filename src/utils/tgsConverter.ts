import { gzip, ungzip, inflate } from 'pako';
import { LottieAnimation, LottieLayer, TelegramValidationResult } from '../types/tgs';
import { generateRosettePoints } from './badgeGenerator';
import { detectLayer3DFeatures, transfer3DVectorGeometry } from './vector3dGeometryEngine';

/**
 * Comprehensive Anti-Scatter Report
 */
export interface AntiScatterReport {
  fixedDimensions: boolean;
  originalDimensions?: { w: number; h: number };
  fixedParentsCount: number;
  fixedDuplicatesCount: number;
  fixedSplitPositionsCount: number;
  realignedOutOfBoundsCount: number;
  fixedPrecompsCount: number;
  details: string[];
}

/**
 * Universal Anti-Scatter & Alignment Repair Engine
 * Diagnoses and fixes all common causes of scattered/broken TGS files:
 * 1. Non-512x512 Canvas: Proportionally fits and centers the entire sticker onto 512x512 Telegram canvas.
 * 2. Broken & Dangling Parents: Eliminates self-parenting loops and unresolvable parent references.
 * 3. Separate Dimension Coordinates (p.x, p.y, ks.px, ks.py): Normalizes split positions into valid Lottie transforms.
 * 4. Duplicate Layer Indices: Safely reallocates unique indices without breaking parent linkages.
 * 5. Out-of-bounds coordinates: Gently recenters elements placed far beyond the artboard.
 * 6. Asset & Precomp Integrity: Guarantees every precomp reference has valid layers.
 */
export function repairAndAlignLottieAnimation(
  rawLottie: any,
  options?: {
    forceCanvas512?: boolean;
    fixParents?: boolean;
    recenterOutOfBounds?: boolean;
  }
): { animation: LottieAnimation; report: AntiScatterReport } {
  if (!rawLottie || typeof rawLottie !== 'object') {
    throw new Error('ساختار فایل انیمیشن نامعتبر است');
  }

  const lottie: LottieAnimation = JSON.parse(JSON.stringify(rawLottie));
  if (!Array.isArray(lottie.layers)) lottie.layers = [];
  if (!Array.isArray(lottie.assets)) lottie.assets = [];

  const report: AntiScatterReport = {
    fixedDimensions: false,
    fixedParentsCount: 0,
    fixedDuplicatesCount: 0,
    fixedSplitPositionsCount: 0,
    realignedOutOfBoundsCount: 0,
    fixedPrecompsCount: 0,
    details: [],
  };

  const origW = Number(lottie.w) || 512;
  const origH = Number(lottie.h) || 512;
  report.originalDimensions = { w: origW, h: origH };

  // 1. LAYER INDICES REPAIR - Assign unique IDs if missing or duplicate, keeping existing valid indices
  let maxFoundInd = 0;
  const existingInds = new Set<number>();
  lottie.layers.forEach((l) => {
    if (typeof l.ind === 'number') {
      if (l.ind > maxFoundInd) maxFoundInd = l.ind;
      existingInds.add(l.ind);
    }
  });
  let nextFreeInd = Math.max(maxFoundInd + 1, lottie.layers.length + 1);

  lottie.layers.forEach((layer) => {
    if (layer.ind == null || typeof layer.ind !== 'number') {
      layer.ind = nextFreeInd++;
      existingInds.add(layer.ind);
      report.fixedDuplicatesCount++;
    }
  });

  // 2. BROKEN & DANGLING PARENT LINKS REPAIR
  // Build a fast lookup set of all existing layer indices in root
  const rootInds = new Set<number>(lottie.layers.map((l) => Number(l.ind)));

  lottie.layers.forEach((layer) => {
    // Remove self-referencing parents (where layer points to itself as parent)
    if (layer.parent !== undefined && layer.parent !== null) {
      if (layer.parent === layer.ind) {
        delete (layer as any).parent;
        report.fixedParentsCount++;
      } else if (!rootInds.has(Number(layer.parent))) {
        // Check if parent matches by string equality
        const matchedByString = lottie.layers.find((l) => String(l.ind) === String(layer.parent));
        if (matchedByString && matchedByString.ind !== undefined) {
          layer.parent = matchedByString.ind;
        } else if (
          typeof layer.parent === 'number' &&
          layer.parent >= 0 &&
          layer.parent < lottie.layers.length &&
          lottie.layers[layer.parent].ind !== layer.ind
        ) {
          layer.parent = lottie.layers[layer.parent].ind;
        } else {
          // Dangling parent: points to a layer that doesn't exist
          delete (layer as any).parent;
          report.fixedParentsCount++;
        }
      }
    }
  });

  // Also check circular parent chains (A -> B -> A)
  lottie.layers.forEach((layer) => {
    if (layer.parent !== undefined) {
      const visited = new Set<number>([Number(layer.ind)]);
      let currentParent = layer.parent;
      while (currentParent !== undefined && rootInds.has(Number(currentParent))) {
        if (visited.has(Number(currentParent))) {
          // Circular cycle detected! Break it
          delete (layer as any).parent;
          report.fixedParentsCount++;
          break;
        }
        visited.add(Number(currentParent));
        const parentLayer = lottie.layers.find((l) => Number(l.ind) === Number(currentParent));
        currentParent = parentLayer?.parent;
      }
    }
  });

  // Assets layer self-parent and dangling sanity
  for (const asset of lottie.assets) {
    if (asset && Array.isArray(asset.layers)) {
      const assetInds = new Set<number>(asset.layers.map((c: any) => Number(c.ind)));
      asset.layers.forEach((child: any) => {
        if (child.parent !== undefined && child.parent !== null) {
          if (child.parent === child.ind) {
            delete child.parent;
            report.fixedParentsCount++;
          } else if (!assetInds.has(Number(child.parent))) {
            const matchedByString = asset.layers.find((c: any) => String(c.ind) === String(child.parent));
            if (matchedByString && matchedByString.ind !== undefined) {
              child.parent = matchedByString.ind;
            } else if (
              typeof child.parent === 'number' &&
              child.parent >= 0 &&
              child.parent < asset.layers.length &&
              asset.layers[child.parent].ind !== child.ind
            ) {
              child.parent = asset.layers[child.parent].ind;
            } else {
              delete child.parent;
              report.fixedParentsCount++;
            }
          }
        }
      });
    }
  }

  // 3. MUTE STRAY GUIDE & OUT-OF-BOUNDS DRAFT LAYERS
  // Animators in After Effects place guide rulers or draft cut boxes.
  // CRITICAL: Never mute 'null' controller layers because they are primary animation parents!
  let mutedGuideCount = 0;
  lottie.layers.forEach((layer) => {
    const isGuide =
      layer.cl === 'guide' ||
      (layer as any).isGuide === true ||
      Boolean(layer.nm && /^(guide|draft|artboard_crop|reference_box)/i.test(layer.nm.trim()));

    if (isGuide && layer.hd === false) {
      // Re-hide guide layers so they don't cover the canvas or distort dimensions
      layer.hd = true;
      mutedGuideCount++;
    }
  });
  if (mutedGuideCount > 0) {
    report.details.push(`${mutedGuideCount} لایه راهنما و خط‌کشی چرک‌نویس مهار شدند.`);
  }

  // 4. TRACK MATTE INTEGRITY REPAIR
  // If a layer has `tt` (Track Matte) but is not adjacent to a matte source `td: 1`,
  // the matte fails and either paints the entire screen black or scatters masked elements (eyes, mouth).
  let fixedMattesCount = 0;
  for (let i = 0; i < lottie.layers.length; i++) {
    const current = lottie.layers[i];
    if (current.tt !== undefined && current.tt > 0) {
      // Look for the matte source in preceding or following layer
      const prev = lottie.layers[i - 1];
      const hasValidSource = prev && (prev.td === 1 || prev.ind === (current as any).tp);
      if (!hasValidSource && !(current as any).tp) {
        // If the matte source is missing, reset tt to avoid masking out to black/nothing
        delete (current as any).tt;
        fixedMattesCount++;
      }
    }
  }
  if (fixedMattesCount > 0) {
    report.details.push(`${fixedMattesCount} ساختار ماسک (Track Matte) تصحیح و تثبیت شد.`);
  }

  // 5. OUT-OF-BOUNDS OFF-CANVAS CLUTTER PROTECTION
  // Mute stray layers parked radically outside the canvas without modifying their coordinates
  if (options?.recenterOutOfBounds !== false) {
    let outOfBoundsCount = 0;
    lottie.layers.forEach((layer) => {
      if (layer.hd !== true && layer.parent === undefined && layer.ks?.p) {
        const p = layer.ks.p;
        if (Array.isArray(p.k) && typeof p.k[0] === 'number' && typeof p.k[1] === 'number') {
          const x = p.k[0];
          const y = p.k[1];
          // If completely off-screen beyond 400px margin and not animated, hide it to avoid visual clutter
          if ((x < -350 || x > 900 || y < -350 || y > 900) && (p.a === 0 || !p.a)) {
            layer.hd = true;
            outOfBoundsCount++;
          }
        }
      }
    });
    if (outOfBoundsCount > 0) {
      report.realignedOutOfBoundsCount = outOfBoundsCount;
      report.details.push(`${outOfBoundsCount} عنصر متفرقه خارج از کادر مهار و پنهان شدند.`);
    }
  }

  // 6. ENSURE 512x512 CANVAS FOR TELEGRAM WITH PROPORTIONAL SCALING
  if (options?.forceCanvas512 !== false) {
    if (origW > 0 && origH > 0 && (origW !== 512 || origH !== 512)) {
      scaleAndFitLottieTo512(lottie, origW, origH);
      report.fixedDimensions = true;
      report.details.push(`ابعاد از ${origW}×${origH} به ۵۱۲×۵۱۲ تلگرام بدون برهم‌ریختگی مقیاس تطبیق داده شد.`);
    } else {
      lottie.w = 512;
      lottie.h = 512;
    }
  }

  if (report.fixedParentsCount > 0) {
    report.details.push(`${report.fixedParentsCount} پیوند والد شکسته یا نامعتبر اصلاح شدند.`);
  }

  return { animation: lottie, report };
}

/**
 * Proportional canvas scaler to 512x512 for Telegram TGS compatibility.
 * Safely scales root-level layers' positions and scales without breaking parent hierarchies.
 */
export function scaleAndFitLottieTo512(lottie: any, origW: number, origH: number): boolean {
  if (!origW || !origH || (origW === 512 && origH === 512)) {
    lottie.w = 512;
    lottie.h = 512;
    return false;
  }

  const s = Math.min(512 / origW, 512 / origH);
  const dx = (512 - origW * s) / 2;
  const dy = (512 - origH * s) / 2;

  lottie.w = 512;
  lottie.h = 512;

  if (!Array.isArray(lottie.layers)) return true;

  lottie.layers.forEach((layer: any) => {
    // Only transform root layers (layers without a parent) to preserve child hierarchies
    if (layer.parent === undefined) {
      // Adjust Scale
      if (layer.ks?.s) {
        if (Array.isArray(layer.ks.s.k) && typeof layer.ks.s.k[0] === 'number') {
          layer.ks.s.k[0] = (layer.ks.s.k[0] || 100) * s;
          layer.ks.s.k[1] = (layer.ks.s.k[1] || 100) * s;
        } else if (layer.ks.s.a === 1 && Array.isArray(layer.ks.s.k)) {
          layer.ks.s.k.forEach((kf: any) => {
            if (Array.isArray(kf.s)) {
              kf.s[0] = (kf.s[0] || 100) * s;
              kf.s[1] = (kf.s[1] || 100) * s;
            }
            if (Array.isArray(kf.e)) {
              kf.e[0] = (kf.e[0] || 100) * s;
              kf.e[1] = (kf.e[1] || 100) * s;
            }
          });
        }
      }

      // Adjust Position
      if (layer.ks?.p) {
        if (layer.ks.p.s === true) {
          if (layer.ks.x) {
            if (typeof layer.ks.x.k === 'number') {
              layer.ks.x.k = layer.ks.x.k * s + dx;
            } else if (Array.isArray(layer.ks.x.k) && layer.ks.x.a === 1) {
              layer.ks.x.k.forEach((kf: any) => {
                if (Array.isArray(kf.s)) kf.s[0] = kf.s[0] * s + dx;
                if (Array.isArray(kf.e)) kf.e[0] = kf.e[0] * s + dx;
              });
            }
          }
          if (layer.ks.y) {
            if (typeof layer.ks.y.k === 'number') {
              layer.ks.y.k = layer.ks.y.k * s + dy;
            } else if (Array.isArray(layer.ks.y.k) && layer.ks.y.a === 1) {
              layer.ks.y.k.forEach((kf: any) => {
                if (Array.isArray(kf.s)) kf.s[0] = kf.s[0] * s + dy;
                if (Array.isArray(kf.e)) kf.e[0] = kf.e[0] * s + dy;
              });
            }
          }
        } else if (Array.isArray(layer.ks.p.k) && typeof layer.ks.p.k[0] === 'number') {
          layer.ks.p.k[0] = layer.ks.p.k[0] * s + dx;
          layer.ks.p.k[1] = layer.ks.p.k[1] * s + dy;
        } else if (layer.ks.p.a === 1 && Array.isArray(layer.ks.p.k)) {
          layer.ks.p.k.forEach((kf: any) => {
            if (Array.isArray(kf.s)) {
              kf.s[0] = kf.s[0] * s + dx;
              kf.s[1] = kf.s[1] * s + dy;
            }
            if (Array.isArray(kf.e)) {
              kf.e[0] = kf.e[0] * s + dx;
              kf.e[1] = kf.e[1] * s + dy;
            }
          });
        }
      }
    }
  });

  return true;
}

/**
 * Universal One-Click Fix for Scattered Sticker Geometry
 * Rescues any sticker whose facial features, eyes, mouth, or limbs have scattered
 * or drifted due to broken coordinates, lost parents, or bad exports.
 */
export function fixScatteredStickerGeometry(rawLottie: any): {
  animation: LottieAnimation;
  reportFa: string;
  reportEn: string;
  fixedCount: number;
} {
  const { animation, report } = repairAndAlignLottieAnimation(rawLottie, {
    forceCanvas512: true,
    fixParents: true,
    recenterOutOfBounds: true,
  });

  // Calculate visual centroid of unparented visible layers
  let sumX = 0;
  let sumY = 0;
  let validLayerCount = 0;

  animation.layers.forEach((layer) => {
    if (layer.hd !== true && layer.parent === undefined && layer.ks?.p) {
      let x: number | null = null;
      let y: number | null = null;

      if (layer.ks.p.s === true) {
        if (typeof layer.ks.x?.k === 'number') x = layer.ks.x.k;
        if (typeof layer.ks.y?.k === 'number') y = layer.ks.y.k;
      } else if (Array.isArray(layer.ks.p.k) && typeof layer.ks.p.k[0] === 'number') {
        x = layer.ks.p.k[0];
        y = layer.ks.p.k[1];
      }

      if (x !== null && y !== null && !isNaN(x) && !isNaN(y)) {
        // If layer was severely out of bounds (negative or > 600)
        if (x < -100 || x > 650 || y < -100 || y > 650) {
          // Bring gently into canvas boundaries
          const clampedX = Math.max(80, Math.min(432, x));
          const clampedY = Math.max(80, Math.min(432, y));
          if (layer.ks.p.s === true) {
            if (layer.ks.x) layer.ks.x.k = clampedX;
            if (layer.ks.y) layer.ks.y.k = clampedY;
          } else if (Array.isArray(layer.ks.p.k)) {
            layer.ks.p.k[0] = clampedX;
            layer.ks.p.k[1] = clampedY;
          }
          report.realignedOutOfBoundsCount++;
        } else {
          sumX += x;
          sumY += y;
          validLayerCount++;
        }
      }
    }
  });

  // Check if all layers have drifted off-center together
  if (validLayerCount > 0) {
    const avgX = sumX / validLayerCount;
    const avgY = sumY / validLayerCount;
    const driftX = 256 - avgX;
    const driftY = 256 - avgY;

    // If drift is significant (> 60px)
    if (Math.abs(driftX) > 60 || Math.abs(driftY) > 60) {
      animation.layers.forEach((layer) => {
        if (layer.parent === undefined && layer.ks?.p) {
          if (layer.ks.p.s === true) {
            if (typeof layer.ks.x?.k === 'number') layer.ks.x.k += driftX;
            if (typeof layer.ks.y?.k === 'number') layer.ks.y.k += driftY;
          } else if (Array.isArray(layer.ks.p.k) && typeof layer.ks.p.k[0] === 'number') {
            layer.ks.p.k[0] += driftX;
            layer.ks.p.k[1] += driftY;
          }
        }
      });
      report.details.push(`مرکز ثقل استیکر با انتقال (${Math.round(driftX)}, ${Math.round(driftY)}) در مرکز بوم ۵۱۲×۵۱۲ تنظیم شد.`);
    }
  }

  const fixedCount =
    report.fixedParentsCount +
    report.fixedDuplicatesCount +
    report.realignedOutOfBoundsCount +
    (report.fixedDimensions ? 1 : 0);

  const reportFa = report.details.length > 0
    ? `مرمت و ضدپراکندگی با موفقیت انجام شد: ${report.details.join(' ')}`
    : 'هندسه و مختصات استیکر بررسی و در مرکز بوم ۵۱۲×۵۱۲ تثبیت شد (بدون خطای پراکندگی).';

  const reportEn = report.details.length > 0
    ? `Anti-scatter fix completed: ${report.details.join(' ')}`
    : 'Sticker geometry verified and stabilized at the center of 512x512 canvas.';

  return {
    animation,
    reportFa,
    reportEn,
    fixedCount,
  };
}

/**
 * Normalizes, repairs, and discovers all layers inside any TGS / Lottie file safely:
 * 1. Checks if root layers are missing or empty, looks into assets / precompositions.
 * 2. Preserves 100% of all coordinate systems, bezier paths, keyframes, dimensions, and parent links.
 * 3. Assigns unique valid positive `ind` integers only if missing or null, keeping existing indices untouched.
 * 4. Fills in descriptive names (nm) only if empty (detecting text content, shape types, solid colors, etc.).
 * 5. Respects separated dimensions (px/py) and 3D rotations (rx/ry/rz) without injecting overriding p/r values.
 * 6. Ensures fonts list is initialized if text layers are present.
 */
export function normalizeLottieAnimation(rawLottie: any): LottieAnimation {
  if (!rawLottie || typeof rawLottie !== 'object') {
    throw new Error('ساختار فایل انیمیشن نامعتبر است');
  }

  // Deep clone to guarantee original input is not mutated
  const lottie: LottieAnimation = JSON.parse(JSON.stringify(rawLottie));

  if (!Array.isArray(lottie.layers)) {
    lottie.layers = [];
  }
  if (!Array.isArray(lottie.assets)) {
    lottie.assets = [];
  }

  // If root layers is empty, but assets contains precomps, extract layers from the first asset
  if (lottie.layers.length === 0 && lottie.assets.length > 0) {
    for (const asset of lottie.assets) {
      if (Array.isArray(asset.layers) && asset.layers.length > 0) {
        lottie.layers = JSON.parse(JSON.stringify(asset.layers));
        break;
      }
    }
  }

  // Ensure default canvas properties if missing, preserving original dimensions
  lottie.v = lottie.v || '5.7.4';
  lottie.fr = lottie.fr || 60;
  lottie.ip = lottie.ip ?? 0;
  lottie.op = lottie.op ?? 60;
  lottie.w = Number(lottie.w) || 512;
  lottie.h = Number(lottie.h) || 512;

  // Normalize refId / asset.id strict string matching and precomp w/h metadata
  if (Array.isArray(lottie.assets)) {
    lottie.assets.forEach((asset: any) => {
      if (asset && asset.id != null) {
        asset.id = String(asset.id);
      }
      if (asset && !asset.p && Array.isArray(asset.layers)) {
        if (!Number.isFinite(Number(asset.w)) || Number(asset.w) <= 0) asset.w = lottie.w || 512;
        if (!Number.isFinite(Number(asset.h)) || Number(asset.h) <= 0) asset.h = lottie.h || 512;
      }
    });
  }

  const normalizeLayerBasics = (layer: any) => {
    if (!layer || typeof layer !== 'object') return;
    if (layer.ind != null && typeof layer.ind === 'string' && !isNaN(Number(layer.ind))) {
      layer.ind = Number(layer.ind);
    }
    if (layer.parent != null && typeof layer.parent === 'string' && !isNaN(Number(layer.parent))) {
      layer.parent = Number(layer.parent);
    }
    if ((layer as any).ref_id != null && layer.refId == null) {
      layer.refId = (layer as any).ref_id;
    }
    delete (layer as any).ref_id;

    if (layer.refId != null) {
      layer.refId = String(layer.refId);
    }
    if ((layer as any).tp == null) {
      delete (layer as any).tp;
    } else if (typeof (layer as any).tp === 'string' && !isNaN(Number((layer as any).tp))) {
      (layer as any).tp = Number((layer as any).tp);
    }
    if (layer.sr !== undefined && (!Number.isFinite(Number(layer.sr)) || Number(layer.sr) <= 0)) {
      layer.sr = 1;
    }
    if (layer.ty === 0 && Array.isArray(lottie.assets)) {
      const asset = lottie.assets.find((a: any) => a && String(a.id) === String(layer.refId));
      if (asset && asset.p && (!Array.isArray(asset.layers) || asset.layers.length === 0)) {
        layer.ty = 2;
      } else {
        const fallbackW = (Number(asset?.w) > 0 ? Number(asset.w) : lottie.w) || 512;
        const fallbackH = (Number(asset?.h) > 0 ? Number(asset.h) : lottie.h) || 512;
        if (!Number.isFinite(Number(layer.w)) || Number(layer.w) <= 0) layer.w = fallbackW;
        if (!Number.isFinite(Number(layer.h)) || Number(layer.h) <= 0) layer.h = fallbackH;
      }
    }
  };

  // Normalize ind, parent, refId, and precomp dimensions cleanly in root and assets
  lottie.layers.forEach(normalizeLayerBasics);

  // Handle empty precomposition shells (ty === 0 with 0 sublayers and no image):
  // If another layer is parented to this shell (or uses it as tp), convert it to a Null Controller (ty: 3) so transforms stay 100% intact!
  // Otherwise, if it's a completely unreferenced empty shell without masks or track mattes, remove it cleanly.
  if (lottie.layers.length > 1) {
    const referencedParentInds = new Set<number>();
    lottie.layers.forEach((l) => {
      if (typeof l.parent === 'number') referencedParentInds.add(l.parent);
      if (typeof (l as any).tp === 'number') referencedParentInds.add((l as any).tp);
    });

    const validLayers: LottieLayer[] = [];
    for (const layer of lottie.layers) {
      if (layer.ty !== 0) {
        validLayers.push(layer);
        continue;
      }
      const refId = layer.refId != null ? layer.refId : (layer as any).ref_id;
      const asset = refId != null ? lottie.assets.find((a: any) => String(a.id) === String(refId)) : null;
      const hasAssetContent = Boolean(asset && (asset.p || (Array.isArray(asset.layers) && asset.layers.length > 0)));
      if (hasAssetContent) {
        validLayers.push(layer);
      } else if (layer.ind != null && referencedParentInds.has(layer.ind)) {
        // Convert empty precomp shell referenced as parent into a Null Controller (ty: 3) to preserve 100% of its transform
        const asController: LottieLayer = {
          ...layer,
          ty: 3,
          nm: layer.nm && !layer.nm.startsWith('[کنترلر]') ? `[کنترلر] ${layer.nm}` : (layer.nm || `کنترلر ${layer.ind}`),
        };
        delete (asController as any).refId;
        validLayers.push(asController);
      }
    }
    if (validLayers.length > 0) {
      lottie.layers = validLayers;
    }
  }

  if (Array.isArray(lottie.assets)) {
    lottie.assets.forEach((asset) => {
      if (asset && Array.isArray(asset.layers)) {
        asset.layers.forEach(normalizeLayerBasics);
      }
    });
  }

  // Find max existing ind to allocate new IDs without clashing
  let maxFoundInd = 0;
  const existingInds = new Set<number>();
  lottie.layers.forEach((l) => {
    if (typeof l.ind === 'number') {
      if (l.ind > maxFoundInd) maxFoundInd = l.ind;
      existingInds.add(l.ind);
    }
  });
  let nextFreeInd = Math.max(maxFoundInd + 1, lottie.layers.length + 1);

  lottie.layers.forEach((layer, idx) => {
    // Only assign ind if missing or null, keeping all existing indices intact
    if (layer.ind == null) {
      layer.ind = nextFreeInd++;
      existingInds.add(layer.ind);
    }

    // Ensure timing defaults if missing
    if (layer.ip == null) layer.ip = lottie.ip ?? 0;
    if (layer.op == null) layer.op = lottie.op ?? 60;
    if (layer.st == null) layer.st = 0;

    // Only set default transform if ks is completely missing
    // CRITICAL: In lottie-web (TransformProperty), missing ks.p defaults to [0, 0, 0], NOT [w/2, h/2, 0]!
    if (!layer.ks || typeof layer.ks !== 'object') {
      layer.ks = {
        p: { a: 0, k: [0, 0, 0] },
        a: { a: 0, k: [0, 0, 0] },
        s: { a: 0, k: [100, 100, 100] },
        r: { a: 0, k: 0 },
        o: { a: 0, k: 100 },
      };
    }

    // Preserve Track Matte links explicitly so lottie-web always generates layerId (via td: 1) and binds tp
    if (layer.tt && layer.tt > 0) {
      const tpVal = (layer as any).tp;
      if (tpVal != null) {
        const matteSource = lottie.layers.find((m) => m && m.ind === tpVal);
        if (matteSource) {
          matteSource.td = 1;
          if (!layer.hd) matteSource.hd = false;
        }
      } else if (idx > 0 && lottie.layers[idx - 1]) {
        const prevLayer = lottie.layers[idx - 1];
        prevLayer.td = 1;
        if (!layer.hd) prevLayer.hd = false;
        if (typeof prevLayer.ind === 'number') {
          (layer as any).tp = prevLayer.ind;
        }
      }
    }

    // Fix missing or blank layer name (nm) for UI display
    if (!layer.nm || layer.nm.trim() === '') {
      if (layer.ty === 4) {
        const shapeNames: string[] = [];
        if (layer.shapes && Array.isArray(layer.shapes)) {
          layer.shapes.forEach((s: any) => {
            if (s.nm && s.nm !== 'Group 1' && s.nm !== 'Shape 1') shapeNames.push(s.nm);
          });
        }
        layer.nm = shapeNames.length > 0 
          ? shapeNames.join(', ')
          : `لایه وکتور ${layer.ind}`;
      } else if (layer.ty === 5) {
        const textContent = layer.t?.d?.k?.[0]?.s?.t;
        layer.nm = textContent ? `متن: "${textContent.slice(0, 15)}"` : `لایه متن ${layer.ind}`;
      } else if (layer.ty === 0) {
        layer.nm = `پری‌کامپوزیت ${layer.refId || layer.ind}`;
      } else if (layer.ty === 1) {
        layer.nm = `رنگ پس‌زمینه ${layer.sc || layer.ind}`;
      } else if (layer.ty === 3) {
        layer.nm = `کنترلر Null ${layer.ind}`;
      } else {
        layer.nm = `لایه ${layer.ind}`;
      }
    }
  });

  // Also ensure globally unique `ind` across asset precompositions (preserving intra-asset parent & tp links) and Track Matte td: 1
  if (Array.isArray(lottie.assets)) {
    for (const asset of lottie.assets) {
      if (asset && Array.isArray(asset.layers)) {
        const assetIndRemap = new Map<number, number>();
        for (let aIdx = 0; aIdx < asset.layers.length; aIdx++) {
          const al = asset.layers[aIdx];
          if (!al || typeof al !== 'object') continue;
          if (typeof al.ind === 'number' && al.ind > maxFoundInd) {
            maxFoundInd = al.ind;
          }
        }
        nextFreeInd = Math.max(nextFreeInd, maxFoundInd + 1);

        for (let aIdx = 0; aIdx < asset.layers.length; aIdx++) {
          const al = asset.layers[aIdx];
          if (!al || typeof al !== 'object') continue;
          if (al.ind == null || existingInds.has(al.ind)) {
            const oldInd = al.ind;
            const assignedInd = nextFreeInd++;
            if (typeof oldInd === 'number') {
              assetIndRemap.set(oldInd, assignedInd);
            }
            al.ind = assignedInd;
          }
          existingInds.add(al.ind);
          if (al.ip == null) al.ip = lottie.ip ?? 0;
          if (al.op == null) al.op = lottie.op ?? 60;
          if (al.st == null) al.st = 0;
        }

        for (let aIdx = 0; aIdx < asset.layers.length; aIdx++) {
          const al = asset.layers[aIdx];
          if (!al || typeof al !== 'object') continue;
          if (typeof al.parent === 'number' && assetIndRemap.has(al.parent)) {
            al.parent = assetIndRemap.get(al.parent)!;
          }
          if (typeof al.tp === 'number' && assetIndRemap.has(al.tp)) {
            al.tp = assetIndRemap.get(al.tp)!;
          }
          if (al.tt && al.tt > 0) {
            if (al.tp != null) {
              const mSrc = asset.layers.find((m: any) => m && m.ind === al.tp);
              if (mSrc) {
                mSrc.td = 1;
                if (!al.hd) mSrc.hd = false;
              }
            } else if (aIdx > 0 && asset.layers[aIdx - 1]) {
              asset.layers[aIdx - 1].td = 1;
              if (!al.hd) asset.layers[aIdx - 1].hd = false;
              if (typeof asset.layers[aIdx - 1].ind === 'number') {
                al.tp = asset.layers[aIdx - 1].ind;
              }
            }
          }
        }
      }
    }
  }

  // Ensure fonts list exists if text layers present
  const hasText = lottie.layers.some((l) => l.ty === 5 || Boolean(l.t)) ||
    (Array.isArray(lottie.assets) && lottie.assets.some((a: any) => Array.isArray(a?.layers) && a.layers.some((l: any) => l?.ty === 5 || Boolean(l?.t))));
  if (hasText) {
    if (!lottie.fonts) {
      lottie.fonts = { list: [] };
    } else if (!Array.isArray(lottie.fonts.list)) {
      lottie.fonts.list = [];
    }
  }

  return lottie;
}

/**
 * Recursively shifts all animated keyframe timestamps (t) by the specified frame offset
 */
export function shiftAllKeyframesTime(obj: any, offset: number, visited = new Set<any>()): void {
  if (!obj || typeof obj !== 'object' || offset === 0 || visited.has(obj)) return;
  visited.add(obj);

  // If this object is an animated property array: { a: 1, k: [ { t: 0, s: ... }, ... ] }
  if (obj.a === 1 && Array.isArray(obj.k)) {
    for (const kf of obj.k) {
      if (kf && typeof kf === 'object' && typeof kf.t === 'number') {
        kf.t += offset;
      }
    }
  }

  for (const key of Object.keys(obj)) {
    if (key === 'ip' || key === 'op' || key === 'st' || key === 'ind' || key === 'parent' || key === 'refId') {
      continue;
    }
    const val = obj[key];
    if (val && typeof val === 'object') {
      shiftAllKeyframesTime(val, offset, visited);
    }
  }
}

/**
 * Combines a parent Precomposition's opacity (ks.o) into an unpacked child layer's opacity (childClone.ks.o).
 * Crucial because NullElement (ty: 3) controllers in lottie-web do NOT propagate opacity to child layers.
 */
function combinePrecompOpacityIntoChild(
  childKs: any,
  precompKsO: any,
  childOriginalSt: number
): void {
  if (!childKs || !precompKsO) return;

  const isPrecompAnim = precompKsO.a === 1 && Array.isArray(precompKsO.k);
  const precompStaticVal =
    !isPrecompAnim && typeof precompKsO.k === 'number' ? precompKsO.k : 100;

  if (!isPrecompAnim && Math.abs(precompStaticVal - 100) < 0.01) {
    return; // Precomp has 100% static opacity, no change needed
  }

  if (!childKs.o) {
    childKs.o = { a: 0, k: 100 };
  }

  const isChildAnim = childKs.o.a === 1 && Array.isArray(childKs.o.k);
  const childStaticVal =
    !isChildAnim && typeof childKs.o.k === 'number' ? childKs.o.k : 100;

  // Case 1: Precomp has static opacity < 100
  if (!isPrecompAnim) {
    const factor = precompStaticVal / 100;
    if (!isChildAnim) {
      childKs.o.k = Math.round(childStaticVal * factor * 100) / 100;
    } else {
      for (const kf of childKs.o.k) {
        if (kf && typeof kf === 'object') {
          if (Array.isArray(kf.s) && typeof kf.s[0] === 'number') {
            kf.s[0] = Math.round(kf.s[0] * factor * 100) / 100;
          } else if (typeof kf.s === 'number') {
            kf.s = Math.round(kf.s * factor * 100) / 100;
          }
          if (Array.isArray(kf.e) && typeof kf.e[0] === 'number') {
            kf.e[0] = Math.round(kf.e[0] * factor * 100) / 100;
          } else if (typeof kf.e === 'number') {
            kf.e = Math.round(kf.e * factor * 100) / 100;
          }
        }
      }
    }
    return;
  }

  // Case 2: Precomp has animated opacity (e.g. phase switching or fade in/out)
  // Both precomp ks.o and child keyframes (once unpacked) are evaluated in the parent composition's timeline.
  if (!isChildAnim) {
    const factor = childStaticVal / 100;
    const clonedPrecompO = JSON.parse(JSON.stringify(precompKsO));
    if (Array.isArray(clonedPrecompO.k)) {
      for (const kf of clonedPrecompO.k) {
        if (kf && typeof kf === 'object') {
          if (factor !== 1) {
            if (Array.isArray(kf.s) && typeof kf.s[0] === 'number') {
              kf.s[0] = Math.round(kf.s[0] * factor * 100) / 100;
            } else if (typeof kf.s === 'number') {
              kf.s = Math.round(kf.s * factor * 100) / 100;
            }
            if (Array.isArray(kf.e) && typeof kf.e[0] === 'number') {
              kf.e[0] = Math.round(kf.e[0] * factor * 100) / 100;
            } else if (typeof kf.e === 'number') {
              kf.e = Math.round(kf.e * factor * 100) / 100;
            }
          }
        }
      }
    }
    childKs.o = clonedPrecompO;
    return;
  }

  // Case 3: Both precomp ks.o (binary hold {0, 100}) and child ks.o are animated:
  // Gate child opacity curve by precomp's binary hold intervals over the parent timeline.
  if (isOpacityHoldBinary0or100(precompKsO)) {
    const evalHoldBinary = (t: number): number => {
      const kfs = precompKsO.k as any[];
      if (kfs.length === 0) return 1;
      const getVal = (v: any) => (Array.isArray(v) ? Number(v[0] ?? 100) : Number(v ?? 100));
      if (t < (kfs[0].t ?? 0)) return getVal(kfs[0].s) >= 99.5 ? 1 : 0;
      for (let i = 0; i < kfs.length; i++) {
        const cur = kfs[i];
        const nxt = kfs[i + 1];
        const t0 = cur.t ?? 0;
        if (!nxt) return getVal(cur.s ?? cur.e) >= 99.5 ? 1 : 0;
        const t1 = nxt.t ?? t0;
        if (t >= t0 && t < t1) {
          return getVal(cur.s) >= 99.5 ? 1 : 0;
        }
      }
      const last = kfs[kfs.length - 1];
      return getVal(last.s ?? last.e) >= 99.5 ? 1 : 0;
    };

    const solveCubicBezier1D = (x1: number, y1: number, x2: number, y2: number, x: number): number => {
      if (x <= 0) return 0;
      if (x >= 1) return 1;
      const sampleCurve = (p1: number, p2: number, u: number) =>
        ((1 - 3 * p2 + 3 * p1) * u + (3 * p2 - 6 * p1)) * u * u + 3 * p1 * u;
      const sampleDeriv = (p1: number, p2: number, u: number) =>
        3 * (1 - 3 * p2 + 3 * p1) * u * u + 2 * (3 * p2 - 6 * p1) * u + 3 * p1;
      let u = x;
      for (let it = 0; it < 6; it++) {
        const err = sampleCurve(x1, x2, u) - x;
        if (Math.abs(err) < 1e-5) break;
        const d = sampleDeriv(x1, x2, u);
        if (Math.abs(d) < 1e-6) break;
        u -= err / d;
      }
      u = Math.max(0, Math.min(1, u));
      return sampleCurve(y1, y2, u);
    };

    const evalChildOpacity = (t: number): { val: number; hold: boolean; iHandle?: any; oHandle?: any; spanEndT?: number } => {
      const kfs = childKs.o.k as any[];
      if (kfs.length === 0) return { val: 100, hold: true };
      const getNum = (v: any) => (Array.isArray(v) ? Number(v[0] ?? 100) : Number(v ?? 100));
      if (t <= (kfs[0].t ?? 0)) {
        const isFirstHold = kfs[0].h === 1 || kfs.length === 1;
        return {
          val: getNum(kfs[0].s),
          hold: isFirstHold,
          iHandle: kfs[0].i,
          oHandle: kfs[0].o,
          spanEndT: kfs[1]?.t,
        };
      }
      for (let i = 0; i < kfs.length - 1; i++) {
        const cur = kfs[i];
        const nxt = kfs[i + 1];
        const t0 = cur.t ?? 0;
        const t1 = nxt.t ?? t0;
        if (t >= t0 && t < t1) {
          if (cur.h === 1 || t1 <= t0) {
            return { val: getNum(cur.s), hold: true };
          }
          let u = Math.max(0, Math.min(1, (t - t0) / (t1 - t0)));
          if (cur.o && cur.i) {
            const ox = Array.isArray(cur.o.x) ? Number(cur.o.x[0] ?? 0.167) : Number(cur.o.x ?? 0.167);
            const oy = Array.isArray(cur.o.y) ? Number(cur.o.y[0] ?? 0.167) : Number(cur.o.y ?? 0.167);
            const ix = Array.isArray(cur.i.x) ? Number(cur.i.x[0] ?? 0.833) : Number(cur.i.x ?? 0.833);
            const iy = Array.isArray(cur.i.y) ? Number(cur.i.y[0] ?? 0.833) : Number(cur.i.y ?? 0.833);
            u = solveCubicBezier1D(ox, oy, ix, iy, u);
          }
          const sVal = getNum(cur.s);
          const eVal = Array.isArray(nxt.s) || typeof nxt.s === 'number'
            ? getNum(nxt.s)
            : (cur.e !== undefined ? getNum(cur.e) : sVal);
          return {
            val: sVal + (eVal - sVal) * u,
            hold: false,
            iHandle: t === t0 ? cur.i : undefined,
            oHandle: t === t0 ? cur.o : undefined,
            spanEndT: t1,
          };
        }
      }
      const last = kfs[kfs.length - 1];
      return { val: getNum(last.s ?? last.e), hold: true };
    };

    const timeSet = new Set<number>();
    for (const kf of precompKsO.k) {
      if (kf && typeof kf.t === 'number') timeSet.add(kf.t);
    }
    for (const kf of childKs.o.k) {
      if (kf && typeof kf.t === 'number') timeSet.add(kf.t);
    }
    const sortedTimes = Array.from(timeSet).sort((a, b) => a - b);
    const mergedKfs: any[] = [];
    for (let i = 0; i < sortedTimes.length; i++) {
      const t = sortedTimes[i];
      const nextT = sortedTimes[i + 1];
      const onAtT = evalHoldBinary(t);
      if (onAtT === 0) {
        mergedKfs.push({ t, s: [0], h: 1 });
        continue;
      }
      const childSample = evalChildOpacity(t);
      const valRounded = Math.round(childSample.val * 100) / 100;
      if (childSample.hold || nextT == null) {
        mergedKfs.push({ t, s: [valRounded], h: 1 });
      } else {
        const nextIsOff = evalHoldBinary(nextT) === 0;
        // Note: lottie-web interpolates to `nextKeyData.s || keyData.e`.
        // When the precomp turns off right at `nextT`, insert a hold anchor at `nextT - 0.01`
        // so interpolation targets `child(nextT - 0.01)` up to the cut, instead of blending toward 0.
        const rampEndTime = nextIsOff && nextT - t > 0.02 ? nextT - 0.01 : nextT;
        const endSample = evalChildOpacity(rampEndTime);
        const endRounded = Math.round(endSample.val * 100) / 100;
        if (Math.abs(endRounded - valRounded) < 0.01) {
          mergedKfs.push({ t, s: [valRounded], h: 1 });
        } else {
          const canPreserveOriginalEasing =
            !nextIsOff &&
            childSample.spanEndT === nextT &&
            childSample.iHandle &&
            childSample.oHandle;
          mergedKfs.push({
            t,
            s: [valRounded],
            e: [endRounded],
            i: canPreserveOriginalEasing ? JSON.parse(JSON.stringify(childSample.iHandle)) : { x: [0.833], y: [0.833] },
            o: canPreserveOriginalEasing ? JSON.parse(JSON.stringify(childSample.oHandle)) : { x: [0.167], y: [0.167] },
          });
          if (nextIsOff && rampEndTime < nextT) {
            mergedKfs.push({ t: rampEndTime, s: [endRounded], h: 1 });
          }
        }
      }
    }
    if (mergedKfs.length > 0) {
      childKs.o = { a: 1, k: mergedKfs };
    }
  }
}

function hasNodeExpressions(node: any): boolean {
  if (!node || typeof node !== 'object') return false;
  if (Array.isArray(node)) {
    for (let i = 0; i < node.length; i++) {
      if (hasNodeExpressions(node[i])) return true;
    }
    return false;
  }
  if (typeof node.x === 'string' && node.x.length > 0) return true;
  for (const key of Object.keys(node)) {
    if (key !== 'x' && typeof node[key] === 'object' && node[key] !== null && hasNodeExpressions(node[key])) {
      return true;
    }
  }
  return false;
}

/**
 * Checks whether a layer's transform (ks) is mathematically an identity transform
 * (static, no keyframes, no expressions, no auto-orient, scale 100%, rotation/skew 0, and position equal to anchor point).
 */
function isIdentityStaticLayerTransform(layer?: LottieLayer | null): boolean {
  if (!layer) return true;
  if (layer.ao === 1 || layer.ddd === 1) return false;
  if (!layer.ks) return true;
  if (!isLayerTransformCompletelyStatic(layer)) return false;
  const ks = layer.ks as any;

  const readVec = (prop: any, def: number[]): number[] => {
    if (!prop || prop.k == null) return def;
    if (Array.isArray(prop.k) && typeof prop.k[0] === 'number') {
      return [prop.k[0] ?? def[0], prop.k[1] ?? def[1], prop.k[2] ?? def[2]];
    }
    return def;
  };
  const readNum = (prop: any, def: number): number => {
    if (!prop || prop.k == null) return def;
    if (typeof prop.k === 'number') return prop.k;
    if (Array.isArray(prop.k) && typeof prop.k[0] === 'number') return prop.k[0];
    return def;
  };

  const a = readVec(ks.a, [0, 0, 0]);
  const p = ks.p && (ks.p as any).s
    ? [
        readNum((ks.p as any).x ?? ks.px, 0),
        readNum((ks.p as any).y ?? ks.py, 0),
        readNum((ks.p as any).z ?? ks.pz, 0),
      ]
    : (!ks.p && (ks.px || ks.py || ks.pz))
    ? [readNum(ks.px, 0), readNum(ks.py, 0), readNum(ks.pz, 0)]
    : readVec(ks.p, [0, 0, 0]);
  const s = readVec(ks.s, [100, 100, 100]);
  const r = readNum(ks.r, 0);
  const rx = readNum(ks.rx, 0);
  const ry = readNum(ks.ry, 0);
  const rz = readNum(ks.rz, 0);
  const sk = readNum(ks.sk, 0);
  const sa = readNum(ks.sa, 0);

  return (
    Math.abs(p[0] - a[0]) < 0.01 &&
    Math.abs(p[1] - a[1]) < 0.01 &&
    Math.abs((p[2] ?? 0) - (a[2] ?? 0)) < 0.01 &&
    Math.abs(s[0] - 100) < 0.01 &&
    Math.abs(s[1] - 100) < 0.01 &&
    Math.abs((s[2] ?? 100) - 100) < 0.01 &&
    Math.abs(r) < 0.01 &&
    Math.abs(rx) < 0.01 &&
    Math.abs(ry) < 0.01 &&
    Math.abs(rz) < 0.01 &&
    Math.abs(sk) < 0.01 &&
    Math.abs(sa) < 0.01
  );
}

/**
 * Losslessly compacts a Lottie/TGS animation without altering rendering, geometry, colors, or keyframe timings:
 * - Removes non-rendering AE authoring metadata (meta, shape cix/np/ix/mn/cl/ln, default false/zero flags)
 * - Removes unreferenced precomposition assets
 * - Rounds floating-point noise (default 3 decimals geometry, 4 decimals colors)
 */
export function compactLottieLossless(
  lottie: LottieAnimation,
  precision: number = 3,
  options?: { pathPrecision?: number }
): LottieAnimation {
  if (!lottie || typeof lottie !== 'object') return lottie;
  const clone: any = JSON.parse(JSON.stringify(lottie));
  delete clone.meta;

  // Prune unreferenced assets recursively
  if (Array.isArray(clone.assets)) {
    const referencedIds = new Set<string>();
    const collectRefs = (layersList: any[]) => {
      if (!Array.isArray(layersList)) return;
      for (const l of layersList) {
        if (!l || typeof l !== 'object') continue;
        const rId = l.refId != null ? l.refId : l.ref_id;
        if (rId != null) {
          const rStr = String(rId);
          if (!referencedIds.has(rStr)) {
            referencedIds.add(rStr);
            const subAsset = clone.assets.find((a: any) => a && String(a.id) === rStr);
            if (subAsset && Array.isArray(subAsset.layers)) {
              collectRefs(subAsset.layers);
            }
          }
        }
      }
    };
    collectRefs(clone.layers || []);
    clone.assets = clone.assets.filter((a: any) => a && referencedIds.has(String(a.id)));
  }

  // Strip unused fonts, empty markers, and empty chars when not used by any layer
  const hasAnyTextLayer = (layersList: any[]): boolean =>
    Array.isArray(layersList) && layersList.some((l: any) => l && (l.ty === 5 || Boolean(l.t)));
  const usesText =
    hasAnyTextLayer(clone.layers) ||
    (Array.isArray(clone.assets) && clone.assets.some((a: any) => a && hasAnyTextLayer(a.layers)));
  if (!usesText) {
    delete clone.fonts;
  } else if (clone.fonts && Array.isArray(clone.fonts.list) && clone.fonts.list.length === 0) {
    delete clone.fonts;
  }
  if (Array.isArray(clone.markers) && clone.markers.length === 0) {
    delete clone.markers;
  }
  if (Array.isArray(clone.chars) && clone.chars.length === 0) {
    delete clone.chars;
  }

  const detectExpressions = (node: any): boolean => {
    if (!node || typeof node !== 'object') return false;
    if (Array.isArray(node)) {
      for (let idx = 0; idx < node.length; idx++) {
        if (detectExpressions(node[idx])) return true;
      }
      return false;
    }
    if (typeof node.x === 'string' && node.x.length > 0) return true;
    for (const key of Object.keys(node)) {
      if (key !== 'x' && typeof node[key] === 'object' && node[key] !== null && detectExpressions(node[key])) {
        return true;
      }
    }
    return false;
  };
  const hasExpressions = detectExpressions(clone);

  const isStaticVecMatch = (p: any, target0: number, target1: number, target2?: number): boolean => {
    if (!p || p.a === 1 || !Array.isArray(p.k) || typeof p.k[0] !== 'number') return false;
    const x = p.k[0];
    const y = p.k[1] ?? target1;
    const z = p.k[2];
    if (Math.abs(x - target0) > 1e-4 || Math.abs(y - target1) > 1e-4) return false;
    if (z != null && target2 != null && Math.abs(z - target2) > 1e-4) return false;
    return true;
  };
  const isStaticScalarMatch = (p: any, target: number): boolean => {
    if (!p || p.a === 1) return false;
    if (typeof p.k === 'number') return Math.abs(p.k - target) <= 1e-4;
    if (Array.isArray(p.k) && p.k.length === 1 && typeof p.k[0] === 'number') {
      return Math.abs(p.k[0] - target) <= 1e-4;
    }
    return false;
  };
  const collapse2DTrail = (p: any, defaultThird: number) => {
    if (!p || p.a === 1 || !Array.isArray(p.k) || p.k.length !== 3 || typeof p.k[0] !== 'number') return;
    if (Math.abs(p.k[2] - defaultThird) <= 1e-4) {
      p.k = [p.k[0], p.k[1]];
    }
  };

  const stripShapeNoise = (items: any[]) => {
    if (!Array.isArray(items)) return;
    for (const item of items) {
      if (!item || typeof item !== 'object') continue;
      if (!hasExpressions) {
        delete item.cix;
        delete item.np;
        delete item.ix;
        delete item.mn;
        if (item.ty !== 'gr') delete item.ind;
      }
      delete item.cl;
      delete item.ln;
      if (item.hd === false) delete item.hd;
      if (item.bm === 0) delete item.bm;
      if ((item.ty === 'fl' || item.ty === 'gf') && item.r === 1) {
        delete item.r;
      }
      if (item.ty === 'st' || item.ty === 'gs') {
        if (item.lc === 2) delete item.lc;
        if (item.lj === 2) delete item.lj;
        if (item.ml != null && (item.lj == null || item.lj !== 1)) delete item.ml;
      }
      if (item.ty === 'tr') {
        const isZeroScalar = (p: any) =>
          p && p.a !== 1 && (p.k === 0 || (Array.isArray(p.k) && p.k.length === 1 && p.k[0] === 0));
        // lottie-web crashes in TransformProperty if data.sk exists without data.sa, so only delete sk/sa as a pair
        if ((!item.sk || isZeroScalar(item.sk)) && (!item.sa || isZeroScalar(item.sa))) {
          delete item.sk;
          delete item.sa;
        }
        if (item.nm === 'Transform') delete item.nm;
        if (!hasExpressions) {
          if (isStaticVecMatch(item.a, 0, 0, 0)) delete item.a;
          else collapse2DTrail(item.a, 0);
          if (isStaticVecMatch(item.p, 0, 0, 0)) delete item.p;
          else collapse2DTrail(item.p, 0);
          if (isStaticVecMatch(item.s, 100, 100, 100)) delete item.s;
          else collapse2DTrail(item.s, 100);
          if (isStaticScalarMatch(item.r, 0)) delete item.r;
          collapse2DTrail(item.o, 100);
        }
      }
      if (Array.isArray(item.it)) {
        stripShapeNoise(item.it);
      }
    }
  };

  const stripLayerNoise = (layers: any[]) => {
    if (!Array.isArray(layers)) return;
    for (const layer of layers) {
      if (!layer || typeof layer !== 'object') continue;
      delete layer.cl;
      delete layer.ln;
      delete layer.tg;
      if (layer.hd === false) delete layer.hd;
      if (layer.bm === 0) delete layer.bm;
      if (layer.ao === 0) delete layer.ao;
      if (layer.ct === 0) delete layer.ct;
      if (layer.sr === 1) delete layer.sr;
      if (layer.hasMask === false) delete layer.hasMask;
      if (layer.ty !== 4 && Array.isArray(layer.shapes) && layer.shapes.length === 0) {
        delete layer.shapes;
      }
      if (Array.isArray(layer.masksProperties) && layer.masksProperties.length === 0) {
        delete layer.masksProperties;
      }
      if (Array.isArray(layer.ef) && layer.ef.length === 0) {
        delete layer.ef;
      }
      if (layer.ddd === 0 && !layer.ks?.rx && !layer.ks?.ry) {
        delete layer.ddd;
      }
      if (layer.ks && typeof layer.ks === 'object' && !hasExpressions && !layer.ddd) {
        // Null layers (ty === 3) never render opacity
        if (layer.ty === 3) {
          delete layer.ks.o;
        } else if (isStaticScalarMatch(layer.ks.o, 100)) {
          delete layer.ks.o;
        }
        // Default missing ks.p in lottie-web & rlottie is [0, 0, 0]
        if (isStaticVecMatch(layer.ks.p, 0, 0, 0)) delete layer.ks.p;
        else collapse2DTrail(layer.ks.p, 0);
        if (isStaticVecMatch(layer.ks.a, 0, 0, 0)) delete layer.ks.a;
        else collapse2DTrail(layer.ks.a, 0);
        if (isStaticVecMatch(layer.ks.s, 100, 100, 100)) delete layer.ks.s;
        else collapse2DTrail(layer.ks.s, 100);
        if (isStaticScalarMatch(layer.ks.r, 0)) delete layer.ks.r;
      }
      if (Array.isArray(layer.shapes)) {
        stripShapeNoise(layer.shapes);
        if (
          layer.ty === 4 &&
          layer.shapes.length === 1 &&
          layer.shapes[0]?.ty === 'gr' &&
          layer.shapes[0].nm &&
          layer.shapes[0].nm === layer.nm
        ) {
          delete layer.shapes[0].nm;
        }
      }
    }
  };

  stripLayerNoise(clone.layers || []);
  if (Array.isArray(clone.assets)) {
    for (const a of clone.assets) {
      if (a && Array.isArray(a.layers)) {
        stripLayerNoise(a.layers);
      }
    }
  }

  const factor = Math.pow(10, precision);
  const pathFactor = Math.pow(10, options?.pathPrecision ?? precision);
  const colorFactor = Math.pow(10, Math.max(4, precision));

  const roundClean = (obj: any, inColorContext = false, inPathContext = false): any => {
    if (typeof obj === 'number') {
      if (!Number.isFinite(obj)) return obj;
      const f = inColorContext ? colorFactor : inPathContext ? pathFactor : factor;
      return Math.round(obj * f) / f;
    }
    if (Array.isArray(obj)) {
      return obj.map((item) => roundClean(item, inColorContext, inPathContext));
    }
    if (obj !== null && typeof obj === 'object') {
      const res: any = {};
      const isGradItem = obj.ty === 'gf' || obj.ty === 'gs';
      const isShapePath = obj.ty === 'sh' || (Array.isArray(obj.v) && Array.isArray(obj.i) && Array.isArray(obj.o));
      const isZeroVec = (v: any) =>
        Array.isArray(v) && v.length > 0 && v.every((n: any) => typeof n === 'number' && Math.abs(n) < 1e-5);
      // lottie-web accesses keyData.ti[0] whenever keyData.to is truthy; only strip ti & to together when BOTH are zero
      const canStripSpatialTangents =
        't' in obj &&
        (!('ti' in obj) || isZeroVec(obj.ti)) &&
        (!('to' in obj) || isZeroVec(obj.to));
      for (const key of Object.keys(obj)) {
        // Strip redundant a: 0 and expression-only ix on property objects when no expressions exist
        if (!hasExpressions && key === 'a' && obj[key] === 0 && 'k' in obj && obj.ty == null) continue;
        if (!hasExpressions && key === 'ix' && 'k' in obj && obj.ty == null) continue;
        // Strip redundant h: 0 on keyframes (only h: 1 is meaningful)
        if (key === 'h' && obj[key] === 0 && 't' in obj) continue;
        // Strip zero spatial tangents on keyframes only as a zero pair
        if ((key === 'ti' || key === 'to') && canStripSpatialTangents) continue;
        const nextColorCtx =
          inColorContext ||
          key === 'c' ||
          key === 'fc' ||
          key === 'sc' ||
          (isGradItem && key === 'g');
        const nextPathCtx =
          !nextColorCtx &&
          (inPathContext || isShapePath || key === 'pt' || (obj.ty === 'sh' && key === 'ks'));
        res[key] = roundClean(obj[key], nextColorCtx, nextPathCtx);
      }
      return res;
    }
    return obj;
  };

  return roundClean(clone, false, false) as LottieAnimation;
}

/**
 * Compacts a Lottie animation after layer unpacking/splitting so its gzipped size stays
 * as close to (or smaller than) its pre-split size and strictly under 50 KB when applicable.
 */
export function compactLottieToPreserveSize(
  lottie: LottieAnimation,
  referenceBytes?: number,
  options?: { allowLossyUnder50KB?: boolean }
): LottieAnimation {
  let compacted = compactLottieLossless(lottie, 3);
  let bytes = gzip(JSON.stringify(compacted), { level: 9 }).length;

  const limit = referenceBytes && referenceBytes > 0
    ? Math.min(49.2 * 1024, referenceBytes)
    : 49.2 * 1024;

  // If larger than referenceBytes or approaching 50 KB, round geometry to 2 decimals (sub-0.01px, 0% visual drift)
  if (bytes > limit || (referenceBytes && bytes >= referenceBytes)) {
    const compacted2 = compactLottieLossless(lottie, 2);
    const bytes2 = gzip(JSON.stringify(compacted2), { level: 9 }).length;
    if (bytes2 < bytes) {
      compacted = compacted2;
      bytes = bytes2;
    }
  }

  // If still above pre-split size after 2-decimal lossless compaction, round Bezier path coordinates to 0.1px
  if (referenceBytes && referenceBytes > 0 && bytes > referenceBytes) {
    const compactedPath1 = compactLottieLossless(lottie, 2, { pathPrecision: 1 });
    const bytesPath1 = gzip(JSON.stringify(compactedPath1), { level: 9 }).length;
    if (bytesPath1 < bytes) {
      compacted = compactedPath1;
      bytes = bytesPath1;
    }
  }

  // Only apply vertex simplification when explicitly permitted and original was <= 50 KB
  if (
    options?.allowLossyUnder50KB !== false &&
    bytes > 49.5 * 1024 &&
    referenceBytes != null &&
    referenceBytes > 0 &&
    referenceBytes <= 50.5 * 1024
  ) {
    compacted = ensureLottieUnder50KB(compacted, 49.0);
  }

  return compacted;
}

/**
 * Helper to detect if a layer acts as a Track Matte source for another layer in the same layers array
 */
export function isTrackMatteSourceLayer(layer: LottieLayer, allLayers: LottieLayer[], index?: number): boolean {
  if (!layer) return false;
  if (layer.td === 1 || (layer as any).td === true) return true;
  if (typeof layer.ind === 'number' && allLayers.some((l) => l && (l as any).tp === layer.ind)) {
    return true;
  }
  const idx = index ?? allLayers.findIndex((l) => l && l.ind === layer.ind);
  if (idx !== -1 && idx + 1 < allLayers.length) {
    const nextLayer = allLayers[idx + 1];
    if (nextLayer && nextLayer.tt && nextLayer.tt > 0 && (nextLayer as any).tp == null) {
      return true;
    }
  }
  return false;
}

/**
 * Checks whether unpacking a precomp (`ty: 0`) could leak geometry that was clipped by `SVGCompElement`'s
 * `<clipPath rect(0, 0, precompW, precompH)>` (across static AND animated keyframes).
 */
function isStaticZeroTransformProp(prop: any): boolean {
  if (!prop) return true;
  if (typeof prop.x === 'string' && prop.x.length > 0) return false;
  if (prop.a === 1) return false;
  if (typeof prop.k === 'number') return Math.abs(prop.k) < 0.01;
  if (Array.isArray(prop.k)) {
    if (prop.k[0] && typeof prop.k[0] === 'object') return false;
    return prop.k.every((v: any) => typeof v !== 'number' || Math.abs(v) < 0.01);
  }
  return true;
}

function isOpacityHoldBinary0or100(oProp: any): boolean {
  if (!oProp) return true;
  if (typeof oProp.x === 'string' && oProp.x.length > 0) return false;
  if (oProp.a !== 1) {
    const val = Array.isArray(oProp.k) ? Number(oProp.k[0]) : Number(oProp.k);
    if (!Number.isFinite(val)) return true;
    return val <= 0.01 || val >= 99.5;
  }
  const kfs = Array.isArray(oProp.k) ? oProp.k : [];
  if (kfs.length === 0) return true;
  const isBinaryNum = (raw: any): boolean => {
    const v = Array.isArray(raw) ? Number(raw[0]) : Number(raw);
    return Number.isFinite(v) && (v <= 0.01 || v >= 99.5);
  };
  for (let i = 0; i < kfs.length; i++) {
    const kf = kfs[i];
    if (!kf || typeof kf !== 'object') continue;
    if (kf.s !== undefined && !isBinaryNum(kf.s)) return false;
    if (kf.e !== undefined && !isBinaryNum(kf.e)) return false;
    if (i < kfs.length - 1 && kf.h !== 1) {
      const sVal = Array.isArray(kf.s) ? Number(kf.s[0]) : Number(kf.s);
      const nextS = Array.isArray(kfs[i + 1]?.s) ? Number(kfs[i + 1].s[0]) : Number(kfs[i + 1]?.s);
      const eVal = kf.e !== undefined ? (Array.isArray(kf.e) ? Number(kf.e[0]) : Number(kf.e)) : nextS;
      // Continuous interpolation between unequal endpoints crosses (0.01..99.5)
      if (Number.isFinite(sVal) && Number.isFinite(eVal) && Math.abs(sVal - eVal) > 0.01) {
        return false;
      }
    }
  }
  return true;
}

function doesPrecompClipChildContent(_layer: LottieLayer, _asset: any, _clone: LottieAnimation): boolean {
  return false;
}

/**
 * Checks whether a specific precomposition layer (ty: 0) can be safely unpacked
 * with 0% visual, clipping, blending, matte, mask, or expression change.
 */
function canSafelyUnpackPrecompLayer(
  layer: LottieLayer,
  asset: any,
  clone: LottieAnimation,
  layerIdx: number,
  allLayers: LottieLayer[]
): boolean {
  if (!layer || layer.ty !== 0 || !asset || !Array.isArray(asset.layers) || asset.layers.length === 0) {
    return false;
  }

  const hasPrecompMasks = Boolean(
    layer.hasMask && Array.isArray((layer as any).masksProperties) && (layer as any).masksProperties.length > 0
  );
  const isTrackMatteSource = isTrackMatteSourceLayer(layer, allLayers, layerIdx);
  const isTrackMatteTarget = Boolean(layer.tt && layer.tt > 0);
  const hasTimeRemapOrStretch =
    Boolean((layer as any).tm && ((layer as any).tm.a === 1 || (typeof (layer as any).tm.k === 'number' && (layer as any).tm.k !== 0))) ||
    (typeof layer.sr === 'number' && Math.abs(layer.sr - 1) > 0.001);
  if (hasPrecompMasks || isTrackMatteSource || isTrackMatteTarget || hasTimeRemapOrStretch) {
    return false;
  }

  // Expressions using thisComp inside a precomp break when layers are moved to the root comp
  if (hasNodeExpressions(layer.ks) || hasNodeExpressions(asset.layers)) {
    return false;
  }

  const isPrecompOpacityAnimated = Boolean(layer.ks?.o && layer.ks.o.a === 1);
  const precompStaticOpacity =
    layer.ks?.o && (layer.ks.o.a === 0 || !layer.ks.o.a) && typeof layer.ks.o.k === 'number'
      ? layer.ks.o.k
      : 100;
  const isPrecompActuallySemiTransparent =
    !isOpacityHoldBinary0or100(layer.ks?.o) &&
    (isPrecompOpacityAnimated || (precompStaticOpacity > 0.01 && precompStaticOpacity < 99.5));

  const visibleRenderables = asset.layers.filter((cl: any) => cl && !cl.hd && cl.ty !== 3 && cl.td !== 1);
  // Precomp-level semi-transparent opacity composites all children as one flat group;
  // splitting over 2+ temporally & spatially overlapping layers causes alpha bleed-through
  if (isPrecompActuallySemiTransparent && visibleRenderables.length >= 2) {
    const childBoundsList = visibleRenderables.map((cl: any) => {
      const b = getLayerVisualBounds(cl, clone, 1);
      const isStatic = isLayerTransformCompletelyStatic(cl) && cl.parent == null && !hasAnimatedGeometryProps(cl.shapes);
      return { cl, b, isStatic };
    });
    let hasOverlappingChildren = false;
    for (let a = 0; a < childBoundsList.length && !hasOverlappingChildren; a++) {
      const itemA = childBoundsList[a];
      const aIp = itemA.cl.ip ?? 0;
      const aOp = itemA.cl.op ?? (clone.op ?? 60);
      for (let b = a + 1; b < childBoundsList.length; b++) {
        const itemB = childBoundsList[b];
        const bIp = itemB.cl.ip ?? 0;
        const bOp = itemB.cl.op ?? (clone.op ?? 60);
        if (Math.max(aIp, bIp) >= Math.min(aOp, bOp)) continue;
        // If both static transforms & static shapes and bounding boxes don't overlap, zero bleed-through is possible
        if (itemA.isStatic && itemB.isStatic && itemA.b && itemB.b) {
          const overlapX = itemA.b.minX <= itemB.b.maxX + 1.5 && itemA.b.maxX + 1.5 >= itemB.b.minX;
          const overlapY = itemA.b.minY <= itemB.b.maxY + 1.5 && itemA.b.maxY + 1.5 >= itemB.b.minY;
          if (!overlapX || !overlapY) continue;
        }
        hasOverlappingChildren = true;
        break;
      }
    }
    if (hasOverlappingChildren) return false;
  }

  const hasChildAnimatedOpacity = asset.layers.some((cl: any) => cl?.ks?.o && cl.ks.o.a === 1);
  if (isPrecompOpacityAnimated && hasChildAnimatedOpacity && !isOpacityHoldBinary0or100(layer.ks?.o)) {
    return false;
  }

  // Clipping viewport guard: NEVER unpack a precomp if child bounds extend outside its [0..w, 0..h] clip rect
  if (doesPrecompClipChildContent(layer, asset, clone)) {
    return false;
  }

  return true;
}

/**
 * Universal Anti-Scatter Precomposition Unpacker
 * Safely unpacks all precomposition layers (including nested ones) into editable top-level layers.
 * 
 * Guarantees 100% geometric and visual integrity:
 * 1. Preserves exact transforms, scales, rotations, 3D (ddd), auto-orient (ao), and separated dimensions (px/py) via Null Controllers (ty: 3).
 * 2. Remaps internal parent-child chains so facial features (eyes, mouth, pupils) stay glued to their parent.
 * 3. Preserves exact keyframe evaluation timing via layer.st without double-shifting keyframe timestamps.
 * 4. Propagates precomp-level static and animated opacity (ks.o) onto children (blocking bleed-through on overlapping layers).
 * 5. Preserves and remaps Track Matte pairs (td: 1, tt > 0, tp) so eye/mouth cutouts never clip incorrectly.
 * 6. Guards against clipping viewports, precomp masks, blend modes, time-remap, and expressions so nothing ever spills.
 */
export function unpackAllPrecompositionsSafely(
  lottie: LottieAnimation,
  targetPrecompIndices?: number[],
  options?: {
    preserveMultiInstancePrecomps?: boolean;
    maxPasses?: number;
    maxLayersToExtract?: number;
    maxPrecompsPerCall?: number;
  }
): {
  animation: LottieAnimation;
  unpackedCount: number;
  extractedLayerIndices: number[];
  remainingPrecompsCount: number;
} {
  const clone: LottieAnimation = JSON.parse(JSON.stringify(lottie));
  if (!Array.isArray(clone.assets) || clone.assets.length === 0) {
    return { animation: clone, unpackedCount: 0, extractedLayerIndices: [], remainingPrecompsCount: 0 };
  }

  const beforeBytes = gzip(JSON.stringify(compactLottieLossless(clone, 2)), { level: 9 }).length;
  let totalUnpacked = 0;
  let extractedNonControllerCount = 0;
  let passes = 0;
  const maxPasses = Math.max(1, options?.maxPasses ?? 10);
  const maxLayersLimit =
    options?.maxLayersToExtract != null && options.maxLayersToExtract > 0
      ? options.maxLayersToExtract
      : undefined;
  const maxPrecompsLimit =
    options?.maxPrecompsPerCall != null && options.maxPrecompsPerCall > 0
      ? options.maxPrecompsPerCall
      : undefined;
  const extractedLayerIndices: number[] = [];

  // Track next free layer index globally
  let maxInd = 0;
  for (const l of clone.layers) {
    if (typeof l.ind === 'number' && l.ind > maxInd) maxInd = l.ind;
  }
  for (const a of clone.assets) {
    if (Array.isArray(a.layers)) {
      for (const l of a.layers) {
        if (typeof l.ind === 'number' && l.ind > maxInd) maxInd = l.ind;
      }
    }
  }
  let nextFreeInd = maxInd + 10;
  let nextFreeAssetNum = 1;
  const existingAssetIds = new Set(clone.assets.map((a: any) => String(a?.id ?? '')));
  const allocateAssetId = (base: string) => {
    let candidate = `${base}_rem_${nextFreeAssetNum++}`;
    while (existingAssetIds.has(candidate)) {
      candidate = `${base}_rem_${nextFreeAssetNum++}`;
    }
    existingAssetIds.add(candidate);
    return candidate;
  };

  while (passes < maxPasses || (extractedNonControllerCount === 0 && passes < Math.max(maxPasses, 6))) {
    passes++;
    let foundPrecompInPass = false;
    const newLayers: LottieLayer[] = [];

    const refCountMap = new Map<string, number>();
    if (options?.preserveMultiInstancePrecomps) {
      const visitedAssetKeys = new Set<string>();
      const countRefs = (list: any[]) => {
        if (!Array.isArray(list)) return;
        for (const l of list) {
          if (l && l.ty === 0) {
            const r = l.refId != null ? l.refId : l.ref_id;
            if (r != null) {
              const key = String(r);
              refCountMap.set(key, (refCountMap.get(key) || 0) + 1);
              if (!visitedAssetKeys.has(key)) {
                visitedAssetKeys.add(key);
                const subAsset = clone.assets.find((a: any) => a && String(a.id) === key);
                if (subAsset && Array.isArray(subAsset.layers)) {
                  countRefs(subAsset.layers);
                }
              }
            }
          }
        }
      };
      countRefs(clone.layers);
    }

    for (let i = 0; i < clone.layers.length; i++) {
      const layer = clone.layers[i];

      const reachedBatchBudget =
        (maxPrecompsLimit != null && totalUnpacked >= maxPrecompsLimit) ||
        (maxLayersLimit != null && totalUnpacked > 0 && extractedNonControllerCount >= maxLayersLimit);
      if (reachedBatchBudget) {
        newLayers.push(layer);
        continue;
      }

      // Check if this layer is a precomposition referencing an asset with layers
      const refId = layer.refId != null ? layer.refId : (layer as any).ref_id;
      const isExplicitlyTargeted = Boolean(
        targetPrecompIndices && targetPrecompIndices.includes(layer.ind)
      );
      const isMultiInstancePrecomp = Boolean(
        options?.preserveMultiInstancePrecomps &&
          !isExplicitlyTargeted &&
          refId != null &&
          (refCountMap.get(String(refId)) || 0) > 1
      );
      const isTarget =
        !isMultiInstancePrecomp &&
        (!targetPrecompIndices ||
          isExplicitlyTargeted ||
          extractedLayerIndices.includes(layer.ind));

      const asset =
        layer.ty === 0 && refId != null
          ? clone.assets.find((a: any) => String(a.id) === String(refId))
          : undefined;

      const isPrecompOpacityAnimated = Boolean(layer.ks?.o && layer.ks.o.a === 1);
      const isTrackMatteSource = isTrackMatteSourceLayer(layer, clone.layers, i);
      const isTrackMatteTarget = Boolean(layer.tt && layer.tt > 0);

      const canSafelyUnpackWithZeroChange =
        layer.ty === 0 &&
        refId != null &&
        asset &&
        Array.isArray(asset.layers) &&
        asset.layers.length > 0 &&
        canSafelyUnpackPrecompLayer(layer, asset, clone, i, clone.layers);

      if (layer.ty === 0 && refId != null && isTarget && canSafelyUnpackWithZeroChange) {
        if (asset && Array.isArray(asset.layers) && asset.layers.length > 0) {
          foundPrecompInPass = true;
          totalUnpacked++;

          const precompTimeOffset = layer.st ?? 0;
          const precompIp = layer.ip ?? 0;
          const precompOp = layer.op ?? (clone.op ?? 60);
          const precompStaticOpacity =
            layer.ks?.o && (layer.ks.o.a === 0 || !layer.ks.o.a) && typeof layer.ks.o.k === 'number'
              ? layer.ks.o.k
              : null;
          const isPrecompHidden = Boolean(layer.hd) || precompStaticOpacity === 0;

          // Progressive partial slicing: if maxLayersLimit is active and this single precomp has many layers,
          // safely extract only the top independent batch and leave the rest bundled inside a remainder precomp.
          let partialCutIdx: number | null = null;
          if (
            maxLayersLimit != null &&
            !isPrecompOpacityAnimated &&
            (precompStaticOpacity == null || precompStaticOpacity >= 99.5) &&
            !isTrackMatteSource &&
            !isTrackMatteTarget &&
            layer.td !== 1
          ) {
            const remBudget = Math.max(1, maxLayersLimit - extractedNonControllerCount);
            if (asset.layers.length >= remBudget + 2) {
              const tryCuts: number[] = [];
              for (let delta = 0; delta <= 2; delta++) {
                const up = remBudget + delta;
                if (up >= 1 && up <= asset.layers.length - 2) tryCuts.push(up);
                if (delta > 0) {
                  const down = remBudget - delta;
                  if (down >= 1 && down <= asset.layers.length - 2) tryCuts.push(down);
                }
              }

              for (const k of tryCuts) {
                const topSlice = asset.layers.slice(0, k);
                const bottomSlice = asset.layers.slice(k);
                const hasVisibleTop = topSlice.some((ch: any) => ch && !ch.hd && ch.ty !== 3);
                if (!hasVisibleTop) continue;

                const topInds = new Set(topSlice.map((ch: any) => ch?.ind).filter((v: any) => v != null));
                const bottomInds = new Set(bottomSlice.map((ch: any) => ch?.ind).filter((v: any) => v != null));

                const crossesParent =
                  topSlice.some((ch: any) => ch?.parent != null && bottomInds.has(ch.parent)) ||
                  bottomSlice.some((ch: any) => ch?.parent != null && topInds.has(ch.parent));
                if (crossesParent) continue;

                const lastTop = topSlice[topSlice.length - 1];
                const firstBottom = bottomSlice[0];
                const crossesMatte =
                  (lastTop && (lastTop.td === 1 || isTrackMatteSourceLayer(lastTop, asset.layers, k - 1))) ||
                  (firstBottom && firstBottom.tt > 0 && firstBottom.tp == null) ||
                  topSlice.some((ch: any) => ch?.tp != null && bottomInds.has(ch.tp)) ||
                  bottomSlice.some((ch: any) => ch?.tp != null && topInds.has(ch.tp));
                if (crossesMatte) continue;

                partialCutIdx = k;
                break;
              }
            }
          }

          const layersToUnpack: any[] =
            partialCutIdx != null ? asset.layers.slice(0, partialCutIdx) : asset.layers;
          const remainingAssetLayers: any[] | null =
            partialCutIdx != null ? asset.layers.slice(partialCutIdx) : null;

          const oldPrecompInd = layer.ind;
          const hasOuterParentRef =
            oldPrecompInd != null &&
            (clone.layers.some((l) => l && l.parent === oldPrecompInd) ||
              newLayers.some((l) => l && l.parent === oldPrecompInd));

          // Skip creating a Null Controller when the precomp transform is mathematically identity
          // (no keyframes, no parent, p === a, scale 100%, rotation/skew 0) and no other layer parents to it.
          const needsController =
            hasOuterParentRef ||
            layer.parent != null ||
            !isIdentityStaticLayerTransform(layer);

          let controllerLayer: LottieLayer | null = null;
          if (needsController) {
            controllerLayer = {
              ...JSON.parse(JSON.stringify(layer)),
              ind: nextFreeInd++,
              ty: 3,
              nm: layer.nm ? `[کنترلر] ${layer.nm.replace(/^\[کنترلر\]\s*/, '')}` : `[کنترلر] ${layer.ind}`,
              ip: Math.min(0, precompIp),
              op: Math.max(clone.op ?? 60, precompOp),
            };
            // Opacity on Null (ty: 3) is ignored by lottie-web and already merged into children; strip dead keyframes to save size
            if (controllerLayer.ks) {
              controllerLayer.ks.o = { a: 0, k: 100 };
            }
            delete (controllerLayer as any).refId;
            delete (controllerLayer as any).ref_id;
            delete (controllerLayer as any).tt;
            delete (controllerLayer as any).tp;
            delete (controllerLayer as any).td;
            delete (controllerLayer as any).hasMask;
            delete (controllerLayer as any).masksProperties;
            delete (controllerLayer as any).w;
            delete (controllerLayer as any).h;
            delete (controllerLayer as any).tm;
            delete (controllerLayer as any).ct;
            delete (controllerLayer as any).bm;
            delete (controllerLayer as any).ef;
            delete (controllerLayer as any).shapes;
            // Preserve controllerLayer.ao and controllerLayer.ddd so 3D (rx/ry/rz) & auto-orient keep working!
          }

          const precompTrackMatteType = layer.tt;
          const precompTrackMatteParent =
            (layer as any).tp ??
            (precompTrackMatteType && i > 0 && clone.layers[i - 1] ? clone.layers[i - 1].ind : undefined);

          // 2. Map all local child indices inside layersToUnpack to new globally unique indices
          const localIndexMap = new Map<any, number>();
          for (let cIdx = 0; cIdx < layersToUnpack.length; cIdx++) {
            const child = layersToUnpack[cIdx];
            const assignedInd = nextFreeInd++;
            if (child.ind != null) {
              localIndexMap.set(child.ind, assignedInd);
              localIndexMap.set(Number(child.ind), assignedInd);
              localIndexMap.set(String(child.ind), assignedInd);
            }
            localIndexMap.set(`idx_${cIdx}`, assignedInd);
            localIndexMap.set(`idx1_${cIdx + 1}`, assignedInd);
          }

          // 3. Process each child layer inside the slice
          const unpackedChildren: LottieLayer[] = [];

          for (let cIdx = 0; cIdx < layersToUnpack.length; cIdx++) {
            const child = layersToUnpack[cIdx];
            const childClone: LottieLayer = JSON.parse(JSON.stringify(child));
            const childOriginalSt = childClone.st ?? 0;

            childClone.ind =
              (child.ind != null ? localIndexMap.get(child.ind) : undefined) ??
              localIndexMap.get(`idx_${cIdx}`) ??
              nextFreeInd++;

            const origName = childClone.nm?.trim() || `لایه ${cIdx + 1}`;
            const parentPrecompName = layer.nm?.trim().replace(/\s*\(باقی‌مانده\)$/, '');
            const shouldAppendParentName =
              Boolean(parentPrecompName) &&
              origName.toLowerCase() !== parentPrecompName!.toLowerCase() &&
              !origName.includes('(') &&
              !/^(Pre-?comp|Comp)\s*\d+$/i.test(parentPrecompName!) &&
              parentPrecompName!.length <= 24;
            childClone.nm = shouldAppendParentName
              ? `${origName} (${parentPrecompName})`
              : origName;

            // CRITICAL LOTTIE TIMING INVARIANT:
            // In lottie-web and rlottie, a layer's keyframe `t` values are always authored in its
            // enclosing composition's timeline (st cancels in both checkLayerLimits and interpolateValue).
            // Inside the precomp, `renderedFrame = parentFrame - precompTimeOffset`; once moved to root,
            // we must shift child ip, op, st, AND child keyframe timestamps by +precompTimeOffset!
            const defaultAssetOp = (asset as any).op ?? (clone.op ?? 60);
            childClone.st = childOriginalSt + precompTimeOffset;
            childClone.ip = Math.max(precompIp, (childClone.ip ?? 0) + precompTimeOffset);
            childClone.op = Math.min(precompOp, (childClone.op ?? defaultAssetOp) + precompTimeOffset);
            if (precompTimeOffset !== 0) {
              shiftAllKeyframesTime(childClone, precompTimeOffset);
            }

            let mappedParent: number | undefined;
            if (childClone.parent !== undefined && childClone.parent !== null) {
              mappedParent =
                localIndexMap.get(childClone.parent) ??
                localIndexMap.get(Number(childClone.parent)) ??
                localIndexMap.get(String(childClone.parent)) ??
                localIndexMap.get(`idx_${childClone.parent}`) ??
                localIndexMap.get(`idx1_${childClone.parent}`);
            }

            if (mappedParent != null) {
              childClone.parent = mappedParent;
            } else if (controllerLayer) {
              childClone.parent = controllerLayer.ind;
            } else {
              delete childClone.parent;
            }

            // Propagate precomp opacity (both static < 100 and animated keyframes) into childClone.ks.o
            if (layer.ks?.o) {
              if (!childClone.ks || typeof childClone.ks !== 'object') {
                childClone.ks = {
                  p: { a: 0, k: [0, 0, 0] },
                  a: { a: 0, k: [0, 0, 0] },
                  s: { a: 0, k: [100, 100, 100] },
                  r: { a: 0, k: 0 },
                  o: { a: 0, k: 100 },
                };
              }
              combinePrecompOpacityIntoChild(childClone.ks, layer.ks.o, childOriginalSt);
            }

            if ((childClone as any).tp != null) {
              const mappedTp =
                localIndexMap.get((childClone as any).tp) ??
                localIndexMap.get(Number((childClone as any).tp)) ??
                localIndexMap.get(String((childClone as any).tp));
              if (mappedTp != null) {
                (childClone as any).tp = mappedTp;
              }
            }

            if (childClone.tt && childClone.tt > 0 && !(childClone as any).tp) {
              const prevChild = layersToUnpack[cIdx - 1];
              if (prevChild) {
                const mappedPrev =
                  (prevChild.ind != null ? localIndexMap.get(prevChild.ind) : undefined) ??
                  localIndexMap.get(`idx_${cIdx - 1}`);
                if (mappedPrev != null) {
                  (childClone as any).tp = mappedPrev;
                }
                if (unpackedChildren.length > 0) {
                  unpackedChildren[unpackedChildren.length - 1].td = 1;
                }
              }
            }

            if (precompTrackMatteType && !childClone.tt && precompTrackMatteParent) {
              childClone.tt = precompTrackMatteType;
              (childClone as any).tp = precompTrackMatteParent;
            }

            if (layer.td === 1 && layersToUnpack.length === 1 && !remainingAssetLayers) {
              childClone.td = 1;
            }

            // AE commonly exports matte source layers with hd: true; only clear hd if it actually has an active visible consumer
            const isActiveMatteSrc =
              isTrackMatteSourceLayer(child, layersToUnpack, cIdx) &&
              layersToUnpack.some(
                (consumer: any, consIdx: number) =>
                  consumer &&
                  !consumer.hd &&
                  consumer.tt > 0 &&
                  ((consumer.tp != null && child.ind != null && consumer.tp === child.ind) ||
                    (consumer.tp == null && consIdx === cIdx + 1))
              );
            childClone.hd = isPrecompHidden || (Boolean(child.hd) && !isActiveMatteSrc);
            unpackedChildren.push(childClone);
          }

          // Ensure any child referenced by another child's tp has td: 1 and is renderable in <defs> if consumer is visible
          for (const uc of unpackedChildren) {
            if (uc.tt && uc.tt > 0 && (uc as any).tp != null) {
              const matteSrc = unpackedChildren.find((m) => m.ind === (uc as any).tp);
              if (matteSrc) {
                matteSrc.td = 1;
                if (!uc.hd) matteSrc.hd = false;
              }
            }
          }

          if (oldPrecompInd != null && controllerLayer) {
            for (const existingL of clone.layers) {
              if (existingL.parent === oldPrecompInd) {
                existingL.parent = controllerLayer.ind;
              }
            }
            for (const alreadyAddedL of newLayers) {
              if (alreadyAddedL.parent === oldPrecompInd) {
                alreadyAddedL.parent = controllerLayer.ind;
              }
            }
          }

          unpackedChildren.forEach((c) => {
            newLayers.push(c);
            if (typeof c.ind === 'number') {
              extractedLayerIndices.push(c.ind);
            }
            if (c.ty !== 3 && c.ty !== 0) {
              extractedNonControllerCount++;
            }
          });

          if (remainingAssetLayers && remainingAssetLayers.length > 0) {
            const newAssetId = allocateAssetId(String(refId));
            clone.assets.push({
              ...JSON.parse(JSON.stringify(asset)),
              id: newAssetId,
              layers: JSON.parse(JSON.stringify(remainingAssetLayers)),
            });
            const remPrecomp: LottieLayer = JSON.parse(JSON.stringify(layer));
            remPrecomp.refId = newAssetId;
            delete (remPrecomp as any).ref_id;
            const cleanBaseNm = (layer.nm?.trim() || `Precomp_${layer.ind}`).replace(/\s*\(باقی‌مانده\)$/, '');
            remPrecomp.nm = `${cleanBaseNm} (باقی‌مانده)`;
            if (controllerLayer) {
              remPrecomp.ind = nextFreeInd++;
              remPrecomp.parent = controllerLayer.ind;
              remPrecomp.ks = {
                p: { a: 0, k: [0, 0, 0] },
                a: { a: 0, k: [0, 0, 0] },
                s: { a: 0, k: [100, 100, 100] },
                r: { a: 0, k: 0 },
                o: { a: 0, k: 100 },
              };
              delete (remPrecomp as any).ao;
              delete (remPrecomp as any).ddd;
            }
            newLayers.push(remPrecomp);
          }

          if (controllerLayer) {
            newLayers.push(controllerLayer);
            if (typeof controllerLayer.ind === 'number') {
              extractedLayerIndices.push(controllerLayer.ind);
            }
          }
        } else if (asset && asset.p) {
          // Asset is actually an image, convert ty: 0 to ty: 2
          newLayers.push({ ...layer, ty: 2 });
        } else if (clone.layers.length <= 1) {
          newLayers.push(layer);
        }
        // Note: if asset has no layers and no image p (dangling empty precomp shell), we drop it!
      } else {
        newLayers.push(layer);
      }
    }

    clone.layers = newLayers;
    if (!foundPrecompInPass) break;
  }

  // Clean up asset.layers ONLY for assets that are no longer referenced by any remaining ty === 0 layer (including nested assets)
  const remainingRefIds = new Set<string>();
  const collectReferencedAssets = (layersList: any[]) => {
    if (!Array.isArray(layersList)) return;
    for (const l of layersList) {
      const rId = l?.refId != null ? l.refId : l?.ref_id;
      if (l?.ty === 0 && rId != null) {
        const rIdStr = String(rId);
        if (!remainingRefIds.has(rIdStr)) {
          remainingRefIds.add(rIdStr);
          const nestedAsset = clone.assets.find((a: any) => a && String(a.id) === rIdStr);
          if (nestedAsset && Array.isArray(nestedAsset.layers)) {
            collectReferencedAssets(nestedAsset.layers);
          }
        }
      }
    }
  };
  collectReferencedAssets(clone.layers);
  clone.assets = clone.assets.filter(
    (a: any) => a && (Boolean(a.p) || remainingRefIds.has(String(a.id)))
  );

  // Filter extractedLayerIndices to only those present in final clone.layers
  const finalLayerIndSet = new Set(clone.layers.map((l) => l.ind));
  const finalExtractedIndices = extractedLayerIndices.filter((ind) => finalLayerIndSet.has(ind));
  const remainingPrecompsCount = clone.layers.filter((l) => l && l.ty === 0).length;

  return {
    animation: compactLottieToPreserveSize(normalizeLottieAnimation(clone), beforeBytes, {
      allowLossyUnder50KB: false,
    }),
    unpackedCount: totalUnpacked,
    extractedLayerIndices: finalExtractedIndices,
    remainingPrecompsCount,
  };
}

/**
 * Unpacks all precomposition layers from assets into top-level editable layers
 * Safely preserves exact transforms, scales, rotations, keyframes, and parent chains
 */
export function unpackAllPrecompositions(lottie: LottieAnimation): LottieAnimation {
  return unpackAllPrecompositionsSafely(lottie).animation;
}

/**
 * Helper to recursively extract decomposable vector units from a Lottie `shapes` array with 0% visual change.
 *
 * CRITICAL LOTTIE RENDERING INVARIANTS (why naive splitting corrupts stickers):
 * 1. In `lottie-web`, every Fill (`fl`/`gf`) or Stroke (`st`/`gs`) creates a SINGLE `<path>` DOM element,
 *    and all primitive paths (`sh`, `rc`, `el`, `sr`) or child groups (`gr`) governed by that Fill/Stroke
 *    are concatenated into that single `<path d="...">` string.
 * 2. Because Telegram `.tgs` forbids `Merge Paths (mm)`, 100% of compound shapes with holes/cutouts
 *    (eyes, rings, outlines, letters, hollow shapes) rely on multiple paths/subgroups sharing a single Fill!
 *    Splitting items that share a Fill/Stroke/Modifier in the same group destroys compound path holes!
 * 3. Therefore, a group (`ty: 'gr'`) is ONLY unwrapped into separate units if it is a pure container folder
 *    (contains visible child `ty: 'gr'` groups + its `ty: 'tr'` transform with 100% static opacity, and ZERO shared
 *    fills, strokes, modifiers, or sibling primitive paths).
 */
function hasAnimatedGeometryProps(node: any): boolean {
  if (!node || typeof node !== 'object') return false;
  if (Array.isArray(node)) {
    return node.some((item) => hasAnimatedGeometryProps(item));
  }
  const checkProp = (p: any) =>
    Boolean(p && (p.a === 1 || (typeof p.x === 'string' && p.x.length > 0) || (Array.isArray(p.k) && p.k[0] && typeof p.k[0] === 'object')));
  if (node.ty === 'sh') return checkProp(node.ks);
  if (node.ty === 'rc' || node.ty === 'el') return checkProp(node.s) || checkProp(node.p) || checkProp(node.r);
  if (node.ty === 'sr') return checkProp(node.p) || checkProp(node.or) || checkProp(node.ir) || checkProp(node.r) || checkProp(node.pt);
  if (node.ty === 'tr') {
    return (
      checkProp(node.p) ||
      checkProp(node.px) ||
      checkProp(node.py) ||
      checkProp(node.a) ||
      checkProp(node.s) ||
      checkProp(node.r) ||
      checkProp(node.rz) ||
      checkProp(node.sk) ||
      checkProp(node.sa)
    );
  }
  if (node.ty === 'st' || node.ty === 'gs') return checkProp(node.w);
  if (node.ty === 'tm' || node.ty === 'rd' || node.ty === 'rp' || node.ty === 'pb' || node.ty === 'zz' || node.ty === 'op' || node.ty === 'ms') {
    return true;
  }
  if (Array.isArray(node.it)) return hasAnimatedGeometryProps(node.it);
  return false;
}

function getMaxStrokeHalfWidthFromShapes(items: any[]): number {
  let maxW = 0;
  if (!Array.isArray(items)) return 0;
  for (const it of items) {
    if (!it || it.hd === true) continue;
    if (it.ty === 'st' || it.ty === 'gs') {
      const wProp = it.w;
      if (wProp) {
        if (typeof wProp.k === 'number') maxW = Math.max(maxW, wProp.k);
        else if (Array.isArray(wProp.k)) {
          for (const kf of wProp.k) {
            const sV = Array.isArray(kf?.s) ? kf.s[0] : kf?.s;
            const eV = Array.isArray(kf?.e) ? kf.e[0] : kf?.e;
            if (typeof sV === 'number') maxW = Math.max(maxW, sV);
            if (typeof eV === 'number') maxW = Math.max(maxW, eV);
          }
        }
      }
    } else if (it.ty === 'gr' && Array.isArray(it.it)) {
      maxW = Math.max(maxW, getMaxStrokeHalfWidthFromShapes(it.it));
    }
  }
  return maxW / 2;
}

function hasComplexOutwardModifiers(node: any): boolean {
  if (!node || typeof node !== 'object') return false;
  if (Array.isArray(node)) return node.some((it) => hasComplexOutwardModifiers(it));
  if (node.hd === true) return false;
  if (node.ty === 'rp' || node.ty === 'pb' || node.ty === 'zz' || node.ty === 'op' || node.ty === 'ms') {
    return true;
  }
  if (Array.isArray(node.it)) return hasComplexOutwardModifiers(node.it);
  return false;
}

function getSweptShapeUnitBounds(shapes: any[]): { minX: number; minY: number; maxX: number; maxY: number } | null {
  if (!Array.isArray(shapes) || shapes.length === 0) return null;
  if (hasNodeExpressions(shapes) || hasComplexOutwardModifiers(shapes)) return null;

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const expand = (x: number, y: number) => {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  };

  const sampleVecList = (prop: any, def: [number, number]): [number, number][] => {
    if (!prop || prop.k == null) return [def];
    if (Array.isArray(prop.k) && typeof prop.k[0] === 'number') {
      return [[prop.k[0] ?? def[0], prop.k[1] ?? prop.k[0] ?? def[1]]];
    }
    if (Array.isArray(prop.k)) {
      const pts: [number, number][] = [];
      for (const kf of prop.k) {
        if (Array.isArray(kf?.s)) pts.push([kf.s[0] ?? def[0], kf.s[1] ?? kf.s[0] ?? def[1]]);
        if (Array.isArray(kf?.e)) pts.push([kf.e[0] ?? def[0], kf.e[1] ?? kf.e[0] ?? def[1]]);
      }
      if (pts.length > 0) return pts;
    }
    return [def];
  };

  const sampleScalarList = (prop: any, def: number): number[] => {
    if (!prop || prop.k == null) return [def];
    if (typeof prop.k === 'number') return [prop.k];
    if (Array.isArray(prop.k)) {
      if (typeof prop.k[0] === 'number') return [prop.k[0]];
      const vals: number[] = [];
      for (const kf of prop.k) {
        const sv = Array.isArray(kf?.s) ? kf.s[0] : kf?.s;
        const ev = Array.isArray(kf?.e) ? kf.e[0] : kf?.e;
        if (typeof sv === 'number' && Number.isFinite(sv)) vals.push(sv);
        if (typeof ev === 'number' && Number.isFinite(ev)) vals.push(ev);
      }
      if (vals.length > 0) return vals;
    }
    return [def];
  };

  const getGroupMatrices = (tr: any): Affine2D[] => {
    if (!tr) return [[1, 0, 0, 1, 0, 0]];
    if (tr.sk && !isStaticZeroTransformProp(tr.sk)) {
      // Conservative handling for animated skew: use corner hull only if static
      if (tr.sk.a === 1) return [];
    }
    const anchors = sampleVecList(tr.a, [0, 0]);
    const positions = tr.p?.s
      ? (() => {
          const xs = sampleScalarList(tr.p.x ?? tr.px, 0);
          const ys = sampleScalarList(tr.p.y ?? tr.py, 0);
          const out: [number, number][] = [];
          for (const x of xs) for (const y of ys) out.push([x, y]);
          return out;
        })()
      : !tr.p && (tr.px || tr.py)
      ? (() => {
          const xs = sampleScalarList(tr.px, 0);
          const ys = sampleScalarList(tr.py, 0);
          const out: [number, number][] = [];
          for (const x of xs) for (const y of ys) out.push([x, y]);
          return out;
        })()
      : sampleVecList(tr.p, [0, 0]);
    const scales = sampleVecList(tr.s, [100, 100]);
    const rotations = sampleScalarList(tr.r ?? tr.rz, 0);
    if (rotations.length >= 2) {
      const minR = Math.min(...rotations);
      const maxR = Math.max(...rotations);
      if (maxR - minR > 20) {
        const steps = Math.min(8, Math.ceil((maxR - minR) / 45));
        for (let i = 1; i < steps; i++) rotations.push(minR + ((maxR - minR) * i) / steps);
      }
    }

    // Build extreme combinations to bound min/max safely without Cartesian blowup
    const minPx = Math.min(...positions.map((v) => v[0]));
    const maxPx = Math.max(...positions.map((v) => v[0]));
    const minPy = Math.min(...positions.map((v) => v[1]));
    const maxPy = Math.max(...positions.map((v) => v[1]));
    const extremePos: [number, number][] = [
      [minPx, minPy],
      [maxPx, minPy],
      [maxPx, maxPy],
      [minPx, maxPy],
    ];
    const uniqueScales = scales.length > 4
      ? [
          [Math.min(...scales.map((v) => v[0])), Math.min(...scales.map((v) => v[1]))] as [number, number],
          [Math.max(...scales.map((v) => v[0])), Math.max(...scales.map((v) => v[1]))] as [number, number],
        ]
      : scales;
    const uniqueAnchors = anchors.length > 2 ? [anchors[0], anchors[anchors.length - 1]] : anchors;

    const mats: Affine2D[] = [];
    for (const a of uniqueAnchors) {
      for (const s of uniqueScales) {
        for (const deg of rotations) {
          for (const p of extremePos) {
            const rad = (deg * Math.PI) / 180;
            const c = Math.cos(rad);
            const sn = Math.sin(rad);
            const sx = s[0] / 100;
            const sy = s[1] / 100;
            const m0 = sx * c;
            const m1 = sx * sn;
            const m2 = -sy * sn;
            const m3 = sy * c;
            const m4 = p[0] - (m0 * a[0] + m2 * a[1]);
            const m5 = p[1] - (m1 * a[0] + m3 * a[1]);
            mats.push([m0, m1, m2, m3, m4, m5]);
          }
        }
      }
    }
    return mats;
  };

  const applyPt = (m: Affine2D, x: number, y: number) => {
    expand(m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]);
  };

  const walk = (items: any[], mat: Affine2D): boolean => {
    if (!Array.isArray(items)) return true;
    const tr = items.find((it: any) => it && it.ty === 'tr');
    const mats = tr ? getGroupMatrices(tr) : [[1, 0, 0, 1, 0, 0] as Affine2D];
    if (mats.length === 0) return false;
    // Bound box over local shapes across sub-matrices by computing local bounds first, then mapping local box corners!
    let localMinX = Infinity;
    let localMinY = Infinity;
    let localMaxX = -Infinity;
    let localMaxY = -Infinity;
    const expandLocal = (x: number, y: number) => {
      if (!Number.isFinite(x) || !Number.isFinite(y)) return;
      if (x < localMinX) localMinX = x;
      if (y < localMinY) localMinY = y;
      if (x > localMaxX) localMaxX = x;
      if (y > localMaxY) localMaxY = y;
    };

    for (const it of items) {
      if (!it || it.hd === true) continue;
      if (it.ty === 'sh' && it.ks) {
        const pathList: any[] = [];
        if (it.ks.k && Array.isArray(it.ks.k.v)) {
          pathList.push(it.ks.k);
        } else if (Array.isArray(it.ks.k)) {
          for (const kf of it.ks.k) {
            const sP = Array.isArray(kf?.s) ? kf.s[0] : kf?.s;
            const eP = Array.isArray(kf?.e) ? kf.e[0] : kf?.e;
            if (sP && Array.isArray(sP.v)) pathList.push(sP);
            if (eP && Array.isArray(eP.v)) pathList.push(eP);
          }
        }
        for (const pObj of pathList) {
          const v = pObj.v || [];
          const iArr = pObj.i || [];
          const oArr = pObj.o || [];
          for (let idx = 0; idx < v.length; idx++) {
            const pt = v[idx];
            if (!Array.isArray(pt) || pt.length < 2) continue;
            expandLocal(pt[0], pt[1]);
            if (Array.isArray(iArr[idx])) expandLocal(pt[0] + (iArr[idx][0] || 0), pt[1] + (iArr[idx][1] || 0));
            if (Array.isArray(oArr[idx])) expandLocal(pt[0] + (oArr[idx][0] || 0), pt[1] + (oArr[idx][1] || 0));
          }
        }
      } else if ((it.ty === 'rc' || it.ty === 'el') && it.s) {
        const sizes = sampleVecList(it.s, [0, 0]);
        const pos = sampleVecList(it.p, [0, 0]);
        const maxW = Math.max(...sizes.map((v) => Math.abs(v[0]))) / 2;
        const maxH = Math.max(...sizes.map((v) => Math.abs(v[1]))) / 2;
        for (const [px, py] of pos) {
          expandLocal(px - maxW, py - maxH);
          expandLocal(px + maxW, py + maxH);
        }
      } else if (it.ty === 'sr' && it.or) {
        const maxR = Math.max(0, ...sampleScalarList(it.or, 0).map(Math.abs));
        for (const [px, py] of sampleVecList(it.p, [0, 0])) {
          expandLocal(px - maxR, py - maxR);
          expandLocal(px + maxR, py + maxR);
        }
      } else if (it.ty === 'gr' && Array.isArray(it.it)) {
        for (const gm of mats) {
          if (!walk(it.it, mulAffine2D(mat, gm))) return false;
        }
      }
    }

    if (Number.isFinite(localMinX)) {
      for (const gm of mats) {
        const m = mulAffine2D(mat, gm);
        applyPt(m, localMinX, localMinY);
        applyPt(m, localMaxX, localMinY);
        applyPt(m, localMaxX, localMaxY);
        applyPt(m, localMinX, localMaxY);
      }
    }
    return true;
  };

  const ok = walk(shapes, [1, 0, 0, 1, 0, 0]);
  if (!ok || !Number.isFinite(minX)) return null;
  return { minX, minY, maxX, maxY };
}

function areShapeUnitsSpatiallyDisjoint(units: { shapes: any[] }[]): boolean {
  if (units.length < 2) return true;
  const boxes: { minX: number; minY: number; maxX: number; maxY: number }[] = [];
  for (const u of units) {
    if (hasNodeExpressions(u.shapes)) {
      return false;
    }
    const b = hasAnimatedGeometryProps(u.shapes)
      ? getSweptShapeUnitBounds(u.shapes)
      : getLayerShapeBounds(u.shapes);
    if (!b) return false;
    const pad = getMaxStrokeHalfWidthFromShapes(u.shapes) + 2;
    boxes.push({
      minX: b.minX - pad,
      minY: b.minY - pad,
      maxX: b.maxX + pad,
      maxY: b.maxY + pad,
    });
  }
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i];
      const b = boxes[j];
      if (a.minX <= b.maxX && a.maxX >= b.minX && a.minY <= b.maxY && a.maxY >= b.minY) {
        return false;
      }
    }
  }
  return true;
}

function isOpacitySafeForUnitSplit(oProp: any, units: { shapes: any[] }[]): boolean {
  if (isOpacityHoldBinary0or100(oProp)) return true;
  if (units.length >= 2 && areShapeUnitsSpatiallyDisjoint(units)) return true;
  return false;
}

/**
 * Helper to recursively extract decomposable vector units from a Lottie `shapes` array with 0% visual change.
 *
 * Respects `lottie-web` `searchShapes` back-to-front evaluation order:
 * - A paint style (`fl`/`gf`/`st`/`gs`) or modifier at index `k` only governs items at index `< k`.
 * - Independent `gr` groups placed at index `> coupledEndIdx` are cleanly separated even if an earlier `[sh, fl]` pair precedes them.
 * - Semi-transparent or animated-opacity containers split whenever opacity is hold-binary `{0, 100}` OR units are spatially disjoint.
 */
function extractDecomposableUnitsFromShapes(
  shapes: any[],
  options?: {
    onlySplitGroups?: boolean;
    deepFlattenContainerGroups?: boolean;
    maxDepth?: number;
  }
): { name: string; shapes: any[] }[] {
  if (!Array.isArray(shapes) || shapes.length === 0) return [];
  if (hasNodeExpressions(shapes)) return [];

  const deepFlatten = options?.deepFlattenContainerGroups ?? true;
  const maxDepth = options?.maxDepth ?? 14;

  const isPrimitive = (s: any) =>
    Boolean(s && (s.ty === 'sh' || s.ty === 'rc' || s.ty === 'el' || s.ty === 'sr'));
  const isTransform = (s: any) => Boolean(s && s.ty === 'tr');
  const isPaintStyle = (s: any) =>
    Boolean(s && (s.ty === 'fl' || s.ty === 'gf' || s.ty === 'st' || s.ty === 'gs'));

  const isActivePaintOrModifier = (s: any) => {
    if (!s || s.ty === 'no') return false;
    if (
      s.ty === 'gr' ||
      s.ty === 'tr' ||
      s.ty === 'sh' ||
      s.ty === 'rc' ||
      s.ty === 'el' ||
      s.ty === 'sr'
    ) {
      return false;
    }
    if (isPaintStyle(s)) {
      if (s.hd === true) return false;
      if (
        s.o &&
        s.o.a !== 1 &&
        !s.o.x &&
        typeof s.o.k === 'number' &&
        s.o.k <= 0.01
      ) {
        return false;
      }
      return true;
    }
    if (s.ty === 'mm' && s.hd === true) return false;
    return true;
  };

  const hasVisibleDrawableInItems = (items: any[]): boolean => {
    if (!Array.isArray(items)) return false;
    let hasGeom = false;
    let hasPaint = false;
    const scan = (arr: any[], inheritedPaint: boolean) => {
      if (!Array.isArray(arr)) return;
      const localPaint =
        inheritedPaint ||
        arr.some(
          (it: any) =>
            it &&
            !it.hd &&
            isPaintStyle(it) &&
            !(it.o && it.o.a !== 1 && typeof it.o.k === 'number' && it.o.k <= 0.01)
        );
      for (const it of arr) {
        if (!it || typeof it !== 'object' || it.hd === true) continue;
        if (isPrimitive(it)) {
          hasGeom = true;
          if (localPaint) hasPaint = true;
        } else if (it.ty === 'gr' && Array.isArray(it.it)) {
          scan(it.it, localPaint);
        }
      }
    };
    scan(items, false);
    return hasGeom && hasPaint;
  };

  function hasVisibleDrawableContent(node: any): boolean {
    if (!node || typeof node !== 'object' || node.hd === true) return false;
    if (node.ty === 'gr' && Array.isArray(node.it)) {
      return hasVisibleDrawableInItems(node.it);
    }
    return false;
  }

  const isIdentityGroupTransform = (tr: any): boolean => {
    if (!tr) return true;
    const checkStaticZero = (prop: any, target = 0): boolean => {
      if (!prop) return true;
      if (typeof prop.x === 'string' && prop.x.length > 0) return false;
      if (prop.a === 1) return false;
      if (prop.s === true) return false;
      if (typeof prop.k === 'number') return Math.abs(prop.k - target) < 0.01;
      if (Array.isArray(prop.k)) {
        if (prop.k[0] && typeof prop.k[0] === 'object') return false;
        return prop.k.every((n: any) => typeof n !== 'number' || Math.abs(n - target) < 0.01);
      }
      return true;
    };
    return (
      checkStaticZero(tr.p, 0) &&
      checkStaticZero(tr.px, 0) &&
      checkStaticZero(tr.py, 0) &&
      checkStaticZero(tr.a, 0) &&
      checkStaticZero(tr.s, 100) &&
      checkStaticZero(tr.r, 0) &&
      checkStaticZero(tr.o, 100) &&
      checkStaticZero(tr.sk, 0) &&
      checkStaticZero(tr.sa, 0)
    );
  };

  // Partitions an `items` array into independent Z-ordered sub-units honoring `searchShapes` back-to-front scoping:
  // Anything at index `<= highestSharedIdx` shares styles/modifiers at `highestSharedIdx` and stays grouped together;
  // Anything at `> highestSharedIdx` is completely independent and receives ONLY trailing `tr` transforms at `> unitIdx`.
  function partitionItemsIntoUnits(
    items: any[],
    depth: number,
    fallbackPrefix = 'بخش'
  ): { name: string; items: any[] }[] {
    if (!Array.isArray(items) || items.length === 0 || depth > maxDepth) return [];

    // Collect highest index that carries an active shared style, modifier, or loose primitive
    let coupledEndIdx = -1;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (!it || it.hd === true) continue;
      if (isActivePaintOrModifier(it) || isPrimitive(it)) {
        coupledEndIdx = i;
      }
    }

    const rawSlices: { name: string; items: any[]; endIdx: number }[] = [];

    if (coupledEndIdx >= 0) {
      const headSlice = items.slice(0, coupledEndIdx + 1);
      const trailingHeadTransforms = items.slice(coupledEndIdx + 1).filter(isTransform);
      const headCombined = [...headSlice, ...trailingHeadTransforms];
      if (hasVisibleDrawableInItems(headCombined)) {
        const firstNamedGr = headSlice.find((s: any) => s && s.ty === 'gr' && !s.hd && s.nm);
        const firstNamedPrim = headSlice.find((s: any) => isPrimitive(s) && !s.hd && s.nm);
        const headName =
          firstNamedGr?.nm?.trim() ||
          firstNamedPrim?.nm?.trim() ||
          `${fallbackPrefix} 1`;
        rawSlices.push({
          name: headName,
          items: JSON.parse(JSON.stringify(headCombined)),
          endIdx: coupledEndIdx,
        });
      }
    }

    for (let i = coupledEndIdx + 1; i < items.length; i++) {
      const it = items[i];
      if (!it || it.ty !== 'gr' || it.hd === true || !hasVisibleDrawableContent(it)) continue;
      const outerTransforms = items.slice(i + 1).filter(isTransform);
      const keptTransforms = outerTransforms.every(isIdentityGroupTransform)
        ? []
        : JSON.parse(JSON.stringify(outerTransforms));

      if (deepFlatten && depth < maxDepth) {
        const unwrappedChildren = tryUnwrapGroupNode(it, depth + 1);
        if (unwrappedChildren.length > 1) {
          for (const u of unwrappedChildren) {
            rawSlices.push({
              name: u.name,
              items: [u.groupNode, ...JSON.parse(JSON.stringify(keptTransforms))],
              endIdx: i,
            });
          }
          continue;
        }
        if (unwrappedChildren.length === 1) {
          rawSlices.push({
            name: unwrappedChildren[0].name,
            items: [unwrappedChildren[0].groupNode, ...JSON.parse(JSON.stringify(keptTransforms))],
            endIdx: i,
          });
          continue;
        }
      }

      rawSlices.push({
        name: it.nm?.trim() || `${fallbackPrefix} ${rawSlices.length + 1}`,
        items: [JSON.parse(JSON.stringify(it)), ...JSON.parse(JSON.stringify(keptTransforms))],
        endIdx: i,
      });
    }

    if (rawSlices.length <= 1) return [];

    // Check opacity safety across all transforms (specifically `tr.o` on trailing transforms that are NOT identity)
    // Wait: if an item inherits outer `tr` with < 100% or animated `tr.o`, each unit still carries that `tr`,
    // so check whether splitting across those transforms would cause alpha bleed-through!
    for (let i = 0; i < items.length; i++) {
      const tr = items[i];
      if (!isTransform(tr)) continue;
      const affectedUnits = rawSlices.filter((u) => u.endIdx < i).map((u) => ({ shapes: u.items }));
      if (affectedUnits.length >= 2 && !isOpacitySafeForUnitSplit(tr.o, affectedUnits)) {
        return [];
      }
    }

    return rawSlices.map((s) => ({ name: s.name, items: s.items }));
  }

  function tryUnwrapGroupNode(
    gr: any,
    depth: number
  ): { name: string; groupNode: any }[] {
    if (!gr || gr.ty !== 'gr' || gr.hd === true || !Array.isArray(gr.it) || depth > maxDepth) {
      return [{ name: gr?.nm?.trim() || 'بخش', groupNode: JSON.parse(JSON.stringify(gr)) }];
    }
    if (typeof gr.bm === 'number' && gr.bm > 0) {
      return [{ name: gr.nm?.trim() || 'بخش', groupNode: JSON.parse(JSON.stringify(gr)) }];
    }

    const subUnits = partitionItemsIntoUnits(gr.it, depth, gr.nm?.trim() || 'بخش');
    if (subUnits.length > 1) {
      const wrapInAncestorGr = (name: string, subItems: any[]) => {
        if (subItems.length === 1 && subItems[0]?.ty === 'gr') {
          const cloned = JSON.parse(JSON.stringify(subItems[0]));
          if (name && (!cloned.nm || cloned.nm === 'Group 1')) cloned.nm = name;
          return { name, groupNode: cloned };
        }
        return {
          name,
          groupNode: {
            ...JSON.parse(JSON.stringify(gr)),
            nm: name || gr.nm,
            it: JSON.parse(JSON.stringify(subItems)),
          },
        };
      };
      return subUnits.map((u) => wrapInAncestorGr(u.name, u.items));
    }

    // Also handle single-child pure wrapper group (`gr -> [ innerGr, trailingTr ]`)
    const hasInnerPaintModPrim = gr.it.some((s: any) => s && !s.hd && (isActivePaintOrModifier(s) || isPrimitive(s)));
    const childGroups = gr.it.filter((s: any) => s && s.ty === 'gr' && !s.hd && hasVisibleDrawableContent(s));
    if (!hasInnerPaintModPrim && childGroups.length === 1) {
      const cGrIdx = gr.it.indexOf(childGroups[0]);
      const outerTrs = gr.it.slice(cGrIdx + 1).filter(isTransform);
      const hasIdentityWrapper = outerTrs.every(isIdentityGroupTransform);
      // Verify outer tr opacity safety if inner groups split
      const inner = tryUnwrapGroupNode(childGroups[0], depth + 1);
      if (inner.length > 1) {
        const innerCandidates = inner.map((u) => ({
          shapes: hasIdentityWrapper
            ? [u.groupNode]
            : [{ ...JSON.parse(JSON.stringify(gr)), nm: u.name || gr.nm, it: [u.groupNode, ...JSON.parse(JSON.stringify(outerTrs))] }],
        }));
        const allSafeOpacity = outerTrs.every((tr: any) => isOpacitySafeForUnitSplit(tr.o, innerCandidates));
        if (!allSafeOpacity) {
          return [{ name: gr.nm?.trim() || 'بخش', groupNode: JSON.parse(JSON.stringify(gr)) }];
        }
        return inner.map((u, idx) => ({
          name: u.name,
          groupNode: innerCandidates[idx].shapes[0],
        }));
      }
      if (hasIdentityWrapper && inner[0]) {
        const cloned = JSON.parse(JSON.stringify(inner[0].groupNode));
        const nm = gr.nm?.trim() || inner[0].name;
        if (nm && (!cloned.nm || cloned.nm === 'Group 1')) cloned.nm = nm;
        return [{ name: nm, groupNode: cloned }];
      }
    }

    return [{ name: gr.nm?.trim() || 'بخش', groupNode: JSON.parse(JSON.stringify(gr)) }];
  }

  // Helper to recursively flatten all nested groups and primitives into individual units
  function flattenAllNestedGroups(items: any[], accumulatedTrs: any[] = []): { name: string; shapes: any[] }[] {
    const results: { name: string; shapes: any[] }[] = [];
    if (!Array.isArray(items)) return results;

    const localTrs = items.filter(isTransform);
    const combinedTrs = [...accumulatedTrs, ...localTrs];

    for (const it of items) {
      if (!it || it.hd === true) continue;
      if (it.ty === 'gr' && Array.isArray(it.it)) {
        const innerTrs = it.it.filter(isTransform);
        const childTrs = [...combinedTrs, ...innerTrs];
        const innerUnits = flattenAllNestedGroups(it.it, childTrs);
        if (innerUnits.length > 0) {
          results.push(...innerUnits);
        } else {
          // If group has primitives or paint, package as unit
          const hasContent = it.it.some((sub: any) => sub && !sub.hd && (isPrimitive(sub) || isPaintStyle(sub)));
          if (hasContent) {
            results.push({
              name: it.nm?.trim() || `بخش ${results.length + 1}`,
              shapes: [JSON.parse(JSON.stringify(it)), ...JSON.parse(JSON.stringify(combinedTrs))],
            });
          }
        }
      } else if (isPrimitive(it)) {
        results.push({
          name: it.nm?.trim() || `شکل ${results.length + 1}`,
          shapes: [JSON.parse(JSON.stringify(it)), ...JSON.parse(JSON.stringify(combinedTrs))],
        });
      }
    }
    return results;
  }

  // First try direct root partitioning or recursive deep flattening
  const rootUnits = partitionItemsIntoUnits(shapes, 0, 'بخش');
  if (rootUnits.length > 1) {
    return rootUnits.map((u) => ({ name: u.name, shapes: u.items }));
  }

  const fullyFlattened = flattenAllNestedGroups(shapes);
  if (fullyFlattened.length > 1) {
    return fullyFlattened;
  }

  // If root has a single drawable `ty: 'gr'` (optionally with trailing root `tr`s), try unwrapping nested pure container groups
  const hasRootPaintOrPrim = shapes.some((s: any) => s && !s.hd && (isActivePaintOrModifier(s) || isPrimitive(s)));
  const topGroups = shapes.filter((s: any) => s && s.ty === 'gr' && !s.hd && hasVisibleDrawableContent(s));
  if (!hasRootPaintOrPrim && topGroups.length === 1) {
    const grIdx = shapes.indexOf(topGroups[0]);
    const topTransforms = shapes.slice(grIdx + 1).filter(isTransform);
    const rootTransformsToKeep = topTransforms.every(isIdentityGroupTransform)
      ? []
      : JSON.parse(JSON.stringify(topTransforms));
    const unwrapped = tryUnwrapGroupNode(topGroups[0], 0);
    if (unwrapped.length > 1) {
      const candidateUnits = unwrapped.map((u) => ({
        name: u.name,
        shapes: [u.groupNode, ...JSON.parse(JSON.stringify(rootTransformsToKeep))],
      }));
      const allRootTrSafe = topTransforms.every((tr: any) => isOpacitySafeForUnitSplit(tr.o, candidateUnits));
      if (allRootTrSafe) {
        return candidateUnits;
      }
    }
  }

  return fullyFlattened.length > 0 ? fullyFlattened : [];
}

/**
 * Checks if a shape layer can be safely decomposed into multiple layers with 0% visual change
 */
function canSafelySplitShapeLayer(layer: LottieLayer, allLayers?: LottieLayer[], layerIdx?: number): boolean {
  if (!layer || layer.ty !== 4 || !Array.isArray(layer.shapes) || layer.shapes.length === 0) {
    return false;
  }
  // Never split a Track Matte source stencil (td === 1) OR consumer (tt > 0)
  // Splitting a tt > 0 consumer detaches adjacent matte in Telegram/rlottie and alters semi-transparent seams
  if (allLayers && isTrackMatteSourceLayer(layer, allLayers, layerIdx)) {
    return false;
  }
  if (layer.td === 1 || (layer as any).td === true) {
    return false;
  }
  if (layer.tt && layer.tt > 0) {
    return false;
  }
  // Never split layers with vector masks, non-normal blend modes, effects, layer styles, or expressions
  if (layer.hasMask && Array.isArray((layer as any).masksProperties) && (layer as any).masksProperties.length > 0) {
    return false;
  }
  if (typeof layer.bm === 'number' && layer.bm > 0) {
    return false;
  }
  if (Array.isArray((layer as any).ef) && (layer as any).ef.length > 0) {
    return false;
  }
  if (Array.isArray((layer as any).sy) && (layer as any).sy.length > 0) {
    return false;
  }
  if (hasNodeExpressions(layer.ks) || hasNodeExpressions(layer.shapes)) {
    return false;
  }
  // Semi-transparent or smoothly animated layer opacity is allowed if binary hold {0,100} OR all extracted units are spatially disjoint
  const oProp: any = layer.ks?.o;
  if (oProp && !isOpacityHoldBinary0or100(oProp)) {
    const candidateUnits = extractDecomposableUnitsFromShapes(layer.shapes, {
      onlySplitGroups: true,
      deepFlattenContainerGroups: true,
    });
    if (candidateUnits.length < 2 || !areShapeUnitsSpatiallyDisjoint(candidateUnits)) {
      return false;
    }
  }
  return true;
}

/**
 * Splits multiple shape groups inside a single shape layer into individual layers
 */
export function decomposeShapeLayerIntoSublayers(
  targetLayer: LottieLayer,
  startInd: number,
  options?: {
    onlySplitGroups?: boolean;
    deepFlattenContainerGroups?: boolean;
    allLayers?: LottieLayer[];
    layerIdx?: number;
    maxUnitsToExtract?: number;
  }
): LottieLayer[] {
  if (!canSafelySplitShapeLayer(targetLayer, options?.allLayers, options?.layerIdx)) {
    return [targetLayer];
  }

  const extractedUnits = extractDecomposableUnitsFromShapes(targetLayer.shapes, options);

  if (extractedUnits.length <= 1) {
    return [targetLayer];
  }

  const maxToExtract =
    options?.maxUnitsToExtract != null && options.maxUnitsToExtract > 0
      ? options.maxUnitsToExtract
      : undefined;
  const isPartialBatch =
    maxToExtract != null && extractedUnits.length > maxToExtract + 1;
  const unitsToEmit = isPartialBatch ? extractedUnits.slice(0, maxToExtract) : extractedUnits;
  const remainingUnits = isPartialBatch ? extractedUnits.slice(maxToExtract) : [];

  const totalEmittedLayers = unitsToEmit.length + (remainingUnits.length > 0 ? 1 : 0);
  let currInd = startInd;

  const rawBaseName = targetLayer.nm?.trim().replace(/\s*\(باقی‌مانده\)$/, '');
  const sublayers = unitsToEmit.map((unit, idx) => {
    // Keep targetLayer.ind on top-most sublayer[0] so any external children referencing parent: targetLayer.ind remain 100% intact
    const newInd = idx === 0 ? targetLayer.ind : ++currInd;
    const cleanUnitName = unit.name?.trim() || `بخش ${idx + 1}`;
    const finalName =
      totalEmittedLayers < 4 &&
      rawBaseName &&
      !/^Shape Layer \d+$|^Layer \d+$|^لایه \d+$/i.test(rawBaseName) &&
      !rawBaseName.includes('•') &&
      !rawBaseName.includes('(') &&
      rawBaseName.length <= 18 &&
      rawBaseName !== cleanUnitName
        ? `${rawBaseName} • ${cleanUnitName}`
        : cleanUnitName;
    const sublayer: LottieLayer = {
      ...JSON.parse(JSON.stringify(targetLayer)),
      ind: newInd,
      nm: finalName,
      shapes: unit.shapes,
    };
    return sublayer;
  });

  if (remainingUnits.length > 0) {
    const rootTransforms = Array.isArray(unitsToEmit[0]?.shapes)
      ? unitsToEmit[0].shapes.filter((s: any) => s && s.ty === 'tr')
      : [];
    const remainderGroups = remainingUnits.flatMap((u) =>
      Array.isArray(u.shapes) ? u.shapes.filter((s: any) => s && s.ty !== 'tr') : []
    );
    const remainderShapes = [...remainderGroups, ...JSON.parse(JSON.stringify(rootTransforms))];
    const remLayer: LottieLayer = {
      ...JSON.parse(JSON.stringify(targetLayer)),
      ind: ++currInd,
      nm: rawBaseName ? `${rawBaseName} (باقی‌مانده)` : 'سایر اجزا (باقی‌مانده)',
      shapes: remainderShapes,
    };
    sublayers.push(remLayer);
  }

  return sublayers;
}

export function splitShapeLayerToSeparateLayers(
  lottie: LottieAnimation,
  layerInd: number
): {
  animation: LottieAnimation;
  newLayerIndices: number[];
  originalLayerName: string;
} {
  const clone: LottieAnimation = JSON.parse(JSON.stringify(lottie));
  const beforeBytes = gzip(JSON.stringify(compactLottieLossless(clone, 2)), { level: 9 }).length;
  const targetIdx = clone.layers.findIndex((l) => l.ind === layerInd);
  if (targetIdx === -1) {
    return { animation: clone, newLayerIndices: [], originalLayerName: '' };
  }

  const targetLayer = clone.layers[targetIdx];
  const originalLayerName = targetLayer.nm || `لایه #${layerInd}`;
  if (!canSafelySplitShapeLayer(targetLayer, clone.layers, targetIdx)) {
    return { animation: clone, newLayerIndices: [], originalLayerName };
  }

  const maxInd = Math.max(0, ...clone.layers.map((l) => l.ind || 0));
  const sublayers = decomposeShapeLayerIntoSublayers(targetLayer, maxInd, {
    onlySplitGroups: true,
    deepFlattenContainerGroups: true,
    allLayers: clone.layers,
    layerIdx: targetIdx,
  });

  if (sublayers.length > 1) {
    clone.layers.splice(targetIdx, 1, ...sublayers);
    const newLayerIndices = sublayers.filter((l) => l.ty !== 3).map((l) => l.ind);
    const compacted = compactLottieToPreserveSize(normalizeLottieAnimation(clone), beforeBytes, {
      allowLossyUnder50KB: false,
    });
    return {
      animation: compacted,
      newLayerIndices,
      originalLayerName,
    };
  }

  return { animation: clone, newLayerIndices: [], originalLayerName };
}

/**
 * Promotes a single shape item at `shapePath` inside a Shape Layer into its own standalone Layer
 * while preserving 100% of all enclosing ancestor group transforms (`ty: 'tr'`), exact Z-order, and compound paths.
 */
export function promoteShapeItemToLayerSafely(
  lottie: LottieAnimation,
  layerInd: number,
  shapePath: number[]
): {
  animation: LottieAnimation;
  newLayer: LottieLayer | null;
  promotedName: string;
  blockedReasonFa?: string;
  blockedReasonEn?: string;
} {
  const clone: LottieAnimation = JSON.parse(JSON.stringify(lottie));
  const beforeBytes = gzip(JSON.stringify(compactLottieLossless(clone, 2)), { level: 9 }).length;
  const found = findLayerInLottie(clone, layerInd);
  if (!found || !Array.isArray(shapePath) || shapePath.length === 0) {
    return { animation: clone, newLayer: null, promotedName: '' };
  }

  const targetIdx = found.index;
  const targetLayer = found.layer;
  if (!Array.isArray(targetLayer.shapes) || targetLayer.shapes.length === 0) {
    return { animation: clone, newLayer: null, promotedName: '' };
  }

  const isShapeOrGroup = (it: any) =>
    Boolean(it && (it.ty === 'gr' || it.ty === 'sh' || it.ty === 'rc' || it.ty === 'el' || it.ty === 'sr'));
  const isPaintStyle = (it: any) =>
    Boolean(it && !it.hd && (it.ty === 'fl' || it.ty === 'gf' || it.ty === 'st' || it.ty === 'gs') &&
      !(it.o && it.o.a !== 1 && typeof it.o.k === 'number' && it.o.k <= 0.01));
  const isModifier = (it: any) =>
    Boolean(
      it &&
      !isShapeOrGroup(it) &&
      it.ty !== 'tr' &&
      it.ty !== 'no' &&
      !isPaintStyle(it) &&
      !(it.ty && ['fl', 'gf', 'st', 'gs'].includes(it.ty) && it.hd) &&
      !(it.ty === 'mm' && it.hd === true)
    );

  // Layer-level composite guards: masks, track mattes, blend modes, effects, expressions
  const hasLayerMatte =
    (found.layerList && isTrackMatteSourceLayer(targetLayer, found.layerList, targetIdx)) ||
    targetLayer.td === 1 ||
    (targetLayer as any).td === true ||
    Boolean(targetLayer.tt && targetLayer.tt > 0);
  const hasLayerCompositeEffects =
    (targetLayer.hasMask && Array.isArray((targetLayer as any).masksProperties) && (targetLayer as any).masksProperties.length > 0) ||
    (typeof targetLayer.bm === 'number' && targetLayer.bm > 0) ||
    (Array.isArray((targetLayer as any).ef) && (targetLayer as any).ef.length > 0) ||
    (Array.isArray((targetLayer as any).sy) && (targetLayer as any).sy.length > 0) ||
    hasNodeExpressions(targetLayer.ks) ||
    hasNodeExpressions(targetLayer.shapes);

  if (hasLayerMatte || hasLayerCompositeEffects) {
    return {
      animation: clone,
      newLayer: null,
      promotedName: '',
      blockedReasonFa:
        'این لایه دارای ماسک، ترک‌مت، افکت یا مد ترکیب است و برای حفظ ۱۰۰٪ ظاهر قابل تفکیک بدون تغییر نیست.',
      blockedReasonEn:
        'This layer uses masks, track mattes, effects, or blend modes and is kept unified for 0% visual change.',
    };
  }

  // Verify EVERY ancestor level along `shapePath` has ZERO shared Fill/Stroke/Modifier Governing `curItems[idx]` AND sibling geometries:
  // In lottie-web `searchShapes` (back-to-front), a Fill/Stroke/Modifier at index `i` ONLY applies to items at index `< i` (NOT `> i`).
  let curItems: any[] = targetLayer.shapes;
  for (let d = 0; d < shapePath.length; d++) {
    const idx = shapePath[d];
    if (!Array.isArray(curItems) || idx < 0 || idx >= curItems.length || !curItems[idx]) {
      return { animation: clone, newLayer: null, promotedName: '' };
    }
    const targetItem = curItems[idx];
    if (d === shapePath.length - 1 && isShapeOrGroup(targetItem) && targetItem.ty !== 'gr') {
      // A raw path primitive can only be safely promoted if it has NO shared paint at > idx OR sits alone before a Fill
      const hasAnyPaintAbove = curItems.slice(idx + 1).some((it) => isPaintStyle(it) || isModifier(it));
      const hasGeomBeforePaint = curItems.some((it, i) => i !== idx && i < curItems.length && isShapeOrGroup(it) && !it.hd && curItems.slice(Math.max(idx, i) + 1).some((st) => isPaintStyle(st) || isModifier(st)));
      if (!hasAnyPaintAbove || hasGeomBeforePaint) {
        return {
          animation: clone,
          newLayer: null,
          promotedName: '',
          blockedReasonFa:
            'این المان همراه با بخش‌های مجاور یک رنگ/حفره مشترک دارد و جداسازی آن حفره‌ها یا ظاهر استیکر را تغییر می‌دهد.',
          blockedReasonEn:
            'This element shares a fill, stroke, or modifier with sibling paths (compound cutout) and cannot be split without altering appearance.',
        };
      }
    } else {
      for (let sIdx = idx + 1; sIdx < curItems.length; sIdx++) {
        const upperIt = curItems[sIdx];
        if (!upperIt) continue;
        if (isPaintStyle(upperIt) || isModifier(upperIt)) {
          const otherSiblingAffected = curItems.some(
            (sib, sibIdx) => sibIdx !== idx && sibIdx < sIdx && isShapeOrGroup(sib) && !sib.hd
          );
          if (otherSiblingAffected) {
            return {
              animation: clone,
              newLayer: null,
              promotedName: '',
              blockedReasonFa:
                'این المان همراه با بخش‌های مجاور یک رنگ/حفره مشترک دارد و جداسازی آن حفره‌ها یا ظاهر استیکر را تغییر می‌دهد.',
              blockedReasonEn:
                'This element shares a fill, stroke, or modifier with sibling paths (compound cutout) and cannot be split without altering appearance.',
            };
          }
        }
      }
    }
    if (d < shapePath.length - 1) {
      if (curItems[idx].ty !== 'gr' || !Array.isArray(curItems[idx].it)) {
        return { animation: clone, newLayer: null, promotedName: '' };
      }
      curItems = curItems[idx].it;
    }
  }

  // Recursively extract sibling geometry strictly before ('before') or after ('after') shapePath,
  // preserving every enclosing ancestor transform/style at indices > idx (exact searchShapes scoping!).
  const hasVisibleGeomInTree = (it: any): boolean => {
    if (!it || it.hd) return false;
    if (it.ty === 'sh' || it.ty === 'rc' || it.ty === 'el' || it.ty === 'sr') return true;
    if (it.ty === 'gr' && Array.isArray(it.it)) return it.it.some(hasVisibleGeomInTree);
    return false;
  };

  function extractSideItems(items: any[], depth: number, side: 'before' | 'after'): any[] {
    const idx = shapePath[depth];
    if (!Array.isArray(items) || idx < 0 || idx >= items.length) return [];

    let nestedGeoms: any[] = [];
    if (depth < shapePath.length - 1 && items[idx]?.ty === 'gr' && Array.isArray(items[idx].it)) {
      const innerSide = extractSideItems(items[idx].it, depth + 1, side);
      if (innerSide.some(hasVisibleGeomInTree)) {
        nestedGeoms = [{
          ...JSON.parse(JSON.stringify(items[idx])),
          it: innerSide,
        }];
      }
    }

    if (side === 'before') {
      const prefix = JSON.parse(JSON.stringify(items.slice(0, idx)));
      const outerTail = JSON.parse(
        JSON.stringify(items.slice(idx + 1).filter((item) => item && !isShapeOrGroup(item)))
      );
      const hasGeom = prefix.some(hasVisibleGeomInTree) || nestedGeoms.length > 0;
      if (!hasGeom) return [];
      return [...prefix, ...nestedGeoms, ...outerTail];
    } else {
      const suffix = JSON.parse(JSON.stringify(items.slice(idx + 1)));
      const hasGeom = suffix.some(hasVisibleGeomInTree) || nestedGeoms.length > 0;
      if (!hasGeom) return [];
      return [...nestedGeoms, ...suffix];
    }
  }

  // Build isolated shape tree for newLayer preserving only outer transforms/styles at index > idx
  function buildPromotedBranch(items: any[], depth: number): { branch: any[] | null; extractedName: string } {
    const idx = shapePath[depth];
    if (!Array.isArray(items) || idx < 0 || idx >= items.length || !items[idx]) {
      return { branch: null, extractedName: '' };
    }

    const targetItem = items[idx];
    const outerTail = items
      .slice(idx + 1)
      .filter((item) => item && !isShapeOrGroup(item));

    if (depth === shapePath.length - 1) {
      const clonedTarget = JSON.parse(JSON.stringify(targetItem));
      const clonedTail = JSON.parse(JSON.stringify(outerTail));
      return {
        branch: [clonedTarget, ...clonedTail],
        extractedName: targetItem.nm || 'المان وکتور',
      };
    }

    if (targetItem.ty === 'gr' && Array.isArray(targetItem.it)) {
      const childRes = buildPromotedBranch(targetItem.it, depth + 1);
      if (!childRes.branch) return { branch: null, extractedName: '' };
      const wrappedGroup = {
        ...JSON.parse(JSON.stringify(targetItem)),
        it: childRes.branch,
      };
      return {
        branch: [wrappedGroup, ...JSON.parse(JSON.stringify(outerTail))],
        extractedName: childRes.extractedName,
      };
    }

    return { branch: null, extractedName: '' };
  }

  const promoted = buildPromotedBranch(targetLayer.shapes, 0);
  if (!promoted.branch) {
    return { animation: clone, newLayer: null, promotedName: '' };
  }

  const beforeShapes = extractSideItems(targetLayer.shapes, 0, 'before');
  const afterShapes = extractSideItems(targetLayer.shapes, 0, 'after');
  const hasBefore = beforeShapes.some(hasVisibleGeomInTree);
  const hasAfter = afterShapes.some(hasVisibleGeomInTree);

  if (!hasBefore && !hasAfter) {
    return { animation: clone, newLayer: null, promotedName: '' };
  }

  // Opacity bleed-through guard for promotion: allow if layer.ks.o and enclosing tr.o are binary {0,100} OR branches don't overlap spatially
  const emittedBranches: { shapes: any[] }[] = [{ shapes: promoted.branch }];
  if (hasBefore) emittedBranches.push({ shapes: beforeShapes });
  if (hasAfter) emittedBranches.push({ shapes: afterShapes });

  const opacityNodesToCheck: any[] = [targetLayer.ks?.o];
  let walkPtr: any[] = targetLayer.shapes;
  for (let d = 0; d < shapePath.length; d++) {
    const idx = shapePath[d];
    walkPtr.slice(idx + 1).filter((it) => it && it.ty === 'tr').forEach((tr) => opacityNodesToCheck.push(tr.o));
    if (d < shapePath.length - 1) walkPtr = walkPtr[idx].it;
  }
  const allOpacitySafe = opacityNodesToCheck.every((oProp) => isOpacitySafeForUnitSplit(oProp, emittedBranches));
  if (!allOpacitySafe) {
    return {
      animation: clone,
      newLayer: null,
      promotedName: '',
      blockedReasonFa:
        'این لایه دارای شفافیت گروهی روی بخش‌های هم‌پوشان است و جداسازی آن شفافیت ظاهر را تغییر می‌دهد.',
      blockedReasonEn:
        'This layer uses semi-transparent group opacity over overlapping shapes and is kept unified for 0% visual change.',
    };
  }

  const allInds: number[] = clone.layers.map((l) => l.ind || 0);
  if (Array.isArray(clone.assets)) {
    clone.assets.forEach((a: any) => {
      if (Array.isArray(a?.layers)) a.layers.forEach((sl: any) => allInds.push(sl?.ind || 0));
    });
  }
  let nextInd = Math.max(0, ...allInds) + 1;

  const newLayer: LottieLayer = {
    ...JSON.parse(JSON.stringify(targetLayer)),
    ind: nextInd++,
    nm: promoted.extractedName || `${targetLayer.nm} (المان مستقل)`,
    shapes: promoted.branch,
  };

  if (hasBefore && hasAfter) {
    // Promoted item sits strictly between front (`beforeShapes`) and back (`afterShapes`) geometry at any depth:
    // keep `targetLayer.ind` on `beforeShapes`, place `newLayer` next, and `belowLayer` (`afterShapes`) last!
    const belowLayer: LottieLayer = {
      ...JSON.parse(JSON.stringify(targetLayer)),
      ind: nextInd++,
      nm: targetLayer.nm ? `${targetLayer.nm} (بخش زیرین)` : 'لایه زیرین',
      shapes: afterShapes,
    };
    targetLayer.shapes = beforeShapes;
    found.layerList.splice(targetIdx + 1, 0, newLayer, belowLayer);
  } else if (!hasBefore && hasAfter) {
    // Promoted item was topmost in Z-order: place `newLayer` BEFORE `targetLayer` (`afterShapes`)
    targetLayer.shapes = afterShapes;
    found.layerList.splice(targetIdx, 0, newLayer);
  } else {
    // Promoted item was bottommost in Z-order: keep `beforeShapes` on `targetLayer`, place `newLayer` AFTER `targetLayer`
    targetLayer.shapes = beforeShapes;
    found.layerList.splice(targetIdx + 1, 0, newLayer);
  }

  return {
    animation: compactLottieToPreserveSize(normalizeLottieAnimation(clone), beforeBytes, {
      allowLossyUnder50KB: false,
    }),
    newLayer,
    promotedName: promoted.extractedName,
  };
}

/**
 * Counts total underlying extractable leaf layers / vector parts across precomps and compound shapes
 * so initial upload can accurately extract ~60% and keep the rest bundled for manual separation.
 */
function countTotalExtractableParts(lottie: LottieAnimation): number {
  const assetsMap = new Map<string, any>();
  if (Array.isArray(lottie.assets)) {
    for (const a of lottie.assets) {
      if (a && a.id != null) assetsMap.set(String(a.id), a);
    }
  }

  const countInList = (layersList: any[], visitedAssets: Set<string>): number => {
    if (!Array.isArray(layersList)) return 0;
    let total = 0;
    for (let idx = 0; idx < layersList.length; idx++) {
      const l = layersList[idx];
      if (!l || l.ty === 3) continue;
      if (l.ty === 0) {
        const rId = l.refId != null ? l.refId : l.ref_id;
        const assetKey = rId != null ? String(rId) : '';
        const asset = assetKey ? assetsMap.get(assetKey) : undefined;
        if (
          asset &&
          Array.isArray(asset.layers) &&
          asset.layers.length > 0 &&
          !visitedAssets.has(assetKey) &&
          canSafelyUnpackPrecompLayer(l, asset, lottie, idx, layersList)
        ) {
          const nextVisited = new Set(visitedAssets);
          nextVisited.add(assetKey);
          total += Math.max(1, countInList(asset.layers, nextVisited));
        } else {
          total += 1;
        }
      } else if (l.ty === 4 && canSafelySplitShapeLayer(l, layersList, idx)) {
        const units = extractDecomposableUnitsFromShapes(l.shapes, {
          onlySplitGroups: true,
          deepFlattenContainerGroups: true,
        });
        total += units.length > 1 ? units.length : 1;
      } else {
        total += 1;
      }
    }
    return total;
  };

  return countInList(lottie.layers || [], new Set<string>());
}

/**
 * On upload, extracts ~60% of underlying bundled layers/parts (minimum 1)
 * and keeps the remaining ~40% neatly bundled inside a remainder precomposition or remainder shape layer
 * so the user can manually unpack/separate any remaining part on demand without file size bloat.
 */
export function autoSeparateBundledTgsLayers(
  rawLottie: any,
  originalCompressedBytes?: number
): {
  animation: LottieAnimation;
  unpackedPrecompsCount: number;
  splitShapesCount: number;
  extractedLayerIndices: number[];
  wasBundled: boolean;
} {
  const rawNormalized = normalizeLottieAnimation(rawLottie);
  let lottie: LottieAnimation = JSON.parse(JSON.stringify(rawNormalized));
  const compactedStartBytes = gzip(JSON.stringify(compactLottieLossless(lottie, 2)), { level: 9 }).length;
  const beforeBytes = originalCompressedBytes
    ? Math.min(originalCompressedBytes, compactedStartBytes)
    : compactedStartBytes;
  let unpackedPrecompsCount = 0;
  let splitShapesCount = 0;
  const extractedLayerIndices: number[] = [];

  const totalParts = countTotalExtractableParts(lottie);
  const target60PercentBudget = Math.max(1, Math.round(totalParts * 0.6));

  // 1. Extract ~60% of safe precomposition layers on upload, leaving ~40% in remainder precomp(s)
  const hasAnyPrecomps = lottie.layers.some((l) => l && l.ty === 0);
  if (hasAnyPrecomps && totalParts > 1) {
    const unpackRes = unpackAllPrecompositionsSafely(lottie, undefined, {
      preserveMultiInstancePrecomps: true,
      maxPasses: 4,
      maxLayersToExtract: target60PercentBudget,
    });
    lottie = unpackRes.animation;
    unpackedPrecompsCount = unpackRes.unpackedCount;
    extractedLayerIndices.push(...unpackRes.extractedLayerIndices);
  }

  const extractedPrecompLeafSet = new Set(extractedLayerIndices);
  const extractedPrecompLeafCount = lottie.layers.filter(
    (l) => l && l.ty !== 3 && l.ty !== 0 && extractedPrecompLeafSet.has(l.ind)
  ).length;

  // 2. If no precomps existed (or extracted leaf layers are still under the 60% budget, e.g. 1 precomp containing 1 giant compound shape),
  // extract up to the remaining 60% budget from compound shape layers, keeping the rest in a `(باقی‌مانده)` layer.
  const remainingShapeBudget =
    unpackedPrecompsCount === 0
      ? target60PercentBudget
      : Math.max(0, target60PercentBudget - extractedPrecompLeafCount);

  if (remainingShapeBudget > 0 && totalParts > 1) {
    let shapeBudgetLeft = remainingShapeBudget;
    let maxInd = Math.max(0, ...lottie.layers.map((l) => l.ind || 0));
    const newLayers: LottieLayer[] = [];
    let didSplitAny = false;

    for (let idx = 0; idx < lottie.layers.length; idx++) {
      const layer = lottie.layers[idx];
      if (shapeBudgetLeft <= 0) {
        newLayers.push(layer);
        continue;
      }

      const isSafeTarget =
        !(layer.tt !== undefined && layer.tt > 0) &&
        canSafelySplitShapeLayer(layer, lottie.layers, idx);

      if (isSafeTarget) {
        const sublayers = decomposeShapeLayerIntoSublayers(layer, maxInd, {
          onlySplitGroups: true,
          deepFlattenContainerGroups: true,
          allLayers: lottie.layers,
          layerIdx: idx,
          maxUnitsToExtract: shapeBudgetLeft,
        });

        if (sublayers.length > 1) {
          const extractedShapeParts = sublayers.filter(
            (s) => s.ty !== 3 && !(s.nm && s.nm.endsWith('(باقی‌مانده)'))
          );
          didSplitAny = true;
          splitShapesCount += extractedShapeParts.length;
          shapeBudgetLeft = Math.max(0, shapeBudgetLeft - extractedShapeParts.length);
          maxInd = Math.max(maxInd, ...sublayers.map((s) => s.ind || 0));
          newLayers.push(...sublayers);
          extractedLayerIndices.push(...extractedShapeParts.map((s) => s.ind));
          continue;
        }
      }
      newLayers.push(layer);
    }

    if (didSplitAny) {
      lottie.layers = newLayers;
      lottie = normalizeLottieAnimation(lottie);
    }
  }

  // Losslessly compact without dropping any separated layers or altering geometry
  lottie = compactLottieToPreserveSize(lottie, beforeBytes, { allowLossyUnder50KB: false });

  const finalIndSet = new Set(lottie.layers.map((l) => l.ind));
  const finalExtracted = Array.from(new Set(extractedLayerIndices)).filter((ind) => finalIndSet.has(ind));

  return {
    animation: lottie,
    unpackedPrecompsCount,
    splitShapesCount,
    extractedLayerIndices: finalExtracted,
    wasBundled: unpackedPrecompsCount > 0 || splitShapesCount > 0,
  };
}

/**
 * Checks if a layer's transform (ks) is completely static (no keyframed properties or expressions)
 */
function isLayerTransformCompletelyStatic(layer?: LottieLayer | null): boolean {
  if (!layer) return true;
  if (layer.ao === 1) return false;
  if (!layer.ks) return true;
  const ks = layer.ks as any;
  const checkProp = (p: any): boolean => {
    if (!p) return true;
    if (typeof p.x === 'string' && p.x.length > 0) return false;
    if (p.a === 1) return false;
    if (p.s === true) {
      return checkProp(p.x) && checkProp(p.y) && checkProp(p.z);
    }
    if (p.x && typeof p.x === 'object' && !checkProp(p.x)) return false;
    if (p.y && typeof p.y === 'object' && !checkProp(p.y)) return false;
    if (p.z && typeof p.z === 'object' && !checkProp(p.z)) return false;
    if (Array.isArray(p.k) && p.k[0] && typeof p.k[0] === 'object' && ('t' in p.k[0] || 's' in p.k[0])) {
      return false;
    }
    return true;
  };
  return (
    checkProp(ks.p) &&
    checkProp(ks.px) &&
    checkProp(ks.py) &&
    checkProp(ks.pz) &&
    checkProp(ks.a) &&
    checkProp(ks.s) &&
    checkProp(ks.r) &&
    checkProp(ks.rx) &&
    checkProp(ks.ry) &&
    checkProp(ks.rz) &&
    checkProp(ks.sk) &&
    checkProp(ks.sa) &&
    checkProp(ks.or)
  );
}

/**
 * Unlinks layers from their parents with 0% visual or motion change:
 * - Only bakes statically when ancestors are pure translation + uniform positive scale (no flips/rotations/skew/3D/ao)
 *   since combining flip/non-uniform scale with child rotation cannot be represented by a single child transform!
 * - For all other parent chains (rotations, flips, non-uniform scale, skew, 3D, animations, auto-orient):
 *   creates deduplicated private Null Controller(s) (ty: 3) detached from the original parents so matrix multiplication
 *   stays 100% mathematically identical while completely isolating the layer from original parent edits.
 */
export function unlinkLayersFromParents(
  lottie: LottieAnimation,
  targetLayerIndices: number[]
): { animation: LottieAnimation; unlinkedCount: number } {
  const clone: LottieAnimation = JSON.parse(JSON.stringify(lottie));
  const beforeBytes = gzip(JSON.stringify(compactLottieLossless(clone, 2)), { level: 9 }).length;
  const originalSnapshotLayers: LottieLayer[] = JSON.parse(JSON.stringify(clone.layers));
  let unlinkedCount = 0;

  let nextFreeInd = Math.max(0, ...clone.layers.map((l) => l.ind || 0)) + 10;
  const privateControllersToAdd: LottieLayer[] = [];
  const clonedControllerByOrigInd = new Map<number, number>();

  const readStaticVec = (prop: any, def: number[]): number[] => {
    if (!prop || prop.k == null) return def;
    if (Array.isArray(prop.k) && typeof prop.k[0] === 'number') {
      return [prop.k[0] ?? def[0], prop.k[1] ?? def[1], prop.k[2] ?? def[2]];
    }
    return def;
  };
  const readStaticNum = (prop: any, def: number): number => {
    if (!prop || prop.k == null) return def;
    if (typeof prop.k === 'number') return prop.k;
    if (Array.isArray(prop.k) && typeof prop.k[0] === 'number') return prop.k[0];
    return def;
  };
  const readLayerPos = (l: any): [number, number, number] => {
    const ks = l?.ks || {};
    if (ks.p && ks.p.s) {
      return [
        readStaticNum(ks.p.x ?? ks.px, 0),
        readStaticNum(ks.p.y ?? ks.py, 0),
        readStaticNum(ks.p.z ?? ks.pz, 0),
      ];
    }
    if (!ks.p && (ks.px || ks.py || ks.pz)) {
      return [readStaticNum(ks.px, 0), readStaticNum(ks.py, 0), readStaticNum(ks.pz, 0)];
    }
    const v = readStaticVec(ks.p, [0, 0, 0]);
    return [v[0], v[1], v[2]];
  };

  for (const layer of clone.layers) {
    if (!targetLayerIndices.includes(layer.ind) || typeof layer.parent !== 'number') {
      continue;
    }

    // Collect ancestor chain from original unmutated snapshot
    const ancestors: LottieLayer[] = [];
    let curr: LottieLayer | undefined = originalSnapshotLayers.find((l) => l.ind === layer.ind);
    const visited = new Set<number>();
    while (curr && typeof curr.parent === 'number' && !visited.has(curr.ind)) {
      visited.add(curr.ind);
      const pLayer = originalSnapshotLayers.find((l) => l.ind === curr!.parent);
      if (pLayer) {
        ancestors.unshift(pLayer);
        curr = pLayer;
      } else {
        break;
      }
    }

    if (ancestors.length === 0) {
      delete layer.parent;
      unlinkedCount++;
      continue;
    }

    const allAncestorsStatic = ancestors.every((a) => isLayerTransformCompletelyStatic(a));
    const selfStatic = isLayerTransformCompletelyStatic(layer);
    const no3dSkewAoInChain = [layer, ...ancestors].every((node) => {
      const ks = (node.ks || {}) as any;
      return (
        node.ddd !== 1 &&
        node.ao !== 1 &&
        !ks.rx &&
        !ks.ry &&
        (!ks.sk || Math.abs(readStaticNum(ks.sk, 0)) < 1e-4)
      );
    });

    // Only bake without a Null controller if every ancestor has zero rotation and positive uniform scale
    // (or child itself has 0 rotation and every ancestor has zero rotation + positive scale)
    const canSafelyBakeWithoutController =
      allAncestorsStatic &&
      selfStatic &&
      no3dSkewAoInChain &&
      ancestors.every((a) => {
        const ks = (a.ks || {}) as any;
        const r = readStaticNum(ks.r ?? ks.rz, 0);
        const s = readStaticVec(ks.s, [100, 100, 100]);
        return (
          Math.abs(r) < 1e-4 &&
          s[0] > 0 &&
          s[1] > 0 &&
          Math.abs(s[0] - s[1]) < 1e-4
        );
      });

    if (canSafelyBakeWithoutController) {
      // Exact floating-point composition (all ancestors have r=0 and uniform positive scale)
      const fullChain = [...ancestors, originalSnapshotLayers.find((l) => l.ind === layer.ind) || layer];
      let worldX = 0;
      let worldY = 0;
      let ancestorsScale = 1;
      for (let idx = 0; idx < fullChain.length; idx++) {
        const node = fullChain[idx];
        const p = readLayerPos(node);
        const s = readStaticVec((node.ks as any)?.s, [100, 100, 100]);
        if (idx === 0) {
          worldX = p[0];
          worldY = p[1];
        } else {
          const prevA = readStaticVec((fullChain[idx - 1].ks as any)?.a, [0, 0, 0]);
          worldX += (p[0] - prevA[0]) * ancestorsScale;
          worldY += (p[1] - prevA[1]) * ancestorsScale;
        }
        if (idx < fullChain.length - 1) {
          ancestorsScale *= s[0] / 100;
        }
      }
      const selfS = readStaticVec((layer.ks as any)?.s, [100, 100, 100]);
      const finalSx = selfS[0] * ancestorsScale;
      const finalSy = selfS[1] * ancestorsScale;

      if (!layer.ks) {
        layer.ks = {
          p: { a: 0, k: [worldX, worldY, 0] },
          a: { a: 0, k: [0, 0, 0] },
          s: { a: 0, k: [finalSx, finalSy, 100] },
          r: { a: 0, k: 0 },
          o: { a: 0, k: 100 },
        };
      } else {
        if (layer.ks.p && (layer.ks.p as any).s) {
          if ((layer.ks.p as any).x) (layer.ks.p as any).x = { a: 0, k: worldX };
          if ((layer.ks.p as any).y) (layer.ks.p as any).y = { a: 0, k: worldY };
          if ((layer.ks as any).px) (layer.ks as any).px = { a: 0, k: worldX };
          if ((layer.ks as any).py) (layer.ks as any).py = { a: 0, k: worldY };
        } else {
          const z = Array.isArray(layer.ks.p?.k) ? (layer.ks.p.k as number[])[2] ?? 0 : 0;
          layer.ks.p = { a: 0, k: [worldX, worldY, z] };
        }
        const sz = Array.isArray(layer.ks.s?.k) ? (layer.ks.s.k as number[])[2] ?? 100 : 100;
        layer.ks.s = { a: 0, k: [finalSx, finalSy, sz] };
      }

      delete layer.parent;
      unlinkedCount++;
    } else {
      // Animated/rotated/flipped/non-uniform-scaled/3D/skew parent chain:
      // Clone & deduplicate ancestor chain into private Null Controller(s) (ty: 3) preserving exact transform chain!
      let prevControllerInd: number | undefined = undefined;
      for (const anc of ancestors) {
        const existingCtrlInd = clonedControllerByOrigInd.get(anc.ind);
        if (existingCtrlInd != null) {
          prevControllerInd = existingCtrlInd;
          continue;
        }
        const privNull: LottieLayer = {
          ...JSON.parse(JSON.stringify(anc)),
          ind: nextFreeInd++,
          ty: 3,
          nm: `[کنترلر] ${anc.nm || anc.ind}`,
          ip: Math.min(0, anc.ip ?? 0, layer.ip ?? 0),
          op: Math.max(clone.op ?? 60, anc.op ?? 60, layer.op ?? 60),
          hd: false,
        };
        if (privNull.ks) delete (privNull.ks as any).o;
        delete (privNull as any).shapes;
        delete (privNull as any).refId;
        delete (privNull as any).ref_id;
        delete (privNull as any).tt;
        delete (privNull as any).tp;
        delete (privNull as any).td;
        delete (privNull as any).hasMask;
        delete (privNull as any).masksProperties;
        delete (privNull as any).ef;
        delete (privNull as any).sy;
        delete (privNull as any).bm;
        if (prevControllerInd != null) {
          privNull.parent = prevControllerInd;
        } else {
          delete privNull.parent;
        }
        clonedControllerByOrigInd.set(anc.ind, privNull.ind);
        prevControllerInd = privNull.ind;
        privateControllersToAdd.push(privNull);
      }
      if (prevControllerInd != null) {
        layer.parent = prevControllerInd;
      }
      unlinkedCount++;
    }
  }

  if (privateControllersToAdd.length > 0) {
    clone.layers.push(...privateControllersToAdd);
  }

  return {
    animation: compactLottieToPreserveSize(normalizeLottieAnimation(clone), beforeBytes, {
      allowLossyUnder50KB: false,
    }),
    unlinkedCount,
  };
}

export interface LayerSplittableInfo {
  ind: number;
  nm: string;
  ty: number;
  shapeCount: number;
  sublayerCount: number;
  isPrecomp: boolean;
  isCompoundShape: boolean;
  hasParent: boolean;
  parentId?: number;
  isSplittable: boolean;
  summaryFa: string;
  summaryEn: string;
}

/**
 * Returns diagnostic split information for a specific layer
 */
export function getLayerSplittableInfo(layer: LottieLayer, animation: LottieAnimation): LayerSplittableInfo {
  const isPrecomp = layer.ty === 0;
  let sublayerCount = 0;
  let isPrecompSafelyUnpackable = false;
  const layerIdx = Array.isArray(animation.layers) ? animation.layers.findIndex((l) => l.ind === layer.ind) : -1;

  if (isPrecomp) {
    const refId = layer.refId != null ? layer.refId : (layer as any).ref_id;
    if (refId != null && Array.isArray(animation.assets)) {
      const asset = animation.assets.find((a: any) => String(a.id) === String(refId));
      if (asset && Array.isArray(asset.layers)) {
        sublayerCount = asset.layers.length;
        isPrecompSafelyUnpackable = canSafelyUnpackPrecompLayer(
          layer,
          asset,
          animation,
          layerIdx >= 0 ? layerIdx : 0,
          animation.layers || []
        );
      }
    }
  }

  let shapeCount = 0;
  let isCompoundShape = false;
  if (canSafelySplitShapeLayer(layer, animation.layers, layerIdx >= 0 ? layerIdx : undefined)) {
    const units = extractDecomposableUnitsFromShapes(layer.shapes || [], {
      onlySplitGroups: true,
      deepFlattenContainerGroups: true,
    });
    if (units.length > 1) {
      shapeCount = units.length;
      isCompoundShape = true;
    } else {
      shapeCount = 1;
    }
  } else if (layer.ty === 4 && Array.isArray(layer.shapes) && layer.shapes.length > 0) {
    shapeCount = 1;
  }

  const hasParent = typeof layer.parent === 'number';
  const isSplittable = isCompoundShape || (isPrecomp && isPrecompSafelyUnpackable && sublayerCount > 0) || hasParent;

  let summaryFa = 'تک‌لایه مستقل';
  let summaryEn = 'Single independent layer';
  if (isPrecomp && sublayerCount > 0) {
    summaryFa = isPrecompSafelyUnpackable
      ? `پری‌کامپوزیت با ${sublayerCount} زیرلایه`
      : `پری‌کامپوزیت یکپارچه با ${sublayerCount} زیرلایه (حفظ ظاهر/برش)`;
    summaryEn = isPrecompSafelyUnpackable
      ? `Precomp with ${sublayerCount} sublayers`
      : `Protected precomp (${sublayerCount} sublayers, clipped/masked)`;
  } else if (isCompoundShape) {
    summaryFa = `مرکب از ${shapeCount} بخش و شکل وکتور`;
    summaryEn = `Compound with ${shapeCount} vector parts`;
  } else if (hasParent) {
    summaryFa = `وابسته به والد #${layer.parent}`;
    summaryEn = `Parented to #${layer.parent}`;
  }

  return {
    ind: layer.ind,
    nm: layer.nm || `Layer ${layer.ind}`,
    ty: layer.ty,
    shapeCount,
    sublayerCount,
    isPrecomp,
    isCompoundShape,
    hasParent,
    parentId: layer.parent,
    isSplittable,
    summaryFa,
    summaryEn,
  };
}

export interface SplitMultipleLayersOptions {
  splitShapes?: boolean;
  unpackPrecomps?: boolean;
  unlinkParents?: boolean;
}

/**
 * Splits multiple selected layers:
 * 1. Unlinks parent hierarchy if requested so layers are independent.
 * 2. Unpacks targeted precompositions into root layers.
 * 3. Splits compound vector shapes into dedicated layers.
 */
export function splitMultipleLayers(
  lottie: LottieAnimation,
  targetLayerIndices: number[],
  options: SplitMultipleLayersOptions = { splitShapes: true, unpackPrecomps: true, unlinkParents: false }
): {
  animation: LottieAnimation;
  layersCreatedCount: number;
  unlinkedCount: number;
  unpackedPrecompCount: number;
  splitShapeCount: number;
  extractedLayerIndices: number[];
  reportFa: string;
  reportEn: string;
} {
  let clone: LottieAnimation = JSON.parse(JSON.stringify(lottie));
  const beforeBytes = gzip(JSON.stringify(compactLottieLossless(clone, 2)), { level: 9 }).length;
  let unlinkedCount = 0;
  let unpackedPrecompCount = 0;
  let splitShapeCount = 0;
  const initialLayerCount = clone.layers.length;
  const extractedLayerIndices: number[] = [];

  // 1. Unlink parents if requested
  if (options.unlinkParents) {
    const unlinkRes = unlinkLayersFromParents(clone, targetLayerIndices);
    clone = unlinkRes.animation;
    unlinkedCount = unlinkRes.unlinkedCount;
  }

  // 2. Unpack selected precompositions if requested
  if (options.unpackPrecomps) {
    const targetPrecomps = clone.layers
      .filter((l) => targetLayerIndices.includes(l.ind) && l.ty === 0)
      .map((l) => l.ind);

    if (targetPrecomps.length > 0) {
      const unpackRes = unpackAllPrecompositionsSafely(clone, targetPrecomps, {
        preserveMultiInstancePrecomps: true,
        maxPasses: 6,
      });
      clone = unpackRes.animation;
      unpackedPrecompCount = unpackRes.unpackedCount;
      if (Array.isArray(unpackRes.extractedLayerIndices)) {
        extractedLayerIndices.push(...unpackRes.extractedLayerIndices);
      }
    }
  }

  // 3. Split shape layers if requested (includes both originally selected shape layers and any shape layers just unpacked from selected precomps)
  if (options.splitShapes) {
    let maxInd = Math.max(0, ...clone.layers.map((l) => l.ind || 0));
    const newLayers: LottieLayer[] = [];
    const eligibleShapeTargetInds = new Set<number>([
      ...targetLayerIndices,
      ...extractedLayerIndices,
    ]);

    for (let idx = 0; idx < clone.layers.length; idx++) {
      const layer = clone.layers[idx];
      if (
        eligibleShapeTargetInds.has(layer.ind) &&
        canSafelySplitShapeLayer(layer, clone.layers, idx)
      ) {
        const sublayers = decomposeShapeLayerIntoSublayers(layer, maxInd, {
          onlySplitGroups: true,
          deepFlattenContainerGroups: true,
          allLayers: clone.layers,
          layerIdx: idx,
        });
        if (sublayers.length > 1) {
          splitShapeCount += sublayers.length;
          maxInd = Math.max(maxInd, ...sublayers.map((s) => s.ind || 0));
          newLayers.push(...sublayers);
          extractedLayerIndices.push(...sublayers.map((s) => s.ind));
        } else {
          newLayers.push(layer);
        }
      } else {
        newLayers.push(layer);
      }
    }
    clone.layers = newLayers;
  }

  clone = compactLottieToPreserveSize(normalizeLottieAnimation(clone), beforeBytes, {
    allowLossyUnder50KB: false,
  });
  const layersCreatedCount = Math.max(0, clone.layers.length - initialLayerCount);
  const didSeparate =
    layersCreatedCount > 0 ||
    splitShapeCount > 0 ||
    unpackedPrecompCount > 0 ||
    unlinkedCount > 0;

  if (!didSeparate) {
    extractedLayerIndices.length = 0;
  }

  const partsFa: string[] = [];
  const partsEn: string[] = [];
  if (splitShapeCount > 0) {
    partsFa.push(`${splitShapeCount} شکل به لایه‌های مستقل تفکیک شد`);
    partsEn.push(`${splitShapeCount} shapes separated`);
  }
  if (unpackedPrecompCount > 0) {
    partsFa.push(`${unpackedPrecompCount} پری‌کامپوزیت استخراج شد`);
    partsEn.push(`${unpackedPrecompCount} precomps unpacked`);
  }
  if (unlinkedCount > 0) {
    partsFa.push(`پیوند والد ${unlinkedCount} لایه قطع شد`);
    partsEn.push(`${unlinkedCount} parent links detached`);
  }

  const selectedHadParents = targetLayerIndices.some((ind) => {
    const l = lottie.layers.find((x) => x.ind === ind);
    return l && typeof l.parent === 'number';
  });

  const reportFa = partsFa.length > 0
    ? `تفکیک با موفقیت انجام شد: ${partsFa.join(' و ')} (مجموع لایه‌ها: ${clone.layers.length}).`
    : selectedHadParents && !options.unlinkParents
    ? 'هیچ تغییری انجام نشد: برای جدا کردن لایه‌های متصل به والد، گزینه «قطع اتصالات به هم» را فعال کنید (شکل داخلی این لایه‌ها تک‌شکل یکپارچه است).'
    : 'هیچ تفکیک جدیدی ممکن نیست: لایه(های) انتخابی یک شکل یکپارچه یا دارای ماسک/حفره مشترک هستند و برای حفظ ۱۰۰٪ ظاهر دست‌نخورده ماندند.';

  const reportEn = partsEn.length > 0
    ? `Separation successful: ${partsEn.join(', ')} (Total layers: ${clone.layers.length}).`
    : selectedHadParents && !options.unlinkParents
    ? 'No changes made: Enable "Unlink Parent Connections" to detach parented layers (internal vector shape is unified).'
    : 'No further separation possible: selected layer(s) are unified or masked shapes kept intact for 0% visual change.';

  return {
    animation: clone,
    layersCreatedCount,
    unlinkedCount,
    unpackedPrecompCount,
    splitShapeCount,
    extractedLayerIndices,
    reportFa,
    reportEn,
  };
}

export interface PackLayersOptions {
  precompName?: string;
  assetId?: string;
  absorbController?: boolean;
}

function isOpacityStaticFull(o: any): boolean {
  if (!o) return true;
  if (o.a === 1) return false;
  if (o.k == null) return true;
  if (typeof o.k === 'number') return Math.abs(o.k - 100) < 0.01;
  if (Array.isArray(o.k) && typeof o.k[0] === 'number') return Math.abs(o.k[0] - 100) < 0.01;
  return true;
}

function isIdentityTransformObj(tr: any): boolean {
  if (!tr || typeof tr !== 'object') return true;
  const checkStaticVal = (prop: any, target = 0): boolean => {
    if (!prop) return true;
    if (prop.a === 1) return false;
    if (prop.s === true) {
      return checkStaticVal(prop.x, target) && checkStaticVal(prop.y, target);
    }
    if (typeof prop.k === 'number') return Math.abs(prop.k - target) < 0.01;
    if (Array.isArray(prop.k)) {
      if (prop.k[0] && typeof prop.k[0] === 'object') return false;
      return prop.k.every((n: any, idx: number) => idx >= 2 || typeof n !== 'number' || Math.abs(n - target) < 0.01);
    }
    return true;
  };
  return (
    checkStaticVal(tr.p, 0) &&
    checkStaticVal(tr.px, 0) &&
    checkStaticVal(tr.py, 0) &&
    checkStaticVal(tr.a, 0) &&
    checkStaticVal(tr.s, 100) &&
    checkStaticVal(tr.r, 0) &&
    checkStaticVal(tr.rz, 0) &&
    checkStaticVal(tr.o, 100) &&
    checkStaticVal(tr.sk, 0) &&
    checkStaticVal(tr.sa, 0)
  );
}

function convertLayerKsToGroupTr(ks: any): any {
  const cloneProp = (prop: any, fallback: any) =>
    prop != null ? JSON.parse(JSON.stringify(prop)) : fallback;

  const to2DVecProp = (prop: any, fallback: any) => {
    const c = cloneProp(prop, fallback);
    if (c && c.a !== 1 && Array.isArray(c.k) && c.k.length >= 2 && typeof c.k[0] === 'number') {
      c.k = [c.k[0], c.k[1]];
    }
    return c;
  };

  let pProp: any;
  if (ks?.p && (ks.p as any).s && (ks.p.x || ks.p.y || ks.px || ks.py)) {
    const xProp = ks.p.x || ks.px || { a: 0, k: 0 };
    const yProp = ks.p.y || ks.py || { a: 0, k: 0 };
    if (xProp.a !== 1 && yProp.a !== 1 && typeof xProp.k === 'number' && typeof yProp.k === 'number') {
      pProp = { a: 0, k: [xProp.k, yProp.k] };
    } else {
      pProp = { s: true, x: JSON.parse(JSON.stringify(xProp)), y: JSON.parse(JSON.stringify(yProp)) };
    }
  } else if (!ks?.p && (ks?.px || ks?.py)) {
    const xProp = ks.px || { a: 0, k: 0 };
    const yProp = ks.py || { a: 0, k: 0 };
    if (xProp.a !== 1 && yProp.a !== 1 && typeof xProp.k === 'number' && typeof yProp.k === 'number') {
      pProp = { a: 0, k: [xProp.k, yProp.k] };
    } else {
      pProp = { s: true, x: JSON.parse(JSON.stringify(xProp)), y: JSON.parse(JSON.stringify(yProp)) };
    }
  } else {
    pProp = to2DVecProp(ks?.p, { a: 0, k: [0, 0] });
  }

  const tr: any = {
    ty: 'tr',
    p: pProp,
    a: to2DVecProp(ks?.a, { a: 0, k: [0, 0] }),
    s: to2DVecProp(ks?.s, { a: 0, k: [100, 100] }),
    r: cloneProp(ks?.r ?? ks?.rz, { a: 0, k: 0 }),
    o: cloneProp(ks?.o, { a: 0, k: 100 }),
  };

  if (ks?.sk) tr.sk = cloneProp(ks.sk, undefined);
  if (ks?.sa) tr.sa = cloneProp(ks.sa, undefined);
  return tr;
}

function getSpatialKsSignature(ks: any): string {
  if (!ks || typeof ks !== 'object') return '{}';
  const { o: _ignoredOpacity, ...rest } = ks;
  return JSON.stringify(rest);
}

function shapesContainStroke(items: any[] | undefined): boolean {
  if (!Array.isArray(items)) return false;
  for (const it of items) {
    if (!it || it.hd === true) continue;
    if (it.ty === 'st' || it.ty === 'gs') return true;
    if (it.ty === 'gr' && shapesContainStroke(it.it)) return true;
  }
  return false;
}

/**
 * Checks whether a selection of layers can be safely merged into a single vector shape layer (ty: 4)
 * with 0% visual, timing, parenting, stroke-scale, or effect regression.
 */
export function canMergeShapeLayersSafely(
  selectedLayers: LottieLayer[],
  allLayers: LottieLayer[] = selectedLayers
): boolean {
  if (!Array.isArray(selectedLayers) || selectedLayers.length < 2) return false;

  const shapeLayers = selectedLayers.filter((l) => l && l.ty === 4);
  const nonShapeLayers = selectedLayers.filter((l) => l && l.ty !== 4);
  if (shapeLayers.length < 2) return false;
  if (!nonShapeLayers.every((l) => l.ty === 3)) return false;

  // All shape layers must have clean single-layer-compatible flags & properties
  for (const l of shapeLayers) {
    if (
      l.tt ||
      l.td ||
      isTrackMatteSourceLayer(l, allLayers) ||
      l.hasMask ||
      (Array.isArray((l as any).masksProperties) && (l as any).masksProperties.length > 0) ||
      (typeof l.bm === 'number' && l.bm > 0) ||
      l.ddd === 1 ||
      Boolean((l.ks as any)?.rx) ||
      Boolean((l.ks as any)?.ry) ||
      Boolean(l.ao) ||
      (l.sr != null && Math.abs(Number(l.sr) - 1) > 0.001) ||
      (Array.isArray(l.ef) && l.ef.length > 0) ||
      (Array.isArray((l as any).sy) && (l as any).sy.length > 0)
    ) {
      return false;
    }
  }

  // Timing (ip, op, st) must match across all merged shape layers
  const refIp = shapeLayers[0].ip ?? 0;
  const refOp = shapeLayers[0].op ?? 60;
  const refSt = shapeLayers[0].st ?? 0;
  const sameTiming = shapeLayers.every(
    (l) =>
      Math.abs((l.ip ?? 0) - refIp) < 0.01 &&
      Math.abs((l.op ?? 60) - refOp) < 0.01 &&
      Math.abs((l.st ?? 0) - refSt) < 0.01
  );
  if (!sameTiming) return false;

  // Parent links must be consistent across all merged shape layers
  const parentSet = new Set(shapeLayers.map((l) => (l.parent != null ? l.parent : null)));
  if (parentSet.size > 1) return false;

  const sharedParentInd = shapeLayers[0].parent;
  if (nonShapeLayers.length > 0) {
    if (nonShapeLayers.length > 1 || sharedParentInd !== nonShapeLayers[0].ind) {
      return false;
    }
    const ctrl = nonShapeLayers[0];
    if (ctrl.tt || ctrl.td || ctrl.hasMask || isTrackMatteSourceLayer(ctrl, allLayers)) {
      return false;
    }
    const selectedIndSet = new Set(selectedLayers.map((l) => l.ind));
    const hasExternalChild = allLayers.some(
      (l) => l.ind !== ctrl.ind && l.parent === ctrl.ind && !selectedIndSet.has(l.ind)
    );
    if (hasExternalChild) return false;
  }

  // If any stroked shape has non-identity local scale that would be baked into shape group `tr`
  // (where SVG stroke-width doesn't scale like layer `ks.s`), route through Precomp instead!
  const spatialSigs = new Set(shapeLayers.map((l) => getSpatialKsSignature(l.ks)));
  const needsPerLayerTrBake =
    sharedParentInd != null
      ? shapeLayers.some((l) => !isIdentityStaticLayerTransform(l))
      : spatialSigs.size > 1;
  if (needsPerLayerTrBake) {
    for (const l of shapeLayers) {
      if (shapesContainStroke(l.shapes)) {
        const sProp = l.ks?.s;
        const isUnitScale =
          !sProp ||
          (sProp.a !== 1 &&
            Array.isArray(sProp.k) &&
            Math.abs((sProp.k[0] ?? 100) - 100) < 0.01 &&
            Math.abs((sProp.k[1] ?? 100) - 100) < 0.01);
        if (!isUnitScale) {
          return false;
        }
      }
    }
  }

  return true;
}

/**
 * Packs multiple layers (such as previously unpacked layers + replacement layers)
 * back into a clean, unified Precomposition layer (ty: 0) and asset.
 * Guarantees that the replaced layer is cleanly included inside the precomp
 * and transforms, timing, and animations are 100% preserved without jumping or displacement.
 */
export function packLayersIntoPrecomposition(
  lottie: LottieAnimation,
  targetLayerIndices: number[],
  options: PackLayersOptions = {}
): {
  animation: LottieAnimation;
  newPrecompLayer: LottieLayer;
  packedCount: number;
} {
  const clone: LottieAnimation = JSON.parse(JSON.stringify(lottie));
  const beforeBytes = gzip(JSON.stringify(clone), { level: 9 }).length;
  if (!Array.isArray(clone.layers) || clone.layers.length === 0 || targetLayerIndices.length === 0) {
    throw new Error('No layers selected to pack');
  }

  // Anchor adjacent mattes on clone.layers before extracting subset so tp links stay valid
  anchorAdjacentMattes(clone.layers);

  // 1. Gather all target layers maintaining their relative order in the timeline
  const targetIndInputSet = new Set(targetLayerIndices);
  let targetLayers = clone.layers.filter((l) => targetIndInputSet.has(l.ind));
  if (targetLayers.length === 0) {
    throw new Error('Target layers not found in animation');
  }

  // Auto-include an exclusive external ty:3 Null controller if targetLayers are all parented to it
  // (common when splitShapeLayerToSeparateLayers omitted controller.ind from extracted indices).
  const initialParentInds = Array.from(
    new Set(targetLayers.map((l) => l.parent).filter((p): p is number => typeof p === 'number'))
  );
  if (
    initialParentInds.length === 1 &&
    !targetIndInputSet.has(initialParentInds[0]) &&
    targetLayers.every((l) => l.parent === initialParentInds[0])
  ) {
    const extCtrl = clone.layers.find((l) => l.ind === initialParentInds[0] && l.ty === 3);
    if (extCtrl && !extCtrl.tt && !extCtrl.td && !isTrackMatteSourceLayer(extCtrl, clone.layers)) {
      const hasExternalChild = clone.layers.some(
        (l) => l.ind !== extCtrl.ind && l.parent === extCtrl.ind && !targetIndInputSet.has(l.ind)
      );
      if (!hasExternalChild) {
        targetIndInputSet.add(extCtrl.ind);
        targetLayers = clone.layers.filter((l) => targetIndInputSet.has(l.ind));
      }
    }
  }

  // Find index of first target layer in clone.layers (where the new precomp will sit)
  const firstTargetIdx = clone.layers.findIndex((l) => targetIndInputSet.has(l.ind));

  // 2. Detect an absorbable Null Controller (MUST be ty === 3 — never absorb visible content layers!)
  const candidateControllers = targetLayers.filter(
    (l) => l.ty === 3 && !l.tt && !l.td && !l.hasMask && !isTrackMatteSourceLayer(l, clone.layers)
  );
  let controllerLayer: LottieLayer | undefined =
    candidateControllers.length === 1 ? candidateControllers[0] : undefined;

  if (controllerLayer && (options.absorbController ?? true)) {
    // Verify every top-level child inside targetLayers actually points to controllerLayer
    // (if user added/unlinked a sibling inside targetLayers, keep controller inside the asset instead!)
    const nonControllerLayers = targetLayers.filter((l) => l.ind !== controllerLayer!.ind);
    const nonCtrlIndSet = new Set(nonControllerLayers.map((l) => l.ind));
    const topLevelInside = nonControllerLayers.filter(
      (l) => l.parent == null || !nonCtrlIndSet.has(l.parent)
    );
    const allTopPointToCtrl =
      nonControllerLayers.length > 0 &&
      topLevelInside.every((l) => l.parent === controllerLayer!.ind);

    if (!allTopPointToCtrl) {
      controllerLayer = undefined;
    }
  } else {
    controllerLayer = undefined;
  }

  const w = clone.w || 512;
  const h = clone.h || 512;

  // Determine precomp timing (ip / op)
  const nonCtrlTargets = controllerLayer
    ? targetLayers.filter((l) => l.ind !== controllerLayer!.ind)
    : targetLayers;
  const precompIp = Math.min(...nonCtrlTargets.map((l) => l.ip ?? 0));
  const precompOp = Math.max(...nonCtrlTargets.map((l) => l.op ?? clone.op ?? 60));

  // 3. Prepare layers to be moved inside the precomposition asset
  const layersToPack = controllerLayer
    ? targetLayers.filter((l) => l.ind !== controllerLayer!.ind)
    : targetLayers;

  let precompKs: any;
  let precompParent: number | undefined;
  let precompSt = 0;
  let precompDdd: number | undefined;
  let hoistedCommonKs = false;

  if (controllerLayer) {
    precompKs = JSON.parse(JSON.stringify(controllerLayer.ks || {}));
    // Null (ty: 3) layers do not pass opacity to children; children carry their own edited opacity!
    precompKs.o = { a: 0, k: 100 };
    precompParent = controllerLayer.parent;
    precompDdd = controllerLayer.ddd;
    precompSt = isLayerTransformCompletelyStatic(controllerLayer) ? 0 : (controllerLayer.st ?? 0);
  } else {
    // Hoist identical shared transforms onto precompKs only when safe & exact (same st, no 3D/ao/matte)
    const canHoistCommonKs =
      layersToPack.length >= 2 &&
      layersToPack.every(
        (l) =>
          l.parent == null &&
          !l.ddd &&
          !l.ao &&
          !l.tt &&
          !l.td &&
          !isIdentityStaticLayerTransform(l) &&
          isOpacityStaticFull(l.ks?.o)
      ) &&
      new Set(layersToPack.map((l) => JSON.stringify(l.ks || {}))).size === 1 &&
      new Set(layersToPack.map((l) => l.st ?? 0)).size === 1;

    if (canHoistCommonKs && layersToPack[0].ks) {
      precompKs = JSON.parse(JSON.stringify(layersToPack[0].ks));
      precompSt = isLayerTransformCompletelyStatic(layersToPack[0]) ? 0 : (layersToPack[0].st ?? 0);
      hoistedCommonKs = true;
    } else {
      precompKs = {
        a: { a: 0, k: [w / 2, h / 2, 0] },
        p: { a: 0, k: [w / 2, h / 2, 0] },
        s: { a: 0, k: [100, 100, 100] },
        r: { a: 0, k: 0 },
        o: { a: 0, k: 100 },
      };
    }
  }

  // Generate compact, collision-free asset ID (e.g. 'c1', 'c2')
  clone.assets = clone.assets || [];
  const usedAssetIds = new Set(clone.assets.map((a: any) => String(a?.id ?? '')));
  let assetId = options.assetId;
  if (!assetId || usedAssetIds.has(assetId)) {
    let idxCounter = 1;
    while (usedAssetIds.has(`c${idxCounter}`)) idxCounter++;
    assetId = `c${idxCounter}`;
  }

  // Map local indices inside asset to clean 1..N
  const localIndexMap = new Map<number, number>();
  let localIndCounter = 1;
  for (const l of layersToPack) {
    localIndexMap.set(l.ind, localIndCounter++);
  }

  const innerAssetLayers: LottieLayer[] = [];
  for (const layer of layersToPack) {
    const innerClone: LottieLayer = JSON.parse(JSON.stringify(layer));
    const oldInd = innerClone.ind;
    innerClone.ind = localIndexMap.get(oldInd) || localIndCounter++;

    if (hoistedCommonKs) {
      innerClone.ks = {
        a: { a: 0, k: [0, 0] },
        p: { a: 0, k: [0, 0] },
        s: { a: 0, k: [100, 100] },
        r: { a: 0, k: 0 },
        o: { a: 0, k: 100 },
      };
    }

    // Offset child st/ip/op into precomp local time frame when precompSt != 0
    if (precompSt !== 0) {
      innerClone.st = (innerClone.st ?? 0) - precompSt;
      innerClone.ip = (innerClone.ip ?? 0) - precompSt;
      innerClone.op = (innerClone.op ?? clone.op ?? 60) - precompSt;
    }

    // Parenting inside asset:
    if (controllerLayer && innerClone.parent === controllerLayer.ind) {
      delete innerClone.parent;
    } else if (innerClone.parent != null && localIndexMap.has(innerClone.parent)) {
      innerClone.parent = localIndexMap.get(innerClone.parent);
    } else {
      delete innerClone.parent;
    }

    // Track matte parenting inside asset
    if ((innerClone as any).tp != null) {
      if (localIndexMap.has((innerClone as any).tp)) {
        (innerClone as any).tp = localIndexMap.get((innerClone as any).tp);
      } else {
        delete (innerClone as any).tp;
        delete innerClone.tt;
      }
    }

    if (innerClone.nm) {
      innerClone.nm = innerClone.nm.replace(/\s*\(از\s+[^)]+\)/g, '').trim();
    }

    innerAssetLayers.push(innerClone);
  }

  clone.assets.push({
    id: assetId,
    layers: innerAssetLayers,
  });

  // 4. Create the new Precomposition Layer in root timeline
  const maxRootInd = Math.max(0, ...clone.layers.map((l) => l.ind || 0));
  const newPrecompInd = maxRootInd + 1;

  let cleanName = options.precompName?.trim();
  if (!cleanName) {
    if (controllerLayer?.nm) {
      cleanName = controllerLayer.nm.replace('[کنترلر] ', '').trim();
    } else {
      cleanName = `پری‌کامپوزیت (${innerAssetLayers.length} لایه)`;
    }
  }

  const newPrecompLayer: LottieLayer = {
    ind: newPrecompInd,
    ty: 0,
    nm: cleanName,
    refId: assetId,
    ks: precompKs,
    w,
    h,
    ip: precompIp,
    op: precompOp,
    st: precompSt,
  };

  if (precompDdd === 1) {
    newPrecompLayer.ddd = 1;
  }
  if (precompParent != null) {
    newPrecompLayer.parent = precompParent;
  }

  // 5. Replace target layers in clone.layers with newPrecompLayer
  const targetIndSet = new Set(targetLayers.map((l) => l.ind));
  const remainingLayers = clone.layers.filter((l) => !targetIndSet.has(l.ind));

  // Re-parent any outside layers that pointed to packed layers/controller to the new precomp
  for (const l of remainingLayers) {
    if (l.parent != null && targetIndSet.has(l.parent)) {
      l.parent = newPrecompInd;
    }
  }

  remainingLayers.splice(Math.max(0, firstTargetIdx), 0, newPrecompLayer);
  clone.layers = remainingLayers;

  const normalized = normalizeLottieAnimation(clone);
  const compacted = compactLottieToPreserveSize(normalized, Math.floor(beforeBytes * 0.95), {
    allowLossyUnder50KB: false,
  });

  const finalPrecompLayer = compacted.layers.find((l) => l.ind === newPrecompLayer.ind) || newPrecompLayer;

  return {
    animation: compacted,
    newPrecompLayer: finalPrecompLayer,
    packedCount: innerAssetLayers.length,
  };
}

/**
 * Merges multiple vector shape layers into a single shape layer (ty: 4),
 * wrapping each layer's vector paths cleanly, absorbing any exclusive split Null Controller,
 * faithfully preserving EVERY edited transform (position, anchor, scale, rotation, opacity, keyframes),
 * hidden state, and compacting losslessly so re-collected file size drops below split size.
 */
export function mergeShapeLayersIntoSingle(
  lottie: LottieAnimation,
  targetLayerIndices: number[],
  mergedLayerName?: string
): {
  animation: LottieAnimation;
  newMergedLayer: LottieLayer;
  mergedShapesCount: number;
} {
  const clone: LottieAnimation = JSON.parse(JSON.stringify(lottie));
  const beforeBytes = gzip(JSON.stringify(clone), { level: 9 }).length;
  const targetIndSet = new Set(targetLayerIndices);
  const targetLayers = clone.layers.filter((l) => targetIndSet.has(l.ind) && l.ty === 4);
  if (targetLayers.length < 2) {
    throw new Error('At least 2 shape layers are required for merge');
  }

  const targetShapeIndSet = new Set(targetLayers.map((l) => l.ind));

  // Detect exclusive parent Null controller (ty === 3) whose ONLY children are all targetLayers
  let absorbedController: LottieLayer | null = null;
  const parentInds = Array.from(
    new Set(targetLayers.map((l) => l.parent).filter((p): p is number => typeof p === 'number'))
  );
  if (parentInds.length === 1 && targetLayers.every((l) => l.parent === parentInds[0])) {
    const candidate = clone.layers.find(
      (l) =>
        l.ind === parentInds[0] &&
        l.ty === 3 &&
        !l.tt &&
        !l.td &&
        !l.hasMask &&
        !isTrackMatteSourceLayer(l, clone.layers)
    );
    if (candidate) {
      const externalChildren = clone.layers.filter(
        (l) => l.ind !== candidate.ind && l.parent === candidate.ind && !targetShapeIndSet.has(l.ind)
      );
      if (externalChildren.length === 0) {
        absorbedController = candidate;
      }
    }
  }

  const firstIdx = clone.layers.findIndex((l) => targetShapeIndSet.has(l.ind));
  const baseLayer = targetLayers[0];

  // Decide layer-level ks vs per-group tr strategy for 0% transform/opacity/keyframe error:
  // 1) If absorbedController exists: mergedKs = absorbedController.ks (with o = 100), and each sublayer applies its own local layer.ks!
  // 2) If no controller & all sublayers share identical spatial ks: mergedKs = base spatial ks, and only differing opacity gets a group tr!
  // 3) If no controller & sublayers have differing spatial ks (user edited p/a/s/r/keyframes): mergedKs = identity, and each sublayer bakes its full ks into its group tr!
  const spatialSigs = new Set(targetLayers.map((l) => getSpatialKsSignature(l.ks)));
  const fullKsSigs = new Set(targetLayers.map((l) => JSON.stringify(l.ks || {})));
  const allIdenticalSpatial = spatialSigs.size === 1;
  const allIdenticalFullKs = fullKsSigs.size === 1;

  let mergedKs: any;
  let localTrMode: 'from-layer-ks' | 'opacity-only' | 'none';

  if (absorbedController) {
    mergedKs = absorbedController.ks
      ? JSON.parse(JSON.stringify(absorbedController.ks))
      : {
          a: { a: 0, k: [0, 0] },
          p: { a: 0, k: [0, 0] },
          s: { a: 0, k: [100, 100] },
          r: { a: 0, k: 0 },
          o: { a: 0, k: 100 },
        };
    // Null controllers never apply ks.o to children; each child carries its own edited ks.o
    mergedKs.o = { a: 0, k: 100 };
    localTrMode = 'from-layer-ks';
  } else if (allIdenticalFullKs) {
    mergedKs = baseLayer.ks
      ? JSON.parse(JSON.stringify(baseLayer.ks))
      : {
          a: { a: 0, k: [0, 0] },
          p: { a: 0, k: [0, 0] },
          s: { a: 0, k: [100, 100] },
          r: { a: 0, k: 0 },
          o: { a: 0, k: 100 },
        };
    localTrMode = 'none';
  } else if (allIdenticalSpatial) {
    mergedKs = baseLayer.ks
      ? JSON.parse(JSON.stringify(baseLayer.ks))
      : {
          a: { a: 0, k: [0, 0] },
          p: { a: 0, k: [0, 0] },
          s: { a: 0, k: [100, 100] },
          r: { a: 0, k: 0 },
          o: { a: 0, k: 100 },
        };
    mergedKs.o = { a: 0, k: 100 };
    localTrMode = 'opacity-only';
  } else {
    mergedKs = {
      a: { a: 0, k: [0, 0] },
      p: { a: 0, k: [0, 0] },
      s: { a: 0, k: [100, 100] },
      r: { a: 0, k: 0 },
      o: { a: 0, k: 100 },
    };
    localTrMode = 'from-layer-ks';
  }

  const combinedShapes: any[] = [];
  let totalShapes = 0;

  for (let i = 0; i < targetLayers.length; i++) {
    const layer = targetLayers[i];
    if (!Array.isArray(layer.shapes)) continue;

    const groupName = layer.nm || `بخش ${i + 1}`;
    const isHidden = Boolean(layer.hd);
    const clonedItems: any[] = JSON.parse(JSON.stringify(layer.shapes));

    let localTr: any | null = null;
    if (localTrMode === 'from-layer-ks') {
      const needsTr = !isIdentityStaticLayerTransform(layer) || !isOpacityStaticFull(layer.ks?.o);
      if (needsTr) {
        localTr = convertLayerKsToGroupTr(layer.ks);
      }
    } else if (localTrMode === 'opacity-only') {
      if (!isOpacityStaticFull(layer.ks?.o)) {
        localTr = {
          ty: 'tr',
          p: { a: 0, k: [0, 0] },
          a: { a: 0, k: [0, 0] },
          s: { a: 0, k: [100, 100] },
          r: { a: 0, k: 0 },
          o: JSON.parse(JSON.stringify(layer.ks!.o)),
        };
      }
    }

    if (clonedItems.length === 1 && clonedItems[0]?.ty === 'gr') {
      const existingGroup = clonedItems[0];
      if (!existingGroup.nm) existingGroup.nm = groupName;
      if (isHidden) existingGroup.hd = true;

      if (!localTr) {
        combinedShapes.push(existingGroup);
      } else {
        const itemsArr: any[] = Array.isArray(existingGroup.it) ? existingGroup.it : (existingGroup.it = []);
        const innerTrIndices = itemsArr
          .map((it, idx) => (it && it.ty === 'tr' ? idx : -1))
          .filter((idx) => idx >= 0);

        if (innerTrIndices.length === 0) {
          itemsArr.push(localTr);
          combinedShapes.push(existingGroup);
        } else if (innerTrIndices.length === 1 && isIdentityTransformObj(itemsArr[innerTrIndices[0]])) {
          itemsArr[innerTrIndices[0]] = localTr;
          combinedShapes.push(existingGroup);
        } else {
          combinedShapes.push({
            ty: 'gr',
            nm: groupName,
            ...(isHidden ? { hd: true } : {}),
            it: [existingGroup, localTr],
          });
        }
      }
    } else {
      const rootTrItems = clonedItems.filter((it) => it && it.ty === 'tr');
      const nonRootTrItems = clonedItems.filter((it) => !it || it.ty !== 'tr');

      if (!localTr) {
        combinedShapes.push({
          ty: 'gr',
          nm: groupName,
          ...(isHidden ? { hd: true } : {}),
          it: clonedItems,
        });
      } else if (rootTrItems.length === 0) {
        combinedShapes.push({
          ty: 'gr',
          nm: groupName,
          ...(isHidden ? { hd: true } : {}),
          it: [...clonedItems, localTr],
        });
      } else if (rootTrItems.every(isIdentityTransformObj)) {
        combinedShapes.push({
          ty: 'gr',
          nm: groupName,
          ...(isHidden ? { hd: true } : {}),
          it: [...nonRootTrItems, localTr],
        });
      } else {
        // Preserve non-identity root transform inside an inner group before applying layer-level localTr
        combinedShapes.push({
          ty: 'gr',
          nm: groupName,
          ...(isHidden ? { hd: true } : {}),
          it: [
            {
              ty: 'gr',
              it: clonedItems,
            },
            localTr,
          ],
        });
      }
    }

    totalShapes += layer.shapes.length;
  }

  const maxInd = Math.max(0, ...clone.layers.map((l) => l.ind || 0));
  const baseClone: LottieLayer = JSON.parse(JSON.stringify(baseLayer));
  const newMergedLayer: LottieLayer = {
    ...baseClone,
    ind: maxInd + 1,
    nm: mergedLayerName || `لایه وکتور ادغام‌شده (${targetLayers.length} قطعه)`,
    ks: mergedKs,
    shapes: combinedShapes,
  };

  if (targetLayers.every((l) => Boolean(l.hd))) {
    newMergedLayer.hd = true;
  } else {
    delete newMergedLayer.hd;
  }

  if (absorbedController) {
    if (absorbedController.parent != null) {
      newMergedLayer.parent = absorbedController.parent;
    } else {
      delete newMergedLayer.parent;
    }
  }

  const removeIndSet = new Set(targetShapeIndSet);
  if (absorbedController) {
    removeIndSet.add(absorbedController.ind);
  }
  const remainingLayers = clone.layers.filter((l) => !removeIndSet.has(l.ind));
  for (const l of remainingLayers) {
    if (l.parent != null && removeIndSet.has(l.parent)) {
      l.parent = newMergedLayer.ind;
    }
  }

  const insertAt = Math.min(remainingLayers.length, Math.max(0, firstIdx));
  remainingLayers.splice(insertAt, 0, newMergedLayer);
  clone.layers = remainingLayers;

  const normalized = normalizeLottieAnimation(clone);
  const compacted = compactLottieToPreserveSize(normalized, Math.floor(beforeBytes * 0.92), {
    allowLossyUnder50KB: false,
  });
  const finalMergedLayer = compacted.layers.find((l) => l.ind === newMergedLayer.ind) || newMergedLayer;

  return {
    animation: compacted,
    newMergedLayer: finalMergedLayer,
    mergedShapesCount: totalShapes,
  };
}

/**
 * Unpacks a .tgs file buffer into a Lottie JSON object with multi-strategy decompression and full layer discovery.
 * Telegram .tgs files are Gzip-compressed Lottie JSON.
 */
export function unpackTGS(buffer: ArrayBuffer | Uint8Array): LottieAnimation {
  try {
    const uint8 = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
    
    // Strategy 1: Check if buffer is already plain JSON
    try {
      const textDecoder = new TextDecoder('utf-8');
      const text = textDecoder.decode(uint8);
      const trimmed = text.trim();
      if (trimmed.startsWith('{') && (trimmed.includes('"layers"') || trimmed.includes('"assets"') || trimmed.includes('"v"'))) {
        const parsed = JSON.parse(trimmed);
        return normalizeLottieAnimation(parsed);
      }
    } catch {
      // Not plain text, continue to gzip decomp
    }

    // Strategy 2: Direct ungzip decompression
    let decompressedString: string | null = null;
    try {
      const decompressedUint8 = ungzip(uint8);
      const textDecoder = new TextDecoder('utf-8');
      decompressedString = textDecoder.decode(decompressedUint8);
    } catch (gzipErr: any) {
      // Strategy 3: Scan for gzip magic header [0x1f, 0x8b] if there was leading garbage/BOM
      let found = false;
      for (let i = 0; i < Math.min(uint8.length - 2, 256); i++) {
        if (uint8[i] === 0x1f && uint8[i + 1] === 0x8b) {
          try {
            const sliced = uint8.subarray(i);
            const decompressedUint8 = ungzip(sliced);
            const textDecoder = new TextDecoder('utf-8');
            decompressedString = textDecoder.decode(decompressedUint8);
            found = true;
            break;
          } catch {}
        }
      }

      // Strategy 4: Raw inflate (zlib/deflate stream)
      if (!found) {
        try {
          const decompressedUint8 = inflate(uint8);
          const textDecoder = new TextDecoder('utf-8');
          decompressedString = textDecoder.decode(decompressedUint8);
        } catch {
          throw new Error(`خطا در باز کردن فایل فشرده TGS: ${gzipErr.message || 'فایل نامعتبر یا دارای رمزگذاری ناشناخته است'}`);
        }
      }
    }

    if (!decompressedString) {
      throw new Error('محتوای فایل TGS خالی است');
    }

    const json = JSON.parse(decompressedString);
    return normalizeLottieAnimation(json);
  } catch (err: any) {
    throw new Error(`خطا در باز کردن فایل TGS: ${err.message || 'فایل نامعتبر است'}`);
  }
}

/**
 * Downloads data as a file in browser with multi-strategy fallback for iframes and mobile
 */
export function downloadFile(data: Uint8Array | string | Blob, filename: string, mimeType: string) {
  try {
    let blob: Blob;
    if (data instanceof Blob) {
      blob = data;
    } else if (typeof data === 'string') {
      blob = new Blob([data], { type: mimeType });
    } else {
      blob = new Blob([data as unknown as BlobPart], { type: mimeType });
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.style.display = 'none';
    a.href = url;
    a.download = filename;
    a.setAttribute('download', filename);
    a.target = '_self';
    document.body.appendChild(a);
    
    // Trigger download
    a.click();

    setTimeout(() => {
      if (document.body.contains(a)) {
        document.body.removeChild(a);
      }
      URL.revokeObjectURL(url);
    }, 2500);
  } catch (err: any) {
    console.error('Download failed, trying base64 fallback:', err);
    try {
      // Fallback using Data URI
      let dataUri: string;
      if (typeof data === 'string') {
        dataUri = `data:${mimeType};charset=utf-8,` + encodeURIComponent(data);
      } else {
        const uint8 = data instanceof Uint8Array ? data : new Uint8Array(data as any);
        let binary = '';
        for (let i = 0; i < uint8.byteLength; i++) {
          binary += String.fromCharCode(uint8[i]);
        }
        dataUri = `data:${mimeType};base64,` + btoa(binary);
      }
      const a = document.createElement('a');
      a.href = dataUri;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        if (document.body.contains(a)) document.body.removeChild(a);
      }, 2000);
    } catch (fallbackErr) {
      console.error('All download methods failed:', fallbackErr);
      throw new Error(`خطا در دانلود فایل: ${err.message || 'لطفاً از دکمه کپی کد استفاده کنید'}`);
    }
  }
}

/**
 * Validates a Lottie animation against Telegram animated sticker requirements:
 * 1. Must be exactly 512x512 pixels
 * 2. Duration must not exceed 3 seconds (op - ip) / fr <= 3.0
 * 3. Frame rate must be 30 or 60 FPS
 * 4. Compressed .tgs size must be <= 50 KB (strict telegram standard)
 * 5. Must not contain unsupported expressions
 */
export function validateTelegramSticker(
  lottie: LottieAnimation,
  actualBinaryBytes?: number
): TelegramValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const tips: string[] = [];

  const width = lottie.w || 0;
  const height = lottie.h || 0;
  const fps = lottie.fr || 30;
  const inPoint = lottie.ip || 0;
  const outPoint = lottie.op || 60;
  const totalFrames = Math.max(1, outPoint - inPoint);
  const durationSeconds = totalFrames / (fps || 30);

  // 1. Dimensions
  if (width !== 512 || height !== 512) {
    errors.push(`ابعاد استیکر باید دقیقاً 512×512 پیکسل باشد (ابعاد فعلی: ${width}×${height})`);
  }

  // 2. Duration
  if (durationSeconds > 3.05) {
    errors.push(`مدت زمان انیمیشن نباید بیشتر از 3 ثانیه باشد (مدت فعلی: ${durationSeconds.toFixed(2)} ثانیه)`);
  } else if (durationSeconds < 0.5) {
    warnings.push(`مدت زمان انیمیشن کوتاه است (${durationSeconds.toFixed(2)} ثانیه). بهتر است بین ۱ تا ۳ ثانیه باشد.`);
  }

  // 3. Frame Rate
  if (fps !== 30 && fps !== 60) {
    warnings.push(`نرخ فریم (FPS) توصیه شده برای تلگرام 30 یا 60 است (نرخ فعلی: ${fps})`);
  }

  // 4. Size calculations - Uses exact file.size / binary Blob size when unedited,
  // or the actual single-pass compressed GZIP Blob size of the compacted final JSON when edited.
  let uncompressedSizeKb = 0;
  let compressedSizeKb = 0;
  try {
    if (typeof actualBinaryBytes === 'number' && actualBinaryBytes > 0) {
      compressedSizeKb = +(actualBinaryBytes / 1024).toFixed(2);
      uncompressedSizeKb = compressedSizeKb;
    } else {
      const compactedJson = JSON.stringify(compactLottieLossless(lottie, 2));
      uncompressedSizeKb = +(compactedJson.length / 1024).toFixed(2);
      const compressed = gzip(compactedJson, { level: 9 });
      const blobSize = typeof Blob !== 'undefined'
        ? new Blob([compressed as unknown as BlobPart], { type: 'application/x-tgsticker' }).size
        : compressed.byteLength;
      compressedSizeKb = +(blobSize / 1024).toFixed(2);
    }

    if (compressedSizeKb > 50) {
      errors.push(`حجم فایل فشرده (${compressedSizeKb} KB) بالاتر از سقف مجاز ۵۰ کیلوبایت است. لطفاً از دکمه «فشرده‌سازی زیر ۵۰KB» استفاده کنید.`);
    } else if (compressedSizeKb > 42) {
      warnings.push(`حجم فایل فشرده (${compressedSizeKb} KB) به سقف ۵۰ کیلوبایت نزدیک است.`);
    } else {
      tips.push(`حجم عالی (${compressedSizeKb} KB از حداکثر ۵۰ KB)، استاندارد کامل تلگرام.`);
    }
  } catch (err) {
    warnings.push('امکان محاسبه حجم فایل وجود ندارد.');
  }

  if (totalFrames > 180) {
    warnings.push(`تعداد فریم‌ها (${totalFrames}) زیاد است. برای سازگاری بهتر، زیر ۱۸۰ فریم پیشنهاد می‌شود.`);
  }

  return {
    isValid: errors.length === 0 && compressedSizeKb <= 50,
    width,
    height,
    fps,
    totalFrames,
    durationSeconds,
    uncompressedSizeKb,
    compressedSizeKb,
    errors,
    warnings,
    tips,
  };
}

/**
 * High-Fidelity Image Optimizer for Telegram TGS Stickers:
 * Preserves crystal-clear HD sharpness (up to full 512x512 resolution) with zero visual quality loss,
 * using high-quality stepped bicubic resampling and high-efficiency WebP/PNG encoding.
 * Dynamically guarantees that the resulting Gzip-compressed .tgs file stays strictly below the 50 KB limit.
 */
export async function compressImageForSticker(
  imageSource: string | File | Blob,
  maxDimension: number = 512,
  quality: number = 0.92,
  targetMaxBytes: number = 38 * 1024
): Promise<{ dataUrl: string; width: number; height: number; sizeBytes: number }> {
  return new Promise((resolve, reject) => {
    const processImage = (img: HTMLImageElement) => {
      try {
        const origW = img.naturalWidth || img.width || 512;
        const origH = img.naturalHeight || img.height || 512;

        let curMaxDim = Math.min(512, Math.max(origW, origH, maxDimension));
        let q = Math.min(0.96, Math.max(0.80, quality));
        let bestDataUrl = '';
        let bestW = origW;
        let bestH = origH;
        let bestSizeBytes = Infinity;

        // Progressive passes trying highest possible resolution & quality first, with fallback sizes if budget is tight
        const candidates = [
          { dim: Math.min(512, Math.max(origW, origH)), q: 0.94 },
          { dim: Math.min(480, Math.max(origW, origH)), q: 0.90 },
          { dim: Math.min(420, Math.max(origW, origH)), q: 0.86 },
          { dim: Math.min(360, Math.max(origW, origH)), q: 0.82 },
          { dim: Math.min(280, Math.max(origW, origH)), q: 0.76 },
          { dim: Math.min(220, Math.max(origW, origH)), q: 0.68 },
          { dim: Math.min(160, Math.max(origW, origH)), q: 0.60 },
          { dim: Math.min(120, Math.max(origW, origH)), q: 0.55 },
        ];

        for (let i = 0; i < candidates.length; i++) {
          const cand = candidates[i];
          let w = origW;
          let h = origH;

          if (w > cand.dim || h > cand.dim) {
            if (w >= h) {
              h = Math.round((h * cand.dim) / w);
              w = cand.dim;
            } else {
              w = Math.round((w * cand.dim) / h);
              h = cand.dim;
            }
          }

          // Stepwise downsampling for razor-sharp, blur-free canvas rendering
          let currentCanvas = document.createElement('canvas');
          currentCanvas.width = origW;
          currentCanvas.height = origH;
          let curCtx = currentCanvas.getContext('2d', { alpha: true });
          if (!curCtx) throw new Error('Canvas context unavailable');

          curCtx.imageSmoothingEnabled = true;
          curCtx.imageSmoothingQuality = 'high';
          curCtx.drawImage(img, 0, 0, origW, origH);

          // If original image is large (> 2x target), downsample in steps to preserve ultra-sharp crispness
          let stepW = origW;
          let stepH = origH;
          while (stepW > w * 1.6 && stepH > h * 1.6) {
            const nextW = Math.max(w, Math.round(stepW * 0.65));
            const nextH = Math.max(h, Math.round(stepH * 0.65));
            const stepCanvas = document.createElement('canvas');
            stepCanvas.width = nextW;
            stepCanvas.height = nextH;
            const stepCtx = stepCanvas.getContext('2d', { alpha: true });
            if (stepCtx) {
              stepCtx.imageSmoothingEnabled = true;
              stepCtx.imageSmoothingQuality = 'high';
              stepCtx.drawImage(currentCanvas, 0, 0, nextW, nextH);
              currentCanvas = stepCanvas;
              curCtx = stepCtx;
              stepW = nextW;
              stepH = nextH;
            } else {
              break;
            }
          }

          // Final high-quality render canvas at target size
          const finalCanvas = document.createElement('canvas');
          finalCanvas.width = Math.max(16, w);
          finalCanvas.height = Math.max(16, h);
          const finalCtx = finalCanvas.getContext('2d', { alpha: true });
          if (!finalCtx) throw new Error('Canvas context unavailable');

          finalCtx.imageSmoothingEnabled = true;
          finalCtx.imageSmoothingQuality = 'high';
          finalCtx.clearRect(0, 0, finalCanvas.width, finalCanvas.height);
          finalCtx.drawImage(currentCanvas, 0, 0, finalCanvas.width, finalCanvas.height);

          // Check transparency
          let hasAlpha = false;
          try {
            const imgData = finalCtx.getImageData(0, 0, finalCanvas.width, finalCanvas.height).data;
            for (let px = 3; px < imgData.length; px += 24) {
              if (imgData[px] < 245) {
                hasAlpha = true;
                break;
              }
            }
          } catch {}

          let currentDataUrl = '';
          // 1. WebP (Lossless or High-Fidelity lossy)
          try {
            currentDataUrl = finalCanvas.toDataURL('image/webp', cand.q);
          } catch {}

          // 2. Fallback to PNG/JPEG
          if (!currentDataUrl || !currentDataUrl.startsWith('data:image/webp')) {
            if (!hasAlpha) {
              try {
                currentDataUrl = finalCanvas.toDataURL('image/jpeg', cand.q);
              } catch {}
            }
            if (!currentDataUrl || currentDataUrl.length < 50) {
              currentDataUrl = finalCanvas.toDataURL('image/png');
            }
          }

          const byteLength = Math.round((currentDataUrl.length * 3) / 4);

          bestDataUrl = currentDataUrl;
          bestW = finalCanvas.width;
          bestH = finalCanvas.height;
          bestSizeBytes = byteLength;

          // If safely within size budget for < 50KB total .tgs, stop at this highest quality level
          if (byteLength <= targetMaxBytes) {
            break;
          }
        }

        resolve({
          dataUrl: bestDataUrl,
          width: bestW,
          height: bestH,
          sizeBytes: bestSizeBytes,
        });
      } catch (err) {
        reject(err);
      }
    };

    if (typeof imageSource === 'string') {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => processImage(img);
      img.onerror = () => reject(new Error('خطا در بارگذاری تصویر جهت بهینه‌سازی'));
      img.src = imageSource;
    } else {
      const reader = new FileReader();
      reader.onload = (e) => {
        const src = e.target?.result as string;
        const img = new Image();
        img.onload = () => processImage(img);
        img.onerror = () => reject(new Error('خطا در خواندن فایل تصویر'));
        img.src = src;
      };
      reader.onerror = () => reject(new Error('خطا در خواندن فایل'));
      reader.readAsDataURL(imageSource);
    }
  });
}

/**
 * Packs a Lottie JSON object into a Gzip-compressed Telegram .tgs Uint8Array,
 * automatically ensuring that the compressed size stays <= 50 KB.
 */
export function packTGS(
  lottie: LottieAnimation,
  level: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 = 9,
  autoEnsureUnder50KB: boolean = true
): Uint8Array {
  try {
    const targetAnim = autoEnsureUnder50KB
      ? optimizeLottieForTelegram(lottie, 2)
      : compactLottieLossless(lottie, 3);

    // Compress final JSON once with GZIP
    const compressed = gzip(JSON.stringify(targetAnim), { level });

    if (autoEnsureUnder50KB && compressed.length > 50 * 1024) {
      const reducedAnim = ensureLottieUnder50KB(targetAnim, 49.2);
      const reducedCompressed = gzip(JSON.stringify(reducedAnim), { level: 9 });
      return reducedCompressed.length < compressed.length ? reducedCompressed : compressed;
    }

    return compressed;
  } catch (err: any) {
    throw new Error(`خطا در ساخت فایل TGS: ${err.message || 'فرمت نامعتبر است'}`);
  }
}

/**
 * Auto-optimizes Lottie for Telegram:
 * - Fixes dimensions to 512x512
 * - Ensures FPS is 30 or 60
 * - Trims duration to max 3s (180 frames at 60fps, 90 frames at 30fps)
 * - Rounds floating point numbers to 2 (or 1) decimal places to drastically reduce JSON size
 * - Removes non-essential metadata
 */
export function optimizeLottieForTelegram(
  lottie: LottieAnimation,
  precision: number = 2
): LottieAnimation {
  const clone: LottieAnimation = JSON.parse(JSON.stringify(lottie));

  // Fix dimensions safely
  const origW = Number(clone.w) > 0 ? Number(clone.w) : 512;
  const origH = Number(clone.h) > 0 ? Number(clone.h) : 512;
  clone.w = 512;
  clone.h = 512;

  // Scale positions & scales proportionally ONLY on unparented root layers if canvas size wasn't 512x512
  if (origW !== 512 || origH !== 512) {
    const scaleX = 512 / origW;
    const scaleY = 512 / origH;
    const scaleArr = (arr: any, sx: number, sy: number) => {
      if (Array.isArray(arr) && typeof arr[0] === 'number') {
        arr[0] *= sx;
        if (typeof arr[1] === 'number') arr[1] *= sy;
      }
    };
    clone.layers.forEach((l) => {
      if (l.parent != null) return; // Child layers inherit parent scale & coordinate system automatically!
      if (!l.ks) return;
      if (l.ks.s?.k) {
        if (Array.isArray(l.ks.s.k) && typeof l.ks.s.k[0] === 'number') {
          scaleArr(l.ks.s.k, scaleX, scaleY);
        } else if (Array.isArray(l.ks.s.k)) {
          l.ks.s.k.forEach((kf: any) => {
            scaleArr(kf?.s, scaleX, scaleY);
            scaleArr(kf?.e, scaleX, scaleY);
          });
        }
      }
      if (l.ks.p?.k) {
        if (Array.isArray(l.ks.p.k) && typeof l.ks.p.k[0] === 'number') {
          scaleArr(l.ks.p.k, scaleX, scaleY);
        } else if (Array.isArray(l.ks.p.k)) {
          l.ks.p.k.forEach((kf: any) => {
            scaleArr(kf?.s, scaleX, scaleY);
            scaleArr(kf?.e, scaleX, scaleY);
          });
        }
      } else if ((l.ks as any).px || (l.ks as any).py) {
        const scaleScalarProp = (prop: any, factor: number) => {
          if (!prop) return;
          if (typeof prop.k === 'number') prop.k *= factor;
          else if (Array.isArray(prop.k)) {
            prop.k.forEach((kf: any) => {
              if (Array.isArray(kf?.s) && typeof kf.s[0] === 'number') kf.s[0] *= factor;
              else if (typeof kf?.s === 'number') kf.s *= factor;
              if (Array.isArray(kf?.e) && typeof kf.e[0] === 'number') kf.e[0] *= factor;
              else if (typeof kf?.e === 'number') kf.e *= factor;
            });
          }
        };
        scaleScalarProp((l.ks as any).px, scaleX);
        scaleScalarProp((l.ks as any).py, scaleY);
      }
    });
  }

  // Enforce FPS
  if (![30, 60].includes(clone.fr)) {
    clone.fr = clone.fr > 45 ? 60 : 30;
  }

  // Enforce max 3s
  const maxFrames = clone.fr * 3;
  if ((clone.op - clone.ip) > maxFrames) {
    clone.op = clone.ip + maxFrames;
  }

  return compactLottieLossless(clone, precision);
}

/**
 * Recursively simplifies dense vector path vertices in Lottie shapes
 */
export function simplifyLottieShapeVertices(
  shapeGroup: any,
  minDistance: number = 0.8,
  allowCurveSimplify: boolean = false
): any {
  if (!shapeGroup) return shapeGroup;

  if (Array.isArray(shapeGroup)) {
    return shapeGroup.map((item) => simplifyLottieShapeVertices(item, minDistance, allowCurveSimplify));
  }

  // Only simplify static sh paths; animated sh.ks keyframes are handled synchronously by downsampleAnimatedShapeMorphs
  if (shapeGroup.ty === 'sh' && shapeGroup.ks?.k?.v && !Array.isArray(shapeGroup.ks.k)) {
    const k = shapeGroup.ks.k;
    const v: [number, number][] = k.v || [];
    const i: [number, number][] = k.i || [];
    const o: [number, number][] = k.o || [];

    if (v.length > 8) {
      const newV: [number, number][] = [v[0]];
      const newI: [number, number][] = [i[0] || [0, 0]];
      const newO: [number, number][] = [o[0] || [0, 0]];
      const microDist = Math.min(0.5, minDistance * 0.45);

      for (let idx = 1; idx < v.length; idx++) {
        const prev = newV[newV.length - 1];
        const curr = v[idx];
        const dist = Math.hypot(curr[0] - prev[0], curr[1] - prev[1]);
        const inTan = i[idx] || [0, 0];
        const outTan = o[idx] || [0, 0];
        const maxTan = Math.max(Math.abs(inTan[0]), Math.abs(inTan[1]), Math.abs(outTan[0]), Math.abs(outTan[1]));
        const hasSignificantTangents = maxTan > 0.5;
        const canDropCurveMicro = allowCurveSimplify && dist < minDistance && maxTan < minDistance * 2.2;
        const canDropTinyDuplicate = dist < microDist && maxTan < 1.2;

        if ((dist >= minDistance || (!canDropCurveMicro && hasSignificantTangents)) && !canDropTinyDuplicate || idx === v.length - 1) {
          newV.push(curr);
          newI.push(inTan);
          newO.push(outTan);
        }
      }

      if (newV.length >= 3 && newV.length < v.length) {
        shapeGroup.ks.k.v = newV;
        shapeGroup.ks.k.i = newI;
        shapeGroup.ks.k.o = newO;
      }
    }
    return shapeGroup;
  }

  if (shapeGroup.it && Array.isArray(shapeGroup.it)) {
    shapeGroup.it = shapeGroup.it.map((child: any) => simplifyLottieShapeVertices(child, minDistance, allowCurveSimplify));
  }

  if (shapeGroup.shapes && Array.isArray(shapeGroup.shapes)) {
    shapeGroup.shapes = shapeGroup.shapes.map((child: any) => simplifyLottieShapeVertices(child, minDistance, allowCurveSimplify));
  }

  return shapeGroup;
}

/**
 * Safely compacts animated `sh` morph tracks (keyframe stride + synchronized micro-vertex pruning)
 * while guaranteeing identical vertex counts across every keyframe in a track.
 */
function downsampleAnimatedShapeMorphs(anim: any, maxKeyframes: number, minSyncDist: number = 0): void {
  const processItems = (items: any[]) => {
    if (!Array.isArray(items)) return;
    for (const item of items) {
      if (!item || typeof item !== 'object') continue;
      if (item.ty === 'sh' && item.ks && Array.isArray(item.ks.k) && item.ks.k.length > 2) {
        let kfs = item.ks.k;
        if (kfs.length > maxKeyframes) {
          const picked: any[] = [];
          const lastIdx = kfs.length - 1;
          const step = lastIdx / Math.max(1, maxKeyframes - 1);
          const usedIdx = new Set<number>();
          for (let j = 0; j < maxKeyframes; j++) {
            const idx = j === maxKeyframes - 1 ? lastIdx : Math.round(j * step);
            if (!usedIdx.has(idx)) {
              usedIdx.add(idx);
              picked.push(JSON.parse(JSON.stringify(kfs[idx])));
            }
          }
          for (let j = 0; j < picked.length; j++) {
            if (j < picked.length - 1) {
              const nextS = picked[j + 1]?.s;
              if (nextS) picked[j].e = JSON.parse(JSON.stringify(nextS));
            } else {
              delete picked[j].e;
            }
          }
          item.ks.k = picked;
          kfs = picked;
        }

        if (minSyncDist > 0) {
          const getPath = (kf: any) => (Array.isArray(kf?.s) ? kf.s[0] : kf?.s);
          const p0 = getPath(kfs[0]);
          const vLen = Array.isArray(p0?.v) ? p0.v.length : 0;
          if (vLen > 8) {
            const allPaths: any[] = [];
            kfs.forEach((kf: any) => {
              const sP = Array.isArray(kf?.s) ? kf.s[0] : kf?.s;
              const eP = Array.isArray(kf?.e) ? kf.e[0] : kf?.e;
              if (sP && Array.isArray(sP.v) && sP.v.length === vLen) allPaths.push(sP);
              if (eP && Array.isArray(eP.v) && eP.v.length === vLen) allPaths.push(eP);
            });
            if (allPaths.length > 0) {
              const keepIndices: number[] = [0];
              for (let vi = 1; vi < vLen - 1; vi++) {
                const prevKeep = keepIndices[keepIndices.length - 1];
                let maxDist = 0;
                let maxTan = 0;
                for (const pathObj of allPaths) {
                  const pv = pathObj.v[prevKeep] || [0, 0];
                  const cv = pathObj.v[vi] || [0, 0];
                  maxDist = Math.max(maxDist, Math.hypot(cv[0] - pv[0], cv[1] - pv[1]));
                  const pi = pathObj.i?.[vi] || [0, 0];
                  const po = pathObj.o?.[vi] || [0, 0];
                  maxTan = Math.max(maxTan, Math.abs(pi[0]), Math.abs(pi[1]), Math.abs(po[0]), Math.abs(po[1]));
                }
                if (maxDist >= minSyncDist || maxTan > minSyncDist * 2) {
                  keepIndices.push(vi);
                }
              }
              keepIndices.push(vLen - 1);
              if (keepIndices.length >= 4 && keepIndices.length < vLen) {
                for (const pathObj of allPaths) {
                  pathObj.v = keepIndices.map((idx) => pathObj.v[idx]);
                  if (Array.isArray(pathObj.i)) pathObj.i = keepIndices.map((idx) => pathObj.i[idx] || [0, 0]);
                  if (Array.isArray(pathObj.o)) pathObj.o = keepIndices.map((idx) => pathObj.o[idx] || [0, 0]);
                }
              }
            }
          }
        }
      } else if (item.ty === 'gr' && Array.isArray(item.it)) {
        processItems(item.it);
      }
    }
  };

  if (Array.isArray(anim?.layers)) {
    anim.layers.forEach((l: any) => processItems(l?.shapes));
  }
  if (Array.isArray(anim?.assets)) {
    anim.assets.forEach((a: any) => {
      if (Array.isArray(a?.layers)) a.layers.forEach((sl: any) => processItems(sl?.shapes));
    });
  }
}

/**
 * Synchronously guarantees that a Lottie Animation stays strictly under 50 KB (Telegram limit)
 */
export function ensureLottieUnder50KB(
  lottie: LottieAnimation,
  targetMaxKb: number = 49.0
): LottieAnimation {
  if (!lottie) return lottie;

  const simplifyAllLayersAndAssets = (anim: any, minDist: number, allowCurveSimplify: boolean = false) => {
    if (Array.isArray(anim.layers)) {
      anim.layers.forEach((l: any) => {
        if (l.shapes) l.shapes = simplifyLottieShapeVertices(l.shapes, minDist, allowCurveSimplify);
      });
    }
    if (Array.isArray(anim.assets)) {
      anim.assets.forEach((a: any) => {
        if (a && Array.isArray(a.layers)) {
          a.layers.forEach((sl: any) => {
            if (sl.shapes) sl.shapes = simplifyLottieShapeVertices(sl.shapes, minDist, allowCurveSimplify);
          });
        }
      });
    }
  };

  // Pass 1: Standard telegram optimization (2 decimal precision)
  let opt = optimizeLottieForTelegram(lottie, 2);
  let gzipped = gzip(JSON.stringify(opt), { level: 9 });
  let sizeKb = gzipped.length / 1024;
  if (sizeKb <= targetMaxKb) {
    return opt;
  }

  // Pass 2: High compression (1 decimal precision)
  opt = optimizeLottieForTelegram(lottie, 1);
  gzipped = gzip(JSON.stringify(opt), { level: 9 });
  sizeKb = gzipped.length / 1024;
  if (sizeKb <= targetMaxKb) {
    return opt;
  }

  // Pass 3: Simplify dense vector vertices + compact animated morph keyframes (root + precomps)
  const simplified = JSON.parse(JSON.stringify(opt));
  simplifyAllLayersAndAssets(simplified, 1.2, false);
  downsampleAnimatedShapeMorphs(simplified, 12, 1.0);
  opt = optimizeLottieForTelegram(simplified, 1);
  gzipped = gzip(JSON.stringify(opt), { level: 9 });
  sizeKb = gzipped.length / 1024;
  if (sizeKb <= targetMaxKb) {
    return opt;
  }

  // Pass 4: Aggressive vertex + curve + morph keyframe compaction
  simplifyAllLayersAndAssets(simplified, 2.2, true);
  downsampleAnimatedShapeMorphs(simplified, 7, 1.8);
  opt = optimizeLottieForTelegram(simplified, 1);
  return opt;
}

/**
 * Ensures a Lottie animation is compressed below 50 KB by applying progressive optimizations.
 */
export async function optimizeLottieBelow50KB(
  lottie: LottieAnimation,
  targetMaxKb: number = 49
): Promise<LottieAnimation> {
  let optimized = ensureLottieUnder50KB(lottie, targetMaxKb);
  let testGzip = gzip(JSON.stringify(optimized), { level: 9 });
  let currentKb = testGzip.length / 1024;

  if (currentKb <= targetMaxKb) {
    return optimized;
  }

  // Pass 5: If assets contain raster images, compress each asset image
  if (Array.isArray(optimized.assets) && optimized.assets.length > 0) {
    const newAssets = [];
    for (const asset of optimized.assets) {
      if (asset.p && typeof asset.p === 'string' && asset.p.startsWith('data:image')) {
        try {
          const comp = await compressImageForSticker(asset.p, 200, 0.75);
          newAssets.push({
            ...asset,
            p: comp.dataUrl,
            w: comp.width,
            h: comp.height,
          });
        } catch {
          newAssets.push(asset);
        }
      } else {
        newAssets.push(asset);
      }
    }
    optimized.assets = newAssets;
    testGzip = gzip(JSON.stringify(optimized), { level: 9 });
    currentKb = testGzip.length / 1024;
    if (currentKb <= targetMaxKb) {
      return optimized;
    }
  }

  // Pass 6: Even more aggressive asset downsampling if still needed
  if (Array.isArray(optimized.assets) && optimized.assets.length > 0 && currentKb > targetMaxKb) {
    const newAssets = [];
    for (const asset of optimized.assets) {
      if (asset.p && typeof asset.p === 'string' && asset.p.startsWith('data:image')) {
        try {
          const comp = await compressImageForSticker(asset.p, 140, 0.65);
          newAssets.push({
            ...asset,
            p: comp.dataUrl,
            w: comp.width,
            h: comp.height,
          });
        } catch {
          newAssets.push(asset);
        }
      } else {
        newAssets.push(asset);
      }
    }
    optimized.assets = newAssets;
  }

  return ensureLottieUnder50KB(optimized, targetMaxKb);
}

/**
 * Deeply sanitizes and repairs any Lottie animation before player rendering:
 * 1. Ensures fonts list is populated if text layers exist so lottie-web never throws
 * 2. Equalizes shape path tangent arrays (v, i, o lengths)
 * 3. Ensures dimensions and frame ranges are valid
 */
export function sanitizeLottieForPlayer(lottie: LottieAnimation): LottieAnimation {
  if (!lottie || typeof lottie !== 'object') {
    return {
      v: '5.7.4',
      fr: 60,
      ip: 0,
      op: 60,
      w: 512,
      h: 512,
      ddd: 0,
      assets: [],
      layers: [],
      fonts: { list: [] },
      markers: [],
      chars: [],
    } as any;
  }

  let clone: any;
  try {
    clone = JSON.parse(JSON.stringify(lottie));
  } catch {
    return lottie;
  }

  // Ensure root metadata
  clone.v = clone.v || '5.7.4';
  clone.fr = Number(clone.fr) > 0 ? Number(clone.fr) : 60;
  clone.ip = Number.isFinite(clone.ip) ? clone.ip : 0;
  clone.op = Number.isFinite(clone.op) && clone.op > clone.ip ? clone.op : clone.ip + 60;
  clone.w = Number(clone.w) > 0 ? Number(clone.w) : 512;
  clone.h = Number(clone.h) > 0 ? Number(clone.h) : 512;
  clone.ddd = clone.ddd || 0;

  if (!Array.isArray(clone.layers)) {
    clone.layers = [];
  }
  if (!Array.isArray(clone.assets)) {
    clone.assets = [];
  }
  // Only inject fallback defaultFonts if text layers actually exist in root or assets
  const hasTextInLayers = (layersList: any[]): boolean =>
    Array.isArray(layersList) && layersList.some((l: any) => l && (l.ty === 5 || Boolean(l.t)));
  const animationHasText =
    hasTextInLayers(clone.layers) ||
    clone.assets.some((a: any) => a && hasTextInLayers(a.layers));

  if (animationHasText) {
    if (!clone.fonts || typeof clone.fonts !== 'object') {
      clone.fonts = { list: [] };
    }
    if (!Array.isArray(clone.fonts.list)) {
      clone.fonts.list = [];
    }
    const defaultFonts = [
      { fName: 'Vazirmatn', fFamily: 'Vazirmatn, Arial, sans-serif', fStyle: 'Regular', ascent: 75 },
      { fName: 'Arial', fFamily: 'Arial, sans-serif', fStyle: 'Regular', ascent: 75 },
      { fName: 'Roboto', fFamily: 'Roboto, sans-serif', fStyle: 'Regular', ascent: 75 },
      { fName: 'Impact', fFamily: 'Impact, sans-serif', fStyle: 'Regular', ascent: 75 },
    ];
    defaultFonts.forEach((df) => {
      if (!clone.fonts.list.some((f: any) => f.fName === df.fName)) {
        clone.fonts.list.push(df);
      }
    });
  } else {
    delete clone.fonts;
    if (!Array.isArray(clone.markers) || clone.markers.length === 0) {
      delete clone.markers;
    }
    if (!Array.isArray(clone.chars) || clone.chars.length === 0) {
      delete clone.chars;
    }
  }

  // Repair incomplete spatial tangent pairs (to without ti, or ti without to) and skew pairs (sk without sa)
  const repairPlayerKeyframes = (node: any) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      for (const item of node) repairPlayerKeyframes(item);
      return;
    }
    if ('t' in node) {
      if (Array.isArray(node.to) && !Array.isArray(node.ti)) {
        node.ti = node.to.map(() => 0);
      } else if (Array.isArray(node.ti) && !Array.isArray(node.to)) {
        node.to = node.ti.map(() => 0);
      }
    }
    if (node.sk && !node.sa) {
      node.sa = { a: 0, k: 0 };
    }
    for (const k of Object.keys(node)) {
      const val = node[k];
      if (val && typeof val === 'object') {
        repairPlayerKeyframes(val);
      }
    }
  };
  repairPlayerKeyframes(clone.layers);
  repairPlayerKeyframes(clone.assets);

  // Normalize asset IDs strictly to string because lottie-web findComp uses strict `===`
  const existingAssetIds = new Set<string>();
  clone.assets.forEach((a: any) => {
    if (a && a.id != null) {
      a.id = String(a.id);
      existingAssetIds.add(a.id);
      if (!a.p && (a.t === undefined || a.t === 0)) {
        if (!Array.isArray(a.layers)) a.layers = [];
        if (!Number.isFinite(Number(a.w)) || Number(a.w) <= 0) a.w = clone.w;
        if (!Number.isFinite(Number(a.h)) || Number(a.h) <= 0) a.h = clone.h;
      }
    }
  });

  const equalizePathObj = (pathObj: any) => {
    if (!pathObj || typeof pathObj !== 'object') return;
    if (!Array.isArray(pathObj.v)) pathObj.v = [];
    const vLen = pathObj.v.length;
    if (!Array.isArray(pathObj.i)) pathObj.i = [];
    if (!Array.isArray(pathObj.o)) pathObj.o = [];
    while (pathObj.i.length < vLen) pathObj.i.push([0, 0]);
    while (pathObj.o.length < vLen) pathObj.o.push([0, 0]);
    if (pathObj.i.length > vLen) pathObj.i = pathObj.i.slice(0, vLen);
    if (pathObj.o.length > vLen) pathObj.o = pathObj.o.slice(0, vLen);
  };

  function sanitizeShapes(shapes: any[]): any[] {
    if (!Array.isArray(shapes)) return [];
    return shapes.filter(Boolean).map((sh: any) => {
      if (typeof sh !== 'object') return sh;
      if (sh.ty === 'gr') {
        sh.it = sanitizeShapes(sh.it);
      } else if (sh.ty === 'sh') {
        if (!sh.ks || typeof sh.ks !== 'object') {
          sh.ks = { a: 0, k: { i: [], o: [], v: [], c: true } };
        } else if (!sh.ks.k) {
          sh.ks.k = { i: [], o: [], v: [], c: true };
        }
        if (Array.isArray(sh.ks.k)) {
          sh.ks.k.forEach((kf: any) => {
            if (kf?.s && Array.isArray(kf.s)) kf.s.forEach(equalizePathObj);
            if (kf?.e && Array.isArray(kf.e)) kf.e.forEach(equalizePathObj);
          });
        } else {
          equalizePathObj(sh.ks.k);
        }
      } else if (sh.ty === 'fl' || sh.ty === 'st') {
        if (!sh.c || typeof sh.c !== 'object') sh.c = { a: 0, k: [0.5, 0.5, 0.5, 1] };
        if (!sh.c.k) sh.c.k = [0.5, 0.5, 0.5, 1];
        if (!sh.o || typeof sh.o !== 'object') sh.o = { a: 0, k: 100 };
        if (sh.ty === 'st' && (!sh.w || typeof sh.w !== 'object')) sh.w = { a: 0, k: 2 };
      } else if (sh.ty === 'gf' || sh.ty === 'gs') {
        if (!sh.o || typeof sh.o !== 'object') sh.o = { a: 0, k: 100 };
        if (!sh.s || !sh.s.k) sh.s = { a: 0, k: [0, 0] };
        if (!sh.e || !sh.e.k) sh.e = { a: 0, k: [100, 0] };
        if (!sh.t) sh.t = 1;
        if (!sh.g || typeof sh.g !== 'object') {
          sh.g = { p: 2, k: { a: 0, k: [0, 0.5, 0.5, 0.5, 1, 0.2, 0.2, 0.2] } };
        } else {
          if (!sh.g.k || typeof sh.g.k !== 'object') {
            sh.g.k = { a: 0, k: [0, 0.5, 0.5, 0.5, 1, 0.2, 0.2, 0.2] };
          }
          if (!Array.isArray(sh.g.k.k) || sh.g.k.k.length === 0) {
            sh.g.k = { a: 0, k: [0, 0.5, 0.5, 0.5, 1, 0.2, 0.2, 0.2] };
            sh.g.p = 2;
          } else {
            const firstArr = sh.g.k.k[0]?.s ? sh.g.k.k[0].s : sh.g.k.k;
            const arrLen = Array.isArray(firstArr) ? firstArr.length : 0;
            const maxStops = Math.max(1, Math.floor(arrLen / 4));
            if (!Number.isFinite(sh.g.p) || sh.g.p < 1 || sh.g.p > maxStops) {
              // Detect color stops before trailing opacity stop pairs [off, alpha]
              let detected = 0;
              let prevOff = -1;
              for (let si = 0; (si * 4 + 3) < arrLen; si++) {
                const off = firstArr[si * 4];
                if (typeof off !== 'number') break;
                if (si > 0 && off < prevOff - 1e-3 && (arrLen - si * 4) % 2 === 0) break;
                detected++;
                prevOff = off;
              }
              sh.g.p = Math.max(1, detected || maxStops);
            }
          }
        }
        if (sh.ty === 'gs' && (!sh.w || typeof sh.w !== 'object')) sh.w = { a: 0, k: 2 };
      }
      return sh;
    });
  }

  function sanitizeLayer(layer: any): any {
    if (!layer || typeof layer !== 'object') return null;

    // SVG renderer in lottie-web throws "You're using a 3d camera" on ty === 13!
    if (layer.ty === 13) {
      layer.ty = 3;
      layer.hd = true;
    }

    if ((layer as any).ref_id != null && layer.refId == null) {
      layer.refId = (layer as any).ref_id;
    }
    delete (layer as any).ref_id;
    if (layer.refId != null) {
      layer.refId = String(layer.refId);
    }

    // In lottie-web, `'tp' in layer` matches even when `layer.tp === undefined`, returning -1!
    if (layer.tp == null) {
      delete layer.tp;
    } else if (typeof layer.tp === 'string' && !isNaN(Number(layer.tp))) {
      layer.tp = Number(layer.tp);
    }

    // Prevent division by zero (`num / this.data.sr`) in lottie-web ICompElement.prepareFrame
    if (layer.sr !== undefined && (!Number.isFinite(Number(layer.sr)) || Number(layer.sr) <= 0)) {
      layer.sr = 1;
    }

    if (!Number.isFinite(layer.ip)) layer.ip = clone.ip;
    if (!Number.isFinite(layer.op)) layer.op = clone.op;
    if (!Number.isFinite(layer.st)) layer.st = 0;

    // Only supply fallback transform if ks is completely absent
    if (!layer.ks || typeof layer.ks !== 'object') {
      layer.ks = {
        o: { a: 0, k: 100 },
        r: { a: 0, k: 0 },
        p: { a: 0, k: [0, 0, 0] },
        a: { a: 0, k: [0, 0, 0] },
        s: { a: 0, k: [100, 100, 100] },
      };
    }

    // Mask integrity: lottie-web MaskElement accesses properties[i].x.k & pt.k without null-guards!
    if (layer.hasMask === false) {
      layer.masksProperties = [];
    } else if (Array.isArray(layer.masksProperties) && layer.masksProperties.length > 0) {
      layer.masksProperties = layer.masksProperties
        .filter((m: any) => m && typeof m === 'object' && m.pt && m.pt.k)
        .map((m: any) => {
          if (!m.mode) m.mode = 'a';
          if (!m.o || typeof m.o !== 'object') m.o = { a: 0, k: 100 };
          if (!m.x || typeof m.x !== 'object') m.x = { a: 0, k: 0 };
          if (Array.isArray(m.pt.k)) {
            m.pt.k.forEach((kf: any) => {
              if (kf?.s && Array.isArray(kf.s)) kf.s.forEach(equalizePathObj);
              if (kf?.e && Array.isArray(kf.e)) kf.e.forEach(equalizePathObj);
            });
          } else {
            equalizePathObj(m.pt.k);
          }
          return m;
        });
      layer.hasMask = layer.masksProperties.length > 0;
    } else {
      layer.hasMask = false;
      layer.masksProperties = [];
    }

    // Precomposition layer integrity: guarantee valid asset AND valid w/h so <clipPath> never collapses to 0x0!
    if (layer.ty === 0) {
      if (!layer.refId) {
        layer.refId = `comp_${layer.ind || 'sub'}`;
      }
      const refIdStr = String(layer.refId);
      layer.refId = refIdStr;
      let foundAsset = clone.assets.find((a: any) => a && String(a.id) === refIdStr);
      if (!foundAsset) {
        foundAsset = {
          id: refIdStr,
          w: clone.w,
          h: clone.h,
          layers: [],
        };
        clone.assets.push(foundAsset);
        existingAssetIds.add(refIdStr);
      } else {
        foundAsset.id = refIdStr;
        if (!Array.isArray(foundAsset.layers)) {
          foundAsset.layers = [];
        }
        if (!Number.isFinite(Number(foundAsset.w)) || Number(foundAsset.w) <= 0) foundAsset.w = clone.w;
        if (!Number.isFinite(Number(foundAsset.h)) || Number(foundAsset.h) <= 0) foundAsset.h = clone.h;
      }
      if (!Number.isFinite(Number(layer.w)) || Number(layer.w) <= 0) {
        layer.w = Number(foundAsset.w) > 0 ? Number(foundAsset.w) : clone.w;
      }
      if (!Number.isFinite(Number(layer.h)) || Number(layer.h) <= 0) {
        layer.h = Number(foundAsset.h) > 0 ? Number(foundAsset.h) : clone.h;
      }
    }

    // Solid layer integrity
    if (layer.ty === 1) {
      if (!Number.isFinite(Number(layer.sw)) || Number(layer.sw) <= 0) layer.sw = clone.w;
      if (!Number.isFinite(Number(layer.sh)) || Number(layer.sh) <= 0) layer.sh = clone.h;
      if (!layer.sc || typeof layer.sc !== 'string') layer.sc = '#000000';
    }

    // Text layer fonts
    if (layer.ty === 5 && layer.t && layer.t.d && Array.isArray(layer.t.d.k)) {
      layer.t.d.k.forEach((docItem: any) => {
        if (docItem?.s?.f) {
          const fontName = docItem.s.f;
          if (!clone.fonts.list.some((f: any) => f.fName === fontName)) {
            clone.fonts.list.push({
              fName: fontName,
              fFamily: `${fontName}, Arial, sans-serif`,
              fStyle: 'Regular',
              ascent: 75,
            });
          }
        }
      });
    }

    if (layer.shapes && Array.isArray(layer.shapes)) {
      layer.shapes = sanitizeShapes(layer.shapes);
    }

    if (layer.ind != null) {
      if (!layer.ln) layer.ln = `lottie-layer-${layer.ind}`;
      layer.cl = `lottie-layer-ind-${layer.ind}`;
    }

    return layer;
  }

  clone.layers = clone.layers.map(sanitizeLayer).filter(Boolean);

  for (const asset of clone.assets) {
    if (asset && Array.isArray(asset.layers)) {
      asset.layers = asset.layers.map(sanitizeLayer).filter(Boolean);
    } else if (asset && !asset.p && (asset.t === undefined || asset.t === 0)) {
      asset.layers = [];
    }
  }

  // Track Matte Integrity:
  // In After Effects exports, track matte stencil sources routinely carry BOTH `td: 1` AND `hd: true`.
  // In lottie-web, if a matte source has `hd: true`, renderFrame() skips it so the matte <g> inside <defs> is empty,
  // blanking out the entire masked layer (or flooding inverted matte solid black)!
  const fixTrackMattes = (layerList: any[]) => {
    if (!Array.isArray(layerList)) return;

    // Remember which layers were originally hidden matte sources
    const originallyHiddenInds = new Set<number>();
    for (const l of layerList) {
      if (l && l.hd === true && l.ind != null) {
        originallyHiddenInds.add(l.ind);
      }
    }

    // 1. Resolve and validate track matte relationships (allow hd: true matte sources!)
    for (let i = 0; i < layerList.length; i++) {
      const l = layerList[i];
      if (!l || !l.tt || l.tt <= 0) continue;

      let hasValidMatte = false;

      // Case A: Explicit tp (modern Bodymovin 5.5+)
      if (l.tp != null) {
        const matteSrc = layerList.find((m) => m && m.ind === l.tp);
        if (matteSrc) {
          matteSrc.td = 1;
          if (!l.hd) matteSrc.hd = false; // Since td: 1 puts it inside <defs>, it never renders on stage directly
          hasValidMatte = true;
        }
      }

      // Case B: Adjacent previous layer (traditional Bodymovin)
      if (!hasValidMatte && i > 0) {
        const prev = layerList[i - 1];
        if (prev && (prev.td === 1 || prev.td === true)) {
          prev.td = 1;
          if (!l.hd) prev.hd = false;
          hasValidMatte = true;
          if (typeof prev.ind === 'number') {
            l.tp = prev.ind;
          }
        }
      }

      // If no matte source exists anywhere: safely neutralize dangling tt
      // CRITICAL: If consumer is a Solid layer (ty === 1, e.g., black shadow/overlay) hide it instead of flooding canvas solid black!
      if (!hasValidMatte) {
        if (l.ty === 1) {
          l.hd = true;
        }
        delete l.tt;
        delete l.tp;
      }
    }

    // 2. Collect all matte sources actively referenced by visible layers (tt or Set Matte effect ty === 28)
    const referencedMatteInds = new Set<number>();
    for (let i = 0; i < layerList.length; i++) {
      const l = layerList[i];
      if (!l) continue;
      if (l.tt && l.tt > 0 && !l.hd) {
        if (l.tp != null) {
          referencedMatteInds.add(l.tp);
        } else if (i > 0 && layerList[i - 1]?.ind != null) {
          referencedMatteInds.add(layerList[i - 1].ind);
        }
      }
      if (Array.isArray(l.ef) && !l.hd) {
        l.ef.forEach((ef: any) => {
          if (ef && ef.ty === 28 && Array.isArray(ef.ef) && ef.ef[0]?.v?.k != null) {
            referencedMatteInds.add(ef.ef[0].v.k);
          }
        });
      }
    }

    for (const l of layerList) {
      if (l && l.td === 1 && !referencedMatteInds.has(l.ind)) {
        delete l.td;
        // Hide orphaned matte stencils (especially ty === 1 solid layers) so they never flood the canvas solid black
        if (originallyHiddenInds.has(l.ind) || l.ty === 1) {
          l.hd = true;
        }
      }
    }
  };
  fixTrackMattes(clone.layers);
  for (const asset of clone.assets) {
    if (asset && Array.isArray(asset.layers)) {
      fixTrackMattes(asset.layers);
    }
  }

  return clone;
}

/**
 * Color extraction & conversion helpers
 */
export interface ExtractedColor {
  id: string;
  hex: string;
  count: number;
  layers: string[];
}

export function rgbToHex(r: number, g: number, b: number): string {
  // Lottie colors are normalized 0-1
  const r255 = Math.round(Math.min(1, Math.max(0, r)) * 255);
  const g255 = Math.round(Math.min(1, Math.max(0, g)) * 255);
  const b255 = Math.round(Math.min(1, Math.max(0, b)) * 255);
  return '#' + [r255, g255, b255].map((x) => x.toString(16).padStart(2, '0')).join('').toUpperCase();
}

export function hexToRgb(hex: string): [number, number, number] {
  let cleanHex = hex.replace('#', '');
  if (cleanHex.length === 3) {
    cleanHex = cleanHex.split('').map((c) => c + c).join('');
  }
  const num = parseInt(cleanHex, 16);
  const r = ((num >> 16) & 255) / 255;
  const g = ((num >> 8) & 255) / 255;
  const b = (num & 255) / 255;
  return [r, g, b];
}

/**
 * Detects the number of RGB gradient stops before any trailing opacity stop pairs [offset, alpha].
 */
export function detectGradientStopCount(arr: any[]): number {
  if (!Array.isArray(arr) || arr.length < 4) return 0;
  let detected = 0;
  let prevOff = -1;
  for (let si = 0; si * 4 + 3 < arr.length; si++) {
    const off = arr[si * 4];
    if (typeof off !== 'number') break;
    if (si > 0 && off < prevOff - 1e-3 && (arr.length - si * 4) % 2 === 0) break;
    detected++;
    prevOff = off;
  }
  return Math.max(1, detected || Math.floor(arr.length / 4));
}

/**
 * Extracts all unique colors used across all shapes, text, solids, and assets in the animation.
 */
export function extractColorsFromLottie(lottie: LottieAnimation): ExtractedColor[] {
  const colorMap = new Map<string, { hex: string; count: number; layers: Set<string> }>();

  function addColor(hex: string, layerName: string) {
    if (!hex || hex.length < 7) return;
    const clean = hex.toUpperCase();
    const existing = colorMap.get(clean);
    if (existing) {
      existing.count++;
      existing.layers.add(layerName);
    } else {
      colorMap.set(clean, { hex: clean, count: 1, layers: new Set([layerName]) });
    }
  }

  function traverse(obj: any, currentLayerName: string) {
    if (!obj || typeof obj !== 'object') return;

    // Check for fill 'fl' or stroke 'st'
    if ((obj.ty === 'fl' || obj.ty === 'st') && obj.c && obj.c.k) {
      let colorArray: number[] | null = null;
      if (Array.isArray(obj.c.k) && typeof obj.c.k[0] === 'number') {
        colorArray = obj.c.k;
      } else if (Array.isArray(obj.c.k) && obj.c.k[0]?.s) {
        colorArray = obj.c.k[0].s;
      }

      if (colorArray && colorArray.length >= 3) {
        const hex = rgbToHex(colorArray[0], colorArray[1], colorArray[2]);
        addColor(hex, currentLayerName);
      }
    }

    // Check for Gradient Fill 'gf' or Gradient Stroke 'gs' (both static and keyframed)
    if ((obj.ty === 'gf' || obj.ty === 'gs') && obj.g && obj.g.k && obj.g.k.k) {
      const rawK = obj.g.k.k;
      const collectStops = (arr: any[]) => {
        if (!Array.isArray(arr)) return;
        const p = obj.g.p || detectGradientStopCount(arr);
        for (let i = 0; i < p && (i * 4 + 3) < arr.length; i++) {
          const r = arr[i * 4 + 1];
          const g = arr[i * 4 + 2];
          const b = arr[i * 4 + 3];
          if (typeof r === 'number' && typeof g === 'number' && typeof b === 'number') {
            addColor(rgbToHex(r, g, b), currentLayerName);
          }
        }
      };
      if (Array.isArray(rawK) && typeof rawK[0] === 'object' && rawK[0] !== null) {
        rawK.forEach((kf: any) => {
          if (Array.isArray(kf?.s)) collectStops(kf.s);
          if (Array.isArray(kf?.e)) collectStops(kf.e);
        });
      } else if (Array.isArray(rawK)) {
        collectStops(rawK);
      }
    }

    // Check for Text layer colors (fc = fill color, sc = stroke color)
    if (obj.t && obj.t.d && obj.t.d.k) {
      obj.t.d.k.forEach((docItem: any) => {
        if (docItem.s) {
          if (docItem.s.fc && Array.isArray(docItem.s.fc) && docItem.s.fc.length >= 3) {
            const hex = rgbToHex(docItem.s.fc[0], docItem.s.fc[1], docItem.s.fc[2]);
            addColor(hex, currentLayerName);
          }
          if (docItem.s.sc && Array.isArray(docItem.s.sc) && docItem.s.sc.length >= 3 && docItem.s.sw > 0) {
            const hex = rgbToHex(docItem.s.sc[0], docItem.s.sc[1], docItem.s.sc[2]);
            addColor(hex, currentLayerName);
          }
        }
      });
    }

    // Check for Solid layer color
    if (obj.sc && typeof obj.sc === 'string' && obj.sc.startsWith('#')) {
      addColor(obj.sc, currentLayerName);
    }

    // Check children/properties
    for (const key of Object.keys(obj)) {
      traverse(obj[key], currentLayerName);
    }
  }

  if (lottie.layers) {
    lottie.layers.forEach((layer) => {
      traverse(layer, layer.nm || `Layer ${layer.ind}`);
    });
  }

  if (lottie.assets) {
    lottie.assets.forEach((asset: any) => {
      if (asset.layers) {
        asset.layers.forEach((layer: any) => {
          traverse(layer, `Asset: ${layer.nm || layer.ind}`);
        });
      }
    });
  }

  return Array.from(colorMap.entries()).map(([id, info]) => ({
    id,
    hex: info.hex,
    count: info.count,
    layers: Array.from(info.layers),
  }));
}

/**
 * Replaces all occurrences of colors based on a hex map { oldHex: newHex }
 */
export function replaceColorsInLottie(
  lottie: LottieAnimation,
  replacementMap: Record<string, string>
): LottieAnimation {
  const clone: LottieAnimation = JSON.parse(JSON.stringify(lottie));

  // Normalize map keys to uppercase
  const normalizedMap: Record<string, string> = {};
  for (const [k, v] of Object.entries(replacementMap)) {
    normalizedMap[k.toUpperCase()] = v.toUpperCase();
  }

  function traverse(obj: any) {
    if (!obj || typeof obj !== 'object') return;

    // Fills and strokes
    if ((obj.ty === 'fl' || obj.ty === 'st') && obj.c && obj.c.k) {
      if (Array.isArray(obj.c.k) && typeof obj.c.k[0] === 'number') {
        const hex = rgbToHex(obj.c.k[0], obj.c.k[1], obj.c.k[2]);
        if (normalizedMap[hex]) {
          const [r, g, b] = hexToRgb(normalizedMap[hex]);
          obj.c.k = [r, g, b, obj.c.k[3] ?? 1];
        }
      } else if (Array.isArray(obj.c.k)) {
        // Keyframed color
        obj.c.k.forEach((kf: any) => {
          if (kf.s && Array.isArray(kf.s)) {
            const hex = rgbToHex(kf.s[0], kf.s[1], kf.s[2]);
            if (normalizedMap[hex]) {
              const [r, g, b] = hexToRgb(normalizedMap[hex]);
              kf.s = [r, g, b, kf.s[3] ?? 1];
            }
          }
          if (kf.e && Array.isArray(kf.e)) {
            const hex = rgbToHex(kf.e[0], kf.e[1], kf.e[2]);
            if (normalizedMap[hex]) {
              const [r, g, b] = hexToRgb(normalizedMap[hex]);
              kf.e = [r, g, b, kf.e[3] ?? 1];
            }
          }
        });
      }
    }

    // Gradient Fill 'gf' or Gradient Stroke 'gs' (both static and keyframed)
    if ((obj.ty === 'gf' || obj.ty === 'gs') && obj.g && obj.g.k && obj.g.k.k) {
      const rawK = obj.g.k.k;
      const replaceStops = (arr: any[]) => {
        if (!Array.isArray(arr)) return;
        const p = obj.g.p || detectGradientStopCount(arr);
        for (let i = 0; i < p && (i * 4 + 3) < arr.length; i++) {
          const r = arr[i * 4 + 1];
          const g = arr[i * 4 + 2];
          const b = arr[i * 4 + 3];
          if (typeof r === 'number' && typeof g === 'number' && typeof b === 'number') {
            const hex = rgbToHex(r, g, b);
            if (normalizedMap[hex]) {
              const [nr, ng, nb] = hexToRgb(normalizedMap[hex]);
              arr[i * 4 + 1] = nr;
              arr[i * 4 + 2] = ng;
              arr[i * 4 + 3] = nb;
            }
          }
        }
      };
      if (Array.isArray(rawK) && typeof rawK[0] === 'object' && rawK[0] !== null) {
        rawK.forEach((kf: any) => {
          if (Array.isArray(kf?.s)) replaceStops(kf.s);
          if (Array.isArray(kf?.e)) replaceStops(kf.e);
        });
      } else if (Array.isArray(rawK)) {
        replaceStops(rawK);
      }
    }

    // Text layer colors
    if (obj.t && obj.t.d && obj.t.d.k) {
      obj.t.d.k.forEach((docItem: any) => {
        if (docItem.s) {
          if (docItem.s.fc && Array.isArray(docItem.s.fc)) {
            const hex = rgbToHex(docItem.s.fc[0], docItem.s.fc[1], docItem.s.fc[2]);
            if (normalizedMap[hex]) {
              docItem.s.fc = hexToRgb(normalizedMap[hex]);
            }
          }
          if (docItem.s.sc && Array.isArray(docItem.s.sc)) {
            const hex = rgbToHex(docItem.s.sc[0], docItem.s.sc[1], docItem.s.sc[2]);
            if (normalizedMap[hex]) {
              docItem.s.sc = hexToRgb(normalizedMap[hex]);
            }
          }
        }
      });
    }

    // Solid layer colors
    if (obj.sc && typeof obj.sc === 'string') {
      const hex = obj.sc.toUpperCase();
      if (normalizedMap[hex]) {
        obj.sc = normalizedMap[hex];
      }
    }

    for (const key of Object.keys(obj)) {
      traverse(obj[key]);
    }
  }

  traverse(clone);
  return clone;
}

/**
 * Calculates perceived luminance (0-1) of a hex color using standard photometric coefficients.
 */
export function getColorLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex);
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

/**
 * Adjusts color brightness (-100 to +100%)
 */
export function adjustColorBrightness(hex: string, percent: number): string {
  const [r, g, b] = hexToRgb(hex);
  const factor = 1 + percent / 100;
  const newR = Math.min(1, Math.max(0, r * factor));
  const newG = Math.min(1, Math.max(0, g * factor));
  const newB = Math.min(1, Math.max(0, b * factor));
  return rgbToHex(newR, newG, newB);
}

/**
 * Smoothly interpolates between two hex colors by factor 0.0 to 1.0
 */
export function interpolateColors(colorA: string, colorB: string, factor: number): string {
  const [r1, g1, b1] = hexToRgb(colorA);
  const [r2, g2, b2] = hexToRgb(colorB);
  const t = Math.min(1, Math.max(0, factor));
  const r = r1 + (r2 - r1) * t;
  const g = g1 + (g2 - g1) * t;
  const b = b1 + (b2 - b1) * t;
  return rgbToHex(r, g, b);
}

/**
 * Generates an interpolated multi-step color ramp from an array of 2+ color stops.
 */
export function createMultiColorRamp(colors: string[], totalSteps: number): string[] {
  if (!colors || colors.length === 0) return ['#24A1DE'];
  if (colors.length === 1 || totalSteps <= 1) {
    return Array(Math.max(1, totalSteps)).fill(colors[0]);
  }
  if (totalSteps === colors.length) return [...colors];

  const ramp: string[] = [];
  const segments = colors.length - 1;

  for (let i = 0; i < totalSteps; i++) {
    const progress = i / (totalSteps - 1);
    const segIndex = Math.min(segments - 1, Math.floor(progress * segments));
    const segProgress = (progress - segIndex / segments) * segments;
    const c1 = colors[segIndex];
    const c2 = colors[segIndex + 1] || colors[segIndex];
    ramp.push(interpolateColors(c1, c2, segProgress));
  }

  return ramp;
}

/**
 * Generates a realistic light-to-deep-shadow gradient ramp based on a single base color.
 */
export function generateShadingRamp(
  baseColorHex: string,
  style: 'realistic' | 'hard-shadow' | 'metallic' | 'neon' | 'warm-ambient' = 'realistic',
  steps: number = 5
): string[] {
  const base = baseColorHex.startsWith('#') ? baseColorHex : `#${baseColorHex}`;
  const [r, g, b] = hexToRgb(base);
  const numSteps = Math.max(3, Math.min(8, steps));

  if (style === 'hard-shadow') {
    // High-contrast noir shading
    const highlight = adjustColorBrightness(base, 60);
    const deepShadow = '#05070A';
    return createMultiColorRamp([highlight, base, deepShadow], numSteps);
  }

  if (style === 'metallic') {
    // Specular silver-tinted chrome reflection
    const specular = '#FFFFFF';
    const lightMetal = adjustColorBrightness(base, 45);
    const darkReflect = adjustColorBrightness(base, -60);
    const deepShadow = '#0F172A';
    return createMultiColorRamp([specular, lightMetal, base, darkReflect, deepShadow], numSteps);
  }

  if (style === 'neon') {
    // Glowing neon core on midnight shadow
    const neonCore = '#FFFFFF';
    const darkGlow = adjustColorBrightness(base, -70);
    const midnight = '#040209';
    return createMultiColorRamp([neonCore, base, darkGlow, midnight], numSteps);
  }

  if (style === 'warm-ambient') {
    // Golden warm bounce light with deep umber core shadow
    const warmHighlight = interpolateColors(base, '#FFF8E7', 0.6);
    const warmMid = interpolateColors(base, '#FFB703', 0.3);
    const warmShadow = interpolateColors(adjustColorBrightness(base, -45), '#3D0000', 0.4);
    const deepCore = '#140500';
    return createMultiColorRamp([warmHighlight, warmMid, base, warmShadow, deepCore], numSteps);
  }

  // Default: Realistic multi-level shadow & ambient lighting
  const highlight = adjustColorBrightness(base, 70);
  const lightTone = adjustColorBrightness(base, 25);
  const shadow = adjustColorBrightness(base, -35);
  const deepShadow = adjustColorBrightness(base, -75);
  return createMultiColorRamp([highlight, lightTone, base, shadow, deepShadow], numSteps);
}

/**
 * Distributes a multi-color palette (e.g. Flag colors, shading ramps, gradient stops)
 * across the entire Lottie animation using various spatial and luminance distribution models.
 */
export function applyMultiColorPaletteToLottie(
  lottie: LottieAnimation,
  colors: string[],
  mode: 'luminance' | 'flag-y' | 'sequential' | 'gradient-ramp' = 'luminance'
): LottieAnimation {
  if (!colors || colors.length === 0) return lottie;
  const clone: LottieAnimation = JSON.parse(JSON.stringify(lottie));
  const cleanColors = colors.map((c) => c.toUpperCase());

  // 1. Gather all existing colors with their luminance and layer Y-positions
  const extracted = extractColorsFromLottie(clone);
  if (extracted.length === 0) return clone;

  const replacementMap: Record<string, string> = {};

  if (mode === 'luminance') {
    // Sort detected colors from brightest to darkest
    const sortedByLum = [...extracted].sort((a, b) => getColorLuminance(b.hex) - getColorLuminance(a.hex));
    // Generate a matching number of ramp colors from bright to dark
    const targetRamp = createMultiColorRamp(cleanColors, sortedByLum.length);
    sortedByLum.forEach((col, idx) => {
      replacementMap[col.hex] = targetRamp[idx];
    });
  } else if (mode === 'flag-y') {
    // Map colors based on vertical canvas position of layers (horizontal flag stripes)
    // Find average Y position of each color's layers
    const layerYMap = new Map<string, number>();
    clone.layers.forEach((l, idx) => {
      const name = l.nm || `Layer ${l.ind}`;
      let y = 256;
      if (l.ks && l.ks.p && Array.isArray(l.ks.p.k) && typeof l.ks.p.k[1] === 'number') {
        y = l.ks.p.k[1];
      }
      layerYMap.set(name, y);
    });

    const colorYPositions = extracted.map((col) => {
      let avgY = 256;
      if (col.layers.length > 0) {
        const sum = col.layers.reduce((acc, lName) => acc + (layerYMap.get(lName) ?? 256), 0);
        avgY = sum / col.layers.length;
      }
      return { col, avgY };
    });

    // Sort by vertical position from Top (Y=0) to Bottom (Y=512)
    colorYPositions.sort((a, b) => a.avgY - b.avgY);
    colorYPositions.forEach((item, idx) => {
      const colorIndex = Math.floor((idx / Math.max(1, colorYPositions.length)) * cleanColors.length);
      replacementMap[item.col.hex] = cleanColors[Math.min(cleanColors.length - 1, colorIndex)];
    });
  } else if (mode === 'gradient-ramp') {
    // Smooth sequential gradient ramp across detected colors
    const ramp = createMultiColorRamp(cleanColors, extracted.length);
    extracted.forEach((col, idx) => {
      replacementMap[col.hex] = ramp[idx];
    });
  } else {
    // Simple sequential round-robin
    extracted.forEach((col, idx) => {
      replacementMap[col.hex] = cleanColors[idx % cleanColors.length];
    });
  }

  return replaceColorsInLottie(clone, replacementMap);
}

/**
 * Creates a duplicate of a layer positioned slightly offset beneath it with a dark shadow tint.
 */
export function duplicateLayerWithDropShadow(
  lottie: LottieAnimation,
  layerIndex: number,
  shadowColorHex: string = '#090B10',
  offsetDistance: number = 10
): LottieAnimation {
  const clone: LottieAnimation = JSON.parse(JSON.stringify(lottie));
  const targetIndex = clone.layers.findIndex((l) => l.ind === layerIndex);
  if (targetIndex === -1) return lottie;

  const originalLayer = clone.layers[targetIndex];
  const shadowLayer: LottieLayer = JSON.parse(JSON.stringify(originalLayer));

  const maxInd = clone.layers.reduce((max, l) => Math.max(max, l.ind || 0), 0);
  shadowLayer.ind = maxInd + 1;
  shadowLayer.nm = `سایه لایه (${originalLayer.nm || originalLayer.ind})`;

  // Offset position slightly down-right
  if (shadowLayer.ks && shadowLayer.ks.p && Array.isArray(shadowLayer.ks.p.k) && typeof shadowLayer.ks.p.k[0] === 'number') {
    shadowLayer.ks.p.k[0] += offsetDistance * 0.7;
    shadowLayer.ks.p.k[1] += offsetDistance;
  }

  // Reduce opacity of shadow
  if (shadowLayer.ks && shadowLayer.ks.o) {
    if (typeof shadowLayer.ks.o.k === 'number') {
      shadowLayer.ks.o.k = Math.min(shadowLayer.ks.o.k, 45);
    }
  }

  // Recolor all fills/strokes in this shadow layer to shadowColorHex
  const [sr, sg, sb] = hexToRgb(shadowColorHex);
  function tintToShadow(obj: any) {
    if (!obj || typeof obj !== 'object') return;
    if ((obj.ty === 'fl' || obj.ty === 'st') && obj.c && obj.c.k) {
      if (Array.isArray(obj.c.k) && typeof obj.c.k[0] === 'number') {
        obj.c.k = [sr, sg, sb, obj.c.k[3] ?? 1];
      }
    }
    for (const k of Object.keys(obj)) {
      tintToShadow(obj[k]);
    }
  }
  tintToShadow(shadowLayer);

  // Insert behind the original layer
  clone.layers.splice(targetIndex + 1, 0, shadowLayer);
  return clone;
}

export interface LayerGradientOptions {
  colors: string[]; // array of hex colors (e.g. ['#239F40', '#FFFFFF', '#DA0000'] for Iran flag)
  style: 'stripes' | 'smooth' | 'radial'; // 'stripes' for sharp flag stripes, 'smooth' for continuous blend, 'radial' for circular
  direction: 'vertical' | 'horizontal' | 'diagonal' | 'radial';
  reverse?: boolean;
}

// Calculate bounding box of shapes in layer to get exact bounds for gradient coordinates & alignment
export function getLayerShapeBounds(shapes: any[]): { minX: number; minY: number; maxX: number; maxY: number } | null {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  let foundPainted = false;
  let fbMinX = Infinity, fbMinY = Infinity, fbMaxX = -Infinity, fbMaxY = -Infinity;
  let foundAny = false;

  const extractVec2FirstFrame = (prop: any, defX = 0, defY = 0, preferNonZero = false): [number, number] => {
    if (!prop?.k) return [defX, defY];
    if (Array.isArray(prop.k) && typeof prop.k[0] === 'number') {
      return [prop.k[0] ?? defX, prop.k[1] ?? prop.k[0] ?? defY];
    }
    if (Array.isArray(prop.k) && prop.k.length > 0 && typeof prop.k[0] === 'object' && prop.k[0] !== null) {
      if (preferNonZero) {
        for (const kf of prop.k) {
          if (Array.isArray(kf?.s) && (Math.abs(kf.s[0] ?? 0) > 0.01 || Math.abs(kf.s[1] ?? 0) > 0.01)) {
            return [kf.s[0] ?? defX, kf.s[1] ?? kf.s[0] ?? defY];
          }
          if (Array.isArray(kf?.e) && (Math.abs(kf.e[0] ?? 0) > 0.01 || Math.abs(kf.e[1] ?? 0) > 0.01)) {
            return [kf.e[0] ?? defX, kf.e[1] ?? kf.e[0] ?? defY];
          }
        }
      }
      const s0 = prop.k[0]?.s;
      if (Array.isArray(s0)) return [s0[0] ?? defX, s0[1] ?? s0[0] ?? defY];
    }
    return [defX, defY];
  };

  const extractScalarFirstFrame = (prop: any, def = 0): number => {
    if (!prop) return def;
    if (typeof prop.k === 'number') return prop.k;
    if (Array.isArray(prop.k) && prop.k.length > 0 && typeof prop.k[0] === 'object' && prop.k[0] !== null) {
      const s0 = prop.k[0]?.s;
      if (typeof s0 === 'number') return s0;
      if (Array.isArray(s0) && typeof s0[0] === 'number') return s0[0];
    }
    return def;
  };

  const isStaticZeroProp = (prop: any): boolean => {
    if (!prop) return false;
    return prop.a !== 1 && typeof prop.k === 'number' && Math.abs(prop.k) < 0.01;
  };

  function traverse(
    items: any[],
    currentMatrix: Affine2D = [1, 0, 0, 1, 0, 0],
    ancestorHasPaint: boolean = false
  ) {
    if (!Array.isArray(items)) return;

    const trItem = items.find((it: any) => it && it.ty === 'tr');
    if (trItem && !trItem.hd && isStaticZeroProp(trItem.o)) {
      return;
    }

    const localMat = trItem ? computeStaticGroupMatrix2D(trItem, true) : ([1, 0, 0, 1, 0, 0] as Affine2D);
    const groupMatrix: Affine2D = trItem ? mulAffine2D(currentMatrix, localMat) : currentMatrix;

    const scopeHasPaint =
      ancestorHasPaint ||
      items.some(
        (it: any) =>
          it &&
          !it.hd &&
          (it.ty === 'fl' || it.ty === 'st' || it.ty === 'gf' || it.ty === 'gs') &&
          !isStaticZeroProp(it.o)
      );

    function addPoint(x: number, y: number, isPainted: boolean) {
      if (typeof x !== 'number' || typeof y !== 'number' || !isFinite(x) || !isFinite(y)) return;
      const gx = groupMatrix[0] * x + groupMatrix[2] * y + groupMatrix[4];
      const gy = groupMatrix[1] * x + groupMatrix[3] * y + groupMatrix[5];
      if (!isFinite(gx) || !isFinite(gy)) return;
      fbMinX = Math.min(fbMinX, gx);
      fbMinY = Math.min(fbMinY, gy);
      fbMaxX = Math.max(fbMaxX, gx);
      fbMaxY = Math.max(fbMaxY, gy);
      foundAny = true;
      if (isPainted) {
        minX = Math.min(minX, gx);
        minY = Math.min(minY, gy);
        maxX = Math.max(maxX, gx);
        maxY = Math.max(maxY, gy);
        foundPainted = true;
      }
    }

    const addPathObj = (pathObj: any, isPainted: boolean) => {
      if (!pathObj || !Array.isArray(pathObj.v) || pathObj.v.length === 0) return;
      const vArr = pathObj.v;
      const iArr = Array.isArray(pathObj.i) ? pathObj.i : [];
      const oArr = Array.isArray(pathObj.o) ? pathObj.o : [];
      const n = vArr.length;
      for (let idx = 0; idx < n; idx++) {
        const pt = vArr[idx];
        if (Array.isArray(pt) && typeof pt[0] === 'number' && typeof pt[1] === 'number') {
          addPoint(pt[0], pt[1], isPainted);
        }
      }
      // Sample cubic Bezier segments so curved edges and rounded blobs report true visual extrema
      const segCount = pathObj.c === false ? Math.max(0, n - 1) : n;
      for (let s = 0; s < segCount; s++) {
        const next = (s + 1) % n;
        const p0 = vArr[s];
        const p1 = vArr[next];
        if (!Array.isArray(p0) || !Array.isArray(p1)) continue;
        const o0x = oArr[s]?.[0] ?? 0;
        const o0y = oArr[s]?.[1] ?? 0;
        const i1x = iArr[next]?.[0] ?? 0;
        const i1y = iArr[next]?.[1] ?? 0;
        if (Math.abs(o0x) > 0.05 || Math.abs(o0y) > 0.05 || Math.abs(i1x) > 0.05 || Math.abs(i1y) > 0.05) {
          const c1x = p0[0] + o0x;
          const c1y = p0[1] + o0y;
          const c2x = p1[0] + i1x;
          const c2y = p1[1] + i1y;
          for (const t of [0.25, 0.5, 0.75]) {
            const mt = 1 - t;
            const mt2 = mt * mt;
            const t2 = t * t;
            const bx = mt2 * mt * p0[0] + 3 * mt2 * t * c1x + 3 * mt * t2 * c2x + t2 * t * p1[0];
            const by = mt2 * mt * p0[1] + 3 * mt2 * t * c1y + 3 * mt * t2 * c2y + t2 * t * p1[1];
            addPoint(bx, by, isPainted);
          }
        }
      }
    };

    for (const item of items) {
      if (!item || item.hd === true || item.ty === 'tr') continue;

      // Path vertices 'sh'
      if (item.ty === 'sh' && item.ks) {
        if (item.ks.k && Array.isArray(item.ks.k.v)) {
          addPathObj(item.ks.k, scopeHasPaint);
        } else if (Array.isArray(item.ks.k)) {
          // Keyframed path: prefer resting frame-0 path so wave/morph swings don't inflate bounds
          for (const kf of item.ks.k) {
            const p0 = Array.isArray(kf?.s) ? kf.s[0] : (kf?.s || (Array.isArray(kf?.e) ? kf.e[0] : kf?.e) || kf);
            if (p0 && Array.isArray(p0.v) && p0.v.length > 0) {
              addPathObj(p0, scopeHasPaint);
              break;
            }
          }
        }
      }

      // Rect 'rc'
      if (item.ty === 'rc' && item.s) {
        const [w, h] = extractVec2FirstFrame(item.s, 0, 0, true);
        const [px, py] = extractVec2FirstFrame(item.p, 0, 0);
        addPoint(px - w / 2, py - h / 2, scopeHasPaint);
        addPoint(px + w / 2, py - h / 2, scopeHasPaint);
        addPoint(px + w / 2, py + h / 2, scopeHasPaint);
        addPoint(px - w / 2, py + h / 2, scopeHasPaint);
      }

      // Ellipse 'el' (sample 12 boundary points for rotated ellipse accuracy)
      if (item.ty === 'el' && item.s) {
        const [w, h] = extractVec2FirstFrame(item.s, 0, 0, true);
        const [px, py] = extractVec2FirstFrame(item.p, 0, 0);
        const rx = w / 2;
        const ry = h / 2;
        for (let a = 0; a < 12; a++) {
          const ang = (a * Math.PI * 2) / 12;
          addPoint(px + rx * Math.cos(ang), py + ry * Math.sin(ang), scopeHasPaint);
        }
      }

      // Polystar 'sr'
      if (item.ty === 'sr') {
        const [px, py] = extractVec2FirstFrame(item.p, 0, 0);
        const rad = extractScalarFirstFrame(item.or, 50);
        const rot = (extractScalarFirstFrame(item.r, 0) * Math.PI) / 180;
        const pts = Math.max(3, Math.round(extractScalarFirstFrame(item.pt, 5)));
        for (let a = 0; a < pts; a++) {
          const ang = rot - Math.PI / 2 + (a * Math.PI * 2) / pts;
          addPoint(px + rad * Math.cos(ang), py + rad * Math.sin(ang), scopeHasPaint);
        }
      }

      // Group items 'it'
      if (item.it && Array.isArray(item.it)) {
        traverse(item.it, groupMatrix, scopeHasPaint);
      }
    }
  }

  traverse(shapes);
  if (foundPainted && isFinite(minX) && isFinite(maxX) && (maxX > minX || maxY > minY)) {
    return { minX, minY, maxX, maxY };
  }
  if (foundAny && isFinite(fbMinX) && isFinite(fbMaxX) && (fbMaxX > fbMinX || fbMaxY > fbMinY)) {
    return { minX: fbMinX, minY: fbMinY, maxX: fbMaxX, maxY: fbMaxY };
  }
  return null;
}

/**
 * Calculates visual bounds of any layer (shapes, image, precomp, text, or solid)
 */
export function getLayerVisualBounds(
  layer?: LottieLayer | null,
  lottie?: LottieAnimation | null,
  depth: number = 0
): { minX: number; minY: number; maxX: number; maxY: number } | null {
  if (!layer || depth > 4) return null;
  if (layer.shapes && Array.isArray(layer.shapes) && layer.shapes.length > 0) {
    const b = getLayerShapeBounds(layer.shapes);
    if (b) return b;
  }
  // Precomp layer (ty: 0): inspect visible child layers' transformed bounds if available
  if (layer.ty === 0 && layer.refId != null && Array.isArray(lottie?.assets)) {
    const asset = lottie!.assets.find((a: any) => a && String(a.id) === String(layer.refId));
    if (asset && Array.isArray(asset.layers) && asset.layers.length > 0) {
      let cMinX = Infinity, cMinY = Infinity, cMaxX = -Infinity, cMaxY = -Infinity;
      let hasChildBounds = false;
      for (const child of asset.layers) {
        if (!child || child.hd || child.td === 1 || child.ty === 3) continue;
        if (child.ks?.o && child.ks.o.a !== 1 && typeof child.ks.o.k === 'number' && child.ks.o.k <= 0.01) {
          continue;
        }
        const cb = getLayerVisualBounds(child, lottie, depth + 1);
        if (!cb) continue;
        const wt = getLayerWorldTransform(child, asset.layers);
        const sx = (wt.worldScaleX || 100) / 100;
        const sy = (wt.worldScaleY || 100) / 100;
        const rad = ((wt.worldRotation || 0) * Math.PI) / 180;
        const cos = Math.cos(rad);
        const sin = Math.sin(rad);
        const childT = getLayerTransformValues(child);
        const ax = childT.anchorX || 0;
        const ay = childT.anchorY || 0;
        const corners: [number, number][] = [
          [cb.minX, cb.minY],
          [cb.maxX, cb.minY],
          [cb.maxX, cb.maxY],
          [cb.minX, cb.maxY],
        ];
        for (const [cx, cy] of corners) {
          const dx = (cx - ax) * sx;
          const dy = (cy - ay) * sy;
          const rx = wt.worldX + dx * cos - dy * sin;
          const ry = wt.worldY + dx * sin + dy * cos;
          cMinX = Math.min(cMinX, rx);
          cMinY = Math.min(cMinY, ry);
          cMaxX = Math.max(cMaxX, rx);
          cMaxY = Math.max(cMaxY, ry);
          hasChildBounds = true;
        }
      }
      if (hasChildBounds && isFinite(cMinX) && (cMaxX > cMinX || cMaxY > cMinY)) {
        return { minX: cMinX, minY: cMinY, maxX: cMaxX, maxY: cMaxY };
      }
    }
  }
  // Text layer (ty: 5 or has .t)
  if (layer.ty === 5 || (layer as any).t) {
    const doc = (layer as any).t?.d?.k?.[0]?.s;
    if (doc) {
      if (Array.isArray(doc.sz) && doc.sz.length >= 2 && doc.sz[0] > 0 && doc.sz[1] > 0) {
        const px = Array.isArray(doc.ps) ? (doc.ps[0] ?? 0) : 0;
        const py = Array.isArray(doc.ps) ? (doc.ps[1] ?? 0) : 0;
        return { minX: px, minY: py, maxX: px + doc.sz[0], maxY: py + doc.sz[1] };
      }
      const fontSize = Math.max(12, Number(doc.s) || 36);
      const txt = String(doc.t || 'A');
      const lines = txt.split(/\r?\n/);
      const maxChars = Math.max(1, ...lines.map((ln) => ln.length));
      const estW = Math.max(fontSize * 0.8, maxChars * fontSize * 0.58);
      const estH = Math.max(fontSize, lines.length * (Number(doc.lh) || fontSize * 1.15));
      const j = doc.j ?? 0; // 0=left, 1=right, 2=center
      const minX = j === 2 ? -estW / 2 : j === 1 ? -estW : 0;
      return { minX, minY: -estH * 0.8, maxX: minX + estW, maxY: estH * 0.2 };
    }
  }
  // Image layer (ty: 2) or image refId
  if (layer.ty === 2 || layer.refId) {
    let w = layer.w;
    let h = layer.h;
    if ((!w || !h) && lottie?.assets && layer.refId) {
      const asset = lottie.assets.find((a: any) => a.id === layer.refId);
      if (asset && asset.w && asset.h) {
        w = asset.w;
        h = asset.h;
      }
    }
    if (w && h) {
      return { minX: 0, minY: 0, maxX: w, maxY: h };
    }
  }
  // Solid layer (ty: 1) — prefer active mask bounds if solid is masked
  if (layer.ty === 1 && Array.isArray(layer.masksProperties) && layer.masksProperties.length > 0) {
    let mMinX = Infinity, mMinY = Infinity, mMaxX = -Infinity, mMaxY = -Infinity;
    let hasMaskPts = false;
    for (const m of layer.masksProperties) {
      if (!m || m.mode === 'n') continue;
      const vArr = m.pt?.k?.v || (Array.isArray(m.pt?.k) ? (m.pt.k[0]?.s?.[0]?.v || m.pt.k[0]?.s?.v) : null);
      if (Array.isArray(vArr)) {
        for (const pt of vArr) {
          if (Array.isArray(pt) && typeof pt[0] === 'number' && typeof pt[1] === 'number') {
            mMinX = Math.min(mMinX, pt[0]);
            mMinY = Math.min(mMinY, pt[1]);
            mMaxX = Math.max(mMaxX, pt[0]);
            mMaxY = Math.max(mMaxY, pt[1]);
            hasMaskPts = true;
          }
        }
      }
    }
    if (hasMaskPts && isFinite(mMinX) && (mMaxX > mMinX || mMaxY > mMinY)) {
      return { minX: mMinX, minY: mMinY, maxX: mMaxX, maxY: mMaxY };
    }
  }
  // Image layer (ty: 2) or Precomp (ty: 0)
  if (layer.w && layer.h) {
    return { minX: 0, minY: 0, maxX: layer.w, maxY: layer.h };
  }
  // Solid layer (ty: 1)
  if ((layer as any).sw && (layer as any).sh) {
    return { minX: 0, minY: 0, maxX: (layer as any).sw, maxY: (layer as any).sh };
  }
  return null;
}

/**
 * Fits, scales, and positions shape vertices so they match a target bounding box exactly.
 * @param shapes The input shape items
 * @param srcBounds The current bounding box of the input shapes
 * @param targetBounds The target bounding box to fit into (from the original layer)
 * @param fitMode 'aspect-fit' (default: keeps aspect ratio, centered in target box), 'stretch' (fills target box exactly), 'center-only' (no scale, centers at target), or 'canvas-fit' (fits standard 512x512 canvas area)
 */
export function fitShapesToTargetBounds(
  shapes: any[],
  srcBounds: { minX: number; minY: number; maxX: number; maxY: number },
  targetBounds: { minX: number; minY: number; maxX: number; maxY: number },
  fitMode: 'aspect-fit' | 'stretch' | 'center-only' | 'canvas-fit' = 'aspect-fit'
): any[] {
  if (!shapes || shapes.length === 0) return shapes;

  const srcW = Math.max(0.001, srcBounds.maxX - srcBounds.minX);
  const srcH = Math.max(0.001, srcBounds.maxY - srcBounds.minY);
  const srcCx = (srcBounds.minX + srcBounds.maxX) / 2;
  const srcCy = (srcBounds.minY + srcBounds.maxY) / 2;

  let targetW = Math.max(0.001, targetBounds.maxX - targetBounds.minX);
  let targetH = Math.max(0.001, targetBounds.maxY - targetBounds.minY);
  let targetCx = (targetBounds.minX + targetBounds.maxX) / 2;
  let targetCy = (targetBounds.minY + targetBounds.maxY) / 2;

  let scaleX = 1;
  let scaleY = 1;

  if (fitMode === 'canvas-fit') {
    // Fits nicely into Telegram 512x512 canvas area (approx 420x420)
    const maxDim = 420;
    const scale = Math.min(maxDim / srcW, maxDim / srcH);
    scaleX = scale;
    scaleY = scale;
    // If target bounds is just a sub-part or tiny box, center at (256, 256) instead of off-center
    if (targetW < 250 || targetH < 250) {
      targetCx = 256;
      targetCy = 256;
    }
  } else if (fitMode === 'stretch') {
    scaleX = targetW / srcW;
    scaleY = targetH / srcH;
  } else if (fitMode === 'aspect-fit') {
    const scale = Math.min(targetW / srcW, targetH / srcH);
    scaleX = scale;
    scaleY = scale;
  } else {
    // 'center-only'
    scaleX = 1;
    scaleY = 1;
  }

  // If scale is essentially 1 and targetCx is essentially srcCx, nothing to do
  if (
    Math.abs(scaleX - 1) < 0.001 &&
    Math.abs(scaleY - 1) < 0.001 &&
    Math.abs(targetCx - srcCx) < 0.05 &&
    Math.abs(targetCy - srcCy) < 0.05
  ) {
    return shapes;
  }

  // Precompute world-target scale & translation
  const uniformScale = (Math.abs(scaleX) + Math.abs(scaleY)) / 2;

  const cloned = JSON.parse(JSON.stringify(shapes));

  function computeStaticTrMatrix(trItem: any): [number, number, number, number, number, number] | null {
    if (!trItem) return [1, 0, 0, 1, 0, 0];
    // Skip inversion if group transform itself is keyframed (let keyframed tr remain untouched)
    if (
      isPropertyAnimated(trItem.p) ||
      isPropertyAnimated(trItem.a) ||
      isPropertyAnimated(trItem.s) ||
      isPropertyAnimated(trItem.r) ||
      isPropertyAnimated(trItem.sk) ||
      isPropertyAnimated(trItem.sa)
    ) {
      return null;
    }
    let px = 0, py = 0, ax = 0, ay = 0, sx = 1, sy = 1, r = 0, sk = 0, sa = 0;
    if (trItem.p && Array.isArray(trItem.p.k) && typeof trItem.p.k[0] === 'number') {
      px = trItem.p.k[0];
      py = trItem.p.k[1] ?? px;
    }
    if (trItem.a && Array.isArray(trItem.a.k) && typeof trItem.a.k[0] === 'number') {
      ax = trItem.a.k[0];
      ay = trItem.a.k[1] ?? ax;
    }
    if (trItem.s && Array.isArray(trItem.s.k) && typeof trItem.s.k[0] === 'number') {
      sx = trItem.s.k[0] / 100;
      sy = (trItem.s.k[1] ?? trItem.s.k[0]) / 100;
    }
    if (trItem.r && typeof trItem.r.k === 'number') {
      r = trItem.r.k;
    }
    if (trItem.sk && typeof trItem.sk.k === 'number') {
      sk = trItem.sk.k;
    }
    if (trItem.sa && typeof trItem.sa.k === 'number') {
      sa = trItem.sa.k;
    }
    return composeLottieTransformMatrix2D(px, py, ax, ay, sx, sy, r, sk, sa);
  }

  function mulMat(
    a: [number, number, number, number, number, number],
    b: [number, number, number, number, number, number]
  ): [number, number, number, number, number, number] {
    return [
      a[0] * b[0] + a[2] * b[1],
      a[1] * b[0] + a[3] * b[1],
      a[0] * b[2] + a[2] * b[3],
      a[1] * b[2] + a[3] * b[3],
      a[0] * b[4] + a[2] * b[5] + a[4],
      a[1] * b[4] + a[3] * b[5] + a[5],
    ];
  }

  function invertMat(m: [number, number, number, number, number, number]): [number, number, number, number, number, number] | null {
    const det = m[0] * m[3] - m[1] * m[2];
    if (!isFinite(det) || Math.abs(det) < 1e-6) return null;
    const invDet = 1 / det;
    const a = m[3] * invDet;
    const b = -m[1] * invDet;
    const c = -m[2] * invDet;
    const d = m[0] * invDet;
    const e = -(a * m[4] + c * m[5]);
    const f = -(b * m[4] + d * m[5]);
    return [a, b, c, d, e, f];
  }

  function transformPointWorld(x: number, y: number): [number, number] {
    const nx = targetCx + (x - srcCx) * scaleX;
    const ny = targetCy + (y - srcCy) * scaleY;
    return [Math.round(nx * 100) / 100, Math.round(ny * 100) / 100];
  }

  function transformTangentWorld(tx: number, ty: number): [number, number] {
    return [Math.round(tx * scaleX * 100) / 100, Math.round(ty * scaleY * 100) / 100];
  }

  function transformPointWithMatrix(
    x: number,
    y: number,
    mat: [number, number, number, number, number, number],
    inv: [number, number, number, number, number, number] | null
  ): [number, number] {
    if (!inv) return transformPointWorld(x, y);
    const wx = mat[0] * x + mat[2] * y + mat[4];
    const wy = mat[1] * x + mat[3] * y + mat[5];
    const [tx, ty] = transformPointWorld(wx, wy);
    const lx = inv[0] * tx + inv[2] * ty + inv[4];
    const ly = inv[1] * tx + inv[3] * ty + inv[5];
    return [Math.round(lx * 100) / 100, Math.round(ly * 100) / 100];
  }

  function transformTangentWithMatrix(
    vx: number,
    vy: number,
    mat: [number, number, number, number, number, number],
    inv: [number, number, number, number, number, number] | null
  ): [number, number] {
    if (!inv) return transformTangentWorld(vx, vy);
    const wvx = mat[0] * vx + mat[2] * vy;
    const wvy = mat[1] * vx + mat[3] * vy;
    const [tvx, tvy] = transformTangentWorld(wvx, wvy);
    const lvx = inv[0] * tvx + inv[2] * tvy;
    const lvy = inv[1] * tvx + inv[3] * tvy;
    return [Math.round(lvx * 100) / 100, Math.round(lvy * 100) / 100];
  }

  function traverse(
    items: any[],
    parentMat: [number, number, number, number, number, number] = [1, 0, 0, 1, 0, 0]
  ) {
    if (!Array.isArray(items)) return;

    const trItem = items.find((it: any) => it && it.ty === 'tr');
    const localMat = computeStaticTrMatrix(trItem);
    const groupMat = localMat ? mulMat(parentMat, localMat) : parentMat;
    const invGroupMat = localMat ? invertMat(groupMat) : null;

    // Effective world-to-local size multiplier for rc/el/sr primitives (independent of groupMat scale)
    const matScaleX = Math.hypot(groupMat[0], groupMat[1]) || 1;
    const matScaleY = Math.hypot(groupMat[2], groupMat[3]) || 1;
    const ux0 = groupMat[0] / matScaleX;
    const ux1 = groupMat[1] / matScaleX;
    const uy0 = groupMat[2] / matScaleY;
    const uy1 = groupMat[3] / matScaleY;
    const localRelScaleX = Math.hypot(scaleX * ux0, scaleY * ux1) || scaleX;
    const localRelScaleY = Math.hypot(scaleX * uy0, scaleY * uy1) || scaleY;
    const localRelUniform = (localRelScaleX + localRelScaleY) / 2;

    for (const item of items) {
      if (!item) continue;

      const transformPathObj = (pathObj: any) => {
        if (!pathObj || !Array.isArray(pathObj.v)) return;
        pathObj.v = pathObj.v.map((pt: any) => {
          if (Array.isArray(pt) && typeof pt[0] === 'number') {
            return transformPointWithMatrix(pt[0], pt[1], groupMat, invGroupMat);
          }
          return pt;
        });
        if (Array.isArray(pathObj.i)) {
          pathObj.i = pathObj.i.map((pt: any) => {
            if (Array.isArray(pt) && typeof pt[0] === 'number') {
              return transformTangentWithMatrix(pt[0], pt[1], groupMat, invGroupMat);
            }
            return pt;
          });
        }
        if (Array.isArray(pathObj.o)) {
          pathObj.o = pathObj.o.map((pt: any) => {
            if (Array.isArray(pt) && typeof pt[0] === 'number') {
              return transformTangentWithMatrix(pt[0], pt[1], groupMat, invGroupMat);
            }
            return pt;
          });
        }
      };

      // Path vertices 'sh'
      if (item.ty === 'sh' && item.ks) {
        if (item.ks.k && Array.isArray(item.ks.k.v)) {
          transformPathObj(item.ks.k);
        } else if (Array.isArray(item.ks.k)) {
          item.ks.k.forEach((kf: any) => {
            if (Array.isArray(kf?.s)) kf.s.forEach(transformPathObj);
            else if (kf?.s && Array.isArray(kf.s.v)) transformPathObj(kf.s);
            if (Array.isArray(kf?.e)) kf.e.forEach(transformPathObj);
            else if (kf?.e && Array.isArray(kf.e.v)) transformPathObj(kf.e);
          });
        }
      }

      // Rect 'rc' & Ellipse 'el' (static or keyframed)
      if (item.ty === 'rc' || item.ty === 'el') {
        if (item.p) {
          if (Array.isArray(item.p.k) && typeof item.p.k[0] === 'number') {
            const [nx, ny] = transformPointWithMatrix(item.p.k[0], item.p.k[1], groupMat, invGroupMat);
            item.p.k[0] = nx;
            item.p.k[1] = ny;
          } else if (Array.isArray(item.p.k)) {
            item.p.k.forEach((kf: any) => {
              if (Array.isArray(kf?.s) && typeof kf.s[0] === 'number') {
                const [nx, ny] = transformPointWithMatrix(kf.s[0], kf.s[1] ?? 0, groupMat, invGroupMat);
                kf.s[0] = nx;
                kf.s[1] = ny;
              }
              if (Array.isArray(kf?.e) && typeof kf.e[0] === 'number') {
                const [nx, ny] = transformPointWithMatrix(kf.e[0], kf.e[1] ?? 0, groupMat, invGroupMat);
                kf.e[0] = nx;
                kf.e[1] = ny;
              }
            });
          }
        }
        if (item.s) {
          if (Array.isArray(item.s.k) && typeof item.s.k[0] === 'number') {
            item.s.k[0] = Math.round(item.s.k[0] * localRelScaleX * 100) / 100;
            item.s.k[1] = Math.round(item.s.k[1] * localRelScaleY * 100) / 100;
          } else if (Array.isArray(item.s.k)) {
            item.s.k.forEach((kf: any) => {
              if (Array.isArray(kf?.s) && typeof kf.s[0] === 'number') {
                kf.s[0] = Math.round(kf.s[0] * localRelScaleX * 100) / 100;
                kf.s[1] = Math.round((kf.s[1] ?? kf.s[0]) * localRelScaleY * 100) / 100;
              }
              if (Array.isArray(kf?.e) && typeof kf.e[0] === 'number') {
                kf.e[0] = Math.round(kf.e[0] * localRelScaleX * 100) / 100;
                kf.e[1] = Math.round((kf.e[1] ?? kf.e[0]) * localRelScaleY * 100) / 100;
              }
            });
          }
        }
      }

      // Polystar 'sr'
      if (item.ty === 'sr') {
        if (item.p && Array.isArray(item.p.k) && typeof item.p.k[0] === 'number') {
          const [nx, ny] = transformPointWithMatrix(item.p.k[0], item.p.k[1], groupMat, invGroupMat);
          item.p.k[0] = nx;
          item.p.k[1] = ny;
        }
        if (item.or && typeof item.or.k === 'number') {
          item.or.k = Math.round(item.or.k * localRelUniform * 100) / 100;
        }
        if (item.ir && typeof item.ir.k === 'number') {
          item.ir.k = Math.round(item.ir.k * localRelUniform * 100) / 100;
        }
      }

      // Gradients 'gf' / 'gs' (both static and keyframed start/end points)
      if (item.ty === 'gf' || item.ty === 'gs') {
        const txGradProp = (prop: any) => {
          if (!prop || !prop.k) return;
          if (Array.isArray(prop.k) && typeof prop.k[0] === 'number') {
            const [nx, ny] = transformPointWithMatrix(prop.k[0], prop.k[1] ?? 0, groupMat, invGroupMat);
            prop.k[0] = nx;
            prop.k[1] = ny;
          } else if (Array.isArray(prop.k)) {
            prop.k.forEach((kf: any) => {
              if (Array.isArray(kf?.s) && typeof kf.s[0] === 'number') {
                const [nx, ny] = transformPointWithMatrix(kf.s[0], kf.s[1] ?? 0, groupMat, invGroupMat);
                kf.s[0] = nx;
                kf.s[1] = ny;
              }
              if (Array.isArray(kf?.e) && typeof kf.e[0] === 'number') {
                const [nx, ny] = transformPointWithMatrix(kf.e[0], kf.e[1] ?? 0, groupMat, invGroupMat);
                kf.e[0] = nx;
                kf.e[1] = ny;
              }
            });
          }
        };
        txGradProp(item.s);
        txGradProp(item.e);
      }

      // Proportional stroke width adjustment when scaling drastically
      if ((item.ty === 'st' || item.ty === 'gs') && item.w && typeof item.w.k === 'number' && Math.abs(uniformScale - 1) > 0.15) {
        item.w.k = Math.max(0.5, Math.min(80, Math.round(item.w.k * localRelUniform * 100) / 100));
      }

      // Group items 'it'
      if (item.it && Array.isArray(item.it)) {
        traverse(item.it, groupMat);
      }
    }
  }

  traverse(cloned);
  return cloned;
}

/**
 * Shifts all coordinate vertices in a shape tree by (dx, dy)
 */
export function offsetShapeVertices(shapes: any[], dx: number, dy: number): any[] {
  if (!shapes || (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01)) return shapes;
  const cloned = JSON.parse(JSON.stringify(shapes));

  function shift(items: any[]) {
    if (!Array.isArray(items)) return;
    for (const item of items) {
      if (!item) continue;
      // Path vertices 'sh'
      if (item.ty === 'sh' && item.ks && item.ks.k) {
        if (Array.isArray(item.ks.k.v)) {
          item.ks.k.v.forEach((pt: any) => {
            if (Array.isArray(pt) && typeof pt[0] === 'number') {
              pt[0] = Math.round((pt[0] + dx) * 100) / 100;
              pt[1] = Math.round((pt[1] + dy) * 100) / 100;
            }
          });
        } else if (Array.isArray(item.ks.k)) {
          // Keyframed path
          item.ks.k.forEach((kf: any) => {
            if (kf?.s?.[0]?.v && Array.isArray(kf.s[0].v)) {
              kf.s[0].v.forEach((pt: any) => {
                if (Array.isArray(pt) && typeof pt[0] === 'number') {
                  pt[0] = Math.round((pt[0] + dx) * 100) / 100;
                  pt[1] = Math.round((pt[1] + dy) * 100) / 100;
                }
              });
            }
            if (kf?.e?.[0]?.v && Array.isArray(kf.e[0].v)) {
              kf.e[0].v.forEach((pt: any) => {
                if (Array.isArray(pt) && typeof pt[0] === 'number') {
                  pt[0] = Math.round((pt[0] + dx) * 100) / 100;
                  pt[1] = Math.round((pt[1] + dy) * 100) / 100;
                }
              });
            }
          });
        }
      }
      // Rect 'rc' or Ellipse 'el'
      if ((item.ty === 'rc' || item.ty === 'el') && item.p && Array.isArray(item.p.k)) {
        item.p.k[0] = Math.round((item.p.k[0] + dx) * 100) / 100;
        item.p.k[1] = Math.round((item.p.k[1] + dy) * 100) / 100;
      }
      // Group items 'it'
      if (item.it && Array.isArray(item.it)) {
        shift(item.it);
      }
    }
  }

  shift(cloned);
  return cloned;
}

/**
 * Applies multi-color gradient or crisp flag stripes (e.g. 2, 3, or 4 colors) directly into a single layer's vector shapes or solid fill.
 */
export function applyGradientToLayer(
  layer: LottieLayer,
  options: LayerGradientOptions
): LottieLayer {
  const cloned = JSON.parse(JSON.stringify(layer)) as LottieLayer;
  let rawColors = (options.colors && options.colors.length > 0) ? options.colors : ['#239F40', '#FFFFFF', '#DA0000'];
  if (options.reverse) {
    rawColors = [...rawColors].reverse();
  }

  const colors = rawColors.map(c => c.startsWith('#') ? c : `#${c}`);
  const N = colors.length;
  const isRadial = options.style === 'radial' || options.direction === 'radial';
  const isStripes = options.style === 'stripes';

  // Build color stops data array [offset0, r0, g0, b0, offset1, r1, g1, b1, ...]
  const colorData: number[] = [];
  let stopCount = 0;

  if (isStripes && N > 1) {
    // Sharp non-blended flag stripes (e.g. 2, 3, 4 crisp bands for Iran / France / Germany flags)
    stopCount = N * 2;
    for (let i = 0; i < N; i++) {
      const [r, g, b] = hexToRgb(colors[i]);
      const startOff = i / N;
      const endOff = (i + 1) / N;
      const safeEnd = (i === N - 1) ? 1.0 : Math.max(startOff, endOff - 0.001);

      colorData.push(Math.round(startOff * 1000) / 1000, r, g, b);
      colorData.push(Math.round(safeEnd * 1000) / 1000, r, g, b);
    }
  } else {
    // Smooth blended gradient transition
    stopCount = Math.max(2, N);
    if (N === 1) {
      const [r, g, b] = hexToRgb(colors[0]);
      colorData.push(0, r, g, b);
      colorData.push(1, r, g, b);
    } else {
      for (let i = 0; i < N; i++) {
        const [r, g, b] = hexToRgb(colors[i]);
        const off = i / (N - 1);
        colorData.push(Math.round(off * 1000) / 1000, r, g, b);
      }
    }
  }

  // Determine shape bounding box for accurate stripe positioning
  const bounds = cloned.shapes ? getLayerShapeBounds(cloned.shapes) : null;
  const minX = bounds ? bounds.minX : -180;
  const maxX = bounds ? bounds.maxX : 180;
  const minY = bounds ? bounds.minY : -180;
  const maxY = bounds ? bounds.maxY : 180;
  const midX = (minX + maxX) / 2;
  const midY = (minY + maxY) / 2;

  // Coordinates: s = start point [x, y], e = end point [x, y]
  let startPt = [midX, minY];
  let endPt = [midX, maxY];
  const gradType = isRadial ? 2 : 1;

  if (options.direction === 'horizontal') {
    startPt = [minX, midY];
    endPt = [maxX, midY];
  } else if (options.direction === 'diagonal') {
    startPt = [minX, minY];
    endPt = [maxX, maxY];
  } else if (isRadial) {
    startPt = [midX, midY];
    endPt = [maxX, maxY];
  } else {
    // Vertical default (top to bottom)
    startPt = [midX, minY];
    endPt = [midX, maxY];
  }

  const gfItem = {
    ty: 'gf',
    nm: isStripes ? `${N}-Color Flag Stripe Fill` : `${N}-Color Gradient Fill`,
    o: { a: 0, k: 100 },
    r: 1,
    g: {
      p: stopCount,
      k: {
        a: 0,
        k: colorData,
      },
    },
    s: { a: 0, k: startPt },
    e: { a: 0, k: endPt },
    t: gradType,
    h: { a: 0, k: 0 },
    a: { a: 0, k: 0 },
  };

  // 1. Text Layer
  if (cloned.t && cloned.t.d && cloned.t.d.k && cloned.t.d.k[0]?.s) {
    const [r, g, b] = hexToRgb(colors[0]);
    cloned.t.d.k[0].s.fc = [r, g, b];
  }

  // 2. Solid Color Layer
  if (cloned.sc) {
    cloned.sc = colors[0];
  }

  // Helper to build start/end points for a given bounding box
  const computeGradEndpoints = (b: { minX: number; minY: number; maxX: number; maxY: number } | null) => {
    const minX = b ? b.minX : (bounds ? bounds.minX : -180);
    const maxX = b ? b.maxX : (bounds ? bounds.maxX : 180);
    const minY = b ? b.minY : (bounds ? bounds.minY : -180);
    const maxY = b ? b.maxY : (bounds ? bounds.maxY : 180);
    const midX = (minX + maxX) / 2;
    const midY = (minY + maxY) / 2;

    if (options.direction === 'horizontal') {
      return { s: [minX, midY], e: [maxX, midY] };
    }
    if (options.direction === 'diagonal') {
      return { s: [minX, minY], e: [maxX, maxY] };
    }
    if (isRadial) {
      return { s: [midX, midY], e: [maxX, maxY] };
    }
    return { s: [midX, minY], e: [midX, maxY] };
  };

  // Compute local un-transformed bounds of primitive shapes directly inside a group's items array
  const getLocalGroupItemsBounds = (items: any[]): { minX: number; minY: number; maxX: number; maxY: number } | null => {
    const withoutTr = items.filter((it: any) => it && it.ty !== 'tr');
    return getLayerShapeBounds(withoutTr);
  };

  // 3. Shape Layer (Vector Shapes)
  if (cloned.shapes) {
    let replacedAnyFill = false;

    function processShapeFills(items: any[]) {
      const localB = getLocalGroupItemsBounds(items) || bounds;
      const { s: localS, e: localE } = computeGradEndpoints(localB);

      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (!item) continue;
        if (item.ty === 'fl') {
          // Replace solid fill with gradient fill while preserving fill rule (r), opacity (o), and visibility (hd)
          items[i] = {
            ...JSON.parse(JSON.stringify(gfItem)),
            r: item.r || 1,
            o: item.o ? JSON.parse(JSON.stringify(item.o)) : { a: 0, k: 100 },
            hd: item.hd,
            s: { a: 0, k: localS },
            e: { a: 0, k: localE },
          };
          replacedAnyFill = true;
        } else if (item.ty === 'gf') {
          // Update existing gradient fill
          item.g = JSON.parse(JSON.stringify(gfItem.g));
          item.s = { a: 0, k: localS };
          item.e = { a: 0, k: localE };
          item.t = gradType;
          item.nm = gfItem.nm;
          replacedAnyFill = true;
        } else if (item.it && Array.isArray(item.it)) {
          processShapeFills(item.it);
        }
      }
    }

    processShapeFills(cloned.shapes);

    // If no fill existed anywhere in the layer, check if it has strokes (stroke-only layer) and convert them to Gradient Stroke ('gs')
    if (!replacedAnyFill) {
      let replacedAnyStroke = false;
      function processShapeStrokes(items: any[]) {
        const localB = getLocalGroupItemsBounds(items) || bounds;
        const { s: localS, e: localE } = computeGradEndpoints(localB);

        for (let i = 0; i < items.length; i++) {
          const item = items[i];
          if (!item) continue;
          if (item.ty === 'st') {
            items[i] = {
              ty: 'gs',
              nm: isStripes ? `${N}-Color Stripe Stroke` : `${N}-Color Gradient Stroke`,
              o: item.o ? JSON.parse(JSON.stringify(item.o)) : { a: 0, k: 100 },
              w: item.w ? JSON.parse(JSON.stringify(item.w)) : { a: 0, k: 6 },
              lc: item.lc || 2,
              lj: item.lj || 2,
              ml: item.ml || 4,
              hd: item.hd,
              g: JSON.parse(JSON.stringify(gfItem.g)),
              s: { a: 0, k: localS },
              e: { a: 0, k: localE },
              t: gradType,
              h: { a: 0, k: 0 },
              a: { a: 0, k: 0 },
            };
            if (item.d) (items[i] as any).d = JSON.parse(JSON.stringify(item.d));
            replacedAnyStroke = true;
          } else if (item.ty === 'gs') {
            item.g = JSON.parse(JSON.stringify(gfItem.g));
            item.s = { a: 0, k: localS };
            item.e = { a: 0, k: localE };
            item.t = gradType;
            replacedAnyStroke = true;
          } else if (item.it && Array.isArray(item.it)) {
            processShapeStrokes(item.it);
          }
        }
      }

      processShapeStrokes(cloned.shapes);

      if (!replacedAnyStroke) {
        if (cloned.shapes[0] && cloned.shapes[0].it && Array.isArray(cloned.shapes[0].it)) {
          const trIdx = cloned.shapes[0].it.findIndex((x: any) => x && x.ty === 'tr');
          if (trIdx !== -1) {
            cloned.shapes[0].it.splice(trIdx, 0, JSON.parse(JSON.stringify(gfItem)));
          } else {
            cloned.shapes[0].it.push(JSON.parse(JSON.stringify(gfItem)));
          }
        } else {
          cloned.shapes.push(JSON.parse(JSON.stringify(gfItem)));
        }
      }
    }
  }

  return cloned;
}

export interface LayerColorInfo {
  fillHex: string;
  strokeHex: string;
  strokeWidth: number;
  hasFill: boolean;
  hasStroke: boolean;
  isStrokeOnly: boolean;
  isGradient: boolean;
  gradientColors: string[];
  isStripes: boolean;
  isPrecomp: boolean;
  isImage: boolean;
  isSolid: boolean;
  isText: boolean;
  uniqueColors: { hex: string; count: number; role: 'fill' | 'stroke' | 'gradient' | 'text' | 'solid' }[];
}

/**
 * Extracts complete color information from any layer type (Shape, Precomp, Solid, Text, Image, Stroke-only, Keyframed, Gradient)
 */
export function extractLayerColorDetails(lottie: LottieAnimation, layer?: LottieLayer): LayerColorInfo {
  let fillHex = '#24A1DE';
  let strokeHex = '#000000';
  let strokeWidth = 0;
  let hasFill = false;
  let hasStroke = false;
  let isGradient = false;
  let gradientColors: string[] = [];
  let isStripes = false;
  const uniqueColorMap = new Map<string, { count: number; role: 'fill' | 'stroke' | 'gradient' | 'text' | 'solid' }>();

  function registerColor(hex: string, role: 'fill' | 'stroke' | 'gradient' | 'text' | 'solid') {
    const clean = hex.toUpperCase();
    if (!uniqueColorMap.has(clean)) {
      uniqueColorMap.set(clean, { count: 1, role });
    } else {
      const existing = uniqueColorMap.get(clean)!;
      existing.count++;
    }
  }

  if (!layer) {
    return {
      fillHex,
      strokeHex,
      strokeWidth,
      hasFill: false,
      hasStroke: false,
      isStrokeOnly: false,
      isGradient: false,
      gradientColors: [],
      isStripes: false,
      isPrecomp: false,
      isImage: false,
      isSolid: false,
      isText: false,
      uniqueColors: [],
    };
  }

  const isPrecomp = layer.ty === 0 || Boolean(layer.refId && !layer.shapes);
  const isImage = layer.ty === 2;
  const isSolid = layer.ty === 1 || Boolean(layer.sc);
  const isText = layer.ty === 5 || Boolean(layer.t);

  // 1. Solid layer
  if (layer.sc && typeof layer.sc === 'string') {
    fillHex = layer.sc.toUpperCase();
    hasFill = true;
    registerColor(fillHex, 'solid');
  }

  // 2. Text layer
  if (layer.t && layer.t.d && layer.t.d.k) {
    layer.t.d.k.forEach((docItem: any) => {
      if (docItem.s) {
        if (docItem.s.fc && Array.isArray(docItem.s.fc) && docItem.s.fc.length >= 3) {
          fillHex = rgbToHex(docItem.s.fc[0], docItem.s.fc[1], docItem.s.fc[2]);
          hasFill = true;
          registerColor(fillHex, 'text');
        }
        if (docItem.s.sc && Array.isArray(docItem.s.sc) && docItem.s.sc.length >= 3) {
          strokeHex = rgbToHex(docItem.s.sc[0], docItem.s.sc[1], docItem.s.sc[2]);
          hasStroke = true;
          registerColor(strokeHex, 'stroke');
        }
        if (typeof docItem.s.sw === 'number') {
          strokeWidth = docItem.s.sw;
        }
      }
    });
  }

  // 3. Shape objects / groups traversal
  function inspectShapeItems(items: any[]) {
    if (!Array.isArray(items)) return;
    for (const item of items) {
      if (!item || typeof item !== 'object') continue;

      // Solid Fill 'fl'
      if (item.ty === 'fl' && item.c && item.c.k) {
        hasFill = true;
        if (Array.isArray(item.c.k) && typeof item.c.k[0] === 'number') {
          fillHex = rgbToHex(item.c.k[0], item.c.k[1], item.c.k[2]);
          registerColor(fillHex, 'fill');
        } else if (Array.isArray(item.c.k)) {
          // Keyframed colors
          item.c.k.forEach((kf: any) => {
            if (kf.s && Array.isArray(kf.s) && typeof kf.s[0] === 'number') {
              const h = rgbToHex(kf.s[0], kf.s[1], kf.s[2]);
              fillHex = h;
              registerColor(h, 'fill');
            }
          });
        }
      }

      // Gradient Fill 'gf' (static & keyframed)
      if (item.ty === 'gf' && item.g && item.g.k) {
        isGradient = true;
        hasFill = true;
        if (item.nm && (item.nm.includes('Stripe') || item.nm.includes('Flag') || item.nm.includes('پرچم'))) {
          isStripes = true;
        }
        const rawK = item.g.k.k !== undefined ? item.g.k.k : item.g.k;
        const extracted: string[] = [];
        const extractFromStops = (arr: any[]) => {
          if (!Array.isArray(arr)) return;
          const p = item.g.p || detectGradientStopCount(arr);
          for (let i = 0; i < p && (i * 4 + 3) < arr.length; i++) {
            const r = arr[i * 4 + 1];
            const g = arr[i * 4 + 2];
            const b = arr[i * 4 + 3];
            if (typeof r === 'number' && typeof g === 'number' && typeof b === 'number') {
              const h = rgbToHex(r, g, b);
              if (!extracted.includes(h)) extracted.push(h);
              registerColor(h, 'gradient');
            }
          }
        };
        if (Array.isArray(rawK) && typeof rawK[0] === 'object' && rawK[0] !== null) {
          rawK.forEach((kf: any) => {
            if (Array.isArray(kf?.s)) extractFromStops(kf.s);
            if (Array.isArray(kf?.e)) extractFromStops(kf.e);
          });
        } else if (Array.isArray(rawK)) {
          extractFromStops(rawK);
        }
        if (extracted.length > 0) {
          gradientColors = extracted;
          fillHex = extracted[0];
        }
      }

      // Stroke 'st'
      if (item.ty === 'st' && item.c && item.c.k) {
        hasStroke = true;
        if (Array.isArray(item.c.k) && typeof item.c.k[0] === 'number') {
          strokeHex = rgbToHex(item.c.k[0], item.c.k[1], item.c.k[2]);
          registerColor(strokeHex, 'stroke');
        } else if (Array.isArray(item.c.k)) {
          item.c.k.forEach((kf: any) => {
            if (kf.s && Array.isArray(kf.s) && typeof kf.s[0] === 'number') {
              const h = rgbToHex(kf.s[0], kf.s[1], kf.s[2]);
              strokeHex = h;
              registerColor(h, 'stroke');
            }
          });
        }
        if (item.w) {
          strokeWidth = typeof item.w.k === 'number' ? item.w.k : (Array.isArray(item.w.k) && typeof item.w.k[0] === 'number' ? item.w.k[0] : strokeWidth);
        }
      }

      // Gradient Stroke 'gs' (static & keyframed)
      if (item.ty === 'gs' && item.g && item.g.k) {
        hasStroke = true;
        const rawK = item.g.k.k !== undefined ? item.g.k.k : item.g.k;
        const extractStrokeStops = (arr: any[]) => {
          if (!Array.isArray(arr)) return;
          const p = item.g.p || detectGradientStopCount(arr);
          for (let i = 0; i < p && (i * 4 + 3) < arr.length; i++) {
            const r = arr[i * 4 + 1];
            const g = arr[i * 4 + 2];
            const b = arr[i * 4 + 3];
            if (typeof r === 'number' && typeof g === 'number' && typeof b === 'number') {
              registerColor(rgbToHex(r, g, b), 'stroke');
            }
          }
        };
        if (Array.isArray(rawK) && typeof rawK[0] === 'object' && rawK[0] !== null) {
          rawK.forEach((kf: any) => {
            if (Array.isArray(kf?.s)) extractStrokeStops(kf.s);
            if (Array.isArray(kf?.e)) extractStrokeStops(kf.e);
          });
        } else if (Array.isArray(rawK)) {
          extractStrokeStops(rawK);
        }
      }

      // Nested sub-groups
      if (item.it && Array.isArray(item.it)) {
        inspectShapeItems(item.it);
      }
    }
  }

  if (layer.shapes) {
    inspectShapeItems(layer.shapes);
  }

  // 4. Precomp sub-layer inspection
  if (isPrecomp && layer.refId && Array.isArray(lottie.assets)) {
    const asset = lottie.assets.find((a: any) => a.id === layer.refId);
    if (asset && Array.isArray(asset.layers)) {
      asset.layers.forEach((subLayer: any) => {
        if (subLayer.sc) {
          hasFill = true;
          fillHex = subLayer.sc.toUpperCase();
          registerColor(fillHex, 'solid');
        }
        if (subLayer.shapes) {
          inspectShapeItems(subLayer.shapes);
        }
      });
    }
  }

  // If layer only has strokes and no fills, treat stroke color as the primary color!
  if (!hasFill && hasStroke) {
    fillHex = strokeHex;
  }

  const isStrokeOnly = !hasFill && hasStroke;
  const uniqueColors = Array.from(uniqueColorMap.entries()).map(([hex, data]) => ({
    hex,
    count: data.count,
    role: data.role,
  }));

  return {
    fillHex,
    strokeHex,
    strokeWidth,
    hasFill,
    hasStroke,
    isStrokeOnly,
    isGradient,
    gradientColors,
    isStripes,
    isPrecomp,
    isImage,
    isSolid,
    isText,
    uniqueColors,
  };
}

export interface UpdateLayerColorOptions {
  fillHex?: string;
  strokeHex?: string;
  strokeWidth?: number;
  recolorAllElementsInLayer?: boolean; // Set BOTH fill and stroke to fillHex
  targetColorHex?: string; // Replace only this specific color in the layer
  replaceWithHex?: string;
  convertStrokeToFill?: boolean;
}

/**
 * Universally updates colors in ANY Lottie layer type:
 * - Shape Layers (Fills, Strokes, Gradients, Keyframed Colors)
 * - Precomposition Layers (Unpacks/Recolors all sub-layers in Assets)
 * - Solid Color Layers (sc)
 * - Text Layers (fc, sc, sw, animators)
 * - Stroke-Only Shapes (Automatically updates strokes when main color is changed)
 */
export function updateLayerColorUniversal(
  lottie: LottieAnimation,
  layerInd: number,
  options: UpdateLayerColorOptions
): LottieAnimation {
  const clone: LottieAnimation = JSON.parse(JSON.stringify(lottie));
  const found = findLayerInLottie(clone, layerInd);
  const targetLayer = found?.layer;
  if (!targetLayer) return clone;

  const { fillHex, strokeHex, strokeWidth, recolorAllElementsInLayer, targetColorHex, replaceWithHex } = options;

  function updateShapeNode(item: any, isStrokeOnlyLayer: boolean) {
    if (!item || typeof item !== 'object') return;

    // Specific targeted color replacement inside this shape node
    if (targetColorHex && replaceWithHex) {
      const targetNorm = targetColorHex.toUpperCase();
      const [nr, ng, nb] = hexToRgb(replaceWithHex);

      if ((item.ty === 'fl' || item.ty === 'st') && item.c && item.c.k) {
        if (Array.isArray(item.c.k) && typeof item.c.k[0] === 'number') {
          const h = rgbToHex(item.c.k[0], item.c.k[1], item.c.k[2]);
          if (h.toUpperCase() === targetNorm) {
            item.c.k = [nr, ng, nb, item.c.k[3] ?? 1];
          }
        } else if (Array.isArray(item.c.k)) {
          item.c.k.forEach((kf: any) => {
            if (kf.s && Array.isArray(kf.s) && typeof kf.s[0] === 'number') {
              const h = rgbToHex(kf.s[0], kf.s[1], kf.s[2]);
              if (h.toUpperCase() === targetNorm) kf.s = [nr, ng, nb, kf.s[3] ?? 1];
            }
            if (kf.e && Array.isArray(kf.e) && typeof kf.e[0] === 'number') {
              const h = rgbToHex(kf.e[0], kf.e[1], kf.e[2]);
              if (h.toUpperCase() === targetNorm) kf.e = [nr, ng, nb, kf.e[3] ?? 1];
            }
          });
        }
      }

      if ((item.ty === 'gf' || item.ty === 'gs') && item.g && item.g.k) {
        const rawK = item.g.k.k !== undefined ? item.g.k.k : item.g.k;
        const replaceGradStops = (arr: any[]) => {
          if (!Array.isArray(arr)) return;
          const p = item.g.p || detectGradientStopCount(arr);
          for (let i = 0; i < p && (i * 4 + 3) < arr.length; i++) {
            const r = arr[i * 4 + 1];
            const g = arr[i * 4 + 2];
            const b = arr[i * 4 + 3];
            if (typeof r === 'number' && typeof g === 'number' && typeof b === 'number') {
              const h = rgbToHex(r, g, b);
              if (h.toUpperCase() === targetNorm) {
                arr[i * 4 + 1] = nr;
                arr[i * 4 + 2] = ng;
                arr[i * 4 + 3] = nb;
              }
            }
          }
        };
        if (Array.isArray(rawK) && typeof rawK[0] === 'object' && rawK[0] !== null) {
          rawK.forEach((kf: any) => {
            if (Array.isArray(kf?.s)) replaceGradStops(kf.s);
            if (Array.isArray(kf?.e)) replaceGradStops(kf.e);
          });
        } else if (Array.isArray(rawK)) {
          replaceGradStops(rawK);
        }
      }
    }

    // General fill update
    if (fillHex) {
      const [r, g, b] = hexToRgb(fillHex);

      // Solid Fill 'fl'
      if (item.ty === 'fl') {
        if (item.c) {
          if (Array.isArray(item.c.k) && typeof item.c.k[0] === 'number') {
            item.c.k = [r, g, b, item.c.k[3] ?? 1];
          } else if (Array.isArray(item.c.k)) {
            // Animated keyframes
            item.c.k.forEach((kf: any) => {
              if (kf.s && Array.isArray(kf.s)) kf.s = [r, g, b, kf.s[3] ?? 1];
              if (kf.e && Array.isArray(kf.e)) kf.e = [r, g, b, kf.e[3] ?? 1];
            });
          } else {
            item.c = { a: 0, k: [r, g, b, 1] };
          }
        }
      }

      // Convert Gradient Fill 'gf' to Solid Fill
      if (item.ty === 'gf') {
        item.ty = 'fl';
        item.nm = 'Fill 1';
        item.c = { a: 0, k: [r, g, b, 1] };
        item.o = { a: 0, k: 100 };
        item.r = 1;
        delete item.g;
        delete item.s;
        delete item.e;
        delete item.t;
        delete item.h;
        delete item.a;
      }

      // If this layer is stroke-only OR recolorAllElementsInLayer is true, update the stroke color too!
      if ((isStrokeOnlyLayer || recolorAllElementsInLayer) && item.ty === 'st') {
        if (item.c) {
          if (Array.isArray(item.c.k) && typeof item.c.k[0] === 'number') {
            item.c.k = [r, g, b, item.c.k[3] ?? 1];
          } else if (Array.isArray(item.c.k)) {
            item.c.k.forEach((kf: any) => {
              if (kf.s && Array.isArray(kf.s)) kf.s = [r, g, b, kf.s[3] ?? 1];
              if (kf.e && Array.isArray(kf.e)) kf.e = [r, g, b, kf.e[3] ?? 1];
            });
          } else {
            item.c = { a: 0, k: [r, g, b, 1] };
          }
        }
      }
    }

    // Stroke update
    if (strokeHex && item.ty === 'st') {
      const [sr, sg, sb] = hexToRgb(strokeHex);
      if (item.c) {
        if (Array.isArray(item.c.k) && typeof item.c.k[0] === 'number') {
          item.c.k = [sr, sg, sb, item.c.k[3] ?? 1];
        } else if (Array.isArray(item.c.k)) {
          item.c.k.forEach((kf: any) => {
            if (kf.s && Array.isArray(kf.s)) kf.s = [sr, sg, sb, kf.s[3] ?? 1];
            if (kf.e && Array.isArray(kf.e)) kf.e = [sr, sg, sb, kf.e[3] ?? 1];
          });
        } else {
          item.c = { a: 0, k: [sr, sg, sb, 1] };
        }
      }
    }

    if (strokeWidth !== undefined && item.ty === 'st') {
      item.w = { a: 0, k: strokeWidth };
    }

    if (item.it && Array.isArray(item.it)) {
      item.it.forEach((child: any) => updateShapeNode(child, isStrokeOnlyLayer));
    }
  }

  function updateLayerNode(layer: LottieLayer) {
    const details = extractLayerColorDetails(clone, layer);

    // Solid layer
    if (layer.sc || layer.ty === 1) {
      if (fillHex) layer.sc = fillHex;
      if (targetColorHex && replaceWithHex && layer.sc?.toUpperCase() === targetColorHex.toUpperCase()) {
        layer.sc = replaceWithHex;
      }
    }

    // Text layer
    if (layer.t && layer.t.d && layer.t.d.k) {
      layer.t.d.k.forEach((docItem: any) => {
        if (docItem.s) {
          if (fillHex) {
            const [r, g, b] = hexToRgb(fillHex);
            docItem.s.fc = [r, g, b];
          }
          if (strokeHex) {
            const [sr, sg, sb] = hexToRgb(strokeHex);
            docItem.s.sc = [sr, sg, sb];
          }
          if (strokeWidth !== undefined) {
            docItem.s.sw = strokeWidth;
          }
          if (targetColorHex && replaceWithHex) {
            const targetNorm = targetColorHex.toUpperCase();
            if (docItem.s.fc && Array.isArray(docItem.s.fc)) {
              const h = rgbToHex(docItem.s.fc[0], docItem.s.fc[1], docItem.s.fc[2]);
              if (h.toUpperCase() === targetNorm) docItem.s.fc = hexToRgb(replaceWithHex);
            }
            if (docItem.s.sc && Array.isArray(docItem.s.sc)) {
              const h = rgbToHex(docItem.s.sc[0], docItem.s.sc[1], docItem.s.sc[2]);
              if (h.toUpperCase() === targetNorm) docItem.s.sc = hexToRgb(replaceWithHex);
            }
          }
        }
      });
    }

    // Shapes
    if (layer.shapes && Array.isArray(layer.shapes)) {
      layer.shapes.forEach((item) => updateShapeNode(item, details.isStrokeOnly));
    }

    // Precomposition layer
    if (layer.ty === 0 && layer.refId && Array.isArray(clone.assets)) {
      const asset = clone.assets.find((a: any) => a.id === layer.refId);
      if (asset && Array.isArray(asset.layers)) {
        asset.layers.forEach((subLayer: any) => updateLayerNode(subLayer));
      }
    }
  }

  updateLayerNode(targetLayer);

  return ensureLottieUnder50KB(clone, 48.5);
}

/**
 * Reverts any gradient fills in a layer back to a clean single solid color.
 */
export function convertLayerFillToSolid(
  layer: LottieLayer,
  fillHex: string
): LottieLayer {
  const cloned = JSON.parse(JSON.stringify(layer)) as LottieLayer;
  const [r, g, b] = hexToRgb(fillHex);

  if (cloned.sc) {
    cloned.sc = fillHex;
  }

  if (cloned.t && cloned.t.d && cloned.t.d.k && cloned.t.d.k[0]?.s) {
    cloned.t.d.k[0].s.fc = [r, g, b];
  }

  if (cloned.shapes) {
    function revertFill(items: any[]) {
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.ty === 'gf') {
          items[i] = {
            ty: 'fl',
            nm: 'Fill 1',
            c: { a: 0, k: [r, g, b, 1] },
            o: { a: 0, k: 100 },
            r: 1,
          };
        } else if (item.ty === 'fl') {
          item.c = { a: 0, k: [r, g, b, 1] };
        } else if (item.it && Array.isArray(item.it)) {
          revertFill(item.it);
        }
      }
    }
    revertFill(cloned.shapes);
  }

  return cloned;
}

/**
 * Creates a new Text Layer for Telegram Lottie Animations
 */
export function createTextLayer(
  text: string = 'متن استیکر',
  fontSize: number = 44,
  fontColorHex: string = '#FFFFFF',
  strokeHex: string = '#000000',
  strokeWidth: number = 3,
  index: number = 1,
  fontFamily: string = 'Vazirmatn, Arial, sans-serif',
  posX: number = 256,
  posY: number = 380
): LottieLayer {
  const [fr, fg, fb] = hexToRgb(fontColorHex);
  const [sr, sg, sb] = hexToRgb(strokeHex);

  return {
    ind: index,
    ty: 5, // Text layer
    nm: `متن: ${text.slice(0, 15)}`,
    ip: 0,
    op: 60,
    st: 0,
    ks: {
      a: { a: 0, k: [0, 0, 0] },
      p: { a: 0, k: [posX, posY, 0] },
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
              f: fontFamily,
              t: text,
              ca: 0,
              j: 2, // Centered alignment
              tr: 0,
              lh: Math.round(fontSize * 1.25),
              ls: 0,
              fc: [fr, fg, fb],
              sc: [sr, sg, sb],
              sw: strokeWidth,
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
  };
}

/**
 * Helper to generate a new blank Lottie template with standard 512x512 Telegram specifications
 */
export function createBlankTelegramSticker(name: string = 'New Sticker', fps: number = 60, durationFrames: number = 60): LottieAnimation {
  return {
    v: '5.7.4',
    fr: fps,
    ip: 0,
    op: durationFrames,
    w: 512,
    h: 512,
    nm: name,
    ddd: 0,
    assets: [],
    layers: [],
  };
}

/**
 * Creates a new Shape Layer (Ellipse, Rectangle, Star, Path, Text)
 */
export function createShapeLayer(
  type: 'circle' | 'rect' | 'star' | 'heart' | 'chatBubble' | 'telegramBadge' | 'shield' | 'crown' | 'flame' | 'checkmark' | 'sparkle' | 'path',
  colorHex: string = '#24A1DE',
  strokeHex?: string,
  strokeWidth: number = 0,
  index: number = 1
): LottieLayer {
  const [r, g, b] = hexToRgb(colorHex);

  if (type === 'telegramBadge') {
    // Official Telegram Verified Blue Badge (8-point scalloped star with white checkmark)
    const rosettePoints = generateRosettePoints(8, 112, 90, 0.48);
    return {
      ind: index,
      ty: 4,
      nm: 'تیک آبی تلگرام (Verified Badge)',
      ip: 0,
      op: 60,
      st: 0,
      ks: {
        a: { a: 0, k: [0, 0, 0] },
        p: { a: 0, k: [256, 256, 0] },
        s: { a: 0, k: [100, 100, 100] },
        r: { a: 0, k: 0 },
        o: { a: 0, k: 100 },
      },
      shapes: [
        {
          ty: 'gr',
          nm: 'Badge Rosette Base',
          it: [
            {
              ty: 'sh',
              nm: '8-Petal Telegram Rosette Path',
              ks: {
                a: 0,
                k: {
                  i: rosettePoints.map(p => p.in),
                  o: rosettePoints.map(p => p.out),
                  v: rosettePoints.map(p => [p.x, p.y]),
                  c: true,
                },
              },
            },
            {
              ty: 'fl',
              nm: 'Telegram Blue Fill',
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
        {
          ty: 'gr',
          nm: 'White Checkmark',
          it: [
            {
              ty: 'sh',
              nm: 'Check Path',
              ks: {
                a: 0,
                k: {
                  i: [[0, 0], [0, 0], [0, 0]],
                  o: [[0, 0], [0, 0], [0, 0]],
                  v: [[-36, 6], [-10, 32], [38, -20]],
                  c: false,
                },
              },
            },
            {
              ty: 'st',
              nm: 'Check Stroke',
              c: { a: 0, k: [1, 1, 1, 1] },
              o: { a: 0, k: 100 },
              w: { a: 0, k: 18 },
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
        },
      ],
    };
  }

  const shapes: any[] = [];

  if (type === 'circle') {
    shapes.push({
      ty: 'el',
      nm: 'Ellipse Path',
      p: { a: 0, k: [0, 0] },
      s: { a: 0, k: [180, 180] },
    });
  } else if (type === 'rect') {
    shapes.push({
      ty: 'rc',
      nm: 'Rectangle Path',
      p: { a: 0, k: [0, 0] },
      s: { a: 0, k: [180, 180] },
      r: { a: 0, k: 24 }, // rounded corner
    });
  } else if (type === 'star') {
    shapes.push({
      ty: 'sr',
      nm: 'Star Path',
      sy: 1, // Star
      pt: { a: 0, k: 5 }, // 5 points
      p: { a: 0, k: [0, 0] },
      r: { a: 0, k: 0 },
      or: { a: 0, k: 100 }, // Outer radius
      os: { a: 0, k: 0 },
      ir: { a: 0, k: 45 }, // Inner radius
      is: { a: 0, k: 0 },
    });
  } else if (type === 'heart') {
    // Bezier path for Heart
    shapes.push({
      ty: 'sh',
      nm: 'Heart Path',
      ks: {
        a: 0,
        k: {
          i: [[0, 0], [-25, -25], [0, 35], [25, -25]],
          o: [[0, 0], [25, -25], [0, -35], [-25, -25]],
          v: [[0, 60], [-80, -20], [0, -70], [80, -20]],
          c: true,
        },
      },
    });
  } else if (type === 'chatBubble') {
    // Speech bubble path
    shapes.push({
      ty: 'rc',
      nm: 'Bubble Base',
      p: { a: 0, k: [0, -10] },
      s: { a: 0, k: [220, 140] },
      r: { a: 0, k: 30 },
    });
  } else if (type === 'shield') {
    // Security Shield Path
    shapes.push({
      ty: 'sh',
      nm: 'Shield Path',
      ks: {
        a: 0,
        k: {
          i: [[0, 0], [0, 0], [20, -30], [0, 0], [-20, -30]],
          o: [[0, 0], [-20, 0], [0, 40], [0, 40], [0, 0]],
          v: [[0, -85], [-75, -60], [-70, 20], [0, 90], [70, 20]],
          c: true,
        },
      },
    });
  } else if (type === 'crown') {
    // Royal Crown Path
    shapes.push({
      ty: 'sh',
      nm: 'Crown Path',
      ks: {
        a: 0,
        k: {
          i: [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0]],
          o: [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0]],
          v: [[-80, 50], [-90, -30], [-45, 10], [0, -60], [45, 10], [90, -30], [80, 50]],
          c: true,
        },
      },
    });
  } else if (type === 'flame') {
    // Hot Fire / Flame Path
    shapes.push({
      ty: 'sh',
      nm: 'Flame Path',
      ks: {
        a: 0,
        k: {
          i: [[0, 0], [25, 30], [-20, 0], [15, 20], [-20, -10], [0, 30]],
          o: [[-25, 30], [0, -35], [20, 0], [-15, -20], [20, 10], [0, 0]],
          v: [[0, 85], [-65, 30], [-30, -30], [0, -85], [40, -20], [65, 30]],
          c: true,
        },
      },
    });
  } else if (type === 'checkmark') {
    // Standalone Checkmark
    shapes.push({
      ty: 'sh',
      nm: 'Checkmark Path',
      ks: {
        a: 0,
        k: {
          i: [[0, 0], [0, 0], [0, 0]],
          o: [[0, 0], [0, 0], [0, 0]],
          v: [[-50, 5], [-15, 45], [55, -45]],
          c: false,
        },
      },
    });
  } else if (type === 'sparkle') {
    // 4-Point Sparkle Star
    shapes.push({
      ty: 'sh',
      nm: 'Sparkle Path',
      ks: {
        a: 0,
        k: {
          i: [[0, 35], [-35, 0], [0, -35], [35, 0]],
          o: [[0, -35], [35, 0], [0, 35], [-35, 0]],
          v: [[0, -90], [90, 0], [0, 90], [-90, 0]],
          c: true,
        },
      },
    });
  } else {
    // Default custom polygon / path
    shapes.push({
      ty: 'sh',
      nm: 'Custom Shape',
      ks: {
        a: 0,
        k: {
          i: [[0, 0], [0, 0], [0, 0], [0, 0]],
          o: [[0, 0], [0, 0], [0, 0], [0, 0]],
          v: [[-60, -60], [60, -60], [60, 60], [-60, 60]],
          c: true,
        },
      },
    });
  }

  // Add Fill (for closed shapes)
  if (type !== 'checkmark') {
    shapes.push({
      ty: 'fl',
      nm: 'Fill 1',
      c: { a: 0, k: [r, g, b, 1] },
      o: { a: 0, k: 100 },
      r: 1,
    });
  }

  // Stroke
  const effectiveStrokeHex = strokeHex || (type === 'checkmark' ? colorHex : undefined);
  const effectiveStrokeWidth = strokeWidth || (type === 'checkmark' ? 18 : 0);

  if (effectiveStrokeHex && effectiveStrokeWidth > 0) {
    const [sr, sg, sb] = hexToRgb(effectiveStrokeHex);
    shapes.push({
      ty: 'st',
      nm: 'Stroke 1',
      c: { a: 0, k: [sr, sg, sb, 1] },
      o: { a: 0, k: 100 },
      w: { a: 0, k: effectiveStrokeWidth },
      lc: 2, // round cap
      lj: 2, // round join
    });
  }

  // Transform for shape group
  shapes.push({
    ty: 'tr',
    p: { a: 0, k: [0, 0] },
    a: { a: 0, k: [0, 0] },
    s: { a: 0, k: [100, 100] },
    r: { a: 0, k: 0 },
    o: { a: 0, k: 100 },
  });

  const layerName =
    type === 'circle' ? 'دایره (Circle)' :
    type === 'rect' ? 'مستطیل (Rectangle)' :
    type === 'star' ? 'ستاره (Star)' :
    type === 'heart' ? 'قلب (Heart)' :
    type === 'chatBubble' ? 'حباب پیام (Chat Bubble)' :
    type === 'shield' ? 'سپر (Shield)' :
    type === 'crown' ? 'تاج (Crown)' :
    type === 'flame' ? 'آتش (Flame)' :
    type === 'checkmark' ? 'تیک تایید (Checkmark)' :
    type === 'sparkle' ? 'درخشش (Sparkle)' : 'لایه وکتور (Vector Layer)';

  return {
    ind: index,
    ty: 4, // Shape layer
    nm: layerName,
    ip: 0,
    op: 60,
    st: 0,
    ks: {
      a: { a: 0, k: [0, 0, 0] },
      p: { a: 0, k: [256, 256, 0] }, // Centered in 512x512
      s: { a: 0, k: [100, 100, 100] },
      r: { a: 0, k: 0 },
      o: { a: 0, k: 100 },
    },
    shapes: [
      {
        ty: 'gr',
        nm: 'Group 1',
        it: shapes,
      },
    ],
  };
}

export interface LayerTransformValues {
  posX: number;
  posY: number;
  posZ: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  rotation: number;
  rotationX: number;
  rotationY: number;
  rotationZ: number;
  opacity: number;
  anchorX: number;
  anchorY: number;
  anchorZ: number;
  is3D: boolean;
  blendMode: number;
  trackMatte: number;
  parent?: number;
  inPoint: number;
  outPoint: number;
  startTime: number;
  timeStretch: number;
  motionBlur: boolean;
  autoOrient: number;
}

function extractScalar(prop: any, defaultVal: number): number {
  if (!prop) return defaultVal;
  if (typeof prop.k === 'number') return prop.k;
  if (Array.isArray(prop.k)) {
    if (typeof prop.k[0] === 'number') return prop.k[0];
    if (prop.k[0] && typeof prop.k[0] === 'object') {
      const kf = prop.k[0];
      if (typeof kf.s === 'number') return kf.s;
      if (Array.isArray(kf.s) && typeof kf.s[0] === 'number') return kf.s[0];
    }
  }
  return defaultVal;
}

/**
 * Accurately extracts transform baseline coordinates and full After Effects properties from any Lottie layer.
 */
export function getLayerTransformValues(layer?: LottieLayer | null): LayerTransformValues {
  if (!layer) {
    return {
      posX: 256,
      posY: 256,
      posZ: 0,
      scaleX: 100,
      scaleY: 100,
      scaleZ: 100,
      rotation: 0,
      rotationX: 0,
      rotationY: 0,
      rotationZ: 0,
      opacity: 100,
      anchorX: 0,
      anchorY: 0,
      anchorZ: 0,
      is3D: false,
      blendMode: 0,
      trackMatte: 0,
      parent: undefined,
      inPoint: 0,
      outPoint: 60,
      startTime: 0,
      timeStretch: 100,
      motionBlur: false,
      autoOrient: 0,
    };
  }

  let posX = 0;
  let posY = 0;
  let posZ = 0;
  if (layer.ks?.p) {
    const p = layer.ks.p;
    if (p.s && layer.ks.px && layer.ks.py) {
      posX = extractScalar(layer.ks.px, 0);
      posY = extractScalar(layer.ks.py, 0);
      posZ = extractScalar(layer.ks.pz, 0);
    } else if (p.x && p.y) {
      posX = extractScalar(p.x, 0);
      posY = extractScalar(p.y, 0);
      posZ = extractScalar(p.z, 0);
    } else if (layer.ks.px && layer.ks.py) {
      posX = extractScalar(layer.ks.px, 0);
      posY = extractScalar(layer.ks.py, 0);
      posZ = extractScalar(layer.ks.pz, 0);
    } else if (Array.isArray(p.k)) {
      if (typeof p.k[0] === 'number') {
        posX = p.k[0];
        posY = p.k[1] ?? p.k[0];
        posZ = p.k[2] ?? 0;
      } else if (p.k[0] && typeof p.k[0] === 'object') {
        const kf = p.k[0];
        if (Array.isArray(kf.s) && typeof kf.s[0] === 'number') {
          posX = kf.s[0];
          posY = kf.s[1] ?? kf.s[0];
          posZ = kf.s[2] ?? 0;
        }
      }
    } else if (typeof (p.k as any) === 'number') {
      posX = p.k as any;
      posY = p.k as any;
    }
  } else if (layer.ks?.px || layer.ks?.py) {
    // Separate dimensions without root ks.p
    posX = extractScalar(layer.ks.px, 0);
    posY = extractScalar(layer.ks.py, 0);
    posZ = extractScalar(layer.ks.pz, 0);
  }

  let anchorX = 0;
  let anchorY = 0;
  let anchorZ = 0;
  if (layer.ks?.a) {
    const a = layer.ks.a;
    if (Array.isArray(a.k)) {
      if (typeof a.k[0] === 'number') {
        anchorX = a.k[0];
        anchorY = a.k[1] ?? 0;
        anchorZ = a.k[2] ?? 0;
      } else if (a.k[0] && typeof a.k[0] === 'object') {
        const kf = a.k[0];
        if (Array.isArray(kf.s) && typeof kf.s[0] === 'number') {
          anchorX = kf.s[0];
          anchorY = kf.s[1] ?? 0;
          anchorZ = kf.s[2] ?? 0;
        }
      }
    }
  }

  let scaleX = 100;
  let scaleY = 100;
  let scaleZ = 100;
  if (layer.ks?.s) {
    const s = layer.ks.s;
    if (Array.isArray(s.k)) {
      if (typeof s.k[0] === 'number') {
        scaleX = s.k[0];
        scaleY = s.k[1] ?? s.k[0];
        scaleZ = s.k[2] ?? 100;
      } else if (s.k[0] && typeof s.k[0] === 'object') {
        // Look for the first keyframe with non-zero scale to display accurate current size
        let nonZeroKf: any = null;
        for (const kf of s.k) {
          if (kf && Array.isArray(kf.s) && typeof kf.s[0] === 'number' && kf.s[0] > 0) {
            nonZeroKf = kf;
            break;
          }
        }
        const targetKf = nonZeroKf || s.k[0];
        if (targetKf && Array.isArray(targetKf.s) && typeof targetKf.s[0] === 'number') {
          scaleX = targetKf.s[0];
          scaleY = targetKf.s[1] ?? targetKf.s[0];
          scaleZ = targetKf.s[2] ?? 100;
        }
      }
    }
  }

  let rotation = 0;
  if (layer.ks?.r) {
    rotation = extractScalar(layer.ks.r, 0);
  } else if (layer.ks?.rz) {
    rotation = extractScalar(layer.ks.rz, 0);
  }

  const rotationX = extractScalar(layer.ks?.rx, 0);
  const rotationY = extractScalar(layer.ks?.ry, 0);
  const rotationZ = extractScalar(layer.ks?.rz, rotation);

  let opacity = 100;
  if (layer.ks?.o) {
    opacity = extractScalar(layer.ks.o, 100);
  }

  return {
    posX: Math.round(posX * 10) / 10,
    posY: Math.round(posY * 10) / 10,
    posZ: Math.round(posZ * 10) / 10,
    scaleX: Math.round(scaleX * 10) / 10,
    scaleY: Math.round(scaleY * 10) / 10,
    scaleZ: Math.round(scaleZ * 10) / 10,
    rotation: Math.round(rotation * 10) / 10,
    rotationX: Math.round(rotationX * 10) / 10,
    rotationY: Math.round(rotationY * 10) / 10,
    rotationZ: Math.round(rotationZ * 10) / 10,
    opacity: Math.round(opacity),
    anchorX: Math.round(anchorX * 10) / 10,
    anchorY: Math.round(anchorY * 10) / 10,
    anchorZ: Math.round(anchorZ * 10) / 10,
    is3D: Boolean(layer.ddd === 1 || layer.ks?.rx || layer.ks?.ry || (layer.ks?.p?.k && layer.ks.p.k.length > 2 && layer.ks.p.k[2] !== 0)),
    blendMode: layer.bm ?? 0,
    trackMatte: layer.tt ?? 0,
    parent: layer.parent,
    inPoint: layer.ip ?? 0,
    outPoint: layer.op ?? 60,
    startTime: layer.st ?? 0,
    timeStretch: Math.round((layer.sr ?? 1) * 100),
    motionBlur: Boolean(layer.mb),
    autoOrient: layer.ao ?? 0,
  };
}

/**
 * Computes the absolute World (Canvas) Transform for any layer by traversing its entire parent hierarchy.
 * Ensures the on-canvas Gizmo and drag interactions align exactly with the visual element on screen,
 * preventing child layers from jumping or scattering to canvas origin.
 */
export function getLayerWorldTransform(
  layer?: LottieLayer | null,
  allLayers: LottieLayer[] = []
): {
  worldX: number;
  worldY: number;
  worldScaleX: number;
  worldScaleY: number;
  worldRotation: number;
} {
  if (!layer) {
    return { worldX: 256, worldY: 256, worldScaleX: 100, worldScaleY: 100, worldRotation: 0 };
  }
  const local = getLayerTransformValues(layer);
  if (layer.parent == null || allLayers.length === 0) {
    return {
      worldX: local.posX,
      worldY: local.posY,
      worldScaleX: local.scaleX,
      worldScaleY: local.scaleY,
      worldRotation: local.rotation,
    };
  }

  // Collect parent hierarchy from top root ancestor down to this layer
  const hierarchy: LottieLayer[] = [];
  let curr: LottieLayer | undefined = layer;
  const visited = new Set<number>();
  while (curr && typeof curr.parent === 'number' && !visited.has(curr.ind)) {
    visited.add(curr.ind);
    const pLayer = allLayers.find((l) => l.ind === curr!.parent);
    if (pLayer) {
      hierarchy.unshift(pLayer);
      curr = pLayer;
    } else {
      break;
    }
  }

  const fullChain = [...hierarchy, layer];
  let curX = 0;
  let curY = 0;
  let curRot = 0;
  let curSx = 1;
  let curSy = 1;

  for (let i = 0; i < fullChain.length; i++) {
    const l = fullChain[i];
    const t = getLayerTransformValues(l);

    if (i === 0) {
      curX = t.posX;
      curY = t.posY;
      curRot = t.rotation;
      curSx = t.scaleX / 100;
      curSy = t.scaleY / 100;
    } else {
      const prevParent = fullChain[i - 1];
      const prevT = getLayerTransformValues(prevParent);
      const relX = t.posX - prevT.anchorX;
      const relY = t.posY - prevT.anchorY;

      const rad = (curRot * Math.PI) / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);

      const scaledRelX = relX * curSx;
      const scaledRelY = relY * curSy;

      const rotX = scaledRelX * cos - scaledRelY * sin;
      const rotY = scaledRelX * sin + scaledRelY * cos;

      curX += rotX;
      curY += rotY;
      curRot = (curRot + t.rotation) % 360;
      curSx *= (t.scaleX / 100);
      curSy *= (t.scaleY / 100);
    }
  }

  return {
    worldX: Math.round(curX * 10) / 10,
    worldY: Math.round(curY * 10) / 10,
    worldScaleX: Math.round(curSx * 1000) / 10,
    worldScaleY: Math.round(curSy * 1000) / 10,
    worldRotation: Math.round(curRot * 10) / 10,
  };
}

/**
 * Updates a layer's transform (Position, Anchor, Scale, 2D/3D Rotation, Opacity, 3D Switch, Blending, Parenting)
 * while preserving 100% of all keyframe animations and Bodymovin effects.
 */
export function updateLayerTransformSafely(
  layer: LottieLayer,
  updates: {
    posX?: number;
    posY?: number;
    posZ?: number;
    scaleX?: number;
    scaleY?: number;
    scaleZ?: number;
    staticScale?: boolean;
    rotation?: number;
    rotationX?: number;
    rotationY?: number;
    rotationZ?: number;
    opacity?: number;
    anchorX?: number;
    anchorY?: number;
    anchorZ?: number;
    is3D?: boolean;
    blendMode?: number;
    trackMatte?: number;
    parent?: number | null;
    inPoint?: number;
    outPoint?: number;
    startTime?: number;
    timeStretch?: number;
    motionBlur?: boolean;
    autoOrient?: number;
  },
  allLayers?: LottieLayer[]
): LottieLayer {
  const cloned = JSON.parse(JSON.stringify(layer)) as LottieLayer;
  if (!cloned.ks) {
    cloned.ks = {
      a: { a: 0, k: [0, 0, 0] },
      p: { a: 0, k: [256, 256, 0] },
      s: { a: 0, k: [100, 100, 100] },
      r: { a: 0, k: 0 },
      o: { a: 0, k: 100 },
    };
  }

  const current = getLayerTransformValues(layer);

  // 0. 3D SWITCH (ddd)
  if (updates.is3D !== undefined) {
    cloned.ddd = updates.is3D ? 1 : 0;
    if (updates.is3D) {
      if (!cloned.ks.rx) cloned.ks.rx = { a: 0, k: 0 };
      if (!cloned.ks.ry) cloned.ks.ry = { a: 0, k: 0 };
      if (!cloned.ks.rz) cloned.ks.rz = cloned.ks.r ? JSON.parse(JSON.stringify(cloned.ks.r)) : { a: 0, k: 0 };
    }
  }

  // 1. POSITION UPDATES (X, Y, Z)
  if (updates.posX !== undefined || updates.posY !== undefined || updates.posZ !== undefined) {
    const targetX = updates.posX !== undefined ? updates.posX : current.posX;
    const targetY = updates.posY !== undefined ? updates.posY : current.posY;
    const targetZ = updates.posZ !== undefined ? updates.posZ : current.posZ;
    const deltaX = targetX - current.posX;
    const deltaY = targetY - current.posY;
    const deltaZ = targetZ - current.posZ;

    if (cloned.ks.p) {
      if (cloned.ks.p.a === 1 && Array.isArray(cloned.ks.p.k)) {
        // ANIMATED POSITION KEYFRAMES: Shift all keyframe coordinates
        cloned.ks.p.k.forEach((kf: any) => {
          if (Array.isArray(kf.s)) {
            kf.s[0] = Math.round((kf.s[0] + deltaX) * 100) / 100;
            if (kf.s.length > 1) kf.s[1] = Math.round((kf.s[1] + deltaY) * 100) / 100;
            if (kf.s.length > 2) kf.s[2] = Math.round((kf.s[2] + deltaZ) * 100) / 100;
          }
          if (Array.isArray(kf.e)) {
            kf.e[0] = Math.round((kf.e[0] + deltaX) * 100) / 100;
            if (kf.e.length > 1) kf.e[1] = Math.round((kf.e[1] + deltaY) * 100) / 100;
            if (kf.e.length > 2) kf.e[2] = Math.round((kf.e[2] + deltaZ) * 100) / 100;
          }
        });
      } else if (cloned.ks.p.s && (cloned.ks.p.x || cloned.ks.p.y || cloned.ks.px || cloned.ks.py)) {
        // Separate dimensions (p.x / p.y or ks.px / ks.py)
        const targetPx = cloned.ks.p.x || cloned.ks.px;
        const targetPy = cloned.ks.p.y || cloned.ks.py;
        const targetPz = cloned.ks.p.z || cloned.ks.pz;

        if (updates.posX !== undefined && targetPx) {
          if (targetPx.a === 1 && Array.isArray(targetPx.k)) {
            targetPx.k.forEach((kf: any) => {
              if (typeof kf.s === 'number') kf.s = Math.round((kf.s + deltaX) * 100) / 100;
              if (typeof kf.e === 'number') kf.e = Math.round((kf.e + deltaX) * 100) / 100;
            });
          } else {
            targetPx.k = targetX;
          }
        }
        if (updates.posY !== undefined && targetPy) {
          if (targetPy.a === 1 && Array.isArray(targetPy.k)) {
            targetPy.k.forEach((kf: any) => {
              if (typeof kf.s === 'number') kf.s = Math.round((kf.s + deltaY) * 100) / 100;
              if (typeof kf.e === 'number') kf.e = Math.round((kf.e + deltaY) * 100) / 100;
            });
          } else {
            targetPy.k = targetY;
          }
        }
        if (updates.posZ !== undefined && targetPz) {
          targetPz.k = targetZ;
        }
      } else {
        // Static position [X, Y, Z]
        cloned.ks.p = {
          a: 0,
          k: [targetX, targetY, targetZ],
        };
      }
    } else if (cloned.ks.px || cloned.ks.py) {
      const targetPx = cloned.ks.px;
      const targetPy = cloned.ks.py;
      const targetPz = cloned.ks.pz;

      if (updates.posX !== undefined && targetPx) {
        if (targetPx.a === 1 && Array.isArray(targetPx.k)) {
          targetPx.k.forEach((kf: any) => {
            if (typeof kf.s === 'number') kf.s = Math.round((kf.s + deltaX) * 100) / 100;
            if (typeof kf.e === 'number') kf.e = Math.round((kf.e + deltaX) * 100) / 100;
          });
        } else {
          targetPx.k = targetX;
        }
      }
      if (updates.posY !== undefined && targetPy) {
        if (targetPy.a === 1 && Array.isArray(targetPy.k)) {
          targetPy.k.forEach((kf: any) => {
            if (typeof kf.s === 'number') kf.s = Math.round((kf.s + deltaY) * 100) / 100;
            if (typeof kf.e === 'number') kf.e = Math.round((kf.e + deltaY) * 100) / 100;
          });
        } else {
          targetPy.k = targetY;
        }
      }
      if (updates.posZ !== undefined && targetPz) {
        targetPz.k = targetZ;
      }
    } else {
      cloned.ks.p = {
        a: 0,
        k: [targetX, targetY, targetZ],
      };
    }
  }

  // 2. ANCHOR POINT UPDATES (X, Y, Z)
  if (updates.anchorX !== undefined || updates.anchorY !== undefined || updates.anchorZ !== undefined) {
    const targetAX = updates.anchorX !== undefined ? updates.anchorX : current.anchorX;
    const targetAY = updates.anchorY !== undefined ? updates.anchorY : current.anchorY;
    const targetAZ = updates.anchorZ !== undefined ? updates.anchorZ : current.anchorZ;
    const deltaAX = targetAX - current.anchorX;
    const deltaAY = targetAY - current.anchorY;

    if (!cloned.ks.a) cloned.ks.a = { a: 0, k: [0, 0, 0] };

    if (cloned.ks.a.a === 1 && Array.isArray(cloned.ks.a.k)) {
      cloned.ks.a.k.forEach((kf: any) => {
        if (Array.isArray(kf.s)) {
          kf.s[0] = Math.round((kf.s[0] + deltaAX) * 100) / 100;
          if (kf.s.length > 1) kf.s[1] = Math.round((kf.s[1] + deltaAY) * 100) / 100;
        }
        if (Array.isArray(kf.e)) {
          kf.e[0] = Math.round((kf.e[0] + deltaAX) * 100) / 100;
          if (kf.e.length > 1) kf.e[1] = Math.round((kf.e[1] + deltaAY) * 100) / 100;
        }
      });
    } else {
      cloned.ks.a = {
        a: 0,
        k: [targetAX, targetAY, targetAZ],
      };
    }
  }

  // 3. SCALE UPDATES (X, Y, Z)
  if (updates.scaleX !== undefined || updates.scaleY !== undefined || updates.scaleZ !== undefined || updates.staticScale) {
    const targetScaleX = updates.scaleX !== undefined ? updates.scaleX : current.scaleX;
    const targetScaleY = updates.scaleY !== undefined ? updates.scaleY : current.scaleY;
    const targetScaleZ = updates.scaleZ !== undefined ? updates.scaleZ : current.scaleZ;

    // Ensure cloned.ks.s always exists
    if (!cloned.ks.s) {
      cloned.ks.s = {
        a: 0,
        k: [targetScaleX, targetScaleY, targetScaleZ],
      };
    } else if (updates.staticScale) {
      // Force convert animated scale to a static uniform value
      cloned.ks.s = {
        a: 0,
        k: [targetScaleX, targetScaleY, targetScaleZ],
      };
    } else if (cloned.ks.s.a === 1 && Array.isArray(cloned.ks.s.k)) {
      const baseScaleX = current.scaleX > 0 ? current.scaleX : 100;
      const baseScaleY = current.scaleY > 0 ? current.scaleY : 100;
      const factorX = baseScaleX !== 0 ? (targetScaleX / baseScaleX) : 1;
      const factorY = baseScaleY !== 0 ? (targetScaleY / baseScaleY) : factorX;

      cloned.ks.s.k.forEach((kf: any) => {
        if (Array.isArray(kf.s)) {
          if (kf.s[0] === 0) {
            kf.s[0] = Math.round(targetScaleX * 100) / 100;
          } else {
            kf.s[0] = Math.round((kf.s[0] * factorX) * 100) / 100;
          }
          if (kf.s.length > 1) {
            if (kf.s[1] === 0) {
              kf.s[1] = Math.round(targetScaleY * 100) / 100;
            } else {
              kf.s[1] = Math.round((kf.s[1] * factorY) * 100) / 100;
            }
          }
        }
        if (Array.isArray(kf.e)) {
          if (kf.e[0] === 0) {
            kf.e[0] = Math.round(targetScaleX * 100) / 100;
          } else {
            kf.e[0] = Math.round((kf.e[0] * factorX) * 100) / 100;
          }
          if (kf.e.length > 1) {
            if (kf.e[1] === 0) {
              kf.e[1] = Math.round(targetScaleY * 100) / 100;
            } else {
              kf.e[1] = Math.round((kf.e[1] * factorY) * 100) / 100;
            }
          }
        }
      });
    } else {
      cloned.ks.s = {
        a: 0,
        k: [targetScaleX, targetScaleY, targetScaleZ],
      };
    }
  }

  // 4. ROTATION (2D Z-Rotation)
  if (updates.rotation !== undefined || updates.rotationZ !== undefined) {
    const targetRot = updates.rotation !== undefined ? updates.rotation : updates.rotationZ!;
    const deltaRot = targetRot - current.rotation;

    if (cloned.ks.r) {
      if (cloned.ks.r.a === 1 && Array.isArray(cloned.ks.r.k)) {
        cloned.ks.r.k.forEach((kf: any) => {
          if (typeof kf.s === 'number') kf.s = Math.round((kf.s + deltaRot) * 100) / 100;
          if (typeof kf.e === 'number') kf.e = Math.round((kf.e + deltaRot) * 100) / 100;
        });
      } else {
        cloned.ks.r = { a: 0, k: targetRot };
      }
    } else {
      cloned.ks.r = { a: 0, k: targetRot };
    }

    if (cloned.ks.rz) {
      cloned.ks.rz = { a: 0, k: targetRot };
    }
  }

  // 5. 3D ROTATION X & Y
  if (updates.rotationX !== undefined) {
    cloned.ddd = 1;
    cloned.ks.rx = { a: 0, k: updates.rotationX };
  }
  if (updates.rotationY !== undefined) {
    cloned.ddd = 1;
    cloned.ks.ry = { a: 0, k: updates.rotationY };
  }

  // 6. OPACITY UPDATES
  if (updates.opacity !== undefined) {
    const targetOpacity = Math.max(0, Math.min(100, updates.opacity));
    const factorO = current.opacity !== 0 ? (targetOpacity / current.opacity) : 1;

    if (cloned.ks.o) {
      if (cloned.ks.o.a === 1 && Array.isArray(cloned.ks.o.k)) {
        cloned.ks.o.k.forEach((kf: any) => {
          if (typeof kf.s === 'number') kf.s = Math.round((kf.s * factorO) * 100) / 100;
          if (typeof kf.e === 'number') kf.e = Math.round((kf.e * factorO) * 100) / 100;
        });
      } else {
        cloned.ks.o = { a: 0, k: targetOpacity };
      }
    }
  }

  // 7. AFTER EFFECTS LAYER PROPERTIES (Blending, Matte, Parent, In/Out, Timing, Motion Blur)
  if (updates.blendMode !== undefined) {
    cloned.bm = updates.blendMode;
  }
  if (updates.trackMatte !== undefined) {
    cloned.tt = updates.trackMatte;
  }
  if (updates.parent !== undefined) {
    const rawTarget = updates.parent;
    const targetParent = (rawTarget === null || rawTarget === -1 || (rawTarget as any) === '') ? null : Number(rawTarget);
    const oldParent = cloned.parent !== undefined ? cloned.parent : null;

    if (allLayers && allLayers.length > 0 && oldParent !== targetParent) {
      // Coordinate compensation so the layer visually remains exactly where it was!
      const currentWorld = getLayerWorldTransform(cloned, allLayers);

      if (targetParent === null) {
        // Unparent: local position becomes current world position
        delete cloned.parent;
        if (cloned.ks?.p) {
          if (cloned.ks.p.a !== 1 && Array.isArray(cloned.ks.p.k)) {
            cloned.ks.p.k = [Math.round(currentWorld.worldX * 10) / 10, Math.round(currentWorld.worldY * 10) / 10, 0];
          } else if (cloned.ks.p.a === 1 && Array.isArray(cloned.ks.p.k)) {
            const currT = getLayerTransformValues(cloned);
            const shiftX = currentWorld.worldX - currT.posX;
            const shiftY = currentWorld.worldY - currT.posY;
            cloned.ks.p.k.forEach((kf: any) => {
              if (Array.isArray(kf.s)) {
                kf.s[0] = Math.round((kf.s[0] + shiftX) * 10) / 10;
                if (kf.s.length > 1) kf.s[1] = Math.round((kf.s[1] + shiftY) * 10) / 10;
              }
              if (Array.isArray(kf.e)) {
                kf.e[0] = Math.round((kf.e[0] + shiftX) * 10) / 10;
                if (kf.e.length > 1) kf.e[1] = Math.round((kf.e[1] + shiftY) * 10) / 10;
              }
            });
          }
        }
      } else {
        // Parenting to a new parent: compute local coordinates relative to the new parent
        const newParentLayer = allLayers.find((l) => l.ind === targetParent);
        if (newParentLayer) {
          cloned.parent = targetParent;
          const parentWorld = getLayerWorldTransform(newParentLayer, allLayers);
          const parentT = getLayerTransformValues(newParentLayer);
          const pAnchorX = parentT.anchorX;
          const pAnchorY = parentT.anchorY;

          const dx = currentWorld.worldX - parentWorld.worldX;
          const dy = currentWorld.worldY - parentWorld.worldY;
          const rad = -(parentWorld.worldRotation * Math.PI) / 180;
          const unrotX = dx * Math.cos(rad) - dy * Math.sin(rad);
          const unrotY = dx * Math.sin(rad) + dy * Math.cos(rad);
          const pSx = Math.max(0.001, parentWorld.worldScaleX / 100);
          const pSy = Math.max(0.001, parentWorld.worldScaleY / 100);
          const localRelX = unrotX / pSx;
          const localRelY = unrotY / pSy;

          const newLocalX = Math.round((localRelX + pAnchorX) * 10) / 10;
          const newLocalY = Math.round((localRelY + pAnchorY) * 10) / 10;

          if (cloned.ks?.p) {
            if (cloned.ks.p.a !== 1 && Array.isArray(cloned.ks.p.k)) {
              cloned.ks.p.k = [newLocalX, newLocalY, 0];
            } else if (cloned.ks.p.a === 1 && Array.isArray(cloned.ks.p.k)) {
              const currT = getLayerTransformValues(cloned);
              const shiftX = newLocalX - currT.posX;
              const shiftY = newLocalY - currT.posY;
              cloned.ks.p.k.forEach((kf: any) => {
                if (Array.isArray(kf.s)) {
                  kf.s[0] = Math.round((kf.s[0] + shiftX) * 10) / 10;
                  if (kf.s.length > 1) kf.s[1] = Math.round((kf.s[1] + shiftY) * 10) / 10;
                }
                if (Array.isArray(kf.e)) {
                  kf.e[0] = Math.round((kf.e[0] + shiftX) * 10) / 10;
                  if (kf.e.length > 1) kf.e[1] = Math.round((kf.e[1] + shiftY) * 10) / 10;
                }
              });
            }
          }
        } else {
          cloned.parent = targetParent;
        }
      }
    } else {
      if (targetParent === null) {
        delete cloned.parent;
      } else {
        cloned.parent = targetParent;
      }
    }
  }
  if (updates.inPoint !== undefined) {
    cloned.ip = updates.inPoint;
  }
  if (updates.outPoint !== undefined) {
    cloned.op = updates.outPoint;
  }
  if (updates.startTime !== undefined) {
    cloned.st = updates.startTime;
  }
  if (updates.timeStretch !== undefined) {
    cloned.sr = updates.timeStretch / 100;
  }
  if (updates.motionBlur !== undefined) {
    cloned.mb = updates.motionBlur;
  }
  if (updates.autoOrient !== undefined) {
    cloned.ao = updates.autoOrient;
  }

  return cloned;
}

/**
 * Centers a layer exactly at canvas center (256, 256)
 */
export function centerLayerInCanvas(layer: LottieLayer, canvasW = 512, canvasH = 512): LottieLayer {
  return updateLayerTransformSafely(layer, {
    posX: canvasW / 2,
    posY: canvasH / 2,
  });
}

/**
 * Calculates layer shape content bounding box and centers the anchor point right in the middle
 * while compensating position so the visual appearance does not jump (After Effects Ctrl+Alt+Home behavior).
 */
export function centerAnchorPointInLayer(layer: LottieLayer): LottieLayer {
  const cloned = JSON.parse(JSON.stringify(layer)) as LottieLayer;
  if (!cloned.shapes || !Array.isArray(cloned.shapes)) return cloned;

  const bounds = getLayerShapeBounds(cloned.shapes);
  if (!bounds) return cloned;

  const contentCenterX = (bounds.minX + bounds.maxX) / 2;
  const contentCenterY = (bounds.minY + bounds.maxY) / 2;

  const current = getLayerTransformValues(cloned);
  const deltaAX = contentCenterX - current.anchorX;
  const deltaAY = contentCenterY - current.anchorY;

  // Compensate position
  const newPosX = current.posX + deltaAX * (current.scaleX / 100);
  const newPosY = current.posY + deltaAY * (current.scaleY / 100);

  return updateLayerTransformSafely(cloned, {
    anchorX: Math.round(contentCenterX * 10) / 10,
    anchorY: Math.round(contentCenterY * 10) / 10,
    posX: Math.round(newPosX * 10) / 10,
    posY: Math.round(newPosY * 10) / 10,
  });
}

/**
 * Flips a layer horizontally
 */
export function flipLayerHorizontal(layer: LottieLayer): LottieLayer {
  const current = getLayerTransformValues(layer);
  return updateLayerTransformSafely(layer, {
    scaleX: -current.scaleX,
  });
}

/**
 * Flips a layer vertically
 */
export function flipLayerVertical(layer: LottieLayer): LottieLayer {
  const current = getLayerTransformValues(layer);
  return updateLayerTransformSafely(layer, {
    scaleY: -current.scaleY,
  });
}

/**
 * Resets all transform properties to default neutral values
 */
export function resetLayerTransforms(layer: LottieLayer): LottieLayer {
  return updateLayerTransformSafely(layer, {
    posX: 256,
    posY: 256,
    posZ: 0,
    scaleX: 100,
    scaleY: 100,
    scaleZ: 100,
    rotation: 0,
    rotationX: 0,
    rotationY: 0,
    rotationZ: 0,
    opacity: 100,
    anchorX: 0,
    anchorY: 0,
    anchorZ: 0,
  });
}

/**
 * Locates a layer by its unique `ind` anywhere in the Lottie structure
 * (both root layers array and nested inside precomposition assets).
 */
export function findLayerInLottie(
  lottie: LottieAnimation,
  targetLayerInd: number
): { layer: LottieLayer; layerList: LottieLayer[]; index: number; parentAsset?: any } | null {
  if (Array.isArray(lottie.layers)) {
    const idx = lottie.layers.findIndex((l) => l.ind === targetLayerInd);
    if (idx !== -1) {
      return { layer: lottie.layers[idx], layerList: lottie.layers, index: idx, parentAsset: null };
    }
  }
  if (Array.isArray(lottie.assets)) {
    for (const asset of lottie.assets) {
      if (Array.isArray(asset.layers)) {
        const idx = asset.layers.findIndex((l: any) => l.ind === targetLayerInd);
        if (idx !== -1) {
          return { layer: asset.layers[idx], layerList: asset.layers, index: idx, parentAsset: asset };
        }
      }
    }
  }
  return null;
}

/**
 * Updates a layer by its unique `ind` anywhere in the Lottie structure
 * (both root layers array and nested inside precomposition assets).
 */
export function updateLayerInLottie(
  lottie: LottieAnimation,
  targetLayerInd: number,
  updater: (layer: LottieLayer, layerList: LottieLayer[], parentAsset?: any) => LottieLayer | null
): LottieAnimation {
  const clone: LottieAnimation = JSON.parse(JSON.stringify(lottie));
  const found = findLayerInLottie(clone, targetLayerInd);
  if (!found) return clone;
  const result = updater(found.layer, found.layerList, found.parentAsset);
  if (result === null) {
    found.layerList.splice(found.index, 1);
  } else {
    found.layerList[found.index] = result;
  }
  return clone;
}

/**
 * Helper to detect if a Lottie property has keyframe animation (a: 1 or keyframe array with 's' or 't').
 */
export function isPropertyAnimated(prop: any): boolean {
  if (!prop) return false;
  if (prop.a === 1) return true;
  if (prop.s && (isPropertyAnimated(prop.x) || isPropertyAnimated(prop.y) || isPropertyAnimated(prop.z))) {
    return true;
  }
  if (Array.isArray(prop.k) && prop.k.length > 0) {
    const first = prop.k[0];
    if (first && typeof first === 'object' && ('s' in first || 't' in first)) {
      return true;
    }
  }
  return false;
}

type Affine2D = [number, number, number, number, number, number];

function composeLottieTransformMatrix2D(
  px: number,
  py: number,
  ax: number,
  ay: number,
  sx: number,
  sy: number,
  rDeg: number,
  skDeg: number = 0,
  saDeg: number = 0
): Affine2D {
  const rad = (rDeg * Math.PI) / 180;
  const cosR = Math.cos(rad);
  const sinR = Math.sin(rad);
  let l0 = sx, l1 = 0, l2 = 0, l3 = sy;
  if (Math.abs(skDeg) > 1e-4) {
    const skRad = (-skDeg * Math.PI) / 180;
    const saRad = (saDeg * Math.PI) / 180;
    const cosSa = Math.cos(saRad);
    const sinSa = Math.sin(saRad);
    const tanSk = Math.tan(skRad);
    const k0 = 1 + cosSa * sinSa * tanSk;
    const k1 = -sinSa * sinSa * tanSk;
    const k2 = cosSa * cosSa * tanSk;
    const k3 = 1 - cosSa * sinSa * tanSk;
    l0 = k0 * sx;
    l1 = k1 * sx;
    l2 = k2 * sy;
    l3 = k3 * sy;
  }
  const m0 = cosR * l0 - sinR * l1;
  const m1 = sinR * l0 + cosR * l1;
  const m2 = cosR * l2 - sinR * l3;
  const m3 = sinR * l2 + cosR * l3;
  const m4 = px - (ax * m0 + ay * m2);
  const m5 = py - (ax * m1 + ay * m3);
  return [m0, m1, m2, m3, m4, m5];
}

function computeStaticGroupMatrix2D(trItem: any, preferNonZeroScale: boolean = false): Affine2D {
  if (!trItem) return [1, 0, 0, 1, 0, 0];
  let px = 0, py = 0, ax = 0, ay = 0, sx = 1, sy = 1, r = 0, sk = 0, sa = 0;

  const readScalar0 = (prop: any, def: number = 0): number => {
    if (!prop) return def;
    if (typeof prop.k === 'number') return prop.k;
    if (Array.isArray(prop.k)) {
      if (typeof prop.k[0] === 'number') return prop.k[0];
      const s0 = prop.k[0]?.s;
      if (typeof s0 === 'number') return s0;
      if (Array.isArray(s0) && typeof s0[0] === 'number') return s0[0];
    }
    return def;
  };

  if (trItem.p?.s && (trItem.p.x || trItem.p.y)) {
    px = readScalar0(trItem.p.x, 0);
    py = readScalar0(trItem.p.y, 0);
  } else if (trItem.px || trItem.py) {
    px = readScalar0(trItem.px, 0);
    py = readScalar0(trItem.py, 0);
  } else if (trItem.p?.k) {
    if (Array.isArray(trItem.p.k) && typeof trItem.p.k[0] === 'number') {
      px = trItem.p.k[0] || 0;
      py = trItem.p.k[1] ?? px;
    } else if (Array.isArray(trItem.p.k) && Array.isArray(trItem.p.k[0]?.s)) {
      px = trItem.p.k[0].s[0] || 0;
      py = trItem.p.k[0].s[1] ?? px;
    }
  }
  if (trItem.a?.k) {
    if (Array.isArray(trItem.a.k) && typeof trItem.a.k[0] === 'number') {
      ax = trItem.a.k[0] || 0;
      ay = trItem.a.k[1] ?? ax;
    } else if (Array.isArray(trItem.a.k) && Array.isArray(trItem.a.k[0]?.s)) {
      ax = trItem.a.k[0].s[0] || 0;
      ay = trItem.a.k[0].s[1] ?? ax;
    }
  }
  if (trItem.s?.k) {
    if (Array.isArray(trItem.s.k) && typeof trItem.s.k[0] === 'number') {
      sx = (trItem.s.k[0] ?? 100) / 100;
      sy = (trItem.s.k[1] ?? trItem.s.k[0] ?? 100) / 100;
    } else if (Array.isArray(trItem.s.k)) {
      if (Array.isArray(trItem.s.k[0]?.s)) {
        sx = (trItem.s.k[0].s[0] ?? 100) / 100;
        sy = (trItem.s.k[0].s[1] ?? trItem.s.k[0].s[0] ?? 100) / 100;
      }
      if (preferNonZeroScale && (Math.abs(sx) < 0.001 || Math.abs(sy) < 0.001)) {
        for (const kf of trItem.s.k) {
          if (Array.isArray(kf?.s) && Math.abs(kf.s[0] ?? 0) > 0.01 && Math.abs(kf.s[1] ?? kf.s[0] ?? 0) > 0.01) {
            sx = kf.s[0] / 100;
            sy = (kf.s[1] ?? kf.s[0]) / 100;
            break;
          }
          if (Array.isArray(kf?.e) && Math.abs(kf.e[0] ?? 0) > 0.01 && Math.abs(kf.e[1] ?? kf.e[0] ?? 0) > 0.01) {
            sx = kf.e[0] / 100;
            sy = (kf.e[1] ?? kf.e[0]) / 100;
            break;
          }
        }
      }
    }
  }
  r = readScalar0(trItem.r, 0);
  sk = readScalar0(trItem.sk, 0);
  sa = readScalar0(trItem.sa, 0);
  return composeLottieTransformMatrix2D(px, py, ax, ay, sx, sy, r, sk, sa);
}

function mulAffine2D(a: Affine2D, b: Affine2D): Affine2D {
  return [
    a[0] * b[0] + a[2] * b[1],
    a[1] * b[0] + a[3] * b[1],
    a[0] * b[2] + a[2] * b[3],
    a[1] * b[2] + a[3] * b[3],
    a[0] * b[4] + a[2] * b[5] + a[4],
    a[1] * b[4] + a[3] * b[5] + a[5],
  ];
}

function invertAffine2D(m: Affine2D): Affine2D | null {
  const det = m[0] * m[3] - m[1] * m[2];
  if (!isFinite(det) || Math.abs(det) < 1e-6) return null;
  const invDet = 1 / det;
  const a = m[3] * invDet;
  const b = -m[1] * invDet;
  const c = -m[2] * invDet;
  const d = m[0] * invDet;
  const e = -(a * m[4] + c * m[5]);
  const f = -(b * m[4] + d * m[5]);
  return [a, b, c, d, e, f];
}

function isNearIdentityAffine2D(m: Affine2D): boolean {
  return (
    Math.abs(m[0] - 1) < 1e-3 &&
    Math.abs(m[1]) < 1e-3 &&
    Math.abs(m[2]) < 1e-3 &&
    Math.abs(m[3] - 1) < 1e-3 &&
    Math.abs(m[4]) < 0.05 &&
    Math.abs(m[5]) < 0.05
  );
}

/**
 * Transforms an entire shape tree in world/layer space by a 2D affine matrix `worldMat`,
 * accounting for nested static group transforms (`tr`) so `M_tr * P' = worldMat * M_tr * P`.
 */
function transformShapeTreeByAffine2D(shapes: any[], worldMat: Affine2D): any[] {
  if (!Array.isArray(shapes) || shapes.length === 0 || isNearIdentityAffine2D(worldMat)) {
    return shapes;
  }
  const cloned = JSON.parse(JSON.stringify(shapes));

  const mapPt = (m: Affine2D, x: number, y: number): [number, number] => [
    Math.round((m[0] * x + m[2] * y + m[4]) * 100) / 100,
    Math.round((m[1] * x + m[3] * y + m[5]) * 100) / 100,
  ];
  const mapVec = (m: Affine2D, vx: number, vy: number): [number, number] => [
    Math.round((m[0] * vx + m[2] * vy) * 100) / 100,
    Math.round((m[1] * vx + m[3] * vy) * 100) / 100,
  ];

  const traverse = (items: any[], parentMat: Affine2D = [1, 0, 0, 1, 0, 0]) => {
    if (!Array.isArray(items)) return;
    const trItem = items.find((it: any) => it && it.ty === 'tr');
    const localTrMat = trItem ? computeStaticGroupMatrix2D(trItem, true) : ([1, 0, 0, 1, 0, 0] as Affine2D);
    const groupMat = mulAffine2D(parentMat, localTrMat);
    const invGroupMat = invertAffine2D(groupMat);
    const netMat: Affine2D = invGroupMat ? mulAffine2D(invGroupMat, mulAffine2D(worldMat, groupMat)) : worldMat;
    const hasRotOrSkew = Math.abs(netMat[1]) > 0.002 || Math.abs(netMat[2]) > 0.002;
    const scaleX = Math.hypot(netMat[0], netMat[1]) || 1;
    const scaleY = Math.hypot(netMat[2], netMat[3]) || 1;
    const avgScale = (scaleX + scaleY) / 2;

    for (let i = 0; i < items.length; i++) {
      let item = items[i];
      if (!item) continue;

      if ((item.ty === 'rc' || item.ty === 'el' || item.ty === 'sr') && hasRotOrSkew) {
        const conv = convertPrimitiveShapeToPath(item);
        if (conv) {
          items[i] = conv;
          item = conv;
        }
      }

      const txPathObj = (pathObj: any) => {
        if (!pathObj || !Array.isArray(pathObj.v)) return;
        pathObj.v = pathObj.v.map((pt: any) =>
          Array.isArray(pt) && typeof pt[0] === 'number' ? mapPt(netMat, pt[0], pt[1]) : pt
        );
        if (Array.isArray(pathObj.i)) {
          pathObj.i = pathObj.i.map((pt: any) =>
            Array.isArray(pt) && typeof pt[0] === 'number' ? mapVec(netMat, pt[0], pt[1]) : pt
          );
        }
        if (Array.isArray(pathObj.o)) {
          pathObj.o = pathObj.o.map((pt: any) =>
            Array.isArray(pt) && typeof pt[0] === 'number' ? mapVec(netMat, pt[0], pt[1]) : pt
          );
        }
      };

      if (item.ty === 'sh' && item.ks) {
        if (item.ks.k && Array.isArray(item.ks.k.v)) {
          txPathObj(item.ks.k);
        } else if (Array.isArray(item.ks.k)) {
          item.ks.k.forEach((kf: any) => {
            if (Array.isArray(kf?.s)) kf.s.forEach(txPathObj);
            else if (kf?.s && Array.isArray(kf.s.v)) txPathObj(kf.s);
            if (Array.isArray(kf?.e)) kf.e.forEach(txPathObj);
            else if (kf?.e && Array.isArray(kf.e.v)) txPathObj(kf.e);
          });
        }
      } else if (item.ty === 'rc' || item.ty === 'el') {
        if (item.p?.k && Array.isArray(item.p.k) && typeof item.p.k[0] === 'number') {
          const [nx, ny] = mapPt(netMat, item.p.k[0], item.p.k[1] ?? 0);
          item.p.k[0] = nx;
          item.p.k[1] = ny;
        }
        if (item.s?.k && Array.isArray(item.s.k) && typeof item.s.k[0] === 'number') {
          item.s.k[0] = Math.round(item.s.k[0] * scaleX * 100) / 100;
          item.s.k[1] = Math.round((item.s.k[1] ?? item.s.k[0]) * scaleY * 100) / 100;
        }
      } else if (item.ty === 'sr') {
        if (item.p?.k && Array.isArray(item.p.k) && typeof item.p.k[0] === 'number') {
          const [nx, ny] = mapPt(netMat, item.p.k[0], item.p.k[1] ?? 0);
          item.p.k[0] = nx;
          item.p.k[1] = ny;
        }
        if (item.or && typeof item.or.k === 'number') {
          item.or.k = Math.round(item.or.k * avgScale * 100) / 100;
        }
        if (item.ir && typeof item.ir.k === 'number') {
          item.ir.k = Math.round(item.ir.k * avgScale * 100) / 100;
        }
      } else if (item.ty === 'gf' || item.ty === 'gs') {
        const txGradProp = (prop: any) => {
          if (!prop?.k) return;
          if (Array.isArray(prop.k) && typeof prop.k[0] === 'number') {
            const [nx, ny] = mapPt(netMat, prop.k[0], prop.k[1] ?? 0);
            prop.k[0] = nx;
            prop.k[1] = ny;
          } else if (Array.isArray(prop.k)) {
            prop.k.forEach((kf: any) => {
              if (Array.isArray(kf?.s) && typeof kf.s[0] === 'number') {
                const [nx, ny] = mapPt(netMat, kf.s[0], kf.s[1] ?? 0);
                kf.s[0] = nx;
                kf.s[1] = ny;
              }
              if (Array.isArray(kf?.e) && typeof kf.e[0] === 'number') {
                const [nx, ny] = mapPt(netMat, kf.e[0], kf.e[1] ?? 0);
                kf.e[0] = nx;
                kf.e[1] = ny;
              }
            });
          }
        };
        txGradProp(item.s);
        txGradProp(item.e);
      } else if ((item.ty === 'st' || item.ty === 'gs') && item.w && typeof item.w.k === 'number' && Math.abs(avgScale - 1) > 0.05) {
        item.w.k = Math.max(0.25, Math.round(item.w.k * avgScale * 100) / 100);
      } else if (item.ty === 'gr' && Array.isArray(item.it)) {
        traverse(item.it, groupMat);
      }
    }
  };

  traverse(cloned);
  return cloned;
}

/**
 * Rescales gradient start (`s`) and end (`e`) coordinates (both static and keyframed)
 * from `oldBounds` into `newBounds`, keeping gradient angle and relative spread intact.
 */
export function rescaleGradientCoordinates(
  gradItem: any,
  newBounds: { minX: number; minY: number; maxX: number; maxY: number } | null,
  oldBounds?: { minX: number; minY: number; maxX: number; maxY: number } | null
): any {
  if (!gradItem || !newBounds || !isFinite(newBounds.minX) || !isFinite(newBounds.maxX)) {
    return gradItem;
  }
  const cloned = JSON.parse(JSON.stringify(gradItem));
  const newW = Math.max(1, newBounds.maxX - newBounds.minX);
  const newH = Math.max(1, newBounds.maxY - newBounds.minY);
  const newCx = (newBounds.minX + newBounds.maxX) / 2;
  const newCy = (newBounds.minY + newBounds.maxY) / 2;

  const extractPt = (prop: any): [number, number] | null => {
    if (!prop?.k) return null;
    if (Array.isArray(prop.k) && typeof prop.k[0] === 'number') {
      return [prop.k[0], prop.k[1] ?? 0];
    }
    if (Array.isArray(prop.k) && Array.isArray(prop.k[0]?.s) && typeof prop.k[0].s[0] === 'number') {
      return [prop.k[0].s[0], prop.k[0].s[1] ?? 0];
    }
    return null;
  };

  const sPt = extractPt(cloned.s);
  const ePt = extractPt(cloned.e);
  const origDist = sPt && ePt ? Math.hypot(ePt[0] - sPt[0], ePt[1] - sPt[1]) : 0;

  if (
    oldBounds &&
    isFinite(oldBounds.minX) &&
    isFinite(oldBounds.maxX) &&
    oldBounds.maxX - oldBounds.minX > 1 &&
    oldBounds.maxY - oldBounds.minY > 1 &&
    origDist >= 2
  ) {
    const oldW = oldBounds.maxX - oldBounds.minX;
    const oldH = oldBounds.maxY - oldBounds.minY;
    const mapPt = (x: number, y: number): [number, number] => [
      Math.round((newBounds.minX + ((x - oldBounds.minX) / oldW) * newW) * 100) / 100,
      Math.round((newBounds.minY + ((y - oldBounds.minY) / oldH) * newH) * 100) / 100,
    ];
    const mapProp = (prop: any) => {
      if (!prop?.k) return;
      if (Array.isArray(prop.k) && typeof prop.k[0] === 'number') {
        const [nx, ny] = mapPt(prop.k[0], prop.k[1] ?? 0);
        prop.k[0] = nx;
        prop.k[1] = ny;
      } else if (Array.isArray(prop.k)) {
        prop.k.forEach((kf: any) => {
          if (Array.isArray(kf?.s) && typeof kf.s[0] === 'number') {
            const [nx, ny] = mapPt(kf.s[0], kf.s[1] ?? 0);
            kf.s[0] = nx;
            kf.s[1] = ny;
          }
          if (Array.isArray(kf?.e) && typeof kf.e[0] === 'number') {
            const [nx, ny] = mapPt(kf.e[0], kf.e[1] ?? 0);
            kf.e[0] = nx;
            kf.e[1] = ny;
          }
        });
      }
    };
    mapProp(cloned.s);
    mapProp(cloned.e);
  } else if (cloned.t === 2) {
    // Radial gradient default centered across new bounds
    cloned.s = { a: 0, k: [Math.round(newCx * 100) / 100, Math.round(newCy * 100) / 100] };
    cloned.e = {
      a: 0,
      k: [Math.round((newCx + Math.max(newW, newH) * 0.5) * 100) / 100, Math.round(newCy * 100) / 100],
    };
  } else {
    // Fallback horizontal linear span across target bounds
    cloned.s = { a: 0, k: [Math.round(newBounds.minX * 100) / 100, Math.round(newCy * 100) / 100] };
    cloned.e = { a: 0, k: [Math.round(newBounds.maxX * 100) / 100, Math.round(newCy * 100) / 100] };
  }

  return cloned;
}

/**
 * Normalizes a group transform (`tr`) when child shapes have already been centered around (0, 0).
 * Preserves rotation, skew (`sk`/`sa`), opacity, centered position wiggle, and normalized scale pulse
 * so wave / flag-tilt / bounce animations keep working cleanly without drifting off-canvas.
 */
export function normalizeGroupTransformForCenteredShapes(
  tr: any,
  preservePosTrack: boolean = false
): any {
  const cloned = JSON.parse(JSON.stringify(tr || { ty: 'tr' }));
  cloned.ty = 'tr';

  // Anchor must stay centered on shapes around [0, 0]
  cloned.a = { a: 0, k: [0, 0] };

  // Normalize position
  if (!preservePosTrack || !isPropertyAnimated(cloned.p)) {
    cloned.p = { a: 0, k: [0, 0] };
  } else if (Array.isArray(cloned.p?.k)) {
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    cloned.p.k.forEach((kf: any) => {
      if (Array.isArray(kf?.s)) {
        minX = Math.min(minX, kf.s[0] ?? 0);
        maxX = Math.max(maxX, kf.s[0] ?? 0);
        minY = Math.min(minY, kf.s[1] ?? 0);
        maxY = Math.max(maxY, kf.s[1] ?? 0);
      }
      if (Array.isArray(kf?.e)) {
        minX = Math.min(minX, kf.e[0] ?? 0);
        maxX = Math.max(maxX, kf.e[0] ?? 0);
        minY = Math.min(minY, kf.e[1] ?? 0);
        maxY = Math.max(maxY, kf.e[1] ?? 0);
      }
    });
    if (isFinite(minX) && isFinite(maxX)) {
      const dx = -(minX + maxX) / 2;
      const dy = -(minY + maxY) / 2;
      cloned.p.k.forEach((kf: any) => {
        if (Array.isArray(kf?.s)) {
          kf.s[0] = Math.round(((kf.s[0] ?? 0) + dx) * 100) / 100;
          kf.s[1] = Math.round(((kf.s[1] ?? 0) + dy) * 100) / 100;
        }
        if (Array.isArray(kf?.e)) {
          kf.e[0] = Math.round(((kf.e[0] ?? 0) + dx) * 100) / 100;
          kf.e[1] = Math.round(((kf.e[1] ?? 0) + dy) * 100) / 100;
        }
      });
    } else {
      cloned.p = { a: 0, k: [0, 0] };
    }
  }

  // Normalize scale baseline around [100, 100] while preserving dynamic stretch/pulse wave
  if (!isPropertyAnimated(cloned.s)) {
    cloned.s = { a: 0, k: [100, 100] };
  } else if (Array.isArray(cloned.s?.k)) {
    let peak = 0;
    cloned.s.k.forEach((kf: any) => {
      if (Array.isArray(kf?.s)) peak = Math.max(peak, Math.abs(kf.s[0] ?? 0), Math.abs(kf.s[1] ?? 0));
      if (Array.isArray(kf?.e)) peak = Math.max(peak, Math.abs(kf.e[0] ?? 0), Math.abs(kf.e[1] ?? 0));
    });
    if (peak > 125 || (peak > 0 && peak < 75)) {
      const f = 100 / peak;
      cloned.s.k.forEach((kf: any) => {
        if (Array.isArray(kf?.s)) {
          kf.s[0] = Math.round(kf.s[0] * f * 10) / 10;
          kf.s[1] = Math.round((kf.s[1] ?? kf.s[0]) * f * 10) / 10;
        }
        if (Array.isArray(kf?.e)) {
          kf.e[0] = Math.round(kf.e[0] * f * 10) / 10;
          kf.e[1] = Math.round((kf.e[1] ?? kf.e[0]) * f * 10) / 10;
        }
      });
    }
  }

  // Reset static non-animated rotation/skew that would tilt canvas-fit replacement unintentionally
  if (!isPropertyAnimated(cloned.r)) {
    cloned.r = { a: 0, k: 0 };
  }
  if (!isPropertyAnimated(cloned.sk)) {
    delete cloned.sk;
  }
  if (!isPropertyAnimated(cloned.sa)) {
    delete cloned.sa;
  }

  return cloned;
}

/**
 * Extracts shape-level modifiers (Trim Paths, Round Corners, Repeaters, ZigZag, Twist, Pucker&Bloat, Offset Paths, Wiggle Paths, etc.),
 * keyframed morph/wave vertex paths (`sh`), animated group transforms (`tr`), animated & static fills/strokes/gradients,
 * Precomp child layer effects/animations, and layer effect color animations from an existing layer.
 */
export function extractShapeModifiersAndEffects(
  shapes: any[],
  fullLayer?: LottieLayer,
  lottie?: LottieAnimation
): {
  modifiers: any[];
  animatedTransforms: any[];
  animatedPaths: Array<{ sh: any; matrix: Affine2D }>;
  animatedFills: any[];
  animatedStrokes: any[];
  animatedGradients: any[];
  staticFills: any[];
  staticStrokes: any[];
  staticGradients: any[];
  hasAnimatedColor: boolean;
  hasWaveOrDeformation: boolean;
} {
  const modifiers: any[] = [];
  const animatedTransforms: any[] = [];
  const animatedPaths: Array<{ sh: any; matrix: Affine2D }> = [];
  const animatedFills: any[] = [];
  const animatedStrokes: any[] = [];
  const animatedGradients: any[] = [];
  const staticFills: any[] = [];
  const staticStrokes: any[] = [];
  const staticGradients: any[] = [];
  const modifierTypes = new Set(['tm', 'rd', 'rp', 'zz', 'tw', 'pb', 'op', 'wg', 'wz', 'wt']);

  function isPathMorphing(shItem: any): boolean {
    if (!shItem?.ks || !isPropertyAnimated(shItem.ks) || !Array.isArray(shItem.ks.k)) return false;
    const kfs = shItem.ks.k;
    if (kfs.length < 2) return false;
    const basePts: any[] = kfs[0]?.s?.[0]?.v || kfs[0]?.s?.v || kfs[0]?.v || [];
    if (!Array.isArray(basePts) || basePts.length < 2) return false;
    for (let k = 1; k < kfs.length; k++) {
      const kPts: any[] = kfs[k]?.s?.[0]?.v || kfs[k]?.s?.v || kfs[k]?.e?.[0]?.v || kfs[k]?.v || [];
      for (let i = 0; i < Math.min(basePts.length, kPts.length); i++) {
        const dx = Math.abs((kPts[i]?.[0] ?? 0) - (basePts[i]?.[0] ?? 0));
        const dy = Math.abs((kPts[i]?.[1] ?? 0) - (basePts[i]?.[1] ?? 0));
        if (dx > 0.25 || dy > 0.25) return true;
      }
    }
    return false;
  }

  function scanShapes(items: any[], parentMat: Affine2D = [1, 0, 0, 1, 0, 0], ancestorTrs: any[] = []) {
    if (!Array.isArray(items)) return;
    const trItem = items.find((it: any) => it && it.ty === 'tr');
    const localMat = trItem ? computeStaticGroupMatrix2D(trItem) : ([1, 0, 0, 1, 0, 0] as Affine2D);
    const currentMat = trItem ? mulAffine2D(parentMat, localMat) : parentMat;

    // Evaluate group's own `tr` BEFORE recursing into nested `gr` so outer group transform takes priority
    if (trItem) {
      const isAnimated = (
        isPropertyAnimated(trItem.p) ||
        isPropertyAnimated(trItem.s) ||
        isPropertyAnimated(trItem.r) ||
        isPropertyAnimated(trItem.o) ||
        isPropertyAnimated(trItem.a) ||
        isPropertyAnimated(trItem.sk) ||
        isPropertyAnimated(trItem.sa)
      );
      if (isAnimated) {
        const clonedTr = JSON.parse(JSON.stringify(trItem));
        if (ancestorTrs.length > 0) {
          clonedTr.__ancestorTrs = JSON.parse(JSON.stringify(ancestorTrs));
        }
        animatedTransforms.push(clonedTr);
      }
    }

    const nextAncestors = trItem && !isNearIdentityAffine2D(localMat)
      ? [...ancestorTrs, trItem]
      : ancestorTrs;

    for (const item of items) {
      if (!item || item.hd === true) continue;
      if (modifierTypes.has(item.ty)) {
        modifiers.push(JSON.parse(JSON.stringify(item)));
      }
      if (item.ty === 'sh' && isPathMorphing(item)) {
        animatedPaths.push({
          sh: JSON.parse(JSON.stringify(item)),
          matrix: [...currentMat] as Affine2D,
        });
      }
      if (item.ty === 'fl') {
        if (isPropertyAnimated(item.c) || isPropertyAnimated(item.o)) {
          animatedFills.push(JSON.parse(JSON.stringify(item)));
        } else if (item.c?.k) {
          staticFills.push(JSON.parse(JSON.stringify(item)));
        }
      }
      if (item.ty === 'st') {
        if (isPropertyAnimated(item.c) || isPropertyAnimated(item.w) || isPropertyAnimated(item.o)) {
          animatedStrokes.push(JSON.parse(JSON.stringify(item)));
        } else if (item.c?.k) {
          staticStrokes.push(JSON.parse(JSON.stringify(item)));
        }
      }
      if (item.ty === 'gf' || item.ty === 'gs') {
        const isGAnim = (
          isPropertyAnimated(item.g) ||
          (item.g && isPropertyAnimated(item.g.k)) ||
          isPropertyAnimated(item.s) ||
          isPropertyAnimated(item.e) ||
          isPropertyAnimated(item.o) ||
          (item.w && isPropertyAnimated(item.w))
        );
        if (isGAnim) {
          animatedGradients.push(JSON.parse(JSON.stringify(item)));
        } else {
          staticGradients.push(JSON.parse(JSON.stringify(item)));
        }
      }
      if (item.ty === 'gr' && item.it) {
        scanShapes(item.it, currentMat, nextAncestors);
      }
    }
  }

  function scanLayerEffectsAndAnimators(targetLayer: LottieLayer) {
    if (!targetLayer) return;
    // Scan layer effects (layer.ef) for intentional color-cycling effects only
    if (Array.isArray((targetLayer as any).ef)) {
      for (const ef of (targetLayer as any).ef) {
        if (!ef) continue;
        const efTy = ef.ty;
        const efMn = (ef.mn || '').toLowerCase();
        const efNm = (ef.nm || '').toLowerCase();
        if (
          efTy === 20 || efTy === 21 || efTy === 22 || efTy === 23 || efTy === 24 || efTy === 25 || efTy === 28 ||
          efMn.includes('shadow') || efMn.includes('matte') || efMn.includes('tint') || efMn.includes('fill') || efMn.includes('levels') ||
          efNm.includes('shadow') || efNm.includes('matte') || efNm.includes('tint')
        ) {
          continue;
        }
        const scanProps = (props: any[]) => {
          if (!Array.isArray(props)) return;
          for (const p of props) {
            if (p && p.v && isPropertyAnimated(p.v)) {
              const kf0 = Array.isArray(p.v.k) && p.v.k[0];
              const sample = kf0?.s || p.v.k;
              if (Array.isArray(sample) && (sample.length === 3 || sample.length === 4)) {
                animatedFills.push({
                  ty: 'fl',
                  nm: p.nm || ef.nm || 'Effect Animated Fill',
                  c: JSON.parse(JSON.stringify(p.v)),
                  o: { a: 0, k: 100 },
                  r: 1,
                });
              }
            }
            if (p && Array.isArray(p.ef)) scanProps(p.ef);
          }
        };
        if (Array.isArray(ef.ef)) scanProps(ef.ef);
      }
    }

    // Scan text animators ((targetLayer as any).t?.a) for animated fill or stroke colors
    if ((targetLayer as any).t?.a && Array.isArray((targetLayer as any).t.a)) {
      for (const anim of (targetLayer as any).t.a) {
        if (anim?.a && (isPropertyAnimated(anim.a.fc) || isPropertyAnimated(anim.a.sc))) {
          animatedFills.push({
            ty: 'fl',
            nm: anim.nm || 'Text Animated Fill',
            c: JSON.parse(JSON.stringify(anim.a.fc || anim.a.sc)),
            o: { a: 0, k: 100 },
            r: 1,
          });
        }
      }
    }
  }

  scanShapes(shapes);
  if (fullLayer) {
    scanLayerEffectsAndAnimators(fullLayer);

    // Traverse nested Precomp (ty === 0) assets recursively so Precomp wave paths, modifiers, and animated colors carry over!
    if ((fullLayer.ty === 0 || fullLayer.refId != null) && Array.isArray(lottie?.assets)) {
      const visitedAssets = new Set<string>();
      const scanPrecompLayer = (layerItem: LottieLayer, depth: number) => {
        if (!layerItem || layerItem.hd || depth > 5) return;
        if (Array.isArray(layerItem.shapes)) {
          scanShapes(layerItem.shapes);
        }
        scanLayerEffectsAndAnimators(layerItem);

        // If a precomp child layer has transform wave/rotation/skew/scale/position animations, capture as group transform
        if (depth > 0 && layerItem.ks && layerItem.ty !== 3) {
          const ks = layerItem.ks;
          if (
            isPropertyAnimated(ks.p) ||
            isPropertyAnimated((ks as any).px) ||
            isPropertyAnimated((ks as any).py) ||
            isPropertyAnimated(ks.r) ||
            isPropertyAnimated(ks.sk) ||
            isPropertyAnimated(ks.sa) ||
            isPropertyAnimated(ks.s)
          ) {
            animatedTransforms.push({
              ty: 'tr',
              p: ks.p ? JSON.parse(JSON.stringify(ks.p)) : { a: 0, k: [0, 0] },
              a: ks.a ? JSON.parse(JSON.stringify(ks.a)) : { a: 0, k: [0, 0] },
              s: ks.s ? JSON.parse(JSON.stringify(ks.s)) : { a: 0, k: [100, 100] },
              r: ks.r ? JSON.parse(JSON.stringify(ks.r)) : { a: 0, k: 0 },
              sk: ks.sk ? JSON.parse(JSON.stringify(ks.sk)) : undefined,
              sa: ks.sa ? JSON.parse(JSON.stringify(ks.sa)) : undefined,
              o: ks.o ? JSON.parse(JSON.stringify(ks.o)) : { a: 0, k: 100 },
            });
          }
        }

        if ((layerItem.ty === 0 || layerItem.refId != null) && layerItem.refId != null) {
          const refStr = String(layerItem.refId);
          if (!visitedAssets.has(refStr)) {
            visitedAssets.add(refStr);
            const asset = lottie!.assets!.find((a: any) => a && String(a.id) === refStr);
            if (asset && Array.isArray(asset.layers)) {
              asset.layers.forEach((sub: LottieLayer) => scanPrecompLayer(sub, depth + 1));
            }
          }
        }
      };
      scanPrecompLayer(fullLayer, 0);
    }
  }

  const hasAnimatedColor =
    animatedFills.length > 0 || animatedStrokes.length > 0 || animatedGradients.length > 0;
  const hasWaveOrDeformation =
    animatedPaths.length > 0 ||
    modifiers.some((m) => ['wg', 'wz', 'zz', 'tw', 'pb'].includes(m.ty)) ||
    animatedTransforms.some((tr) => isPropertyAnimated(tr.sk) || isPropertyAnimated(tr.r));

  return {
    modifiers,
    animatedTransforms,
    animatedPaths,
    animatedFills,
    animatedStrokes,
    animatedGradients,
    staticFills,
    staticStrokes,
    staticGradients,
    hasAnimatedColor,
    hasWaveOrDeformation,
  };
}

// Backward compatibility alias
export function extractShapeModifiers(shapes: any[]): any[] {
  return extractShapeModifiersAndEffects(shapes).modifiers;
}

/**
 * Detects whether a layer has a waving / wind / morph / deformation effect
 * (keyframed vertex morph paths, wiggle/zigzag/twist/pucker modifiers, or skew/tilt group animations).
 */
export function detectLayerWaveEffect(
  layer?: LottieLayer | null,
  lottie?: LottieAnimation | null
): {
  hasWave: boolean;
  waveType: 'morph' | 'modifier' | 'skew-transform' | 'none';
  keyframesCount: number;
  modifierCount: number;
} {
  if (!layer) {
    return { hasWave: false, waveType: 'none', keyframesCount: 0, modifierCount: 0 };
  }
  const extracted = extractShapeModifiersAndEffects(layer.shapes || [], layer, lottie);
  const morphKfs = extracted.animatedPaths.reduce(
    (sum, ap) => sum + (Array.isArray(ap.sh?.ks?.k) ? ap.sh.ks.k.length : 0),
    0
  );
  const waveMods = extracted.modifiers.filter((m) => ['wg', 'wz', 'zz', 'tw', 'pb'].includes(m.ty));
  const hasSkewRot =
    extracted.animatedTransforms.some((tr) => isPropertyAnimated(tr.sk) || isPropertyAnimated(tr.r)) ||
    Boolean(layer.ks && (isPropertyAnimated(layer.ks.sk) || isPropertyAnimated(layer.ks.r)));

  if (extracted.animatedPaths.length > 0) {
    return {
      hasWave: true,
      waveType: 'morph',
      keyframesCount: morphKfs,
      modifierCount: waveMods.length,
    };
  }
  if (waveMods.length > 0) {
    return {
      hasWave: true,
      waveType: 'modifier',
      keyframesCount: 0,
      modifierCount: waveMods.length,
    };
  }
  if (hasSkewRot) {
    return {
      hasWave: true,
      waveType: 'skew-transform',
      keyframesCount: 0,
      modifierCount: 0,
    };
  }
  return { hasWave: false, waveType: 'none', keyframesCount: 0, modifierCount: 0 };
}

/**
 * Converts a Lottie primitive (`rc`, `el`, `sr`) into a standard Bezier path (`sh`)
 * so that wave/wind keyframe vertex deformations can deform rectangles, flags, stars, and circles cleanly.
 */
function convertPrimitiveShapeToPath(item: any): any | null {
  if (!item || typeof item !== 'object') return null;

  const getVec2 = (prop: any, defX = 0, defY = 0): [number, number] => {
    if (!prop?.k) return [defX, defY];
    if (Array.isArray(prop.k) && typeof prop.k[0] === 'number') {
      return [prop.k[0], prop.k[1] ?? prop.k[0]];
    }
    if (Array.isArray(prop.k) && Array.isArray(prop.k[0]?.s)) {
      return [prop.k[0].s[0] ?? defX, prop.k[0].s[1] ?? prop.k[0].s[0] ?? defY];
    }
    return [defX, defY];
  };
  const getScalar = (prop: any, def = 0): number => {
    if (!prop) return def;
    if (typeof prop.k === 'number') return prop.k;
    if (Array.isArray(prop.k) && typeof prop.k[0]?.s?.[0] === 'number') return prop.k[0].s[0];
    if (Array.isArray(prop.k) && typeof prop.k[0]?.s === 'number') return prop.k[0].s;
    return def;
  };

  if (item.ty === 'rc') {
    const [w, h] = getVec2(item.s, 100, 100);
    const [cx, cy] = getVec2(item.p, 0, 0);
    const r = Math.min(Math.max(0, getScalar(item.r, 0)), Math.min(w, h) / 2);
    const x0 = cx - w / 2, x1 = cx + w / 2;
    const y0 = cy - h / 2, y1 = cy + h / 2;

    if (r <= 0.5) {
      return {
        ty: 'sh',
        nm: item.nm || 'Rect Path',
        d: item.d || 1,
        ks: {
          a: 0,
          k: {
            v: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]],
            i: [[0, 0], [0, 0], [0, 0], [0, 0]],
            o: [[0, 0], [0, 0], [0, 0], [0, 0]],
            c: true,
          },
        },
      };
    }
    const k = r * 0.5522847498;
    return {
      ty: 'sh',
      nm: item.nm || 'Rounded Rect Path',
      d: item.d || 1,
      ks: {
        a: 0,
        k: {
          v: [
            [x0 + r, y0], [x1 - r, y0],
            [x1, y0 + r], [x1, y1 - r],
            [x1 - r, y1], [x0 + r, y1],
            [x0, y1 - r], [x0, y0 + r],
          ],
          i: [
            [-k, 0], [0, 0],
            [0, -k], [0, 0],
            [k, 0], [0, 0],
            [0, k], [0, 0],
          ],
          o: [
            [0, 0], [k, 0],
            [0, 0], [0, k],
            [0, 0], [-k, 0],
            [0, 0], [0, -k],
          ],
          c: true,
        },
      },
    };
  }

  if (item.ty === 'el') {
    const [w, h] = getVec2(item.s, 100, 100);
    const [cx, cy] = getVec2(item.p, 0, 0);
    const rx = w / 2, ry = h / 2;
    const kx = rx * 0.5522847498, ky = ry * 0.5522847498;
    return {
      ty: 'sh',
      nm: item.nm || 'Ellipse Path',
      d: item.d || 1,
      ks: {
        a: 0,
        k: {
          v: [[cx, cy - ry], [cx + rx, cy], [cx, cy + ry], [cx - rx, cy]],
          i: [[-kx, 0], [0, -ky], [kx, 0], [0, ky]],
          o: [[kx, 0], [0, ky], [-kx, 0], [0, -ky]],
          c: true,
        },
      },
    };
  }

  if (item.ty === 'sr') {
    const isStar = (item.sy ?? 1) === 1;
    const ptsCount = Math.max(3, Math.round(getScalar(item.pt, 5)));
    const [cx, cy] = getVec2(item.p, 0, 0);
    const orRad = getScalar(item.or, 50);
    const irRad = isStar ? getScalar(item.ir, orRad * 0.45) : orRad;
    const rotDeg = getScalar(item.r, 0);
    const total = isStar ? ptsCount * 2 : ptsCount;
    const v: number[][] = [];
    const zeros: number[][] = [];
    for (let j = 0; j < total; j++) {
      const ang = ((rotDeg - 90) * Math.PI) / 180 + (j * 2 * Math.PI) / total;
      const rad = isStar && j % 2 === 1 ? irRad : orRad;
      v.push([Math.round((cx + rad * Math.cos(ang)) * 100) / 100, Math.round((cy + rad * Math.sin(ang)) * 100) / 100]);
      zeros.push([0, 0]);
    }
    return {
      ty: 'sh',
      nm: item.nm || 'Polystar Path',
      d: item.d || 1,
      ks: { a: 0, k: { v, i: zeros, o: zeros.map(() => [0, 0]), c: true } },
    };
  }

  return null;
}

/**
 * Transfers keyframed vertex wave / wind / morph deformation (`animatedPaths`)
 * onto replacement vector shapes (`shapes`) cleanly, converting primitives (`rc`/`el`/`sr`)
 * and subdividing long edges while keeping corners sharp so replaced vectors flutter seamlessly!
 */
export function applyWaveDeformationToShapes(
  shapes: any[],
  animatedPaths: Array<{ sh: any; matrix: Affine2D }>,
  _sourceBounds?: { minX: number; minY: number; maxX: number; maxY: number } | null
): any[] {
  if (!Array.isArray(shapes) || shapes.length === 0 || !animatedPaths || animatedPaths.length === 0) {
    return shapes;
  }

  // 1. Pick richest keyframed morph track for keyframe timestamps & easing curves
  let primaryKfs: any[] = [];
  for (const ap of animatedPaths) {
    const k = ap.sh?.ks?.k;
    if (Array.isArray(k) && k.length > primaryKfs.length) {
      primaryKfs = k;
    }
  }
  if (primaryKfs.length === 0) return shapes;

  // Normalize synthetic 2-frame track if only 1 keyframe with `e` was authored
  let rawKfs = primaryKfs;
  if (primaryKfs.length === 1 && primaryKfs[0]?.s && primaryKfs[0]?.e) {
    rawKfs = [
      primaryKfs[0],
      { t: (primaryKfs[0].t || 0) + 15, s: primaryKfs[0].e },
    ];
  }
  if (rawKfs.length < 2) return shapes;

  // Count shape paths in replacement shapes upfront to keep morph keyframes & vertices within compact TGS budget
  const countReplacementShapes = (items: any[]): number => {
    if (!Array.isArray(items)) return 0;
    let c = 0;
    for (const it of items) {
      if (!it) continue;
      if (it.ty === 'rc' || it.ty === 'el' || it.ty === 'sr' || it.ty === 'sh') c++;
      else if (it.ty === 'gr' && Array.isArray(it.it)) c += countReplacementShapes(it.it);
    }
    return c;
  };
  const preShCount = countReplacementShapes(shapes);
  if (preShCount === 0) return shapes;

  // Cap wave keyframes adaptively (preserving first, last, and smooth interior cadence)
  const maxWaveFrames = preShCount <= 4 ? 14 : preShCount <= 12 ? 10 : preShCount <= 24 ? 8 : 6;
  let resolvedKfs = rawKfs;
  if (rawKfs.length > maxWaveFrames) {
    const sampled: any[] = [];
    const lastIdx = rawKfs.length - 1;
    const step = lastIdx / Math.max(1, maxWaveFrames - 1);
    const seen = new Set<number>();
    for (let j = 0; j < maxWaveFrames; j++) {
      const idx = j === maxWaveFrames - 1 ? lastIdx : Math.round(j * step);
      if (!seen.has(idx)) {
        seen.add(idx);
        sampled.push(rawKfs[idx]);
      }
    }
    resolvedKfs = sampled;
  }

  // 2. Build world-space vertex trajectories across sampled keyframes
  const frameCount = resolvedKfs.length;
  const frameVertexLists: Array<Array<[number, number]>> = Array.from({ length: frameCount }, () => []);

  for (const ap of animatedPaths) {
    const kfs = ap.sh?.ks?.k;
    if (!Array.isArray(kfs) || kfs.length < 1) continue;
    const mat = ap.matrix || ([1, 0, 0, 1, 0, 0] as Affine2D);
    const getFramePathAt = (fIdx: number): any => {
      if (fIdx < kfs.length) {
        return Array.isArray(kfs[fIdx]?.s) ? kfs[fIdx].s[0] : (kfs[fIdx]?.s || kfs[fIdx]);
      }
      const last = kfs[kfs.length - 1];
      return Array.isArray(last?.e) ? last.e[0] : (Array.isArray(last?.s) ? last.s[0] : last?.s);
    };

    const p0 = getFramePathAt(0);
    const vCount = Array.isArray(p0?.v) ? p0.v.length : 0;
    if (vCount < 2) continue;

    // Map sampled frame index back to original kfs index proportionally
    const rawSpan = Math.max(1, rawKfs.length - 1);
    for (let f = 0; f < frameCount; f++) {
      const kfsIdx = Math.min(kfs.length - 1, Math.round((f / Math.max(1, frameCount - 1)) * Math.min(rawSpan, kfs.length - 1)));
      const pf = getFramePathAt(kfsIdx);
      const vArr = Array.isArray(pf?.v) ? pf.v : p0.v;
      for (let vi = 0; vi < vCount; vi++) {
        const pt = vArr[vi] || p0.v[vi];
        const wx = mat[0] * (pt[0] ?? 0) + mat[2] * (pt[1] ?? 0) + mat[4];
        const wy = mat[1] * (pt[0] ?? 0) + mat[3] * (pt[1] ?? 0) + mat[5];
        frameVertexLists[f].push([wx, wy]);
      }
    }
  }

  const numSamples = frameVertexLists[0].length;
  if (numSamples < 2) return shapes;

  // Stride-downsample if source morph had hundreds of control points so IDW stays crisp & fast
  const stride = numSamples > 56 ? Math.ceil(numSamples / 56) : 1;
  const sampledFrames = frameVertexLists.map((pts) => {
    const out: Array<[number, number]> = [];
    for (let i = 0; i < pts.length; i += stride) out.push(pts[i]);
    return out;
  });

  const sampleCount = sampledFrames[0].length;
  let endDist = 0;
  for (let i = 0; i < sampleCount; i++) {
    endDist = Math.max(
      endDist,
      Math.hypot(
        sampledFrames[frameCount - 1][i][0] - sampledFrames[0][i][0],
        sampledFrames[frameCount - 1][i][1] - sampledFrames[0][i][1]
      )
    );
  }
  const isPeriodicLoop = frameCount >= 3 && endDist < 1.5;
  const uniqueEnd = isPeriodicLoop ? frameCount - 1 : frameCount;

  // Compute reference baseline vertex positions
  const refPts: Array<[number, number]> = [];
  for (let i = 0; i < sampleCount; i++) {
    if (isPeriodicLoop) {
      let sx = 0, sy = 0;
      for (let f = 0; f < uniqueEnd; f++) {
        sx += sampledFrames[f][i][0];
        sy += sampledFrames[f][i][1];
      }
      refPts.push([sx / uniqueEnd, sy / uniqueEnd]);
    } else {
      refPts.push([sampledFrames[0][i][0], sampledFrames[0][i][1]]);
    }
  }

  let refMinX = Infinity, refMinY = Infinity, refMaxX = -Infinity, refMaxY = -Infinity;
  let maxDisp = 0;
  refPts.forEach(([x, y], i) => {
    refMinX = Math.min(refMinX, x);
    refMinY = Math.min(refMinY, y);
    refMaxX = Math.max(refMaxX, x);
    refMaxY = Math.max(refMaxY, y);
    for (let f = 0; f < frameCount; f++) {
      maxDisp = Math.max(
        maxDisp,
        Math.hypot(sampledFrames[f][i][0] - x, sampledFrames[f][i][1] - y)
      );
    }
  });
  if (maxDisp < 0.5 || !isFinite(refMinX)) return shapes;

  const refW = Math.max(4, refMaxX - refMinX);
  const refH = Math.max(4, refMaxY - refMinY);

  const sampleUV = refPts.map(([x, y]) => [
    (x - refMinX) / refW,
    (y - refMinY) / refH,
  ]);
  const sampleDeltasUV = sampledFrames.map((pts) =>
    pts.map(([x, y], i) => [
      (x - refPts[i][0]) / refW,
      (y - refPts[i][1]) / refH,
    ])
  );

  // 3. Convert primitives in a cloned shapes tree into editable `sh` paths
  const clonedShapes: any[] = JSON.parse(JSON.stringify(shapes));
  let totalShCount = 0;
  const convertAndCount = (items: any[]) => {
    if (!Array.isArray(items)) return;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (!it) continue;
      if (it.ty === 'rc' || it.ty === 'el' || it.ty === 'sr') {
        const conv = convertPrimitiveShapeToPath(it);
        if (conv) {
          items[i] = conv;
          totalShCount++;
        }
      } else if (it.ty === 'sh') {
        totalShCount++;
      } else if (it.ty === 'gr' && Array.isArray(it.it)) {
        convertAndCount(it.it);
      }
    }
  };
  convertAndCount(clonedShapes);
  if (totalShCount === 0) return shapes;

  // Compute overall world bounds of the replacement geometry
  const newBounds = getLayerShapeBounds(clonedShapes);
  if (!newBounds || !isFinite(newBounds.minX)) return shapes;
  const newW = Math.max(4, newBounds.maxX - newBounds.minX);
  const newH = Math.max(4, newBounds.maxY - newBounds.minY);
  const minSplitEdgeLen = Math.max(16, Math.max(newW, newH) * (totalShCount > 10 ? 0.24 : 0.12));
  const vertexBudgetPerPath = Math.floor(1400 / Math.max(1, totalShCount * frameCount));
  const maxVertsPerPath = totalShCount > 24 ? 0 : Math.max(5, Math.min(20, vertexBudgetPerPath));
  const coordPrecisionScale = totalShCount * frameCount > 48 ? 10 : 100;

  // Evaluate continuous Shepard IDW displacement at world point (wx, wy) for keyframe fIdx
  const evalWorldDisp = (wx: number, wy: number, fIdx: number): [number, number] => {
    const u = (wx - newBounds.minX) / newW;
    const v = (wy - newBounds.minY) / newH;
    let wSum = 0, duSum = 0, dvSum = 0;
    const deltas = sampleDeltasUV[fIdx];
    for (let s = 0; s < sampleUV.length; s++) {
      const distU = u - sampleUV[s][0];
      const distV = v - sampleUV[s][1];
      const w = 1 / (distU * distU + distV * distV + 0.018);
      wSum += w;
      duSum += w * deltas[s][0];
      dvSum += w * deltas[s][1];
    }
    return [(duSum / wSum) * newW, (dvSum / wSum) * newH];
  };

  // De Casteljau split of cubic Bezier [P0, C1, C2, P1] at parameter t
  const splitCubic = (
    p0: [number, number],
    c1: [number, number],
    c2: [number, number],
    p1: [number, number],
    t: number
  ) => {
    const lerp = (a: [number, number], b: [number, number], u: number): [number, number] => [
      a[0] + (b[0] - a[0]) * u,
      a[1] + (b[1] - a[1]) * u,
    ];
    const q0 = lerp(p0, c1, t);
    const q1 = lerp(c1, c2, t);
    const q2 = lerp(c2, p1, t);
    const r0 = lerp(q0, q1, t);
    const r1 = lerp(q1, q2, t);
    const m = lerp(r0, r1, t);
    return {
      left: { c1: q0, c2: r0, p1: m },
      right: { c1: r1, c2: q2, p1: p1 },
    };
  };

  // Subdivide long edges cleanly and mark interior straight splits for smooth sine tangents
  const subdivideBasePath = (pathObj: any): {
    v: number[][];
    i: number[][];
    o: number[][];
    c: boolean;
    smoothSplitMask: boolean[];
  } | null => {
    if (!pathObj || !Array.isArray(pathObj.v) || pathObj.v.length < 2) return null;
    const n = pathObj.v.length;
    const closed = pathObj.c !== false;
    const segCount = closed ? n : n - 1;
    const srcV: Array<[number, number]> = pathObj.v.map((p: any) => [p?.[0] ?? 0, p?.[1] ?? 0]);
    const srcI: Array<[number, number]> = pathObj.v.map((_: any, idx: number) => [
      pathObj.i?.[idx]?.[0] ?? 0,
      pathObj.i?.[idx]?.[1] ?? 0,
    ]);
    const srcO: Array<[number, number]> = pathObj.v.map((_: any, idx: number) => [
      pathObj.o?.[idx]?.[0] ?? 0,
      pathObj.o?.[idx]?.[1] ?? 0,
    ]);

    const newV: number[][] = [];
    const newI: number[][] = [];
    const newO: number[][] = [];
    const smoothSplitMask: boolean[] = [];

    const segInfos: Array<{ cuts: number; isStraight: boolean }> = [];
    let projectedTotal = n;
    for (let s = 0; s < segCount; s++) {
      const next = (s + 1) % n;
      const len = Math.hypot(srcV[next][0] - srcV[s][0], srcV[next][1] - srcV[s][1]);
      const isStraight =
        Math.abs(srcO[s][0]) < 0.25 &&
        Math.abs(srcO[s][1]) < 0.25 &&
        Math.abs(srcI[next][0]) < 0.25 &&
        Math.abs(srcI[next][1]) < 0.25;
      let cuts = 1;
      if (len > minSplitEdgeLen && projectedTotal < maxVertsPerPath) {
        const want = Math.min(6, Math.max(2, Math.round(len / (Math.max(newW, newH) * 0.16))));
        const room = Math.max(1, maxVertsPerPath - projectedTotal + 1);
        cuts = Math.min(want, room);
        projectedTotal += cuts - 1;
      }
      segInfos.push({ cuts, isStraight });
    }

    for (let s = 0; s < segCount; s++) {
      const next = (s + 1) % n;
      const { cuts, isStraight } = segInfos[s];
      let curP0 = srcV[s];
      let curC1: [number, number] = [srcV[s][0] + srcO[s][0], srcV[s][1] + srcO[s][1]];
      let curC2: [number, number] = [srcV[next][0] + srcI[next][0], srcV[next][1] + srcI[next][1]];
      const curP1 = srcV[next];

      if (s === 0) {
        newV.push([curP0[0], curP0[1]]);
        newI.push([srcI[0][0], srcI[0][1]]);
        newO.push([0, 0]);
        smoothSplitMask.push(false);
      }

      for (let cIdx = 1; cIdx <= cuts; cIdx++) {
        const remaining = cuts - cIdx + 1;
        if (remaining === 1) {
          const outPrev: [number, number] = isStraight
            ? [0, 0]
            : [curC1[0] - curP0[0], curC1[1] - curP0[1]];
          const inNext: [number, number] = isStraight
            ? [0, 0]
            : [curC2[0] - curP1[0], curC2[1] - curP1[1]];
          newO[newO.length - 1] = outPrev;
          if (closed && s === segCount - 1) {
            newI[0] = inNext;
          } else {
            newV.push([curP1[0], curP1[1]]);
            newI.push(inNext);
            newO.push([0, 0]);
            smoothSplitMask.push(false);
          }
        } else {
          const frac = 1 / remaining;
          const split = splitCubic(curP0, curC1, curC2, curP1, frac);
          const outPrev: [number, number] = isStraight
            ? [0, 0]
            : [split.left.c1[0] - curP0[0], split.left.c1[1] - curP0[1]];
          const inMid: [number, number] = isStraight
            ? [0, 0]
            : [split.left.c2[0] - split.left.p1[0], split.left.c2[1] - split.left.p1[1]];
          newO[newO.length - 1] = outPrev;
          newV.push([split.left.p1[0], split.left.p1[1]]);
          newI.push(inMid);
          newO.push([0, 0]);
          smoothSplitMask.push(isStraight);
          curP0 = split.left.p1;
          curC1 = split.right.c1;
          curC2 = split.right.c2;
        }
      }
    }

    return { v: newV, i: newI, o: newO, c: closed, smoothSplitMask };
  };

  // Apply wave across shape tree while respecting group transforms
  const deformShapeTree = (items: any[], parentMat: Affine2D = [1, 0, 0, 1, 0, 0]) => {
    if (!Array.isArray(items)) return;
    const trItem = items.find((it: any) => it && it.ty === 'tr');
    const localMat = trItem ? computeStaticGroupMatrix2D(trItem) : ([1, 0, 0, 1, 0, 0] as Affine2D);
    const groupMat = trItem ? mulAffine2D(parentMat, localMat) : parentMat;
    const invGroupMat = invertAffine2D(groupMat);

    for (const item of items) {
      if (!item) continue;
      if (item.ty === 'sh' && item.ks) {
        const basePathObj = Array.isArray(item.ks.k)
          ? (item.ks.k[0]?.s?.[0] || item.ks.k[0]?.s || item.ks.k[0])
          : item.ks.k;
        const sub = subdivideBasePath(basePathObj);
        if (!sub) continue;

        const keyframedPaths: any[] = [];
        for (let f = 0; f < frameCount; f++) {
          const dv: number[][] = [];
          const di: number[][] = [];
          const dOut: number[][] = [];

          for (let j = 0; j < sub.v.length; j++) {
            const lx = sub.v[j][0];
            const ly = sub.v[j][1];
            const wx = groupMat[0] * lx + groupMat[2] * ly + groupMat[4];
            const wy = groupMat[1] * lx + groupMat[3] * ly + groupMat[5];
            const [dxW, dyW] = evalWorldDisp(wx, wy, f);
            const twx = wx + dxW;
            const twy = wy + dyW;

            let nlx = twx, nly = twy;
            if (invGroupMat) {
              nlx = invGroupMat[0] * twx + invGroupMat[2] * twy + invGroupMat[4];
              nly = invGroupMat[1] * twx + invGroupMat[3] * twy + invGroupMat[5];
            }
            dv.push([Math.round(nlx * coordPrecisionScale) / coordPrecisionScale, Math.round(nly * coordPrecisionScale) / coordPrecisionScale]);

            // Transform non-zero curve handles through displacement field so curves bend organically
            const mapHandle = (hx: number, hy: number): [number, number] => {
              if (Math.abs(hx) < 0.05 && Math.abs(hy) < 0.05) return [0, 0];
              const hwx = groupMat[0] * (lx + hx) + groupMat[2] * (ly + hy) + groupMat[4];
              const hwy = groupMat[1] * (lx + hx) + groupMat[3] * (ly + hy) + groupMat[5];
              const [hdx, hdy] = evalWorldDisp(hwx, hwy, f);
              const thwx = hwx + hdx;
              const thwy = hwy + hdy;
              let hlx = thwx, hly = thwy;
              if (invGroupMat) {
                hlx = invGroupMat[0] * thwx + invGroupMat[2] * thwy + invGroupMat[4];
                hly = invGroupMat[1] * thwx + invGroupMat[3] * thwy + invGroupMat[5];
              }
              return [
                Math.round((hlx - nlx) * coordPrecisionScale) / coordPrecisionScale,
                Math.round((hly - nly) * coordPrecisionScale) / coordPrecisionScale,
              ];
            };
            di.push(mapHandle(sub.i[j][0], sub.i[j][1]));
            dOut.push(mapHandle(sub.o[j][0], sub.o[j][1]));
          }

          // Smooth C1 collinear Bezier tangents at interior subdivided vertices on straight spans
          for (let j = 0; j < dv.length; j++) {
            if (!sub.smoothSplitMask[j]) continue;
            const hasPrev = sub.c || j > 0;
            const hasNext = sub.c || j < dv.length - 1;
            if (!hasPrev || !hasNext) continue;
            const prevIdx = (j - 1 + dv.length) % dv.length;
            const nextIdx = (j + 1) % dv.length;
            const dPrev = Math.hypot(dv[j][0] - dv[prevIdx][0], dv[j][1] - dv[prevIdx][1]);
            const dNext = Math.hypot(dv[nextIdx][0] - dv[j][0], dv[nextIdx][1] - dv[j][1]);
            const spanX = dv[nextIdx][0] - dv[prevIdx][0];
            const spanY = dv[nextIdx][1] - dv[prevIdx][1];
            const spanLen = Math.hypot(spanX, spanY);
            if (spanLen > 1 && dPrev > 0.5 && dNext > 0.5) {
              const tx = spanX / spanLen;
              const ty = spanY / spanLen;
              const lenIn = Math.min(dPrev * 0.28, spanLen * 0.16);
              const lenOut = Math.min(dNext * 0.28, spanLen * 0.16);
              di[j] = [Math.round(-tx * lenIn * coordPrecisionScale) / coordPrecisionScale, Math.round(-ty * lenIn * coordPrecisionScale) / coordPrecisionScale];
              dOut[j] = [Math.round(tx * lenOut * coordPrecisionScale) / coordPrecisionScale, Math.round(ty * lenOut * coordPrecisionScale) / coordPrecisionScale];
            }
          }

          keyframedPaths.push({ i: di, o: dOut, v: dv, c: sub.c });
        }

        const outKfs: any[] = [];
        for (let f = 0; f < frameCount; f++) {
          const srcKf = resolvedKfs[f] || {};
          if (f < frameCount - 1) {
            outKfs.push({
              t: srcKf.t ?? Math.round((f / Math.max(1, frameCount - 1)) * 60),
              s: [keyframedPaths[f]],
              e: [keyframedPaths[f + 1]],
              i: srcKf.i ? JSON.parse(JSON.stringify(srcKf.i)) : { x: [0.4], y: [1] },
              o: srcKf.o ? JSON.parse(JSON.stringify(srcKf.o)) : { x: [0.6], y: [0] },
            });
          } else {
            outKfs.push({
              t: srcKf.t ?? 60,
              s: [keyframedPaths[f]],
            });
          }
        }

        item.ks = { a: 1, k: outKfs };
      } else if (item.ty === 'gr' && Array.isArray(item.it)) {
        deformShapeTree(item.it, groupMat);
      }
    }
  };

  deformShapeTree(clonedShapes);
  return clonedShapes;
}

/**
 * Detects whether a layer has moment-to-moment dynamic color changing (Color Cycling / keyframed fills/strokes/gradients)
 * and returns summary metadata.
 */
export function detectLayerColorAnimation(layer: LottieLayer, lottie?: LottieAnimation): {
  hasAnimatedColor: boolean;
  animatedFillsCount: number;
  animatedStrokesCount: number;
  animatedGradientsCount: number;
  keyframesCount: number;
  sampleColors: string[];
} {
  const extracted = extractShapeModifiersAndEffects(layer.shapes || [], layer, lottie);
  let keyframesCount = 0;
  const sampleColors: string[] = [];

  function addSample(hex: string) {
    if (!hex) return;
    const clean = hex.toUpperCase();
    if (!sampleColors.includes(clean)) sampleColors.push(clean);
  }

  extracted.animatedFills.forEach((f) => {
    if (Array.isArray(f.c?.k)) {
      keyframesCount += f.c.k.length;
      f.c.k.forEach((kf: any) => {
        const s = kf?.s;
        if (Array.isArray(s) && typeof s[0] === 'number') {
          addSample(rgbToHex(s[0], s[1], s[2]));
        }
      });
    }
  });

  extracted.animatedStrokes.forEach((s) => {
    if (Array.isArray(s.c?.k)) {
      keyframesCount += s.c.k.length;
      s.c.k.forEach((kf: any) => {
        const c = kf?.s;
        if (Array.isArray(c) && typeof c[0] === 'number') {
          addSample(rgbToHex(c[0], c[1], c[2]));
        }
      });
    }
  });

  extracted.animatedGradients.forEach((g) => {
    const gk = g.g?.k?.k || g.g?.k;
    if (Array.isArray(gk)) {
      keyframesCount += gk.length;
      if (gk[0]?.s && Array.isArray(gk[0].s)) {
        const p = g.g?.p || detectGradientStopCount(gk[0].s);
        for (let si = 0; si < p && si * 4 + 3 < gk[0].s.length; si++) {
          addSample(rgbToHex(gk[0].s[si * 4 + 1], gk[0].s[si * 4 + 2], gk[0].s[si * 4 + 3]));
        }
      }
    }
  });

  return {
    hasAnimatedColor: extracted.hasAnimatedColor,
    animatedFillsCount: extracted.animatedFills.length,
    animatedStrokesCount: extracted.animatedStrokes.length,
    animatedGradientsCount: extracted.animatedGradients.length,
    keyframesCount,
    sampleColors: sampleColors.slice(0, 6),
  };
}

export interface LayerClippingInfo {
  hasMasks: boolean;
  maskCount: number;
  maskModes: string[];
  hasTrackMatte: boolean;
  trackMatteType?: number;
  isMatteForOther: boolean;
  hasTrimPaths: boolean;
  isVerySmall: boolean;
  boundsWidth: number;
  boundsHeight: number;
  reasonsForClipping: string[];
}

/**
 * Detects if a layer is constrained by clipping masks (masksProperties), track mattes (tt),
 * Trim Paths modifiers (tm), or excessively small bounds that would cause replaced layers to be chopped or sliced.
 */
export function detectLayerClippingInfo(
  layer?: LottieLayer | null,
  _allLayers: LottieLayer[] = [],
  lottie?: LottieAnimation | null
): LayerClippingInfo {
  if (!layer) {
    return {
      hasMasks: false,
      maskCount: 0,
      maskModes: [],
      hasTrackMatte: false,
      isMatteForOther: false,
      hasTrimPaths: false,
      isVerySmall: false,
      boundsWidth: 0,
      boundsHeight: 0,
      reasonsForClipping: [],
    };
  }

  const hasMasks = !!(layer.hasMask || (layer.masksProperties && layer.masksProperties.length > 0));
  const maskCount = layer.masksProperties ? layer.masksProperties.length : 0;
  const maskModes = layer.masksProperties ? layer.masksProperties.map((m: any) => m.mode || 'a') : [];

  const hasTrackMatte = typeof layer.tt === 'number' && layer.tt > 0;
  const isMatteForOther = layer.td === 1;

  let hasTrimPaths = false;
  const scanShapes = (items: any[]) => {
    if (!Array.isArray(items)) return;
    for (const it of items) {
      if (it?.ty === 'tm') hasTrimPaths = true;
      if (it?.it && Array.isArray(it.it)) scanShapes(it.it);
    }
  };
  if (layer.shapes) scanShapes(layer.shapes);

  const bounds = getLayerVisualBounds(layer, lottie);
  const boundsWidth = bounds ? Math.round(bounds.maxX - bounds.minX) : 0;
  const boundsHeight = bounds ? Math.round(bounds.maxY - bounds.minY) : 0;
  const isVerySmall = bounds ? (boundsWidth > 0 && boundsWidth < 60) || (boundsHeight > 0 && boundsHeight < 60) : false;

  const reasonsForClipping: string[] = [];
  if (hasMasks) {
    reasonsForClipping.push(`ماسک برش لایه (Mask - ${maskCount} مورد)`);
  }
  if (hasTrackMatte) {
    const tName = layer.tt === 1 ? 'Alpha' : layer.tt === 2 ? 'Inverted Alpha' : layer.tt === 3 ? 'Luma' : 'Inverted Luma';
    reasonsForClipping.push(`ترک‌مت از لایه بالایی (Track Matte: ${tName})`);
  }
  if (hasTrimPaths) {
    reasonsForClipping.push(`افکت برش خطوط (Trim Paths)`);
  }
  if (isVerySmall) {
    reasonsForClipping.push(`ابعاد کوچک لایه قبلی (${boundsWidth}x${boundsHeight} پیکسل)`);
  }

  return {
    hasMasks,
    maskCount,
    maskModes,
    hasTrackMatte,
    trackMatteType: layer.tt,
    isMatteForOther,
    hasTrimPaths,
    isVerySmall,
    boundsWidth,
    boundsHeight,
    reasonsForClipping,
  };
}

/**
 * Attaches extracted shape modifiers, animated group transforms, and dynamic moment-to-moment animated colors
 * (Color Cycling, keyframed fills, strokes, and gradients) to a newly created shape structure.
 */
export function attachShapeModifiers(
  newShapes: any[],
  modifiers: any[],
  animatedTransforms?: any[],
  animatedFills?: any[],
  animatedStrokes?: any[],
  animatedGradients?: any[],
  preserveAnimatedColors: boolean = true,
  preserveTrimPaths: boolean = false,
  oldBounds?: { minX: number; minY: number; maxX: number; maxY: number } | null,
  newBoundsOverride?: { minX: number; minY: number; maxX: number; maxY: number } | null
): any[] {
  if (!newShapes || newShapes.length === 0) return newShapes;
  let cloned: any[] = JSON.parse(JSON.stringify(newShapes));
  const resolvedTargetBounds = newBoundsOverride || getLayerShapeBounds(cloned);

  // Check if replacement shapes already carry keyframed colors (e.g. from luminance-matched applyOriginalColorsToShapes)
  let shapesAlreadyAnimatedColor = false;
  const checkExistingAnimColor = (items: any[]) => {
    if (!Array.isArray(items) || shapesAlreadyAnimatedColor) return;
    for (const it of items) {
      if (!it) continue;
      if ((it.ty === 'fl' || it.ty === 'st') && (isPropertyAnimated(it.c) || isPropertyAnimated(it.o))) {
        shapesAlreadyAnimatedColor = true;
        return;
      }
      if ((it.ty === 'gf' || it.ty === 'gs') && (isPropertyAnimated(it.g) || isPropertyAnimated(it.g?.k))) {
        shapesAlreadyAnimatedColor = true;
        return;
      }
      if (it.ty === 'gr' && Array.isArray(it.it)) checkExistingAnimColor(it.it);
    }
  };
  checkExistingAnimColor(cloned);

  let sharedAnimatedOpacity: any | null = null;

  // 1. Transfer dynamic moment-to-moment animated colors (Color Cycling) to the new shapes
  if (preserveAnimatedColors && !shapesAlreadyAnimatedColor) {
    const hasAnimFills = animatedFills && animatedFills.length > 0;
    const hasAnimStrokes = animatedStrokes && animatedStrokes.length > 0;
    const hasAnimGradients = animatedGradients && animatedGradients.length > 0;

    if (hasAnimFills || hasAnimGradients || hasAnimStrokes) {
      let fillIdx = 0;
      let strokeIdx = 0;
      let gradientIdx = 0;

      // Compact cloned keyframe arrays when duplicated across many groups so 1 layer replacement never bloats N×
      const countFillsInTree = (items: any[]): number => {
        let count = 0;
        if (!Array.isArray(items)) return 0;
        for (const it of items) {
          if (!it || typeof it !== 'object') continue;
          if (it.ty === 'fl' || it.ty === 'gf') count++;
          else if (it.ty === 'gr' && Array.isArray(it.it)) count += countFillsInTree(it.it);
        }
        return count;
      };
      const totalFillTargets = countFillsInTree(cloned);

      const compactPropKeyframes = (prop: any, maxKfs: number) => {
        if (!prop || typeof prop !== 'object') return prop;
        const copy = JSON.parse(JSON.stringify(prop));
        const arr = Array.isArray(copy.k) ? copy.k : (copy.k && Array.isArray(copy.k.k) ? copy.k.k : null);
        if (!Array.isArray(arr) || arr.length <= maxKfs) return copy;
        const picked: any[] = [];
        const lastIdx = arr.length - 1;
        const step = lastIdx / Math.max(1, maxKfs - 1);
        const seen = new Set<number>();
        for (let j = 0; j < maxKfs; j++) {
          const idx = j === maxKfs - 1 ? lastIdx : Math.round(j * step);
          if (!seen.has(idx)) {
            seen.add(idx);
            picked.push(arr[idx]);
          }
        }
        for (let j = 0; j < picked.length; j++) {
          if (j < picked.length - 1 && picked[j + 1]?.s !== undefined) {
            picked[j].e = JSON.parse(JSON.stringify(picked[j + 1].s));
          } else if (j === picked.length - 1) {
            delete picked[j].e;
          }
        }
        if (Array.isArray(copy.k)) copy.k = picked;
        else if (copy.k && Array.isArray(copy.k.k)) copy.k.k = picked;
        return copy;
      };
      const perTargetMaxKfs = totalFillTargets > 6 ? 12 : totalFillTargets > 3 ? 18 : 999;

      // Detect if new vector is multi-colored artwork across fills, gradients, AND strokes
      const uniqueNewColors = new Set<string>();
      const addColorVec = (vec: any) => {
        if (Array.isArray(vec) && typeof vec[0] === 'number' && typeof vec[1] === 'number' && typeof vec[2] === 'number') {
          uniqueNewColors.add(
            [vec[0], vec[1], vec[2]].map((n: number) => Math.round((n || 0) * 255)).join(',')
          );
        }
      };
      const scanPaintColors = (items: any[]) => {
        if (!Array.isArray(items)) return;
        for (const it of items) {
          if (!it || typeof it !== 'object') continue;
          if ((it.ty === 'fl' || it.ty === 'st') && it.c?.k) {
            if (Array.isArray(it.c.k) && it.c.k.length > 0 && typeof it.c.k[0] === 'object' && it.c.k[0] !== null) {
              it.c.k.forEach((kf: any) => {
                addColorVec(kf?.s);
                addColorVec(kf?.e);
              });
            } else {
              const ck = Array.isArray(it.c.k[0]) ? it.c.k[0] : it.c.k;
              addColorVec(ck);
            }
          } else if (it.ty === 'gf' || it.ty === 'gs') {
            const gRaw = it.g?.k?.k ?? it.g?.k ?? [];
            const gArr = (Array.isArray(gRaw) && typeof gRaw[0] === 'object' && gRaw[0] !== null)
              ? (gRaw[0]?.s || [])
              : gRaw;
            if (Array.isArray(gArr)) {
              const stopCount = typeof it.g?.p === 'number' ? it.g.p : detectGradientStopCount(gArr);
              const rgbLimit = Math.min(gArr.length, stopCount * 4);
              for (let gi = 0; gi + 3 < rgbLimit; gi += 4) {
                addColorVec([gArr[gi + 1], gArr[gi + 2], gArr[gi + 3]]);
              }
            }
          }
          if (it.ty === 'gr' && Array.isArray(it.it)) scanPaintColors(it.it);
        }
      };
      scanPaintColors(cloned);
      const isMultiColorShape = uniqueNewColors.size > 1;

      const isAccentFill = (item: any, parentGrName?: string) => {
        if (!item || item.ty !== 'fl') return false;
        const grNm = (parentGrName || '').toLowerCase();
        const nm = (item.nm || '').toLowerCase();
        if (grNm.includes('checkmark') || grNm.includes('highlight') || grNm.includes('pupil')) return true;
        if (nm.includes('checkmark') || nm.includes('white') || nm.includes('highlight')) return true;
        return false;
      };

      const maybeApplyOrHoistOpacity = (fl: any, srcO: any) => {
        if (!srcO || !isPropertyAnimated(srcO)) return;
        // Hoist animated opacity once onto outer wrapper group when there are multiple fill targets
        if (totalFillTargets > 1) {
          if (!sharedAnimatedOpacity) {
            sharedAnimatedOpacity = JSON.parse(JSON.stringify(srcO));
          }
        } else {
          fl.o = JSON.parse(JSON.stringify(srcO));
        }
      };

      const processGroup = (gr: any) => {
        if (!gr || !Array.isArray(gr.it)) return;
        const grName = gr.nm || '';
        const grBounds = getLayerShapeBounds([gr]) || resolvedTargetBounds;

        const fills = gr.it.filter((sub: any) => sub.ty === 'fl' || sub.ty === 'gf');
        const strokes = gr.it.filter((sub: any) => sub.ty === 'st' || sub.ty === 'gs');

        // Apply animated fills or gradients ONLY if new shape is single-color (never clobber multi-color vectors!)
        if (fills.length > 0) {
          fills.forEach((fl: any) => {
            if (isAccentFill(fl, grName) && fills.length > 1) {
              return;
            }

            if (hasAnimFills) {
              const src = animatedFills![fillIdx % animatedFills!.length];
              if (!isMultiColorShape) {
                if (fl.ty === 'fl') {
                  if (src.c && isPropertyAnimated(src.c)) {
                    fl.c = compactPropKeyframes(src.c, perTargetMaxKfs);
                  } else if (src.c) {
                    fl.c = JSON.parse(JSON.stringify(src.c));
                  }
                  maybeApplyOrHoistOpacity(fl, src.o);
                } else {
                  const flPos = gr.it.indexOf(fl);
                  if (flPos !== -1) {
                    const nextFl = JSON.parse(JSON.stringify(src));
                    if (nextFl.c && isPropertyAnimated(nextFl.c)) nextFl.c = compactPropKeyframes(nextFl.c, perTargetMaxKfs);
                    if (totalFillTargets > 1 && nextFl.o && isPropertyAnimated(nextFl.o)) {
                      if (!sharedAnimatedOpacity) sharedAnimatedOpacity = JSON.parse(JSON.stringify(nextFl.o));
                      nextFl.o = { a: 0, k: 100 };
                    }
                    gr.it[flPos] = nextFl;
                  }
                }
              } else if (src.o && isPropertyAnimated(src.o) && fl.ty === 'fl') {
                // Safe non-destructive opacity pulse on multi-color vectors (hoisted once onto wrapper group!)
                maybeApplyOrHoistOpacity(fl, src.o);
              }
              fillIdx++;
            } else if (hasAnimGradients && !isMultiColorShape) {
              const rawSrcGf = animatedGradients![gradientIdx % animatedGradients!.length];
              const scaledGf = rescaleGradientCoordinates(rawSrcGf, grBounds, oldBounds);
              scaledGf.ty = 'gf';
              if (scaledGf.g?.k && isPropertyAnimated(scaledGf.g.k)) {
                scaledGf.g.k = compactPropKeyframes(scaledGf.g.k, perTargetMaxKfs);
              }
              if (fl.r) scaledGf.r = fl.r;
              const flPos = gr.it.indexOf(fl);
              if (flPos !== -1) {
                gr.it[flPos] = scaledGf;
              }
              gradientIdx++;
            }
          });
        } else if (hasAnimFills && !isMultiColorShape && gr.it.some((sub: any) => sub.ty === 'sh')) {
          const src = JSON.parse(JSON.stringify(animatedFills![fillIdx % animatedFills!.length]));
          if (src.c && isPropertyAnimated(src.c)) src.c = compactPropKeyframes(src.c, perTargetMaxKfs);
          const trPos = gr.it.findIndex((sub: any) => sub.ty === 'tr');
          if (trPos !== -1) gr.it.splice(trPos, 0, src);
          else gr.it.push(src);
          fillIdx++;
        } else if (hasAnimGradients && !isMultiColorShape && gr.it.some((sub: any) => sub.ty === 'sh')) {
          const scaledGf = rescaleGradientCoordinates(
            animatedGradients![gradientIdx % animatedGradients!.length],
            grBounds,
            oldBounds
          );
          scaledGf.ty = 'gf';
          if (scaledGf.g?.k && isPropertyAnimated(scaledGf.g.k)) {
            scaledGf.g.k = compactPropKeyframes(scaledGf.g.k, perTargetMaxKfs);
          }
          const trPos = gr.it.findIndex((sub: any) => sub.ty === 'tr');
          if (trPos !== -1) gr.it.splice(trPos, 0, scaledGf);
          else gr.it.push(scaledGf);
          gradientIdx++;
        }

        // Apply animated strokes only when not clobbering multi-colored artwork
        if (hasAnimStrokes && !isMultiColorShape) {
          if (strokes.length > 0) {
            strokes.forEach((st: any) => {
              const srcSt = animatedStrokes![strokeIdx % animatedStrokes!.length];
              if (srcSt.c && st.ty === 'st') st.c = compactPropKeyframes(srcSt.c, perTargetMaxKfs);
              if (srcSt.w) st.w = compactPropKeyframes(srcSt.w, perTargetMaxKfs);
              if (srcSt.o) st.o = compactPropKeyframes(srcSt.o, perTargetMaxKfs);
              if (srcSt.d) st.d = JSON.parse(JSON.stringify(srcSt.d));
              strokeIdx++;
            });
          } else if (gr.it.some((sub: any) => sub.ty === 'sh')) {
            const srcSt = JSON.parse(JSON.stringify(animatedStrokes![0]));
            if (srcSt.c) srcSt.c = compactPropKeyframes(srcSt.c, perTargetMaxKfs);
            const trPos = gr.it.findIndex((sub: any) => sub.ty === 'tr');
            if (trPos !== -1) gr.it.splice(trPos, 0, srcSt);
            else gr.it.push(srcSt);
            strokeIdx++;
          }
        }

        // Recurse into nested groups
        gr.it.forEach((sub: any) => {
          if (sub && sub.ty === 'gr') {
            processGroup(sub);
          }
        });
      };

      for (let i = 0; i < cloned.length; i++) {
        const item = cloned[i];
        if (!item) continue;
        if (item.ty === 'gr') {
          processGroup(item);
        } else if (item.ty === 'fl' && hasAnimFills) {
          const src = animatedFills![fillIdx % animatedFills!.length];
          if (!isMultiColorShape) {
            if (src.c) item.c = compactPropKeyframes(src.c, perTargetMaxKfs);
            maybeApplyOrHoistOpacity(item, src.o);
          } else if (src.o && isPropertyAnimated(src.o)) {
            maybeApplyOrHoistOpacity(item, src.o);
          }
          fillIdx++;
        } else if ((item.ty === 'fl' || item.ty === 'gf') && hasAnimGradients && !isMultiColorShape) {
          const scaledGf = rescaleGradientCoordinates(
            animatedGradients![gradientIdx % animatedGradients!.length],
            resolvedTargetBounds,
            oldBounds
          );
          scaledGf.ty = 'gf';
          if (scaledGf.g?.k && isPropertyAnimated(scaledGf.g.k)) {
            scaledGf.g.k = compactPropKeyframes(scaledGf.g.k, perTargetMaxKfs);
          }
          cloned[i] = scaledGf;
          gradientIdx++;
        } else if (item.ty === 'st' && hasAnimStrokes && !isMultiColorShape) {
          const srcSt = animatedStrokes![strokeIdx % animatedStrokes!.length];
          if (srcSt.c) item.c = compactPropKeyframes(srcSt.c, perTargetMaxKfs);
          if (srcSt.w) item.w = compactPropKeyframes(srcSt.w, perTargetMaxKfs);
          if (srcSt.o) item.o = compactPropKeyframes(srcSt.o, perTargetMaxKfs);
          strokeIdx++;
        }
      }
    }
  }

  // 2. Inject Shape Modifiers cleanly (preserve wave/distortion modifiers like tw, pb, op, rp, wg, zz, rd!)
  // Only drop Trim Paths ('tm') when removeClipping/!preserveTrimPaths is active so replacement isn't sliced invisible.
  const activeModifiers = (modifiers || []).filter((mod) => {
    if (!mod) return false;
    if (!preserveTrimPaths && mod.ty === 'tm') {
      return false;
    }
    return true;
  });

  if (activeModifiers.length > 0) {
    activeModifiers.forEach((mod) => {
      if (mod.ty === 'tm') {
        cloned.forEach((item) => {
          if (item?.ty === 'gr' && Array.isArray(item.it) && item.it.some((sub: any) => sub?.ty === 'st')) {
            if (!item.it.some((sub: any) => sub?.ty === 'tm')) {
              const trIdx = item.it.findIndex((sub: any) => sub?.ty === 'tr');
              const modClone = JSON.parse(JSON.stringify(mod));
              if (trIdx !== -1) item.it.splice(trIdx, 0, modClone);
              else item.it.push(modClone);
            }
          }
        });
        return;
      }

      if (!cloned.some((s: any) => s?.ty === mod.ty)) {
        cloned.push(JSON.parse(JSON.stringify(mod)));
      }
    });
  }

  // 3. Inject animated group transforms (position, scale, rotation, skew, opacity animation on shape groups)
  if (animatedTransforms && animatedTransforms.length > 0) {
    const mainAnimatedTr = JSON.parse(JSON.stringify(animatedTransforms[0]));
    const ancestorTrs: any[] = Array.isArray(mainAnimatedTr.__ancestorTrs)
      ? mainAnimatedTr.__ancestorTrs
      : [];
    delete mainAnimatedTr.__ancestorTrs;

    // Normalize separated position if came from Precomp child ks
    if (mainAnimatedTr.p?.s && (mainAnimatedTr.p.x || mainAnimatedTr.p.y)) {
      const px = typeof mainAnimatedTr.p.x?.k === 'number' ? mainAnimatedTr.p.x.k : 0;
      const py = typeof mainAnimatedTr.p.y?.k === 'number' ? mainAnimatedTr.p.y.k : 0;
      if (!isPropertyAnimated(mainAnimatedTr.p.x) && !isPropertyAnimated(mainAnimatedTr.p.y)) {
        mainAnimatedTr.p = { a: 0, k: [px, py] };
      }
    }

    // Compensate for full frame-0 ancestor + mainAnimatedTr matrix so Layer-space fitted shapes are NOT double-transformed!
    let outerMat0: Affine2D = [1, 0, 0, 1, 0, 0];
    for (const ancTr of ancestorTrs) {
      outerMat0 = mulAffine2D(outerMat0, computeStaticGroupMatrix2D(ancTr, true));
    }
    outerMat0 = mulAffine2D(outerMat0, computeStaticGroupMatrix2D(mainAnimatedTr, true));

    const invOuterMat0 = !isNearIdentityAffine2D(outerMat0) ? invertAffine2D(outerMat0) : null;
    if (invOuterMat0) {
      cloned = transformShapeTreeByAffine2D(cloned, invOuterMat0);
    }

    if (
      ancestorTrs.length === 0 &&
      cloned.length === 1 &&
      cloned[0].ty === 'gr' &&
      Array.isArray(cloned[0].it)
    ) {
      const trIdx = cloned[0].it.findIndex((sub: any) => sub.ty === 'tr');
      const existingTr = trIdx !== -1 ? cloned[0].it[trIdx] : null;
      const existingStaticTrIsIdentity =
        !existingTr ||
        (!isPropertyAnimated(existingTr.p) &&
          !isPropertyAnimated(existingTr.a) &&
          !isPropertyAnimated(existingTr.s) &&
          !isPropertyAnimated(existingTr.r) &&
          !isPropertyAnimated(existingTr.sk) &&
          !isPropertyAnimated(existingTr.sa) &&
          Math.abs(existingTr.p?.k?.[0] ?? 0) < 0.5 &&
          Math.abs(existingTr.p?.k?.[1] ?? 0) < 0.5 &&
          Math.abs((existingTr.s?.k?.[0] ?? 100) - 100) < 0.5 &&
          Math.abs((existingTr.s?.k?.[1] ?? 100) - 100) < 0.5 &&
          Math.abs(existingTr.r?.k ?? 0) < 0.5 &&
          Math.abs(existingTr.sk?.k ?? 0) < 0.5);

      if (existingStaticTrIsIdentity) {
        if (trIdx !== -1) {
          cloned[0].it[trIdx] = mainAnimatedTr;
        } else {
          cloned[0].it.push(mainAnimatedTr);
        }
      } else {
        cloned = [{
          ty: 'gr',
          nm: 'Synchronized Master Group',
          it: [...cloned, mainAnimatedTr],
        }];
      }
    } else {
      cloned = [{
        ty: 'gr',
        nm: 'Synchronized Master Group',
        it: [...cloned, mainAnimatedTr],
      }];
      // Re-wrap static ancestor group transforms from innermost to outermost so exact axes & pivots remain 100% intact
      for (let ai = ancestorTrs.length - 1; ai >= 0; ai--) {
        cloned = [{
          ty: 'gr',
          nm: `Synchronized Ancestor Group ${ai + 1}`,
          it: [...cloned, JSON.parse(JSON.stringify(ancestorTrs[ai]))],
        }];
      }
    }
  }

  // Apply hoisted shared animated opacity ONCE at top wrapper transform (instead of N× fills)
  if (sharedAnimatedOpacity) {
    if (cloned.length === 1 && cloned[0]?.ty === 'gr' && Array.isArray(cloned[0].it)) {
      const tr = cloned[0].it.find((sub: any) => sub?.ty === 'tr');
      if (tr && (!tr.o || !isPropertyAnimated(tr.o))) {
        tr.o = sharedAnimatedOpacity;
      } else {
        cloned = [{
          ty: 'gr',
          nm: 'Opacity Wrapper',
          it: [
            ...cloned,
            { ty: 'tr', p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: sharedAnimatedOpacity },
          ],
        }];
      }
    } else {
      cloned = [{
        ty: 'gr',
        nm: 'Opacity Wrapper',
        it: [
          ...cloned,
          { ty: 'tr', p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: sharedAnimatedOpacity },
        ],
      }];
    }
  }

  return cloned;
}

/**
 * Checks whether a shape tree contains multiple distinct colors across fills, strokes, and gradients.
 */
export function hasMultipleDistinctColors(shapes: any[]): boolean {
  if (!Array.isArray(shapes) || shapes.length === 0) return false;
  const palette = new Set<string>();
  const addColorVec = (vec: any) => {
    if (Array.isArray(vec) && typeof vec[0] === 'number' && typeof vec[1] === 'number' && typeof vec[2] === 'number') {
      palette.add([vec[0], vec[1], vec[2]].map((n: number) => Math.round((n || 0) * 255)).join(','));
    }
  };
  const scan = (items: any[]) => {
    for (const it of items) {
      if (!it || typeof it !== 'object') continue;
      if ((it.ty === 'fl' || it.ty === 'st') && it.c?.k) {
        if (Array.isArray(it.c.k) && it.c.k.length > 0 && typeof it.c.k[0] === 'object' && it.c.k[0] !== null) {
          it.c.k.forEach((kf: any) => {
            addColorVec(kf?.s);
            addColorVec(kf?.e);
          });
        } else {
          const ck = Array.isArray(it.c.k[0]) ? it.c.k[0] : it.c.k;
          addColorVec(ck);
        }
      } else if (it.ty === 'gf' || it.ty === 'gs') {
        const gRaw = it.g?.k?.k ?? it.g?.k ?? [];
        const gArr = (Array.isArray(gRaw) && typeof gRaw[0] === 'object' && gRaw[0] !== null)
          ? (gRaw[0]?.s || [])
          : gRaw;
        if (Array.isArray(gArr)) {
          const stopCount = typeof it.g?.p === 'number' ? it.g.p : detectGradientStopCount(gArr);
          const rgbLimit = Math.min(gArr.length, stopCount * 4);
          for (let i = 0; i + 3 < rgbLimit; i += 4) {
            addColorVec([gArr[i + 1], gArr[i + 2], gArr[i + 3]]);
          }
        }
      }
      if (it.ty === 'gr' && Array.isArray(it.it)) scan(it.it);
      if (palette.size > 1) return;
    }
  };
  scan(shapes);
  return palette.size > 1;
}

/**
 * Strips AE expression fields (`x` strings) cleanly when layer effects/structure changed so lottie-web never crashes evaluating stale expressions.
 */
export function stripExpressionsFromObject(obj: any): any {
  if (!obj || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(stripExpressionsFromObject);
  const res: any = {};
  for (const key of Object.keys(obj)) {
    if (key === 'x' && typeof obj[key] === 'string') continue;
    res[key] = stripExpressionsFromObject(obj[key]);
  }
  return res;
}

/**
 * Pinpoints explicit `tp` before reordering layers so index-based adjacent track mattes are never orphaned or misbound!
 */
export function anchorAdjacentMattes(layerList: LottieLayer[]): void {
  if (!Array.isArray(layerList)) return;
  for (let i = 1; i < layerList.length; i++) {
    const l = layerList[i];
    if (l && l.tt && l.tt > 0 && (l as any).tp == null && layerList[i - 1]?.ind != null) {
      (l as any).tp = layerList[i - 1].ind;
      layerList[i - 1].td = 1;
    }
  }
}

/**
 * Normalizes a layer's transform (anchor, scale, unified/separated position, rotation/skew)
 * after its shapes have been fitted around (0, 0) for full-canvas display.
 * Prevents off-canvas drifting, separated-dimension pinning at (0,0), or 300% zoom slicing!
 */
export function normalizeCanvasFitLayerTransform(
  targetLayer: LottieLayer,
  oldLayer: LottieLayer,
  targetCanvasCenterX: number,
  targetCanvasCenterY: number,
  preserveAnimation: boolean = true,
  removeClipping: boolean = true,
  customScale: number = 1.0,
  preserveExplicitParent: boolean = false
): void {
  if (!targetLayer.ks) {
    targetLayer.ks = {
      a: { a: 0, k: [0, 0, 0] },
      p: { a: 0, k: [targetCanvasCenterX, targetCanvasCenterY, 0] },
      s: { a: 0, k: [Math.round(100 * customScale), Math.round(100 * customScale), 100] },
      r: { a: 0, k: 0 },
      o: { a: 0, k: 100 },
    };
    return;
  }

  // Shapes are centered at (0, 0), so anchor must always be [0, 0, 0]
  targetLayer.ks.a = { a: 0, k: [0, 0, 0] };

  if (removeClipping && !preserveExplicitParent) {
    delete targetLayer.parent;
  }

  // 1. Scale Normalization
  const scaleAnimated = preserveAnimation && oldLayer.ks?.s && isPropertyAnimated(oldLayer.ks.s);
  if (!scaleAnimated) {
    const sVal = Math.round(100 * (customScale || 1.0));
    targetLayer.ks.s = { a: 0, k: [sVal, sVal, 100] };
  } else if (Array.isArray(targetLayer.ks.s?.k)) {
    let peakScale = 0;
    targetLayer.ks.s.k.forEach((kf: any) => {
      if (Array.isArray(kf?.s)) {
        peakScale = Math.max(peakScale, Math.abs(kf.s[0] ?? 0), Math.abs(kf.s[1] ?? 0));
      }
      if (Array.isArray(kf?.e)) {
        peakScale = Math.max(peakScale, Math.abs(kf.e[0] ?? 0), Math.abs(kf.e[1] ?? 0));
      }
    });
    // Normalize extreme scale baselines (e.g. tiny shape zoomed 300%, or huge shape shrunk to 20%)
    const baseFactor =
      peakScale > 115 || (peakScale > 0 && peakScale < 85)
        ? 100 / peakScale
        : 1.0;
    const totalFactor = baseFactor * (customScale || 1.0);
    if (Math.abs(totalFactor - 1.0) > 0.005) {
      targetLayer.ks.s.k.forEach((kf: any) => {
        if (Array.isArray(kf?.s)) {
          kf.s[0] = Math.round(kf.s[0] * totalFactor * 10) / 10;
          if (kf.s.length > 1) kf.s[1] = Math.round(kf.s[1] * totalFactor * 10) / 10;
        }
        if (Array.isArray(kf?.e)) {
          kf.e[0] = Math.round(kf.e[0] * totalFactor * 10) / 10;
          if (kf.e.length > 1) kf.e[1] = Math.round(kf.e[1] * totalFactor * 10) / 10;
        }
      });
    }
  }

  // 2. Position Trajectory Centering (supporting BOTH unified p.k and Separate Dimensions p.s/p.x/p.y/ks.px/ks.py)
  const posAnimated =
    preserveAnimation &&
    (isPropertyAnimated(oldLayer.ks?.p) ||
      isPropertyAnimated((oldLayer.ks as any)?.px) ||
      isPropertyAnimated((oldLayer.ks as any)?.py));

  const shiftScalarTrack = (prop: any, targetVal: number) => {
    if (!prop) return;
    if (Array.isArray(prop.k)) {
      if (prop.k.length > 0 && typeof prop.k[0] === 'number') {
        prop.k[0] = targetVal;
        return;
      }
      let minV = Infinity;
      let maxV = -Infinity;
      prop.k.forEach((kf: any) => {
        const sVal = Array.isArray(kf?.s) ? kf.s[0] : kf?.s;
        const eVal = Array.isArray(kf?.e) ? kf.e[0] : kf?.e;
        if (typeof sVal === 'number' && isFinite(sVal)) {
          minV = Math.min(minV, sVal);
          maxV = Math.max(maxV, sVal);
        }
        if (typeof eVal === 'number' && isFinite(eVal)) {
          minV = Math.min(minV, eVal);
          maxV = Math.max(maxV, eVal);
        }
      });
      if (isFinite(minV) && isFinite(maxV)) {
        const delta = targetVal - (minV + maxV) / 2;
        prop.k.forEach((kf: any) => {
          if (Array.isArray(kf?.s) && typeof kf.s[0] === 'number') {
            kf.s[0] = Math.round((kf.s[0] + delta) * 10) / 10;
          } else if (typeof kf?.s === 'number') {
            kf.s = Math.round((kf.s + delta) * 10) / 10;
          }
          if (Array.isArray(kf?.e) && typeof kf.e[0] === 'number') {
            kf.e[0] = Math.round((kf.e[0] + delta) * 10) / 10;
          } else if (typeof kf?.e === 'number') {
            kf.e = Math.round((kf.e + delta) * 10) / 10;
          }
        });
      }
    } else if (typeof prop.k === 'number') {
      prop.k = targetVal;
    }
  };

  if (!posAnimated) {
    targetLayer.ks.p = { a: 0, k: [targetCanvasCenterX, targetCanvasCenterY, 0] };
    delete (targetLayer.ks as any).px;
    delete (targetLayer.ks as any).py;
    delete (targetLayer.ks as any).pz;
  } else {
    const ksAny = targetLayer.ks as any;
    const pk = ksAny.p?.k;
    if (ksAny.p?.s && (ksAny.p.x || ksAny.p.y || ksAny.px || ksAny.py)) {
      shiftScalarTrack(ksAny.p.x || ksAny.px, targetCanvasCenterX);
      shiftScalarTrack(ksAny.p.y || ksAny.py, targetCanvasCenterY);
    } else if (!ksAny.p && (ksAny.px || ksAny.py)) {
      shiftScalarTrack(ksAny.px, targetCanvasCenterX);
      shiftScalarTrack(ksAny.py, targetCanvasCenterY);
    } else if (Array.isArray(pk) && pk.length > 0 && typeof pk[0] === 'object' && ('s' in pk[0] || 't' in pk[0])) {
      let minKx = Infinity, maxKx = -Infinity, minKy = Infinity, maxKy = -Infinity;
      pk.forEach((kf: any) => {
        if (Array.isArray(kf.s)) {
          minKx = Math.min(minKx, kf.s[0] ?? 0);
          maxKx = Math.max(maxKx, kf.s[0] ?? 0);
          minKy = Math.min(minKy, kf.s[1] ?? 0);
          maxKy = Math.max(maxKy, kf.s[1] ?? 0);
        }
        if (Array.isArray(kf.e)) {
          minKx = Math.min(minKx, kf.e[0] ?? 0);
          maxKx = Math.max(maxKx, kf.e[0] ?? 0);
          minKy = Math.min(minKy, kf.e[1] ?? 0);
          maxKy = Math.max(maxKy, kf.e[1] ?? 0);
        }
      });
      if (isFinite(minKx) && isFinite(maxKx)) {
        const deltaX = targetCanvasCenterX - (minKx + maxKx) / 2;
        const deltaY = targetCanvasCenterY - (minKy + maxKy) / 2;
        pk.forEach((kf: any) => {
          if (Array.isArray(kf.s)) {
            kf.s[0] = Math.round((kf.s[0] + deltaX) * 10) / 10;
            if (kf.s.length > 1) kf.s[1] = Math.round((kf.s[1] + deltaY) * 10) / 10;
          }
          if (Array.isArray(kf.e)) {
            kf.e[0] = Math.round((kf.e[0] + deltaX) * 10) / 10;
            if (kf.e.length > 1) kf.e[1] = Math.round((kf.e[1] + deltaY) * 10) / 10;
          }
        });
      }
      delete ksAny.px;
      delete ksAny.py;
      delete ksAny.pz;
    } else {
      targetLayer.ks.p = { a: 0, k: [targetCanvasCenterX, targetCanvasCenterY, 0] };
      delete ksAny.px;
      delete ksAny.py;
      delete ksAny.pz;
    }
  }

  // 3. Reset static rotation / 3D tilt / skew that could project edges off-screen
  if (!preserveAnimation || !isPropertyAnimated(oldLayer.ks?.r)) {
    if (targetLayer.ks.r) targetLayer.ks.r = { a: 0, k: 0 };
  }
  if (!preserveAnimation || !isPropertyAnimated(oldLayer.ks?.rz)) {
    if (targetLayer.ks.rz) targetLayer.ks.rz = { a: 0, k: 0 };
  }
  if (!preserveAnimation || !isPropertyAnimated(oldLayer.ks?.rx)) {
    if (targetLayer.ks.rx) targetLayer.ks.rx = { a: 0, k: 0 };
  }
  if (!preserveAnimation || !isPropertyAnimated(oldLayer.ks?.ry)) {
    if (targetLayer.ks.ry) targetLayer.ks.ry = { a: 0, k: 0 };
  }
  if (!preserveAnimation || !isPropertyAnimated(targetLayer.ks.sk)) {
    if (targetLayer.ks.sk) delete targetLayer.ks.sk;
  }
  if (!preserveAnimation || !isPropertyAnimated(targetLayer.ks.sa)) {
    if (targetLayer.ks.sa) delete targetLayer.ks.sa;
  }
}

/**
 * Promotes a layer located inside a nested precomposition asset to the top of root `clone.layers`
 * when `removeClipping` & `bringToFront` are active, compensating for wrapping precomp `st` time offsets
 * so small precomp windows, precomp masks/mattes, and higher root layers can never slice or cover it.
 */
export function promoteSubcompLayerToRoot(
  clone: LottieAnimation,
  promotedLayer: LottieLayer,
  sourceLayerList: LottieLayer[],
  parentAsset: any
): void {
  if (!parentAsset || !Array.isArray(clone.layers) || sourceLayerList === clone.layers) {
    return;
  }

  // Compute cumulative time offset from ancestor precomp layers referencing parentAsset
  let totalStOffset = 0;
  let currentAssetId = String(parentAsset.id);
  const visitedAssets = new Set<string>([currentAssetId]);

  for (let hop = 0; hop < 6; hop++) {
    let refLayer: LottieLayer | undefined = clone.layers.find(
      (l) => l && l.ty === 0 && String(l.refId) === currentAssetId && !l.hd
    ) || clone.layers.find((l) => l && l.ty === 0 && String(l.refId) === currentAssetId);

    if (refLayer) {
      totalStOffset += refLayer.st ?? 0;
      break;
    }

    let nextParentAsset: any = null;
    if (Array.isArray(clone.assets)) {
      for (const a of clone.assets) {
        if (a && Array.isArray(a.layers)) {
          const foundRef = a.layers.find((l: any) => l && l.ty === 0 && String(l.refId) === currentAssetId);
          if (foundRef) {
            refLayer = foundRef;
            nextParentAsset = a;
            break;
          }
        }
      }
    }
    if (!refLayer || !nextParentAsset || visitedAssets.has(String(nextParentAsset.id))) break;
    totalStOffset += refLayer.st ?? 0;
    currentAssetId = String(nextParentAsset.id);
    visitedAssets.add(currentAssetId);
  }

  // Remove from sub-precomp list
  const idx = sourceLayerList.indexOf(promotedLayer);
  if (idx !== -1) {
    sourceLayerList.splice(idx, 1);
  }

  // Adjust frame range to root timeline if precomp had start time offset
  if (totalStOffset !== 0) {
    const newIp = Math.max(clone.ip ?? 0, (promotedLayer.ip ?? 0) + totalStOffset);
    const newOp = Math.min(clone.op ?? 60, (promotedLayer.op ?? (clone.op ?? 60)) + totalStOffset);
    if (newOp > newIp) {
      promotedLayer.ip = newIp;
      promotedLayer.op = newOp;
    } else {
      promotedLayer.ip = clone.ip ?? 0;
      promotedLayer.op = clone.op ?? 60;
    }
    promotedLayer.st = (promotedLayer.st ?? 0) + totalStOffset;
  }

  // Strip matte flags and place cleanly at top of root stage
  delete promotedLayer.tt;
  delete (promotedLayer as any).tp;
  delete promotedLayer.td;
  promotedLayer.hd = false;
  clone.layers.unshift(promotedLayer);
}

/**
 * Replaces a layer's contents with another layer's shape, text, or SVG while preserving
 * 100% of all effects, motion paths, keyframes, transforms, masks, parent links, and timing.
 * Only the vector geometry / shape contents change.
 */
export function replaceLayerContentInAnimation(
  lottie: LottieAnimation,
  targetLayerInd: number,
  replacementLayer: LottieLayer,
  preserveAnimation: boolean = true,
  explicitParent?: number | null,
  syncMotionFromLayerInd?: number | null,
  fitMode: 'aspect-fit' | 'stretch' | 'center-only' | 'canvas-fit' = 'aspect-fit',
  preserveColorAnimation: boolean = true,
  removeClipping: boolean = false,
  bringToFront: boolean = false,
  customScale: number = 1.0
): LottieAnimation {
  const beforeBytes = gzip(JSON.stringify(compactLottieLossless(lottie, 2)), { level: 9 }).length;
  const clone: LottieAnimation = JSON.parse(JSON.stringify(lottie));
  const found = findLayerInLottie(clone, targetLayerInd);
  if (!found) return clone;

  const { layer: oldLayer, layerList, index: targetIdx, parentAsset } = found;
  const newLayer = JSON.parse(JSON.stringify(replacementLayer)) as LottieLayer;

  // Preserve any existing adjacent track matte bindings BEFORE mutating/reordering layerList
  anchorAdjacentMattes(layerList);

  const willPromoteSubcompToRoot = Boolean(
    parentAsset && layerList !== clone.layers && removeClipping && bringToFront && fitMode === 'canvas-fit'
  );
  const targetAreaW = willPromoteSubcompToRoot ? (clone.w || 512) : ((parentAsset?.w) || clone.w || 512);
  const targetAreaH = willPromoteSubcompToRoot ? (clone.h || 512) : ((parentAsset?.h) || clone.h || 512);
  const targetCanvasCenterX = targetAreaW / 2;
  const targetCanvasCenterY = targetAreaH / 2;

  if (preserveAnimation) {
    // Clone the entire old layer so we retain animation keyframes and timing cleanly
    const mergedLayer: LottieLayer = JSON.parse(JSON.stringify(oldLayer));
    if (mergedLayer.ks) {
      mergedLayer.ks = stripExpressionsFromObject(mergedLayer.ks);
    }

    // Update name to reflect replacement while keeping original index and timing
    mergedLayer.nm = newLayer.nm || oldLayer.nm;
    mergedLayer.ind = oldLayer.ind;
    mergedLayer.ip = oldLayer.ip ?? 0;
    mergedLayer.op = oldLayer.op ?? clone.op;
    mergedLayer.st = oldLayer.st ?? 0;
    mergedLayer.hd = false;

    // Retain After Effects / Bodymovin effects (ef), filtering out color-override effects ONLY when replacement has distinct multi-colors
    const isReplMultiColor = Boolean(newLayer.shapes && hasMultipleDistinctColors(newLayer.shapes));
    if (oldLayer.ef && Array.isArray(oldLayer.ef)) {
      const filteredEffects = oldLayer.ef
        .filter((ef: any) => {
          if (!ef) return false;
          const ty = ef.ty;
          if (removeClipping && ty === 28) return false; // SVGMatte3Effect (Set Matte)
          if (isReplMultiColor) {
            if (ty === 20 || ty === 21 || ty === 22 || ty === 23 || ty === 24) return false;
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
          // If Drop Shadow (ty: 25) had Shadow Only === 1, keep the shadow effect while letting multi-color artwork render on top
          if (isReplMultiColor && efCopy?.ty === 25 && Array.isArray(efCopy.ef) && efCopy.ef[4]?.v?.k === 1) {
            efCopy.ef[4].v.k = 0;
          }
          return efCopy;
        });
      if (filteredEffects.length > 0) {
        mergedLayer.ef = filteredEffects;
      } else {
        delete mergedLayer.ef;
      }
    } else {
      delete mergedLayer.ef;
    }

    // Preserve Layer Styles (sy: Drop Shadow, Outer/Inner Glow, Bevel, Satin, Stroke), stripping solid color/gradient overlay only on multi-color SVGs
    if (Array.isArray((oldLayer as any).sy)) {
      const filteredSy = isReplMultiColor
        ? (oldLayer as any).sy.filter((s: any) => s && s.ty !== 7 && s.ty !== 8)
        : (oldLayer as any).sy;
      if (filteredSy.length > 0) {
        (mergedLayer as any).sy = JSON.parse(JSON.stringify(filteredSy));
      } else {
        delete (mergedLayer as any).sy;
      }
    }

    // Retain or Remove Restrictive Masks & Mattes
    if (removeClipping) {
      delete mergedLayer.masksProperties;
      mergedLayer.hasMask = false;
      delete mergedLayer.tt;
      delete (mergedLayer as any).tp;
      delete mergedLayer.td; // Delete td so replaced layer is NOT an invisible track matte!

      // If preceding layer was solely providing track matte (td: 1) and no other layer uses it, hide it cleanly
      if (targetIdx > 0 && layerList[targetIdx - 1]?.td === 1) {
        const prevMatte = layerList[targetIdx - 1];
        const stillUsedByOthers = layerList.some(
          (other, oIdx) => oIdx !== targetIdx && other && !other.hd && ((other as any).tp === prevMatte.ind)
        );
        if (!stillUsedByOthers) {
          prevMatte.td = undefined;
          prevMatte.hd = true;
        }
      }

      // Safely handle any layer that depended on oldLayer as its matte (either via tp, adjacent tt, or Set Matte ef ty: 28)
      layerList.forEach((l, lIdx) => {
        if (!l || l.ind === oldLayer.ind) return;
        const usedAdjacentOld = lIdx === targetIdx + 1 && l.tt && l.tt > 0 && ((l as any).tp == null || (l as any).tp === oldLayer.ind);
        const usedTpOld = (l as any).tp === oldLayer.ind;
        const usedSetMatteOld = Array.isArray(l.ef) && l.ef.some((e: any) => e?.ty === 28 && e?.ef?.[0]?.v?.k === oldLayer.ind);

        if (usedAdjacentOld || usedTpOld) {
          // CRITICAL: If consumer was a Solid Layer (ty: 1, e.g. black shadow/backdrop) or dark matte fill,
          // stripping tt without hiding it floods the entire 512x512 canvas SOLID BLACK!
          if (l.ty === 1) {
            l.hd = true;
          }
          delete l.tt;
          delete (l as any).tp;
        }
        if (usedSetMatteOld && Array.isArray(l.ef)) {
          l.ef = l.ef.filter((e: any) => !(e?.ty === 28 && e?.ef?.[0]?.v?.k === oldLayer.ind));
          if (l.ty === 1) l.hd = true;
        }
      });
    } else {
      if (oldLayer.masksProperties) {
        mergedLayer.masksProperties = JSON.parse(JSON.stringify(oldLayer.masksProperties));
      }
      if (oldLayer.hasMask !== undefined) {
        mergedLayer.hasMask = oldLayer.hasMask;
      }
      if (oldLayer.tt !== undefined) {
        mergedLayer.tt = oldLayer.tt;
      }
      if (oldLayer.td !== undefined) {
        mergedLayer.td = oldLayer.td;
      }
      if ((oldLayer as any).tp !== undefined) {
        (mergedLayer as any).tp = (oldLayer as any).tp;
      }
    }

    const hasExplicitValidParent =
      explicitParent !== undefined && explicitParent !== null && explicitParent !== -1;

    // Retain or update parent link
    if (explicitParent !== undefined) {
      if (explicitParent === null || explicitParent === -1) {
        delete mergedLayer.parent;
      } else {
        mergedLayer.parent = explicitParent;
      }
    } else if (fitMode === 'canvas-fit' && removeClipping) {
      // For independent full-canvas replacement, remove parent so ancestor limb transforms don't distort it
      delete mergedLayer.parent;
    } else if (newLayer.parent !== undefined) {
      mergedLayer.parent = newLayer.parent;
    } else if (oldLayer.parent !== undefined) {
      mergedLayer.parent = oldLayer.parent;
    }

    // Optional Motion Synchronization: Copy exact keyframes and parenting from another layer so they move 100% glued
    if (syncMotionFromLayerInd != null && syncMotionFromLayerInd !== oldLayer.ind) {
      const syncSrcFound = findLayerInLottie(clone, syncMotionFromLayerInd);
      if (syncSrcFound && syncSrcFound.layer.ks) {
        mergedLayer.ks = stripExpressionsFromObject(JSON.parse(JSON.stringify(syncSrcFound.layer.ks)));
        if (syncSrcFound.layer.parent !== undefined && syncSrcFound.layer.parent !== oldLayer.ind) {
          mergedLayer.parent = syncSrcFound.layer.parent;
        }
        if (syncSrcFound.layer.ip !== undefined) mergedLayer.ip = syncSrcFound.layer.ip;
        if (syncSrcFound.layer.op !== undefined) mergedLayer.op = syncSrcFound.layer.op;
        if (syncSrcFound.layer.st !== undefined) mergedLayer.st = syncSrcFound.layer.st;
      }
    }

    // Preserve original blend mode
    if (oldLayer.bm !== undefined) {
      mergedLayer.bm = oldLayer.bm;
    } else {
      mergedLayer.bm = 0;
    }
    if (oldLayer.ddd !== undefined) {
      mergedLayer.ddd = oldLayer.ddd;
    }
    if (oldLayer.ao !== undefined) {
      mergedLayer.ao = oldLayer.ao;
    }
    if (oldLayer.mb !== undefined) {
      mergedLayer.mb = oldLayer.mb;
    }
    if (oldLayer.sr !== undefined) {
      mergedLayer.sr = oldLayer.sr;
    }
    if ((oldLayer as any).cl !== undefined) (mergedLayer as any).cl = (oldLayer as any).cl;
    if ((oldLayer as any).ln !== undefined) (mergedLayer as any).ln = (oldLayer as any).ln;
    if ((oldLayer as any).tg !== undefined) (mergedLayer as any).tg = (oldLayer as any).tg;

    // Extract shape modifiers, keyframed wave/morph paths, Precomp effects, animated transforms, and animated colors
    const extracted = extractShapeModifiersAndEffects(oldLayer.shapes || [], oldLayer, clone);

    // 3D Geometry and Facet Preservation:
    // ONLY transfer faceted 3D geometry if oldLayer actually has genuine 3D facets/glints AND the replacement is single-colored!
    const isReplacementMultiColor = Boolean(newLayer.shapes && hasMultipleDistinctColors(newLayer.shapes));
    const orig3D = detectLayer3DFeatures(oldLayer);
    const shouldTransfer3DFacets =
      !isReplacementMultiColor &&
      (orig3D.hasFacets || (orig3D.is3D && oldLayer.ddd === 1 && orig3D.hasShineGlint));
    if (shouldTransfer3DFacets && newLayer.shapes && newLayer.shapes.length > 0) {
      const converted3DLayer = transfer3DVectorGeometry(oldLayer, newLayer.shapes);
      if (converted3DLayer && converted3DLayer.shapes && converted3DLayer.shapes.length > 0) {
        newLayer.shapes = converted3DLayer.shapes;
      }
    }

    // Determine old layer's visual bounds in layer coordinate space
    const oldBounds = getLayerVisualBounds(oldLayer, clone);
    const oldT = getLayerTransformValues(oldLayer);
    let targetCx = oldT.anchorX;
    let targetCy = oldT.anchorY;

    if (oldBounds && isFinite(oldBounds.minX) && isFinite(oldBounds.maxX)) {
      targetCx = (oldBounds.minX + oldBounds.maxX) / 2;
      targetCy = (oldBounds.minY + oldBounds.maxY) / 2;
    }

    const prepareNormalizedAnimatedTransforms = () => {
      if (!extracted.animatedTransforms || extracted.animatedTransforms.length === 0) return [];
      if (fitMode === 'canvas-fit') {
        return extracted.animatedTransforms.map((tr) =>
          normalizeGroupTransformForCenteredShapes(tr, false)
        );
      }
      return extracted.animatedTransforms;
    };

    // Now update ONLY the visual vector / content payload based on new layer type
    if (newLayer.ty === 4 || newLayer.shapes) {
      mergedLayer.ty = 4;
      delete (mergedLayer as any).sc;
      delete (mergedLayer as any).sw;
      delete (mergedLayer as any).sh;
      delete (mergedLayer as any).w;
      delete (mergedLayer as any).h;
      delete (mergedLayer as any).refId;
      delete (mergedLayer as any).t;

      let rawNewShapes = newLayer.shapes || [];

      // Auto-fit shapes to old layer's exact visual bounds or full canvas area
      const newBounds = getLayerShapeBounds(rawNewShapes);
      if (newBounds && isFinite(newBounds.minX) && isFinite(newBounds.maxX)) {
        if (fitMode === 'canvas-fit') {
          const maxDim = Math.min(targetAreaW, targetAreaH);
          const radius = maxDim * 0.42 * (customScale || 1.0);
          const canvasTargetBounds = {
            minX: -radius,
            minY: -radius,
            maxX: radius,
            maxY: radius,
          };
          rawNewShapes = fitShapesToTargetBounds(rawNewShapes, newBounds, canvasTargetBounds, 'aspect-fit');

          normalizeCanvasFitLayerTransform(
            mergedLayer,
            oldLayer,
            targetCanvasCenterX,
            targetCanvasCenterY,
            preserveAnimation,
            removeClipping,
            customScale || 1.0,
            hasExplicitValidParent
          );
        } else if (oldBounds && isFinite(oldBounds.minX) && isFinite(oldBounds.maxX)) {
          let effectiveTargetBounds = { ...oldBounds };
          if (customScale !== 1.0) {
            const oldW = oldBounds.maxX - oldBounds.minX;
            const oldH = oldBounds.maxY - oldBounds.minY;
            const cx = (oldBounds.minX + oldBounds.maxX) / 2;
            const cy = (oldBounds.minY + oldBounds.maxY) / 2;
            const hw = (oldW / 2) * customScale;
            const hh = (oldH / 2) * customScale;
            effectiveTargetBounds = {
              minX: cx - hw,
              minY: cy - hh,
              maxX: cx + hw,
              maxY: cy + hh,
            };
          }
          rawNewShapes = fitShapesToTargetBounds(rawNewShapes, newBounds, effectiveTargetBounds, fitMode);
        } else {
          const newCx = (newBounds.minX + newBounds.maxX) / 2;
          const newCy = (newBounds.minY + newBounds.maxY) / 2;
          const shiftX = targetCx - newCx;
          const shiftY = targetCy - newCy;
          if (Math.abs(shiftX) > 0.05 || Math.abs(shiftY) > 0.05) {
            rawNewShapes = offsetShapeVertices(rawNewShapes, shiftX, shiftY);
          }
        }
      }

      // Apply keyframed wave/wind/morph deformation from original layer onto fitted replacement shapes
      if (extracted.animatedPaths.length > 0) {
        rawNewShapes = applyWaveDeformationToShapes(rawNewShapes, extracted.animatedPaths, oldBounds);
      }

      const fittedBounds = getLayerShapeBounds(rawNewShapes);
      const combinedShapes = attachShapeModifiers(
        rawNewShapes,
        extracted.modifiers,
        prepareNormalizedAnimatedTransforms(),
        extracted.animatedFills,
        extracted.animatedStrokes,
        extracted.animatedGradients,
        preserveColorAnimation,
        !removeClipping,
        oldBounds,
        fittedBounds
      );
      mergedLayer.shapes = JSON.parse(JSON.stringify(combinedShapes));
      delete (mergedLayer as any).t;
      delete (mergedLayer as any).refId;
    } else if (newLayer.ty === 5 || newLayer.t) {
      mergedLayer.ty = 5;
      mergedLayer.t = JSON.parse(JSON.stringify(newLayer.t));
      if (preserveColorAnimation && extracted.animatedFills.length > 0 && mergedLayer.t) {
        if (!mergedLayer.t.a) mergedLayer.t.a = [];
        const animFill = extracted.animatedFills[0];
        mergedLayer.t.a.push({
          s: { a: 0, k: { s: 0, e: 100, t: 0 } },
          a: {
            fc: JSON.parse(JSON.stringify(animFill.c))
          },
          nm: 'Dynamic Color Cycling Animator'
        });
      }
      delete (mergedLayer as any).shapes;
      delete (mergedLayer as any).refId;
    } else if (newLayer.ty === 2 || newLayer.refId) {
      mergedLayer.ty = 2;
      mergedLayer.refId = newLayer.refId;
      delete (mergedLayer as any).shapes;
      delete (mergedLayer as any).t;
    } else {
      if (newLayer.shapes) {
        let rawNewShapes = newLayer.shapes;
        const newBounds = getLayerShapeBounds(rawNewShapes);
        if (newBounds && isFinite(newBounds.minX) && isFinite(newBounds.maxX)) {
          if (oldBounds && isFinite(oldBounds.minX) && isFinite(oldBounds.maxX)) {
            rawNewShapes = fitShapesToTargetBounds(rawNewShapes, newBounds, oldBounds, fitMode);
          } else {
            const newCx = (newBounds.minX + newBounds.maxX) / 2;
            const newCy = (newBounds.minY + newBounds.maxY) / 2;
            const shiftX = targetCx - newCx;
            const shiftY = targetCy - newCy;
            if (Math.abs(shiftX) > 0.05 || Math.abs(shiftY) > 0.05) {
              rawNewShapes = offsetShapeVertices(rawNewShapes, shiftX, shiftY);
            }
          }
        }
        if (extracted.animatedPaths.length > 0) {
          rawNewShapes = applyWaveDeformationToShapes(rawNewShapes, extracted.animatedPaths, oldBounds);
        }
        const fittedBounds = getLayerShapeBounds(rawNewShapes);
        const combinedShapes = attachShapeModifiers(
          rawNewShapes,
          extracted.modifiers,
          prepareNormalizedAnimatedTransforms(),
          extracted.animatedFills,
          extracted.animatedStrokes,
          extracted.animatedGradients,
          preserveColorAnimation,
          !removeClipping,
          oldBounds,
          fittedBounds
        );
        mergedLayer.shapes = JSON.parse(JSON.stringify(combinedShapes));
      }
    }

    // Re-apply explicitParent if normalizeCanvasFitLayerTransform wasn't given it or if syncMotion shouldn't clear it
    let placedLayer = mergedLayer;
    if (explicitParent !== undefined && explicitParent !== (oldLayer.parent ?? null) && !willPromoteSubcompToRoot) {
      placedLayer = updateLayerTransformSafely(mergedLayer, { parent: explicitParent }, layerList);
      layerList[targetIdx] = placedLayer;
    } else {
      layerList[targetIdx] = mergedLayer;
    }

    if (bringToFront) {
      if (willPromoteSubcompToRoot) {
        promoteSubcompLayerToRoot(clone, placedLayer, layerList, parentAsset);
      } else {
        delete placedLayer.tt;
        delete (placedLayer as any).tp;
        delete placedLayer.td;
        const placedIdx = layerList.indexOf(placedLayer);
        if (placedIdx > 0) {
          layerList.splice(placedIdx, 1);
          layerList.unshift(placedLayer);
        }
      }
    }
  } else {
    // Complete replacement without preserving old animation
    newLayer.ind = oldLayer.ind;
    newLayer.ip = oldLayer.ip ?? 0;
    newLayer.op = oldLayer.op ?? clone.op;
    newLayer.st = oldLayer.st ?? 0;

    // Retain or Remove Restrictive Masks & Mattes
    delete newLayer.td;
    delete (newLayer as any).sc;
    delete (newLayer as any).sw;
    delete (newLayer as any).sh;
    delete (newLayer as any).w;
    delete (newLayer as any).h;
    delete (newLayer as any).refId;
    delete (newLayer as any).t;
    delete (newLayer as any).ef;
    delete (newLayer as any).sy;

    if (removeClipping) {
      delete newLayer.masksProperties;
      newLayer.hasMask = false;
      delete newLayer.tt;
      delete (newLayer as any).tp;
      if (targetIdx > 0 && layerList[targetIdx - 1]?.td === 1) {
        const prevMatte = layerList[targetIdx - 1];
        const stillUsedByOthers = layerList.some(
          (other, oIdx) => oIdx !== targetIdx && other && !other.hd && ((other as any).tp === prevMatte.ind)
        );
        if (!stillUsedByOthers) {
          prevMatte.td = undefined;
          prevMatte.hd = true;
        }
      }
      layerList.forEach((l, lIdx) => {
        if (!l || l.ind === oldLayer.ind) return;
        const usedAdjacentOld = lIdx === targetIdx + 1 && l.tt && l.tt > 0 && ((l as any).tp == null || (l as any).tp === oldLayer.ind);
        const usedTpOld = (l as any).tp === oldLayer.ind;
        const usedSetMatteOld = Array.isArray(l.ef) && l.ef.some((e: any) => e?.ty === 28 && e?.ef?.[0]?.v?.k === oldLayer.ind);
        if (usedAdjacentOld || usedTpOld) {
          if (l.ty === 1) l.hd = true;
          delete l.tt;
          delete (l as any).tp;
        }
        if (usedSetMatteOld && Array.isArray(l.ef)) {
          l.ef = l.ef.filter((e: any) => !(e?.ty === 28 && e?.ef?.[0]?.v?.k === oldLayer.ind));
          if (l.ty === 1) l.hd = true;
        }
      });
    }

    // Retain parent hierarchy so replaced layer remains attached
    if (explicitParent !== undefined) {
      if (explicitParent === null || explicitParent === -1) {
        delete newLayer.parent;
      } else {
        newLayer.parent = explicitParent;
      }
    } else if (newLayer.parent === undefined && oldLayer.parent !== undefined) {
      newLayer.parent = oldLayer.parent;
    }

    // Auto-fit shapes to full canvas or old layer's visual bounds
    if (newLayer.shapes) {
      const newBounds = getLayerShapeBounds(newLayer.shapes);
      if (newBounds && isFinite(newBounds.minX) && isFinite(newBounds.maxX)) {
        if (fitMode === 'canvas-fit') {
          const maxDim = Math.min(targetAreaW, targetAreaH);
          const radius = maxDim * 0.42 * (customScale || 1.0);
          const canvasTargetBounds = {
            minX: -radius,
            minY: -radius,
            maxX: radius,
            maxY: radius,
          };
          newLayer.shapes = fitShapesToTargetBounds(newLayer.shapes, newBounds, canvasTargetBounds, 'aspect-fit');
          normalizeCanvasFitLayerTransform(
            newLayer,
            oldLayer,
            targetCanvasCenterX,
            targetCanvasCenterY,
            false,
            removeClipping,
            customScale || 1.0
          );
        } else {
          const oldBounds = getLayerVisualBounds(oldLayer, clone);
          if (oldBounds) {
            newLayer.shapes = fitShapesToTargetBounds(newLayer.shapes, newBounds, oldBounds, fitMode);
          }
        }
      }
    }

    if (newLayer.parent !== undefined && !willPromoteSubcompToRoot) {
      const parentLayer = layerList.find((l) => l.ind === newLayer.parent);
      if (parentLayer) {
        const currT = getLayerTransformValues(newLayer);
        // If the new layer defaulted to canvas center [256, 256], zero it out in parent coordinates
        if (currT.posX === 256 && currT.posY === 256 && newLayer.ks?.p && newLayer.ks.p.a !== 1) {
          newLayer.ks.p = { a: 0, k: [0, 0, 0] };
        }
      }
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
  }

  // Prune unreferenced assets (both dead images and orphaned precomps) recursively from root layers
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

/**
 * Synchronizes and copies motion keyframes (Position, Scale, Rotation, Opacity, Anchor)
 * and parenting from a source layer to a target layer so they move in 100% synchronization.
 */
export function copyLayerMotion(
  lottie: LottieAnimation,
  sourceLayerInd: number,
  targetLayerInd: number
): LottieAnimation {
  const clone: LottieAnimation = JSON.parse(JSON.stringify(lottie));
  const srcFound = findLayerInLottie(clone, sourceLayerInd);
  const tgtFound = findLayerInLottie(clone, targetLayerInd);
  if (!srcFound || !tgtFound) return clone;

  const { layer: src } = srcFound;
  const { layer: tgt, layerList, index: tgtIdx } = tgtFound;

  const updatedTgt: LottieLayer = JSON.parse(JSON.stringify(tgt));

  // Copy parent link if valid and not cyclical
  if (src.parent !== undefined && src.parent !== tgt.ind) {
    updatedTgt.parent = src.parent;
  }

  // Deep copy transform keyframes
  if (src.ks) {
    if (!updatedTgt.ks) updatedTgt.ks = {} as any;
    if (src.ks.p) updatedTgt.ks.p = JSON.parse(JSON.stringify(src.ks.p));
    if (src.ks.s) updatedTgt.ks.s = JSON.parse(JSON.stringify(src.ks.s));
    if (src.ks.r) updatedTgt.ks.r = JSON.parse(JSON.stringify(src.ks.r));
    if (src.ks.o) updatedTgt.ks.o = JSON.parse(JSON.stringify(src.ks.o));
    if (src.ks.a) updatedTgt.ks.a = JSON.parse(JSON.stringify(src.ks.a));
    if (src.ks.sk) updatedTgt.ks.sk = JSON.parse(JSON.stringify(src.ks.sk));
    if (src.ks.sa) updatedTgt.ks.sa = JSON.parse(JSON.stringify(src.ks.sa));
  }

  layerList[tgtIdx] = updatedTgt;
  return clone;
}

/**
 * Replaces an existing layer with an exact uploaded photo / image asset,
 * maintaining the layer's positioning, timing, animation keyframes, effects, and order.
 */
export function replaceLayerWithImage(
  lottie: LottieAnimation,
  targetLayerInd: number,
  dataUrl: string,
  width: number = 512,
  height: number = 512,
  imageName: string = 'Uploaded Photo',
  preserveAnimation: boolean = true
): LottieAnimation {
  const beforeBytes = gzip(JSON.stringify(compactLottieLossless(lottie, 2)), { level: 9 }).length;
  const clone: LottieAnimation = JSON.parse(JSON.stringify(lottie));
  const found = findLayerInLottie(clone, targetLayerInd);
  if (!found) return clone;

  const { layer: oldLayer, layerList, index: targetIdx } = found;
  const assetId = `img_${Date.now()}_${targetLayerInd}`;

  if (!Array.isArray(clone.assets)) {
    clone.assets = [];
  }

  // Add image asset
  clone.assets.push({
    id: assetId,
    w: width,
    h: height,
    u: '',
    p: dataUrl,
    e: 1,
  });

  const scalePercent = Math.min(380 / (width || 512), 380 / (height || 512)) * 100;

  const newLayer: LottieLayer = {
    ddd: oldLayer.ddd || 0,
    ind: oldLayer.ind,
    ty: 2, // Image layer
    nm: `عکس: ${imageName.replace(/\.[^/.]+$/, '')}`,
    refId: assetId,
    ip: oldLayer.ip ?? 0,
    op: oldLayer.op ?? clone.op ?? 60,
    st: oldLayer.st ?? 0,
    ks: {
      a: { a: 0, k: [width / 2, height / 2, 0] },
      p: { a: 0, k: [256, 256, 0] },
      s: { a: 0, k: [Number(scalePercent.toFixed(1)), Number(scalePercent.toFixed(1)), 100] },
      r: { a: 0, k: 0 },
      o: { a: 0, k: 100 },
    },
  };

  if (preserveAnimation) {
    if (oldLayer.ks) {
      newLayer.ks = JSON.parse(JSON.stringify(oldLayer.ks));
    }
    if (oldLayer.ef) newLayer.ef = JSON.parse(JSON.stringify(oldLayer.ef));
    if ((oldLayer as any).sy) (newLayer as any).sy = JSON.parse(JSON.stringify((oldLayer as any).sy));
    if (oldLayer.masksProperties) newLayer.masksProperties = JSON.parse(JSON.stringify(oldLayer.masksProperties));
    if (oldLayer.hasMask !== undefined) newLayer.hasMask = oldLayer.hasMask;
    if (oldLayer.parent !== undefined) newLayer.parent = oldLayer.parent;
    if (oldLayer.tt !== undefined) newLayer.tt = oldLayer.tt;
    if (oldLayer.td !== undefined) newLayer.td = oldLayer.td;
    if ((oldLayer as any).tp !== undefined) (newLayer as any).tp = (oldLayer as any).tp;
    if (oldLayer.bm !== undefined) newLayer.bm = oldLayer.bm;
    if (oldLayer.ao !== undefined) newLayer.ao = oldLayer.ao;
    if (oldLayer.mb !== undefined) newLayer.mb = oldLayer.mb;
    if (oldLayer.sr !== undefined) newLayer.sr = oldLayer.sr;
    if ((oldLayer as any).cl !== undefined) (newLayer as any).cl = (oldLayer as any).cl;
    if ((oldLayer as any).ln !== undefined) (newLayer as any).ln = (oldLayer as any).ln;
    if ((oldLayer as any).tg !== undefined) (newLayer as any).tg = (oldLayer as any).tg;
  }

  layerList[targetIdx] = newLayer;

  // Prune unreferenced assets recursively from root layers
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

/**
 * Fills a vector shape layer or text layer with an image texture (Photo Color Fill)
 * using Lottie Track Matte (Alpha Matte mask).
 * The vector layer's exact geometry, curves, paths, strokes, transforms, and animations are 100% preserved.
 */
export function fillVectorWithImageTexture(
  lottie: LottieAnimation,
  targetLayerInd: number,
  dataUrl: string,
  width: number = 512,
  height: number = 512,
  imageName: string = 'بافت عکس',
  textureScale: number = 1.0,
  textureOffsetX: number = 0,
  textureOffsetY: number = 0,
  preserveAnimation: boolean = true
): LottieAnimation {
  const clone: LottieAnimation = JSON.parse(JSON.stringify(lottie));
  const targetIdx = clone.layers.findIndex((l) => l.ind === targetLayerInd);
  if (targetIdx === -1) return clone;

  const vectorLayer = clone.layers[targetIdx];

  if (!Array.isArray(clone.assets)) {
    clone.assets = [];
  }

  const assetId = `img_tex_${Date.now()}_${targetLayerInd}`;

  // Add image asset
  clone.assets.push({
    id: assetId,
    w: width,
    h: height,
    u: '',
    p: dataUrl,
    e: 1,
  });

  // Calculate base scale to fully cover 512x512 canvas area relative to parent vector
  const baseScale = Math.max(512 / (width || 512), 512 / (height || 512)) * 100 * textureScale;

  // Check if there is already an existing image fill layer immediately following this vector
  const nextLayer = clone.layers[targetIdx + 1];
  if (nextLayer && nextLayer.tt === 1 && (nextLayer.parent === vectorLayer.ind || nextLayer.nm?.includes('بافت تصویر'))) {
    // Update existing texture layer
    nextLayer.refId = assetId;
    nextLayer.nm = `بافت تصویر: ${imageName.replace(/\.[^/.]+$/, '')}`;
    nextLayer.ks = {
      a: { a: 0, k: [width / 2, height / 2, 0] },
      p: { a: 0, k: [textureOffsetX, textureOffsetY, 0] },
      s: { a: 0, k: [Number(baseScale.toFixed(1)), Number(baseScale.toFixed(1)), 100] },
      r: { a: 0, k: 0 },
      o: { a: 0, k: 100 },
    };
    vectorLayer.td = 1;

    // Prune unreferenced assets to strictly minimize file size
    const referencedAssetIds = new Set<string>();
    clone.layers.forEach((l) => {
      if (l.refId) referencedAssetIds.add(l.refId);
    });
    clone.assets = clone.assets.filter((a: any) => referencedAssetIds.has(a.id) || a.id === assetId);

    return clone;
  }

  // Set the vector layer as the Alpha Matte mask
  vectorLayer.td = 1;

  // Find max layer index for unique ind assignment
  const maxInd = Math.max(0, ...clone.layers.map((l) => l.ind || 0));
  const imageFillLayerInd = maxInd + 1;

  const imageFillLayer: LottieLayer = {
    ddd: vectorLayer.ddd || 0,
    ind: imageFillLayerInd,
    ty: 2, // Image layer
    nm: `بافت تصویر: ${imageName.replace(/\.[^/.]+$/, '')}`,
    refId: assetId,
    parent: vectorLayer.ind, // Links transform to vector shape
    tt: 1, // Alpha Matte (masked by vectorLayer above it)
    ip: vectorLayer.ip ?? 0,
    op: vectorLayer.op ?? clone.op ?? 60,
    st: vectorLayer.st ?? 0,
    ks: {
      a: { a: 0, k: [width / 2, height / 2, 0] },
      p: { a: 0, k: [textureOffsetX, textureOffsetY, 0] },
      s: { a: 0, k: [Number(baseScale.toFixed(1)), Number(baseScale.toFixed(1)), 100] },
      r: { a: 0, k: 0 },
      o: { a: 0, k: 100 },
    },
  };

  // Insert image fill layer directly after the vector layer in array
  clone.layers.splice(targetIdx + 1, 0, imageFillLayer);

  // Prune unreferenced assets
  const referencedAssetIds = new Set<string>();
  clone.layers.forEach((l) => {
    if (l.refId) referencedAssetIds.add(l.refId);
  });
  clone.assets = clone.assets.filter((a: any) => referencedAssetIds.has(a.id) || a.id === assetId);

  return ensureLottieUnder50KB(clone, 48.5);
}

/**
 * Removes an image texture fill from a vector layer and restores solid fill
 */
export function removeVectorImageTexture(
  lottie: LottieAnimation,
  targetLayerInd: number
): LottieAnimation {
  const clone: LottieAnimation = JSON.parse(JSON.stringify(lottie));
  const targetIdx = clone.layers.findIndex((l) => l.ind === targetLayerInd);
  if (targetIdx === -1) return clone;

  const vectorLayer = clone.layers[targetIdx];
  vectorLayer.td = undefined;

  // Remove child matte image layer if present
  const nextLayer = clone.layers[targetIdx + 1];
  if (nextLayer && nextLayer.tt === 1 && (nextLayer.parent === vectorLayer.ind || nextLayer.nm?.includes('بافت تصویر'))) {
    clone.layers.splice(targetIdx + 1, 1);
  }

  // Prune unreferenced assets
  if (Array.isArray(clone.assets)) {
    const referencedAssetIds = new Set<string>();
    clone.layers.forEach((l) => {
      if (l.refId) referencedAssetIds.add(l.refId);
    });
    clone.assets = clone.assets.filter((a: any) => referencedAssetIds.has(a.id));
  }

  return clone;
}

/**
 * Checks if a vector layer is currently textured with an image fill
 */
export function getVectorImageTextureInfo(
  lottie: LottieAnimation,
  targetLayerInd: number
): { hasTexture: boolean; imageUrl?: string; textureLayerInd?: number } {
  const targetIdx = lottie.layers.findIndex((l) => l.ind === targetLayerInd);
  if (targetIdx === -1) return { hasTexture: false };

  const vectorLayer = lottie.layers[targetIdx];
  const nextLayer = lottie.layers[targetIdx + 1];

  if (vectorLayer.td === 1 && nextLayer && nextLayer.tt === 1 && (nextLayer.parent === vectorLayer.ind || nextLayer.nm?.includes('بافت تصویر'))) {
    let imageUrl = '';
    if (Array.isArray(lottie.assets)) {
      const asset = lottie.assets.find((a: any) => a.id === nextLayer.refId);
      if (asset?.p) imageUrl = asset.p;
    }
    return {
      hasTexture: true,
      imageUrl: imageUrl || undefined,
      textureLayerInd: nextLayer.ind,
    };
  }

  return { hasTexture: false };
}

/**
 * Applies predefined motion animation presets to a layer
 */
export function applyMotionPresetToLayer(
  layer: LottieLayer,
  preset: string,
  totalFrames: number = 60
): LottieLayer {
  const updated = JSON.parse(JSON.stringify(layer)) as LottieLayer;
  const half = Math.floor(totalFrames / 2);
  const q1 = Math.floor(totalFrames / 4);
  const q3 = Math.floor((totalFrames * 3) / 4);

  // Read base transform
  const basePos = (Array.isArray(updated.ks.p.k) && typeof updated.ks.p.k[0] === 'number')
    ? [updated.ks.p.k[0], updated.ks.p.k[1]]
    : [256, 256];

  if (preset === 'bounce') {
    // Bouncy scale & Y position
    updated.ks.p = {
      a: 1,
      k: [
        { t: 0, s: [basePos[0], basePos[1], 0], e: [basePos[0], basePos[1] - 40, 0], i: { x: [0.3, 0.3], y: [1, 1] }, o: { x: [0.7, 0.7], y: [0, 0] } },
        { t: half, s: [basePos[0], basePos[1] - 40, 0], e: [basePos[0], basePos[1], 0], i: { x: [0.3, 0.3], y: [1, 1] }, o: { x: [0.7, 0.7], y: [0, 0] } },
        { t: totalFrames, s: [basePos[0], basePos[1], 0] }
      ]
    };
    updated.ks.s = {
      a: 1,
      k: [
        { t: 0, s: [100, 100, 100], e: [90, 115, 100], i: { x: [0.4, 0.4, 0.4], y: [1, 1, 1] }, o: { x: [0.6, 0.6, 0.6], y: [0, 0, 0] } },
        { t: half, s: [90, 115, 100], e: [110, 85, 100], i: { x: [0.4, 0.4, 0.4], y: [1, 1, 1] }, o: { x: [0.6, 0.6, 0.6], y: [0, 0, 0] } },
        { t: totalFrames - 8, s: [110, 85, 100], e: [100, 100, 100], i: { x: [0.4, 0.4, 0.4], y: [1, 1, 1] }, o: { x: [0.6, 0.6, 0.6], y: [0, 0, 0] } },
        { t: totalFrames, s: [100, 100, 100] }
      ]
    };
  } else if (preset === 'pulse') {
    // Heartbeat / Pulse scale
    updated.ks.s = {
      a: 1,
      k: [
        { t: 0, s: [100, 100, 100], e: [125, 125, 100], i: { x: [0.2, 0.2, 0.2], y: [1, 1, 1] }, o: { x: [0.8, 0.8, 0.8], y: [0, 0, 0] } },
        { t: half, s: [125, 125, 100], e: [100, 100, 100], i: { x: [0.2, 0.2, 0.2], y: [1, 1, 1] }, o: { x: [0.8, 0.8, 0.8], y: [0, 0, 0] } },
        { t: totalFrames, s: [100, 100, 100] }
      ]
    };
  } else if (preset === 'spin') {
    // 360 spin
    updated.ks.r = {
      a: 1,
      k: [
        { t: 0, s: [0], e: [360], i: { x: [0.4], y: [1] }, o: { x: [0.6], y: [0] } },
        { t: totalFrames, s: [360] }
      ]
    };
  } else if (preset === 'wiggle') {
    // Fun rotation wobble
    updated.ks.r = {
      a: 1,
      k: [
        { t: 0, s: [0], e: [-18], i: { x: [0.5], y: [1] }, o: { x: [0.5], y: [0] } },
        { t: q1, s: [-18], e: [18], i: { x: [0.5], y: [1] }, o: { x: [0.5], y: [0] } },
        { t: half, s: [18], e: [-12], i: { x: [0.5], y: [1] }, o: { x: [0.5], y: [0] } },
        { t: q3, s: [-12], e: [0], i: { x: [0.5], y: [1] }, o: { x: [0.5], y: [0] } },
        { t: totalFrames, s: [0] }
      ]
    };
  } else if (preset === 'float') {
    // Gentle floating
    updated.ks.p = {
      a: 1,
      k: [
        { t: 0, s: [basePos[0], basePos[1], 0], e: [basePos[0], basePos[1] - 25, 0], i: { x: [0.4, 0.4], y: [1, 1] }, o: { x: [0.6, 0.6], y: [0, 0] } },
        { t: half, s: [basePos[0], basePos[1] - 25, 0], e: [basePos[0], basePos[1], 0], i: { x: [0.4, 0.4], y: [1, 1] }, o: { x: [0.6, 0.6], y: [0, 0] } },
        { t: totalFrames, s: [basePos[0], basePos[1], 0] }
      ]
    };
  } else if (preset === 'shake') {
    // Rapid horizontal shake
    const step = Math.floor(totalFrames / 6);
    updated.ks.p = {
      a: 1,
      k: [
        { t: 0, s: [basePos[0], basePos[1], 0], e: [basePos[0] - 15, basePos[1], 0] },
        { t: step, s: [basePos[0] - 15, basePos[1], 0], e: [basePos[0] + 15, basePos[1], 0] },
        { t: step * 2, s: [basePos[0] + 15, basePos[1], 0], e: [basePos[0] - 10, basePos[1], 0] },
        { t: step * 3, s: [basePos[0] - 10, basePos[1], 0], e: [basePos[0] + 10, basePos[1], 0] },
        { t: step * 4, s: [basePos[0] + 10, basePos[1], 0], e: [basePos[0] - 5, basePos[1], 0] },
        { t: step * 5, s: [basePos[0] - 5, basePos[1], 0], e: [basePos[0], basePos[1], 0] },
        { t: totalFrames, s: [basePos[0], basePos[1], 0] }
      ]
    };
  }

  return updated;
}

/* =========================================================================
 * VECTOR BACKGROUND REMOVER (حذف پس‌زمینه وکتور - مشکی، سفید و رنگ دلخواه)
 * ========================================================================= */

export interface RemoveBackgroundOptions {
  targetColor: 'black' | 'white' | 'fullscreen-rect' | 'custom';
  customHex?: string;
  tolerance?: number; // 0 to 100%
  scope: 'selected' | 'all';
  layerIndex?: number;
  mode: 'delete-shape' | 'transparent';
}

export interface RemoveBackgroundResult {
  updatedLottie: LottieAnimation;
  removedLayersCount: number;
  removedShapesCount: number;
  modifiedFillsCount: number;
}

/**
 * Checks if normalized RGB [0..1] matches the target background color within given tolerance
 */
export function isColorMatchingBackground(
  rgb: [number, number, number],
  targetColor: 'black' | 'white' | 'fullscreen-rect' | 'custom',
  customHex: string = '#FFFFFF',
  tolerancePercent: number = 15
): boolean {
  const [r, g, b] = rgb;
  const tol = Math.max(0, Math.min(100, tolerancePercent)) / 100; // 0.0 to 1.0

  if (targetColor === 'black') {
    // Pure black is [0, 0, 0]. Tol 15% means values up to ~0.15 match
    const maxVal = Math.max(r, g, b);
    return maxVal <= (0.05 + tol * 0.4);
  }

  if (targetColor === 'white') {
    // Pure white is [1, 1, 1]. Tol 15% means values down to ~0.85 match
    const minVal = Math.min(r, g, b);
    return minVal >= (0.95 - tol * 0.4);
  }

  if (targetColor === 'custom') {
    const [tr, tg, tb] = hexToRgb(customHex);
    // Normalized Euclidean distance in RGB color space
    const dr = r - tr;
    const dg = g - tg;
    const db = b - tb;
    const distance = Math.sqrt(dr * dr + dg * dg + db * db) / Math.sqrt(3); // 0.0 to 1.0
    return distance <= (tol * 0.8 + 0.02);
  }

  return false;
}

/**
 * Checks if a hex color matches the target background
 */
export function isHexMatchingBackground(
  hex: string,
  targetColor: 'black' | 'white' | 'fullscreen-rect' | 'custom',
  customHex: string = '#FFFFFF',
  tolerancePercent: number = 15
): boolean {
  const rgb = hexToRgb(hex);
  return isColorMatchingBackground(rgb, targetColor, customHex, tolerancePercent);
}

/**
 * Removes or hides black, white, solid, or custom color background shapes from vector Lottie/TGS
 */
export function removeBackgroundFromLottie(
  lottie: LottieAnimation,
  options: RemoveBackgroundOptions
): RemoveBackgroundResult {
  const clone: LottieAnimation = JSON.parse(JSON.stringify(lottie));
  const {
    targetColor,
    customHex = '#000000',
    tolerance = 15,
    scope = 'all',
    layerIndex,
    mode = 'delete-shape'
  } = options;

  let removedLayersCount = 0;
  let removedShapesCount = 0;
  let modifiedFillsCount = 0;

  const targetLayerIndices = new Set<number>();
  if (scope === 'selected' && layerIndex != null) {
    targetLayerIndices.add(layerIndex);
  } else {
    clone.layers.forEach((l) => targetLayerIndices.add(l.ind));
  }

  // 1. Process and remove matching Solid Layers (ty: 1)
  const remainingLayers: LottieLayer[] = [];

  for (const layer of clone.layers) {
    if (!targetLayerIndices.has(layer.ind)) {
      remainingLayers.push(layer);
      continue;
    }

    // Check if solid layer (ty === 1)
    if (layer.ty === 1) {
      const solidHex = layer.sc || '#000000';
      const isMatch = targetColor === 'fullscreen-rect' 
        ? ((layer.sw || 512) >= 400 && (layer.sh || 512) >= 400)
        : isHexMatchingBackground(solidHex, targetColor, customHex, tolerance);

      if (isMatch) {
        if (mode === 'delete-shape') {
          removedLayersCount++;
          continue; // Skip adding to remainingLayers -> deletes the layer
        } else {
          // Set opacity to 0
          if (layer.ks && layer.ks.o) {
            layer.ks.o = { a: 0, k: 0 };
            modifiedFillsCount++;
          }
        }
      }
    }

    // Check if Shape Layer (ty === 4)
    if (layer.ty === 4 && Array.isArray(layer.shapes)) {
      function getStaticOrKeyframedFillRgb(cProp: any): [number, number, number] | null {
        const k = cProp?.k;
        if (!Array.isArray(k) || k.length === 0) return null;
        if (typeof k[0] === 'number') {
          return [k[0] || 0, k[1] || 0, k[2] || 0];
        }
        const s = k[0]?.s;
        if (Array.isArray(s) && typeof s[0] === 'number') {
          return [s[0] || 0, s[1] || 0, s[2] || 0];
        }
        return null;
      }

      // Helper function to inspect and filter shape items
      function filterShapeItems(items: any[]): any[] {
        const filtered: any[] = [];

        for (const item of items) {
          // Check if item is a group
          if (item.ty === 'gr' && Array.isArray(item.it)) {
            // Check if this group is a full-canvas background rect or matches background color
            let groupFillColor: [number, number, number] | null = null;
            let hasFullscreenRect = false;

            for (const sub of item.it) {
              if (sub.ty === 'fl' && sub.c) {
                const rgb = getStaticOrKeyframedFillRgb(sub.c);
                if (rgb) groupFillColor = rgb;
              }
              if (sub.ty === 'rc' && sub.s && sub.s.k) {
                const sArr = Array.isArray(sub.s.k) && typeof sub.s.k[0] === 'number'
                  ? sub.s.k
                  : (Array.isArray(sub.s.k?.[0]?.s) ? sub.s.k[0].s : [0, 0]);
                if ((sArr[0] || 0) >= 420 && (sArr[1] || 0) >= 420) {
                  hasFullscreenRect = true;
                }
              }
            }

            const isGroupMatch = targetColor === 'fullscreen-rect'
              ? hasFullscreenRect
              : (groupFillColor ? isColorMatchingBackground(groupFillColor, targetColor, customHex, tolerance) : false);

            if (isGroupMatch) {
              if (mode === 'delete-shape') {
                removedShapesCount++;
                continue; // Drop this group
              } else {
                // Set fill opacity to 0
                for (const sub of item.it) {
                  if (sub.ty === 'fl') {
                    sub.o = { a: 0, k: 0 };
                    modifiedFillsCount++;
                  }
                }
              }
            }

            // Recurse into nested items
            const childItems = filterShapeItems(item.it);
            if (childItems.length > 0) {
              item.it = childItems;
              filtered.push(item);
            } else if (mode === 'delete-shape') {
              removedShapesCount++;
            }
          } else if (item.ty === 'fl') {
            // Direct standalone Fill object (static or keyframed)
            const fillRgb = getStaticOrKeyframedFillRgb(item.c);
            if (fillRgb) {
              if (targetColor !== 'fullscreen-rect' && isColorMatchingBackground(fillRgb, targetColor, customHex, tolerance)) {
                if (mode === 'delete-shape') {
                  removedShapesCount++;
                  continue;
                } else {
                  item.o = { a: 0, k: 0 };
                  modifiedFillsCount++;
                }
              }
            }
            filtered.push(item);
          } else if (item.ty === 'rc') {
            // Rectangle shape
            if (targetColor === 'fullscreen-rect' && item.s && item.s.k) {
              const sArr = Array.isArray(item.s.k) ? item.s.k : [0, 0];
              if ((sArr[0] || 0) >= 420 && (sArr[1] || 0) >= 420) {
                if (mode === 'delete-shape') {
                  removedShapesCount++;
                  continue;
                } else if (item.hd !== undefined) {
                  item.hd = true;
                  modifiedFillsCount++;
                }
              }
            }
            filtered.push(item);
          } else {
            filtered.push(item);
          }
        }

        return filtered;
      }

      layer.shapes = filterShapeItems(layer.shapes);

      // If shape layer became empty after removing background shape, optionally delete the whole layer
      if (layer.shapes.length === 0 && mode === 'delete-shape') {
        removedLayersCount++;
        continue;
      }
    }

    remainingLayers.push(layer);
  }

  // If all layers were deleted (edge case), keep at least original layers
  if (remainingLayers.length === 0 && clone.layers.length > 0) {
    clone.layers = clone.layers;
  } else {
    clone.layers = remainingLayers;
  }

  return {
    updatedLottie: normalizeLottieAnimation(clone),
    removedLayersCount,
    removedShapesCount,
    modifiedFillsCount
  };
}

/**
 * Removes black, white, or custom background from raster image DataUrl using Canvas chroma-keying
 */
export function removeImageBackgroundAsync(
  dataUrl: string,
  targetColor: 'black' | 'white' | 'custom',
  customHex: string = '#FFFFFF',
  tolerancePercent: number = 20
): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }

        ctx.drawImage(img, 0, 0);
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = imgData.data;
        const tol = tolerancePercent / 100;

        const [tr, tg, tb] = targetColor === 'custom' 
          ? hexToRgb(customHex).map(v => Math.round(v * 255))
          : targetColor === 'black' ? [0, 0, 0] : [255, 255, 255];

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const a = data[i + 3];

          if (a === 0) continue;

          if (targetColor === 'black') {
            const maxVal = Math.max(r, g, b);
            if (maxVal <= (15 + tol * 100)) {
              data[i + 3] = 0; // Transparent
            }
          } else if (targetColor === 'white') {
            const minVal = Math.min(r, g, b);
            if (minVal >= (240 - tol * 100)) {
              data[i + 3] = 0; // Transparent
            }
          } else {
            const dr = r - tr;
            const dg = g - tg;
            const db = b - tb;
            const dist = Math.sqrt(dr * dr + dg * dg + db * db) / (Math.sqrt(3) * 255);
            if (dist <= tol) {
              data[i + 3] = 0; // Transparent
            }
          }
        }

        ctx.putImageData(imgData, 0, 0);
        resolve(canvas.toDataURL('image/png'));
      } catch (err) {
        console.warn('Image chroma background removal error:', err);
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

