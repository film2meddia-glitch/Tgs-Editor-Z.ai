/**
 * Comprehensive Layer Export, SVG Extraction & Deep Unpacker Utilities
 * Supports:
 * - Single layer export to Pure SVG (.svg), Transparent PNG (.png), Isolated Lottie JSON (.json), and Isolated Telegram Sticker (.tgs)
 * - Batch download of all layers packaged into an organized ZIP file
 * - Deep extraction and discovery of hidden/nested precompositions, sub-shapes, and asset layers
 */
import JSZip from 'jszip';
import { gzip } from 'pako';
import { LottieAnimation, LottieLayer } from '../types/tgs';
import { rgbToHex, normalizeLottieAnimation, getLayerTransformValues, fixScatteredStickerGeometry, unpackAllPrecompositionsSafely, decomposeShapeLayerIntoSublayers, packTGS, compactLottieToPreserveSize, compactLottieLossless, getLayerSplittableInfo } from './tgsConverter';
import { extractShapeSvgElements } from './lottieShapePreview';

export { fixScatteredStickerGeometry };

/**
 * Creates a standalone 512x512 Lottie animation containing ONLY the specified layer
 * (and any required assets / fonts referenced by this layer).
 */
export function createIsolatedLayerLottie(layer: LottieLayer, animation: LottieAnimation): LottieAnimation {
  const clonedLayer: LottieLayer = JSON.parse(JSON.stringify(layer));
  const isolatedLayers: LottieLayer[] = [];

  // If layer is masked by a Track Matte (tt > 0), include its matte source right above it so clipping stays 100% intact
  if (layer.tt && layer.tt > 0 && Array.isArray(animation.layers)) {
    const layerIdx = animation.layers.findIndex((l) => l.ind === layer.ind);
    const tpInd = (layer as any).tp;
    const matteSource =
      tpInd != null
        ? animation.layers.find((l) => l.ind === tpInd)
        : layerIdx > 0
        ? animation.layers[layerIdx - 1]
        : undefined;
    if (matteSource) {
      const clonedMatte: LottieLayer = JSON.parse(JSON.stringify(matteSource));
      clonedMatte.td = 1;
      isolatedLayers.push(clonedMatte);
      (clonedLayer as any).tp = clonedMatte.ind;
    } else {
      delete clonedLayer.tt;
      delete (clonedLayer as any).tp;
    }
  }

  isolatedLayers.push(clonedLayer);

  // Include entire parent hierarchy chain (parent -> grandparent -> ...) so all nested motions and Null controllers stay 100% intact
  if (Array.isArray(animation.layers)) {
    const addedInds = new Set<number>(isolatedLayers.map((l) => l.ind));
    const queue: LottieLayer[] = [...isolatedLayers];
    while (queue.length > 0) {
      const curr = queue.shift()!;
      if (typeof curr.parent === 'number') {
        if (!addedInds.has(curr.parent)) {
          const parentLayer = animation.layers.find((l) => l.ind === curr.parent);
          if (parentLayer) {
            const clonedParent: LottieLayer = JSON.parse(JSON.stringify(parentLayer));
            addedInds.add(clonedParent.ind);
            isolatedLayers.push(clonedParent);
            queue.push(clonedParent);
          } else {
            delete (curr as any).parent;
          }
        }
      }
    }
  } else {
    delete (clonedLayer as any).parent;
  }

  const isolatedAssets: any[] = [];
  if (Array.isArray(animation.assets)) {
    const addedAssetIds = new Set<string>();
    const refQueue: string[] = [];

    const enqueueLayerRefs = (l: any) => {
      if (l && l.refId != null) {
        const idStr = String(l.refId);
        if (!addedAssetIds.has(idStr)) refQueue.push(idStr);
      }
    };

    isolatedLayers.forEach(enqueueLayerRefs);
    while (refQueue.length > 0) {
      const refStr = refQueue.shift()!;
      if (addedAssetIds.has(refStr)) continue;
      const matchedAsset = animation.assets.find((a: any) => a && String(a.id) === refStr);
      if (matchedAsset) {
        addedAssetIds.add(refStr);
        const clonedAsset = JSON.parse(JSON.stringify(matchedAsset));
        isolatedAssets.push(clonedAsset);
        if (Array.isArray(clonedAsset.layers)) {
          clonedAsset.layers.forEach(enqueueLayerRefs);
        }
      }
    }
  }

  const isolatedFonts: any = {};
  if (animation.fonts && (layer.ty === 5 || Boolean(layer.t))) {
    isolatedFonts.list = Array.isArray(animation.fonts.list) ? JSON.parse(JSON.stringify(animation.fonts.list)) : [];
  }

  const isolatedLottie: LottieAnimation = {
    v: animation.v || '5.5.2',
    fr: animation.fr || 60,
    ip: animation.ip ?? 0,
    op: animation.op ?? 60,
    w: 512,
    h: 512,
    nm: `${layer.nm || 'Layer'} - Isolated`,
    ddd: 0,
    assets: isolatedAssets,
    fonts: isolatedFonts.list ? isolatedFonts : undefined,
    layers: isolatedLayers,
  };

  return normalizeLottieAnimation(isolatedLottie);
}

/**
 * Generates an SVG string representation of a specific layer
 */
export function convertLayerToSvg(layer: LottieLayer, animation: LottieAnimation): string {
  const transform = getLayerTransformValues(layer);
  const opacity = (transform.opacity ?? 100) / 100;

  let innerSvgContent = '';
  let requiresRootTransform = true;

  // 1. Text Layer (ty === 5 or has .t)
  if (layer.ty === 5 || Boolean(layer.t)) {
    const doc = layer.t?.d?.k?.[0]?.s;
    const text = doc?.t || 'Text';
    const fontSize = doc?.s || 44;
    const fontColor = doc?.fc && Array.isArray(doc.fc) ? rgbToHex(doc.fc[0], doc.fc[1], doc.fc[2]) : '#FFFFFF';
    const strokeColor = doc?.sc && Array.isArray(doc.sc) ? rgbToHex(doc.sc[0], doc.sc[1], doc.sc[2]) : 'none';
    const strokeWidth = doc?.sw || 0;
    const fontFamily = doc?.f || 'sans-serif';
    const align = doc?.j === 1 ? 'end' : doc?.j === 0 ? 'start' : 'middle';

    innerSvgContent = `
      <text
        x="0"
        y="0"
        text-anchor="${align}"
        font-family="${fontFamily}"
        font-size="${fontSize}"
        fill="${fontColor}"
        stroke="${strokeColor}"
        stroke-width="${strokeWidth}"
        dominant-baseline="middle"
      >${escapeXml(text)}</text>
    `;
  }
  // 2. Shape Layer (ty === 4 or has shapes)
  else if (layer.ty === 4 || layer.shapes) {
    // extractShapeSvgElements with layer.ks maps coordinates directly to world/canvas space
    const { paths } = extractShapeSvgElements(layer.shapes || [], layer.ks);
    requiresRootTransform = false; // already applied in path world coords

    innerSvgContent = paths
      .map((p) => {
        const fill = p.fill || '#24A1DE';
        const strokeAttr = p.stroke && p.stroke !== 'none' ? ` stroke="${p.stroke}" stroke-width="${p.strokeWidth || 2}"` : '';
        const opacAttr = p.opacity !== undefined ? ` opacity="${p.opacity}"` : '';
        const transAttr = p.transform ? ` transform="${p.transform}"` : '';
        return `<path d="${p.d}" fill="${fill}"${strokeAttr}${opacAttr}${transAttr} stroke-linejoin="round" stroke-linecap="round" />`;
      })
      .join('\n      ');
  }
  // 3. Solid Layer (ty === 1)
  else if (layer.ty === 1) {
    const color = layer.sc || '#0088CC';
    const sw = layer.sw || 512;
    const sh = layer.sh || 512;
    innerSvgContent = `<rect x="${-sw / 2}" y="${-sh / 2}" width="${sw}" height="${sh}" fill="${color}" />`;
  }
  // 4. Image Layer (ty === 2)
  else if (layer.ty === 2) {
    let imgSrc = '';
    if (Array.isArray(animation.assets)) {
      const asset = animation.assets.find((a: any) => a.id === layer.refId);
      if (asset?.p) {
        imgSrc = asset.p.startsWith('data:') ? asset.p : `data:image/png;base64,${asset.p}`;
      }
    }
    const w = (layer as any).w || 512;
    const h = (layer as any).h || 512;
    if (imgSrc) {
      innerSvgContent = `<image href="${imgSrc}" x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" />`;
    }
  }
  // 5. Precomposition (ty === 0)
  else if (layer.ty === 0 && Array.isArray(animation.assets)) {
    const asset = animation.assets.find((a: any) => a.id === layer.refId);
    if (asset && Array.isArray(asset.layers)) {
      const subSvgs = asset.layers.map((sub: any) => convertLayerToSvg(sub, animation)).join('\n');
      innerSvgContent = `<g>${subSvgs}</g>`;
    }
  }
  // 6. Null Controller Layer (ty === 3)
  else if (layer.ty === 3) {
    innerSvgContent = `<!-- Null controller / transform guide layer -->`;
  }

  // Root transform string if not baked into coordinates
  let groupTransformAttr = '';
  if (requiresRootTransform) {
    const posX = transform.posX ?? 256;
    const posY = transform.posY ?? 256;
    const scaleX = (transform.scaleX ?? 100) / 100;
    const scaleY = (transform.scaleY ?? 100) / 100;
    const rot = transform.rotation ?? 0;

    let transformStr = `translate(${posX}, ${posY})`;
    if (rot !== 0) transformStr += ` rotate(${rot})`;
    if (scaleX !== 1 || scaleY !== 1) transformStr += ` scale(${scaleX}, ${scaleY})`;
    groupTransformAttr = ` transform="${transformStr}"`;
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <!-- Exported from Telegram TGS Craft - Layer: ${escapeXml(layer.nm || `Layer ${layer.ind}`)} (Type: ${layer.ty}) -->
  <g id="layer-${layer.ind}" opacity="${opacity}"${groupTransformAttr}>
    ${innerSvgContent}
  </g>
</svg>`;
}

function escapeXml(unsafe: string): string {
  return unsafe.replace(/[<>&'"]/g, (c) => {
    switch (c) {
      case '<': return '&lt;';
      case '>': return '&gt;';
      case '&': return '&amp;';
      case '\'': return '&apos;';
      case '"': return '&quot;';
      default: return c;
    }
  });
}

/**
 * Renders an SVG string onto a 512x512 canvas and returns a PNG Data URL
 */
export async function convertSvgToPngDataUrl(svgString: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.crossOrigin = 'anonymous';

    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 512;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(url);
          reject(new Error('Canvas 2D context unavailable'));
          return;
        }
        ctx.clearRect(0, 0, 512, 512);
        ctx.drawImage(img, 0, 0, 512, 512);
        const dataUrl = canvas.toDataURL('image/png');
        URL.revokeObjectURL(url);
        resolve(dataUrl);
      } catch (err) {
        URL.revokeObjectURL(url);
        reject(err);
      }
    };

    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to render SVG image onto canvas'));
    };

    img.src = url;
  });
}

/**
 * Triggers a browser download of a file from a Blob or Data URL
 */
export function downloadFile(content: Blob | string, filename: string) {
  const link = document.createElement('a');
  if (typeof content === 'string') {
    if (content.startsWith('data:')) {
      link.href = content;
    } else {
      const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
      link.href = URL.createObjectURL(blob);
    }
  } else {
    link.href = URL.createObjectURL(content);
  }
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/**
 * Downloads a single specific layer in the desired format (SVG, PNG, JSON, or TGS)
 */
export async function downloadSingleLayer(
  layer: LottieLayer,
  animation: LottieAnimation,
  format: 'svg' | 'png' | 'json' | 'tgs',
  fileNamePrefix: string = 'sticker'
) {
  const safeLayerName = (layer.nm || `layer_${layer.ind}`)
    .replace(/[/\\?%*:|"<>]/g, '_')
    .trim()
    .slice(0, 30);
  const baseName = `${fileNamePrefix}_layer_${layer.ind}_${safeLayerName}`;

  if (format === 'svg') {
    const svgStr = convertLayerToSvg(layer, animation);
    const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
    downloadFile(blob, `${baseName}.svg`);
  } else if (format === 'png') {
    const svgStr = convertLayerToSvg(layer, animation);
    const pngDataUrl = await convertSvgToPngDataUrl(svgStr);
    downloadFile(pngDataUrl, `${baseName}.png`);
  } else if (format === 'json') {
    const isolatedLottie = createIsolatedLayerLottie(layer, animation);
    const jsonStr = JSON.stringify(isolatedLottie, null, 2);
    downloadFile(jsonStr, `${baseName}.json`);
  } else if (format === 'tgs') {
    const isolatedLottie = createIsolatedLayerLottie(layer, animation);
    const gzipped = packTGS(isolatedLottie, 9, true);
    const blob = new Blob([gzipped], { type: 'application/x-tgsticker' });
    downloadFile(blob, `${baseName}.tgs`);
  }
}

/**
 * Packages all layers of the animation into a ZIP file and downloads it
 */
export async function batchDownloadAllLayersAsZip(
  animation: LottieAnimation,
  options?: {
    includeSvg?: boolean;
    includePng?: boolean;
    includeJson?: boolean;
    includeTgs?: boolean;
    zipName?: string;
  }
): Promise<{ totalFiles: number; zipBlob: Blob }> {
  const zip = new JSZip();
  const includeSvg = options?.includeSvg ?? true;
  const includePng = options?.includePng ?? true;
  const includeJson = options?.includeJson ?? true;
  const includeTgs = options?.includeTgs ?? false;
  const baseName = options?.zipName?.replace(/\.zip$/i, '') || 'sticker_layers';

  const svgFolder = includeSvg ? zip.folder('svg_vectors') : null;
  const pngFolder = includePng ? zip.folder('png_images') : null;
  const jsonFolder = includeJson ? zip.folder('lottie_json') : null;
  const tgsFolder = includeTgs ? zip.folder('tgs_stickers') : null;

  let totalFiles = 0;

  for (let i = 0; i < animation.layers.length; i++) {
    const layer = animation.layers[i];
    const indexPadded = String(i + 1).padStart(2, '0');
    const safeNm = (layer.nm || `layer_${layer.ind}`)
      .replace(/[/\\?%*:|"<>]/g, '_')
      .trim()
      .slice(0, 30);
    const fileBase = `${indexPadded}_ind${layer.ind}_${safeNm}`;

    const svgStr = convertLayerToSvg(layer, animation);

    if (svgFolder) {
      svgFolder.file(`${fileBase}.svg`, svgStr);
      totalFiles++;
    }

    if (pngFolder) {
      try {
        const pngDataUrl = await convertSvgToPngDataUrl(svgStr);
        const base64Data = pngDataUrl.replace(/^data:image\/png;base64,/, '');
        pngFolder.file(`${fileBase}.png`, base64Data, { base64: true });
        totalFiles++;
      } catch (err) {
        console.warn('Skipping PNG export for layer', layer.ind, err);
      }
    }

    if (jsonFolder) {
      const isolated = createIsolatedLayerLottie(layer, animation);
      jsonFolder.file(`${fileBase}.json`, JSON.stringify(isolated, null, 2));
      totalFiles++;
    }

    if (tgsFolder) {
      const isolated = createIsolatedLayerLottie(layer, animation);
      const gzipped = packTGS(isolated, 9, true);
      tgsFolder.file(`${fileBase}.tgs`, gzipped);
      totalFiles++;
    }
  }

  // Also include the full project animation JSON & README in the root of the ZIP
  zip.file('full_animation.json', JSON.stringify(animation, null, 2));
  zip.file(
    'README.txt',
    `Telegram TGS Craft - Exported Layers\nTotal Layers: ${animation.layers.length}\nDate: ${new Date().toISOString()}\nExported with Pure SVG Vectors and Transparent PNGs.`
  );

  const zipBlob = await zip.generateAsync({ type: 'blob' });
  downloadFile(zipBlob, `${baseName}.zip`);

  return { totalFiles, zipBlob };
}

/**
 * Deep Unpack & Hidden Layers Extractor:
 * 1. Unhides genuinely hidden layers (hd: true) and hidden vector shapes without scattering or breaking emoji shapes.
 * 2. Unpacks nested precompositions safely using Null Controller layers (ty: 3) so all transforms, scaling, and parent links remain 100% intact.
 * 3. Does NOT split vector shape groups by default (splitShapeGroups: false) to prevent shredding emojis into scattered parts.
 * 4. Does NOT pull unused orphan assets by default (expandOrphanAssets: false) to prevent cluttering the canvas.
 */
// Helper to identify track matte layers so they are never accidentally unhidden as solid blocks
function isTrackMatteLayer(layer: any, allLayers: any[], index: number): boolean {
  if (layer.td === 1) return true;
  if (layer.tt !== undefined && layer.tt > 0) return true;
  if (layer.ind != null && allLayers.some((l: any) => l.tp === layer.ind)) return true;
  if (index + 1 < allLayers.length) {
    const next = allLayers[index + 1];
    if (next && next.tt > 0) return true;
  }
  if (index > 0) {
    const prev = allLayers[index - 1];
    if (prev && prev.tt > 0) return true;
  }
  return false;
}

// Helper to detect guide, draft, grid, or off-canvas cut layers that must NEVER be unhidden
function isGuideOrDraftLayer(layer: any): boolean {
  if (layer.cl === 'guide' || layer.isGuide === true) return true;
  if (layer.nm && /guide|draft|reference|grid|bounding|bound|box|null_control|rig_bone|sketch|temp_ref/i.test(layer.nm)) {
    return true;
  }
  // Check extreme out-of-bounds coordinates (elements parked outside the 512 artboard)
  if (layer.ks?.p?.k && Array.isArray(layer.ks.p.k) && (layer.ks.p.a === 0 || !layer.ks.p.a)) {
    const x = layer.ks.p.k[0];
    const y = layer.ks.p.k[1];
    if (typeof x === 'number' && typeof y === 'number') {
      if (x < -200 || x > 750 || y < -200 || y > 750) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Deep Extract and Unpack All Layers
 * 
 * Safely unhides hidden layers and shapes while strictly guaranteeing 100% visual
 * and geometric integrity (anti-scatter protection).
 */
export function deepExtractAndUnpackAllLayers(
  lottie: LottieAnimation,
  options?: {
    splitShapeGroups?: boolean;
    unhideHidden?: boolean;
    expandOrphanAssets?: boolean;
    unpackPrecomps?: boolean;
    preserveMultiInstancePrecomps?: boolean;
    progressive?: boolean;
    maxExtractedLayers?: number;
    maxPasses?: number;
  }
): {
  animation: LottieAnimation;
  unpackedPrecompsCount: number;
  extractedShapesCount: number;
  unhiddenCount: number;
  totalNewLayers: number;
  remainingExtractableCount: number;
  extractedLayerIndices: number[];
  reportFa: string;
  reportEn: string;
} {
  let clone: LottieAnimation = JSON.parse(JSON.stringify(lottie));
  const beforeBytes = gzip(JSON.stringify(compactLottieLossless(clone, 2)), { level: 9 }).length;
  const initialLayerCount = clone.layers.length;
  const initialLayerInds = new Set(clone.layers.map((l) => l.ind));

  const isProgressive = options?.progressive !== false;
  const maxBatchLayers = Math.max(1, options?.maxExtractedLayers ?? 5);
  const maxPasses = isProgressive ? (options?.maxPasses ?? 1) : 10;
  const preserveMultiInstance = options?.preserveMultiInstancePrecomps ?? true;

  let unpackedPrecompsCount = 0;
  let extractedShapesCount = 0;
  let unhiddenCount = 0;

  // Helper to unhide all vector groups and shapes completely (0% left hidden)
  function unhideAllVectorElements(items: any[]): void {
    if (!Array.isArray(items)) return;
    for (const item of items) {
      if (!item || typeof item !== 'object') continue;
      if (item.hd === true || item.hd === 1) {
        item.hd = false;
        unhiddenCount++;
      }
      if (Array.isArray(item.it)) {
        unhideAllVectorElements(item.it);
      }
      if (Array.isArray(item.shapes)) {
        unhideAllVectorElements(item.shapes);
      }
    }
  }

  // 1. Unhide Hidden Layers and Vector Shapes (ONLY if explicitly enabled by user, while never unhiding track matte stencils or off-canvas guide layers)
  if (options?.unhideHidden === true) {
    clone.layers.forEach((layer, idx) => {
      if (isTrackMatteLayer(layer, clone.layers, idx) || isGuideOrDraftLayer(layer)) {
        return;
      }
      if (layer.hd === true || (layer as any).hd === 1) {
        layer.hd = false;
        unhiddenCount++;
      }

      if (layer.ty === 4 && Array.isArray(layer.shapes)) {
        unhideAllVectorElements(layer.shapes);
      }
    });

    // Unhide inside all assets before unpacking
    if (Array.isArray(clone.assets)) {
      for (const asset of clone.assets) {
        if (Array.isArray(asset.layers)) {
          asset.layers.forEach((child: any, cIdx: number) => {
            if (isTrackMatteLayer(child, asset.layers, cIdx) || isGuideOrDraftLayer(child)) {
              return;
            }
            if (child.hd === true || child.hd === 1) {
              child.hd = false;
              unhiddenCount++;
            }
            if (child.ty === 4 && Array.isArray(child.shapes)) {
              unhideAllVectorElements(child.shapes);
            }
          });
        }
      }
    }
  }

  const trackedExtractedInds = new Set<number>();

  // 2. Precomposition Extraction (Progressive by default: unpacks 1 level / small batch at a time; preserves shared multi-instance precomps to prevent bloat)
  if (options?.unpackPrecomps !== false) {
    const unpackRes = unpackAllPrecompositionsSafely(clone, undefined, {
      preserveMultiInstancePrecomps: preserveMultiInstance,
      maxPasses,
      maxLayersToExtract: isProgressive ? maxBatchLayers : undefined,
    });
    clone = unpackRes.animation;
    unpackedPrecompsCount = unpackRes.unpackedCount;
    unpackRes.extractedLayerIndices.forEach((ind) => trackedExtractedInds.add(ind));
  }

  // 3. Extract any remaining Orphan or Unreferenced Asset Layers (ONLY if explicitly enabled)
  if (options?.expandOrphanAssets === true && Array.isArray(clone.assets)) {
    let nextInd = Math.max(0, ...clone.layers.map((l) => l.ind || 0)) + 1;
    for (const asset of clone.assets) {
      if (Array.isArray(asset.layers) && asset.layers.length > 0) {
        for (const orphanLayer of asset.layers) {
          const orphanClone: LottieLayer = JSON.parse(JSON.stringify(orphanLayer));
          orphanClone.ind = nextInd++;
          orphanClone.nm = orphanClone.nm ? orphanClone.nm : `لایه استخراج شده (${asset.id})`;
          clone.layers.push(orphanClone);
          trackedExtractedInds.add(orphanClone.ind);
          unpackedPrecompsCount++;
        }
        asset.layers = [];
      }
    }
  }

  const unpackedVisibleLeaves = clone.layers.filter(
    (l) => l && l.ty !== 0 && l.ty !== 3 && trackedExtractedInds.has(l.ind)
  ).length;
  const remainingShapeSplitBudget = Math.max(
    1,
    maxBatchLayers - Math.max(0, unpackedVisibleLeaves - unpackedPrecompsCount)
  );

  // 4. Split Compound Shape Layers safely
  // In progressive mode, run shape split when no precomps unpacked OR when precomps only unwrapped a 1-child container
  const shouldRunShapeSplit =
    options?.splitShapeGroups === true &&
    (!isProgressive || unpackedPrecompsCount === 0 || unpackedVisibleLeaves < 2);

  if (shouldRunShapeSplit) {
    const finalLayers: LottieLayer[] = [];
    let maxInd = Math.max(0, ...clone.layers.map((l) => l.ind || 0));

    for (let idx = 0; idx < clone.layers.length; idx++) {
      const layer = clone.layers[idx];

      if (isProgressive && extractedShapesCount >= remainingShapeSplitBudget) {
        finalLayers.push(layer);
        continue;
      }

      const isSafeShapeLayer =
        layer.ty === 4 &&
        Array.isArray(layer.shapes) &&
        layer.shapes.length > 0 &&
        !isTrackMatteLayer(layer, clone.layers, idx) &&
        !(Array.isArray((layer as any).masksProperties) && (layer as any).masksProperties.length > 0) &&
        !(typeof (layer as any).bm === 'number' && (layer as any).bm > 0);

      if (isSafeShapeLayer) {
        const remainingShapeBudget = isProgressive
          ? Math.max(1, remainingShapeSplitBudget - extractedShapesCount)
          : undefined;
        const subLayers = decomposeShapeLayerIntoSublayers(layer, maxInd, {
          onlySplitGroups: true,
          deepFlattenContainerGroups: true,
          allLayers: clone.layers,
          layerIdx: idx,
          maxUnitsToExtract: remainingShapeBudget,
        });

        if (subLayers.length > 1) {
          const newlyExtractedParts = subLayers.filter(
            (s) => s.ty !== 3 && !(s.nm && s.nm.endsWith('(باقی‌مانده)'))
          );
          extractedShapesCount += newlyExtractedParts.length;
          maxInd = Math.max(maxInd, ...subLayers.map((s) => s.ind || 0));
          finalLayers.push(...subLayers);
          newlyExtractedParts.forEach((s) => trackedExtractedInds.add(s.ind));
        } else {
          finalLayers.push(layer);
        }
      } else {
        finalLayers.push(layer);
      }
    }

    clone.layers = finalLayers;
  }

  // Losslessly compact without dropping vector fidelity (0% geometry distortion, minimal file size)
  const normalized = compactLottieToPreserveSize(normalizeLottieAnimation(clone), beforeBytes, {
    allowLossyUnder50KB: false,
  });
  const totalNewLayers = normalized.layers.length - initialLayerCount;

  const didChange =
    totalNewLayers > 0 ||
    unpackedPrecompsCount > 0 ||
    extractedShapesCount > 0 ||
    unhiddenCount > 0;

  const extractedLayerIndices = didChange
    ? normalized.layers
        .filter((l) => l.ty !== 0 && (trackedExtractedInds.has(l.ind) || !initialLayerInds.has(l.ind)))
        .map((l) => l.ind)
    : [];
  const finalExtractedIndices = didChange ? extractedLayerIndices : [];

  // Count how many unpackable precomps or compound shape layers still remain for subsequent batches
  let remainingExtractableCount = 0;
  for (const l of normalized.layers) {
    if (!l) continue;
    const info = getLayerSplittableInfo(l, normalized);
    if (info.isPrecomp && info.isSplittable && info.sublayerCount > 0) {
      // Only count precomps that aren't intentionally shared multi-instance assets
      const refId = l.refId != null ? l.refId : (l as any).ref_id;
      const refCount =
        refId != null
          ? normalized.layers.filter((x) => x && x.ty === 0 && String(x.refId ?? (x as any).ref_id) === String(refId)).length
          : 0;
      if (!preserveMultiInstance || refCount <= 1) {
        remainingExtractableCount++;
      }
    } else if (info.isCompoundShape && options?.splitShapeGroups === true) {
      remainingExtractableCount++;
    }
  }

  const batchCount = finalExtractedIndices.length;
  const reportFa = !didChange
    ? 'هیچ لایه قابل تفکیک جدیدی برای استخراج وجود ندارد (بخش‌های فعلی برای حفظ ۱۰۰٪ ظاهر یکپارچه نگه داشته شدند).'
    : remainingExtractableCount > 0
    ? `${batchCount} لایه در این مرحله استخراج شد (${remainingExtractableCount} بخش دیگر هنوز جمع است — برای استخراج بعدی دوباره «استخراج» را بزنید).`
    : `استخراج کامل شد (${Math.max(0, totalNewLayers)} لایه جدید اضافه شد؛ بدون تغییر فرم و با حداقل حجم).`;

  const reportEn = !didChange
    ? 'No further separable layers remain to extract (existing parts are kept unified for 0% visual change).'
    : remainingExtractableCount > 0
    ? `Extracted ${batchCount} layers in this batch (${remainingExtractableCount} bundled sections remaining — click Extract again for the next batch).`
    : `Extraction complete (${Math.max(0, totalNewLayers)} new layers added, 0% visual distortion).`;

  return {
    animation: normalized,
    unpackedPrecompsCount,
    extractedShapesCount,
    unhiddenCount,
    totalNewLayers,
    remainingExtractableCount,
    extractedLayerIndices: finalExtractedIndices,
    reportFa,
    reportEn,
  };
}
