import { LottieAnimation, LottieLayer } from '../types/tgs';
import { normalizeLottieAnimation } from './tgsConverter';

export interface TgsMixItem {
  id: string;
  name: string;
  animation: LottieAnimation;
  // Canvas Transform (Telegram sticker canvas is strictly 512x512)
  posX: number;       // default 256 (center)
  posY: number;       // default 256 (center)
  scale: number;      // scale percentage (e.g. 100, 70, 50)
  rotation: number;   // rotation angle in degrees (-180 to 180)
  opacity: number;    // opacity (0 to 100)
  // Timeline Timing
  startFrame: number; // start frame in master timeline (default 0)
  durationFrames?: number; // override duration or default to animation duration
  loop: boolean;      // loop this item if master duration is longer
  // State
  enabled: boolean;
  thumbnailColor?: string;
  sourceType?: 'current' | 'file' | 'template';
}

export type TgsMixPresetLayout = 
  | 'custom'
  | 'side-by-side'     // Duo: Left & Right
  | 'trio-row'         // Trio: Left, Center, Right
  | 'stacked-overlay' // Overlay / Picture-in-picture
  | 'top-bottom'       // Duo: Top & Bottom
  | 'triangle-trio'    // Trio: Top, Bottom-Left, Bottom-Right
  | 'corner-badge'     // Base + corner accessory / badge
  | 'sequential';      // One after another in timeline

export interface TgsMergeOptions {
  masterName?: string;
  targetFps?: 30 | 60;
  masterDurationFrames?: number; // if specified, forces master duration
  autoLoopShorter?: boolean;     // whether to loop shorter stickers
}

/**
 * Creates a clean mix item from any Lottie/TGS animation.
 */
export function createTgsMixItem(
  name: string,
  rawAnimation: LottieAnimation,
  options?: Partial<TgsMixItem>
): TgsMixItem {
  const norm = normalizeLottieAnimation(rawAnimation);
  const dur = Math.max(1, (norm.op ?? 60) - (norm.ip ?? 0));
  
  return {
    id: `mix_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    name: name || norm.nm || 'Sticker Layer',
    animation: norm,
    posX: 256,
    posY: 256,
    scale: 100,
    rotation: 0,
    opacity: 100,
    startFrame: 0,
    durationFrames: dur,
    loop: true,
    enabled: true,
    sourceType: options?.sourceType || 'file',
    ...options,
  };
}

/**
 * Applies a visual preset layout across active items.
 */
export function applyPresetLayoutToMixItems(
  items: TgsMixItem[],
  layout: TgsMixPresetLayout
): TgsMixItem[] {
  const active = items.filter((it) => it.enabled);
  if (active.length === 0) return items;

  const count = active.length;

  return items.map((item) => {
    if (!item.enabled) return item;
    const idx = active.findIndex((a) => a.id === item.id);

    switch (layout) {
      case 'side-by-side': {
        if (count === 1) {
          return { ...item, posX: 256, posY: 256, scale: 90, rotation: 0, opacity: 100, startFrame: 0 };
        }
        if (count === 2) {
          const xPositions = [150, 362];
          return { ...item, posX: xPositions[idx] ?? 256, posY: 256, scale: 66, rotation: 0, opacity: 100, startFrame: 0 };
        }
        // 3 or more: evenly spaced horizontally
        const step = 420 / Math.max(1, count - 1);
        const x = Math.round(46 + idx * step);
        const scale = count >= 4 ? 40 : 48;
        return { ...item, posX: x, posY: 256, scale, rotation: 0, opacity: 100, startFrame: 0 };
      }

      case 'trio-row': {
        if (count <= 2) {
          const xPositions = [150, 362];
          return { ...item, posX: xPositions[idx] ?? 256, posY: 256, scale: 66, rotation: 0, opacity: 100, startFrame: 0 };
        }
        const xPositions = [105, 256, 407];
        return { ...item, posX: xPositions[idx] ?? 256, posY: 256, scale: 48, rotation: 0, opacity: 100, startFrame: 0 };
      }

      case 'stacked-overlay': {
        // First is main base (85%), subsequent ones are overlaid accessories/effects (75%)
        const scale = idx === 0 ? 85 : 78;
        return { ...item, posX: 256, posY: 256, scale, rotation: 0, opacity: 100, startFrame: 0 };
      }

      case 'top-bottom': {
        if (count === 1) {
          return { ...item, posX: 256, posY: 256, scale: 85, rotation: 0, opacity: 100, startFrame: 0 };
        }
        if (count === 2) {
          const yPositions = [155, 357];
          return { ...item, posX: 256, posY: yPositions[idx] ?? 256, scale: 65, rotation: 0, opacity: 100, startFrame: 0 };
        }
        // 3 or more stacked vertically
        const step = 380 / Math.max(1, count - 1);
        const y = Math.round(66 + idx * step);
        return { ...item, posX: 256, posY: y, scale: 45, rotation: 0, opacity: 100, startFrame: 0 };
      }

      case 'triangle-trio': {
        if (count === 1) {
          return { ...item, posX: 256, posY: 256, scale: 85, startFrame: 0 };
        }
        if (count === 2) {
          return { ...item, posX: idx === 0 ? 150 : 362, posY: 256, scale: 65, startFrame: 0 };
        }
        // Top, Bottom-Left, Bottom-Right
        const coords = [
          { x: 256, y: 145, s: 52 },
          { x: 145, y: 365, s: 52 },
          { x: 367, y: 365, s: 52 },
        ];
        const c = coords[idx] || { x: 256, y: 256, s: 45 };
        return { ...item, posX: c.x, posY: c.y, scale: c.s, rotation: 0, opacity: 100, startFrame: 0 };
      }

      case 'corner-badge': {
        if (idx === 0) {
          // Main center sticker
          return { ...item, posX: 256, posY: 256, scale: 85, rotation: 0, opacity: 100, startFrame: 0 };
        } else if (idx === 1) {
          // Top-right corner badge/effect
          return { ...item, posX: 390, posY: 130, scale: 38, rotation: 0, opacity: 100, startFrame: 0 };
        } else {
          // Top-left corner badge/effect
          return { ...item, posX: 122, posY: 130, scale: 38, rotation: 0, opacity: 100, startFrame: 0 };
        }
      }

      case 'sequential': {
        // Stagger in time one after another
        let accumulatedStart = 0;
        for (let i = 0; i < idx; i++) {
          const prev = active[i];
          const dur = prev.durationFrames || Math.max(1, (prev.animation.op ?? 60) - (prev.animation.ip ?? 0));
          accumulatedStart += dur;
        }
        return {
          ...item,
          posX: 256,
          posY: 256,
          scale: 85,
          rotation: 0,
          opacity: 100,
          startFrame: accumulatedStart,
          loop: false, // In sequential mode, each plays for its own window
        };
      }

      default:
        return item;
    }
  });
}

/**
 * Merges 2, 3, or more Lottie/TGS animations into a unified master Telegram Lottie sticker.
 * Each input sticker is packaged inside its own isolated Precomposition asset with clean layer IDs,
 * ensuring no property or asset clashes occur.
 */
export function mergeTgsAnimations(
  items: TgsMixItem[],
  options: TgsMergeOptions = {}
): {
  animation: LottieAnimation;
  totalFrames: number;
  fps: number;
  durationSeconds: number;
  activeCount: number;
} {
  const activeItems = items.filter((it) => it.enabled && it.animation && it.animation.layers);
  if (activeItems.length === 0) {
    throw new Error('حداقل یک استیکر فعال برای ادغام مورد نیاز است.');
  }

  // 1. Determine Master FPS (Default to 60 for smooth Telegram animations, or 30 if all are 30)
  const all30 = activeItems.every((it) => it.animation.fr === 30);
  const targetFps = options.targetFps || (all30 ? 30 : 60);

  // 2. Calculate Master Duration (in frames)
  let computedMasterOp = 0;

  for (const it of activeItems) {
    const rawDur = Math.max(1, (it.animation.op ?? 60) - (it.animation.ip ?? 0));
    // Scale frame count if FPS differs (e.g. 30 -> 60)
    const fpsRatio = (targetFps / (it.animation.fr || 30));
    const effectiveDur = Math.round(rawDur * (fpsRatio > 0 ? fpsRatio : 1));
    const endFrame = (it.startFrame || 0) + effectiveDur;
    if (endFrame > computedMasterOp) {
      computedMasterOp = endFrame;
    }
  }

  // Telegram sticker strict duration rules: Max 3 seconds (180 frames @ 60fps, 90 frames @ 30fps)
  const maxAllowedFrames = targetFps === 60 ? 180 : 90;
  let masterOp = options.masterDurationFrames || computedMasterOp;
  if (masterOp > maxAllowedFrames) {
    masterOp = maxAllowedFrames;
  }
  if (masterOp < 30) {
    masterOp = 30;
  }

  const masterAssets: any[] = [];
  const masterLayers: LottieLayer[] = [];
  const masterFontsList: any[] = [];
  const existingFontNames = new Set<string>();

  // 3. Process each sub-animation into an isolated Precomp Asset
  activeItems.forEach((item, itemIdx) => {
    const animClone: LottieAnimation = JSON.parse(JSON.stringify(item.animation));
    const prefix = `slot${itemIdx + 1}_`;
    const precompAssetId = `comp_tgs_mix_${itemIdx + 1}_${Date.now()}`;

    // A. Collect fonts
    if (animClone.fonts?.list) {
      for (const f of animClone.fonts.list) {
        if (!existingFontNames.has(f.fName)) {
          existingFontNames.add(f.fName);
          masterFontsList.push(f);
        }
      }
    }

    // B. Prefix and migrate sub-assets
    const subAssets = animClone.assets || [];
    for (const subAsset of subAssets) {
      const clonedSub = JSON.parse(JSON.stringify(subAsset));
      const oldId = clonedSub.id;
      const newId = `${prefix}${oldId}`;
      clonedSub.id = newId;

      // Update inner layers referencing sub-precomps or image assets
      if (Array.isArray(clonedSub.layers)) {
        for (const l of clonedSub.layers) {
          if (l.refId) {
            l.refId = `${prefix}${l.refId}`;
          }
        }
      }
      masterAssets.push(clonedSub);
    }

    // C. Prepare the sub-sticker layers inside the new Precomp Asset
    const localLayers: LottieLayer[] = [];
    const idMap = new Map<number, number>();
    let localCounter = 1;

    // Build index map
    for (const l of animClone.layers) {
      idMap.set(l.ind, localCounter++);
    }

    const subAnimDuration = Math.max(1, (animClone.op ?? 60) - (animClone.ip ?? 0));

    for (const l of animClone.layers) {
      const layerClone: LottieLayer = JSON.parse(JSON.stringify(l));
      layerClone.ind = idMap.get(layerClone.ind) || localCounter++;

      if (layerClone.parent != null && idMap.has(layerClone.parent)) {
        layerClone.parent = idMap.get(layerClone.parent);
      } else {
        delete layerClone.parent;
      }

      if ((layerClone as any).tp != null && idMap.has((layerClone as any).tp)) {
        (layerClone as any).tp = idMap.get((layerClone as any).tp);
      }

      if (layerClone.refId) {
        layerClone.refId = `${prefix}${layerClone.refId}`;
      }

      localLayers.push(layerClone);
    }

    // Push top-level asset
    masterAssets.push({
      id: precompAssetId,
      layers: localLayers,
    });

    // D. Create Precomposition Layer on Master Timeline
    const masterLayerInd = itemIdx + 1;
    const startFr = Math.max(0, item.startFrame || 0);
    const itemDur = item.durationFrames || subAnimDuration;
    
    // If looping is enabled, out point reaches the end of master timeline
    const isLooped = item.loop ?? true;
    const outFr = isLooped ? masterOp : Math.min(masterOp, startFr + itemDur);

    // Build Transform
    const ks: any = {
      a: { a: 0, k: [256, 256, 0] },
      p: { a: 0, k: [Math.round(item.posX), Math.round(item.posY), 0] },
      s: { a: 0, k: [Math.round(item.scale), Math.round(item.scale), 100] },
      r: { a: 0, k: Math.round(item.rotation) },
      o: { a: 0, k: Math.round(item.opacity) },
    };

    // Precomp layer definition
    const precompLayer: LottieLayer = {
      ind: masterLayerInd,
      ty: 0, // Precomp
      nm: item.name || `Sticker ${itemIdx + 1}`,
      refId: precompAssetId,
      w: 512,
      h: 512,
      ip: startFr,
      op: outFr,
      st: startFr,
      sr: 1,
      ks,
      ddd: 0,
    };

    // Handle seamless looping via Time Remapping (tm) if duration is less than master duration
    if (isLooped && itemDur < masterOp) {
      // Time remapping in Lottie specifies time in frames or seconds.
      // Standard: linear keyframes cycling from 0 to itemDur every cycle!
      const tmKeyframes: any[] = [];
      let currentCycleStart = startFr;
      while (currentCycleStart < masterOp) {
        const cycleEnd = Math.min(masterOp, currentCycleStart + itemDur);
        const playedFrames = cycleEnd - currentCycleStart;
        // Keyframe at start of cycle
        tmKeyframes.push({
          t: currentCycleStart,
          s: [0],
          h: 0,
        });
        // Keyframe at end of cycle
        tmKeyframes.push({
          t: cycleEnd,
          s: [playedFrames / (animClone.fr || 30)],
          h: 0,
        });
        currentCycleStart = cycleEnd;
      }

      if (tmKeyframes.length > 0) {
        (precompLayer as any).tm = {
          a: 1,
          k: tmKeyframes,
        };
      }
    }

    masterLayers.push(precompLayer);
  });

  // 4. Construct Final Master Lottie Animation
  const masterTitle = options.masterName?.trim() || `TGS_Mix_${activeItems.length}_Stickers`;

  const finalAnimation: LottieAnimation = {
    v: '5.7.4',
    fr: targetFps,
    ip: 0,
    op: masterOp,
    w: 512,
    h: 512,
    nm: masterTitle,
    ddd: 0,
    assets: masterAssets,
    layers: masterLayers,
  };

  if (masterFontsList.length > 0) {
    finalAnimation.fonts = {
      list: masterFontsList,
    };
  }

  const durationSec = Number((masterOp / targetFps).toFixed(2));

  return {
    animation: finalAnimation,
    totalFrames: masterOp,
    fps: targetFps,
    durationSeconds: durationSec,
    activeCount: activeItems.length,
  };
}
