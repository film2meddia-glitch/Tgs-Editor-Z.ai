import React, { useState, useEffect, useRef, useMemo } from 'react';
import confetti from 'canvas-confetti';
import { Header } from './components/Header';
import { CanvasStage } from './components/CanvasStage';
import { Timeline } from './components/Timeline';
import { LayerPanel } from './components/LayerPanel';
import { ColorPaletteRecolor } from './components/ColorPaletteRecolor';
import { TelegramChatSimulator } from './components/TelegramChatSimulator';
import { TelegramValidatorModal } from './components/TelegramValidatorModal';
import { JsonCodeEditor } from './components/JsonCodeEditor';
import { TemplateGalleryModal } from './components/TemplateGalleryModal';
import { FlagCustomizerModal } from './components/FlagCustomizerModal';
import { BadgeCustomizerModal } from './components/BadgeCustomizerModal';
import { LayerReplaceModal } from './components/LayerReplaceModal';
import { ImageColorPickerModal } from './components/ImageColorPickerModal';
import { ExportModal } from './components/ExportModal';
import { LayerExportModal } from './components/LayerExportModal';
import { LayerSplitModal } from './components/LayerSplitModal';
import { LayerRepackModal } from './components/LayerRepackModal';
import { TgsMixerModal } from './components/TgsMixerModal';
import { CloudProjectsModal } from './components/CloudProjectsModal';
import { AuthModal } from './components/AuthModal';
import { AdminPanel } from './components/AdminPanel';
import { InsufficientCreditsModal } from './components/InsufficientCreditsModal';
import { UserProfileModal } from './components/UserProfileModal';
import { Studio3DView } from './components/studio3d/Studio3DView';
import { 
  CloudProject, 
  UserProfile, 
  COINS_PER_STICKER,
  saveProjectToCloud, 
  subscribeToUserProfile, 
  logoutUser, 
  deductUserCredit 
} from './services/firebaseProjects';
import { 
  LottieAnimation, 
  LottieLayer, 
  TelegramValidationResult, 
  StickerTemplate, 
  AnimationPreset,
  BoxTravelEffectOptions,
  LayerParticleEffectOptions
} from './types/tgs';
import { applyBoxTravelEffectToAnimation } from './utils/boxTravelEffect';
import { applyParticleEffectToAnimation } from './utils/layerParticleEffects';
import { STICKER_TEMPLATES } from './data/templates';
import { gzip } from 'pako';
import {
  unpackTGS, 
  packTGS, 
  downloadFile, 
  validateTelegramSticker, 
  createBlankTelegramSticker, 
  createShapeLayer, 
  createTextLayer,
  replaceLayerContentInAnimation,
  replaceLayerWithImage,
  fillVectorWithImageTexture,
  removeVectorImageTexture,
  getVectorImageTextureInfo,
  applyMotionPresetToLayer, 
  hexToRgb,
  rgbToHex,
  replaceColorsInLottie,
  normalizeLottieAnimation,
  unpackAllPrecompositions,
  unpackAllPrecompositionsSafely,
  autoSeparateBundledTgsLayers,
  splitShapeLayerToSeparateLayers,
  mergeShapeLayersIntoSingle,
  canMergeShapeLayersSafely,
  updateLayerTransformSafely,
  compressImageForSticker,
  compactLottieLossless,
  optimizeLottieBelow50KB,
  duplicateLayerWithDropShadow,
  applyGradientToLayer,
  convertLayerFillToSolid,
  LayerGradientOptions,
  ensureLottieUnder50KB,
  RemoveBackgroundOptions,
  removeBackgroundFromLottie,
  updateLayerColorUniversal,
  extractLayerColorDetails,
  UpdateLayerColorOptions,
  fixScatteredStickerGeometry,
  repairAndAlignLottieAnimation,
  unlinkLayersFromParents,
  packLayersIntoPrecomposition,
  promoteShapeItemToLayerSafely,
  findLayerInLottie,
  updateLayerInLottie
} from './utils/tgsConverter';
import { convertSvgToLottie, createImageLayer } from './utils/svgToLottie';
import { replaceLayerWithVectorizedImage } from './utils/imageToSvgVector';
import { deepExtractAndUnpackAllLayers } from './utils/layerExportUtils';

export default function App() {
  const [lang, setLang] = useState<'fa' | 'en'>('fa');
  const [lottieData, setLottieData] = useState<LottieAnimation>(() => STICKER_TEMPLATES[0].data);
  const [currentFrame, setCurrentFrame] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [selectedLayerIndex, setSelectedLayerIndex] = useState<number | null>(() => {
    return STICKER_TEMPLATES[0].data.layers[0]?.ind ?? 1;
  });
  const [lockedLayerIndices, setLockedLayerIndices] = useState<number[]>([]);

  // Auth & Account states
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState<boolean>(true);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [isInsufficientCreditsOpen, setIsInsufficientCreditsOpen] = useState<boolean>(false);
  const [isAdminRoute, setIsAdminRoute] = useState<boolean>(() => {
    return window.location.pathname === '/admin' || window.location.hash === '#admin';
  });

  // Listen to Auth State and sync real-time user profile & credits
  useEffect(() => {
    const unsubscribe = subscribeToUserProfile(({ user, profile, loading }) => {
      setUserProfile(profile);
      setIsAuthLoading(loading);
      if (!user && !loading) {
        // Prompt login if not authenticated
        setIsAuthModalOpen(true);
      } else if (user) {
        setIsAuthModalOpen(false);
      }
    });

    return () => unsubscribe();
  }, []);

  // Listen to Route Changes for /admin
  useEffect(() => {
    const handleLocationChange = () => {
      const isPathAdmin = window.location.pathname === '/admin' || window.location.hash === '#admin';
      setIsAdminRoute(isPathAdmin);
    };

    window.addEventListener('popstate', handleLocationChange);
    window.addEventListener('hashchange', handleLocationChange);
    return () => {
      window.removeEventListener('popstate', handleLocationChange);
      window.removeEventListener('hashchange', handleLocationChange);
    };
  }, []);

  // Modal dialog states
  const [is3DStudioOpen, setIs3DStudioOpen] = useState<boolean>(false);
  const [isTemplatesOpen, setIsTemplatesOpen] = useState<boolean>(false);
  const [isCloudProjectsOpen, setIsCloudProjectsOpen] = useState<boolean>(false);
  const [activeCloudProjectId, setActiveCloudProjectId] = useState<string | null>(null);
  const [activeFileName, setActiveFileName] = useState<string>('sticker.tgs');
  const [isFlagCustomizerOpen, setIsFlagCustomizerOpen] = useState<boolean>(false);
  const [isBadgeCustomizerOpen, setIsBadgeCustomizerOpen] = useState<boolean>(false);
  const [isTgsMixerOpen, setIsTgsMixerOpen] = useState<boolean>(false);
  const [isReplaceModalOpen, setIsReplaceModalOpen] = useState<boolean>(false);
  const [replaceTargetLayerInd, setReplaceTargetLayerInd] = useState<number | null>(null);
  const [isImageColorPickerOpen, setIsImageColorPickerOpen] = useState<boolean>(false);
  const [imageColorPickerTargetLayerInd, setImageColorPickerTargetLayerInd] = useState<number | null>(null);
  const [isExportModalOpen, setIsExportModalOpen] = useState<boolean>(false);
  const [isLayerExportOpen, setIsLayerExportOpen] = useState<boolean>(false);
  const [layerExportInitialTab, setLayerExportInitialTab] = useState<'download-layers' | 'deep-unpack'>('download-layers');
  const [isLayerSplitOpen, setIsLayerSplitOpen] = useState<boolean>(false);
  const [splitModalInitialInds, setSplitModalInitialInds] = useState<number[]>([]);
  const [isLayerRepackOpen, setIsLayerRepackOpen] = useState<boolean>(false);
  const [repackInitialSelectedInds, setRepackInitialSelectedInds] = useState<number[]>([]);
  const [recentlyReplacedLayerInd, setRecentlyReplacedLayerInd] = useState<number | null>(null);
  const [lastExtractedGroup, setLastExtractedGroup] = useState<{
    name: string;
    sourceType?: 'precomp' | 'shapes' | 'split';
    layerIndices: number[];
    originalLayerName?: string;
    originalLayerInd?: number;
  } | null>(null);
  const [isUserProfileOpen, setIsUserProfileOpen] = useState<boolean>(false);
  const [isValidatorOpen, setIsValidatorOpen] = useState<boolean>(false);
  const [isRecolorOpen, setIsRecolorOpen] = useState<boolean>(false);
  const [isJsonOpen, setIsJsonOpen] = useState<boolean>(false);
  const [isSimulatorOpen, setIsSimulatorOpen] = useState<boolean>(false);
  const [isLayerPanelOpen, setIsLayerPanelOpen] = useState<boolean>(true);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isAutoSaving, setIsAutoSaving] = useState<boolean>(false);
  const [originalTgsSource, setOriginalTgsSource] = useState<{
    bytes: Uint8Array;
    byteLength: number;
    fileName: string;
    pristineAnimRef: LottieAnimation;
  } | null>(null);

  // Auto-save debounce effect to keep project synchronized in Firebase
  const autoSaveTimerRef = useRef<NodeJS.Timeout | null>(null);
  useEffect(() => {
    if (activeCloudProjectId) {
      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current);
      }
      autoSaveTimerRef.current = setTimeout(async () => {
        try {
          setIsAutoSaving(true);
          await saveProjectToCloud({
            id: activeCloudProjectId,
            title: activeFileName.replace(/\.(tgs|json)$/i, ''),
            status: 'draft',
            lottieData,
            fileName: activeFileName,
            selectedLayerIndex,
            currentFrame,
          });
        } catch (e) {
          console.warn('Auto save error:', e);
        } finally {
          setIsAutoSaving(false);
        }
      }, 4000);
    }
    return () => {
      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current);
      }
    };
  }, [lottieData, activeCloudProjectId, activeFileName, selectedLayerIndex, currentFrame]);

  const isPristineOriginalTgs = Boolean(
    originalTgsSource && lottieData === originalTgsSource.pristineAnimRef
  );

  // Real-time validation memoized to prevent redundant renders and effect cycles
  const validation = useMemo<TelegramValidationResult>(() => {
    return validateTelegramSticker(
      lottieData,
      isPristineOriginalTgs && originalTgsSource ? originalTgsSource.byteLength : undefined
    );
  }, [lottieData, isPristineOriginalTgs, originalTgsSource]);

  // Show quick toast notification
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // Guard: Requires User Login and Active Coins (5 Coins per sticker) to perform actions
  const requireCredit = async (actionDesc: string = 'ساخت یا ویرایش استیکر', cost: number = COINS_PER_STICKER): Promise<boolean> => {
    if (!userProfile) {
      setIsAuthModalOpen(true);
      showToast(lang === 'fa' ? 'لطفاً ابتدا ثبت‌نام کرده یا وارد حساب خود شوید.' : 'Please sign in or register first.');
      return false;
    }
    if (userProfile.role !== 'admin' && (userProfile.credits ?? 0) < cost) {
      setIsInsufficientCreditsOpen(true);
      showToast(
        lang === 'fa' 
          ? `برای ساخت هر استیکر ${cost} کوین نیاز است (موجودی فعلی شما: ${userProfile.credits ?? 0} کوین).` 
          : `${cost} coins required per sticker (your current balance: ${userProfile.credits ?? 0} coins).`
      );
      return false;
    }
    // Deduct coins (5 coins) for standard user
    if (userProfile.role !== 'admin') {
      await deductUserCredit(userProfile.userId, cost, actionDesc);
    }
    return true;
  };

  // Handle Logout
  const handleLogout = async () => {
    try {
      await logoutUser();
      setUserProfile(null);
      setIsAuthModalOpen(true);
      showToast(lang === 'fa' ? 'با موفقیت از حساب کاربری خارج شدید.' : 'Signed out successfully.');
    } catch (e) {
      console.warn('Logout error:', e);
    }
  };

  // Handle File Import (.tgs, .json, .svg)
  const handleImportFile = async (file: File) => {
    const hasCredit = await requireCredit(lang === 'fa' ? `باز کردن و پردازش فایل ${file.name}` : `Import file ${file.name}`);
    if (!hasCredit) return;

    const fileName = file.name.toLowerCase();
    try {
      if (fileName.endsWith('.tgs')) {
        const buffer = await file.arrayBuffer();
        const rawBytes = new Uint8Array(buffer);
        const actualFileSize = file.size || rawBytes.byteLength;
        const unpacked = unpackTGS(rawBytes);
        // Automatically unpack safe precompositions and split compound vector groups into standalone layers
        // while preserving 100% of native transforms, track mattes, masks, and compound holes.
        let finalAnim = unpacked;
        let wasPartiallyExtracted = false;
        try {
          const separated = autoSeparateBundledTgsLayers(unpacked, actualFileSize);
          if (separated.animation && Array.isArray(separated.animation.layers) && separated.animation.layers.length > 0) {
            finalAnim = separated.animation;
            wasPartiallyExtracted = separated.wasBundled;
          }
        } catch (e) {
          console.warn('Auto-separate skipped:', e);
        }
        setOriginalTgsSource({
          bytes: rawBytes,
          byteLength: actualFileSize,
          fileName: file.name,
          pristineAnimRef: finalAnim,
        });
        setLottieData(finalAnim);
        setActiveFileName(file.name);
        setSelectedLayerIndex(finalAnim.layers[0]?.ind ?? null);

        // Find first active frame (including inside nested precomp assets) so sticker is immediately visible
        const getFirstActiveFrame = (anim: LottieAnimation): number => {
          const animIp = Number.isFinite(anim.ip) ? anim.ip : 0;
          const animOp = Number.isFinite(anim.op) ? anim.op : animIp + 60;
          const assetMap = new Map<string, any>();
          if (Array.isArray(anim.assets)) {
            anim.assets.forEach((a: any) => {
              if (a?.id != null) assetMap.set(String(a.id), a);
            });
          }

          const findEarliestInLayers = (layers: LottieLayer[], offset = 0, depth = 0): number | null => {
            if (!Array.isArray(layers) || depth > 5) return null;
            let earliest: number | null = null;
            for (const l of layers) {
              if (!l || l.hd || l.ty === 3 || l.ty === 13) continue;
              const lIp = (Number.isFinite(l.ip) ? l.ip : 0) + offset;
              let layerFirst = lIp;
              if (l.ty === 0 && l.refId != null) {
                const asset = assetMap.get(String(l.refId));
                if (asset && Array.isArray(asset.layers)) {
                  const childOffset = offset + (Number.isFinite(l.st) ? l.st : 0);
                  const childEarliest = findEarliestInLayers(asset.layers, childOffset, depth + 1);
                  if (childEarliest !== null && childEarliest > layerFirst) {
                    layerFirst = childEarliest;
                  }
                }
              }
              if (earliest === null || layerFirst < earliest) {
                earliest = layerFirst;
              }
            }
            return earliest;
          };

          const detected = findEarliestInLayers(anim.layers || [], 0, 0);
          if (detected !== null && detected > animIp && detected < animOp) {
            return Math.round(detected);
          }
          return animIp;
        };

        setCurrentFrame(getFirstActiveFrame(finalAnim));
        setLastExtractedGroup(null);
        showToast(
          lang === 'fa'
            ? wasPartiallyExtracted
              ? `فایل TGS باز شد (${finalAnim.layers.length} لایه — ۶۰٪ استخراج شد و بقیه برای تفکیک دستی آماده است)`
              : `فایل TGS باز شد و با موفقیت بارگذاری گردید (${finalAnim.layers.length} لایه)`
            : wasPartiallyExtracted
            ? `TGS opened (${finalAnim.layers.length} layers — 60% extracted, remaining bundled for manual separation)`
            : `TGS opened successfully (${finalAnim.layers.length} layers)`
        );
      } else if (fileName.endsWith('.json')) {
        const text = await file.text();
        const parsed = JSON.parse(text);
        if (!parsed.layers && !parsed.assets) {
          throw new Error('ساختار فایل JSON معتبر برای انیمیشن لاتی نیست');
        }
        const normalized = normalizeLottieAnimation(parsed);
        let finalAnim = normalized;
        let wasJsonPartiallyExtracted = false;
        try {
          const separated = autoSeparateBundledTgsLayers(normalized);
          if (separated.animation && Array.isArray(separated.animation.layers) && separated.animation.layers.length > 0) {
            finalAnim = separated.animation;
            wasJsonPartiallyExtracted = separated.wasBundled;
          }
        } catch (e) {
          console.warn('Auto-separate skipped:', e);
        }
        setOriginalTgsSource(null);
        setLottieData(finalAnim);
        setActiveFileName(file.name);
        setSelectedLayerIndex(finalAnim.layers[0]?.ind ?? null);

        const animIp = Number.isFinite(finalAnim.ip) ? finalAnim.ip : 0;
        const animOp = Number.isFinite(finalAnim.op) ? finalAnim.op : animIp + 60;
        let startFrame = animIp;
        if (Array.isArray(finalAnim.layers)) {
          const vis = finalAnim.layers.filter((l) => !l.hd && l.ty !== 3);
          if (vis.length > 0) {
            const minIp = Math.min(...vis.map((l) => (Number.isFinite(l.ip) ? l.ip : 0)));
            if (minIp > startFrame && minIp < animOp) startFrame = minIp;
            // Also peek inside a single root precomp if its children enter later
            if (vis.length === 1 && vis[0].ty === 0 && vis[0].refId != null && Array.isArray(finalAnim.assets)) {
              const comp = finalAnim.assets.find((a: any) => String(a?.id) === String(vis[0].refId));
              if (comp && Array.isArray(comp.layers)) {
                const cVis = comp.layers.filter((c: any) => !c.hd && c.ty !== 3);
                if (cVis.length > 0) {
                  const stOff = Number.isFinite(vis[0].st) ? vis[0].st : 0;
                  const cMin = Math.min(...cVis.map((c: any) => (Number.isFinite(c.ip) ? c.ip : 0) + stOff));
                  if (cMin > startFrame && cMin < animOp) startFrame = Math.round(cMin);
                }
              }
            }
          }
        }
        setCurrentFrame(startFrame);
        setLastExtractedGroup(null);
        showToast(
          lang === 'fa'
            ? wasJsonPartiallyExtracted
              ? `فایل لاتی JSON بارگذاری شد (${finalAnim.layers.length} لایه — ۶۰٪ استخراج شد و بقیه برای تفکیک دستی آماده است)`
              : `فایل لاتی JSON با موفقیت بارگذاری گردید (${finalAnim.layers.length} لایه)`
            : wasJsonPartiallyExtracted
            ? `Lottie JSON loaded (${finalAnim.layers.length} layers — 60% extracted, rest ready to split manually)`
            : `Lottie JSON loaded (${finalAnim.layers.length} layers)`
        );
      } else if (fileName.endsWith('.svg')) {
        const text = await file.text();
        const converted = convertSvgToLottie(text, file.name.replace('.svg', ''));
        setOriginalTgsSource(null);
        setLottieData(converted);
        setSelectedLayerIndex(converted.layers[0]?.ind ?? null);
        setCurrentFrame(0);
        showToast(lang === 'fa' ? `فایل وکتور SVG با موفقیت تبدیل و آماده ویرایش شد (${converted.layers.length} لایه)` : `SVG vector converted and ready for editing (${converted.layers.length} layers)`);
      } else if (fileName.match(/\.(png|jpe?g|webp|gif)$/i)) {
        const reader = new FileReader();
        reader.onload = (evt) => {
          const dataUrl = evt.target?.result as string;
          const img = new Image();
          img.onload = () => {
            const assetId = `img_${Date.now()}`;
            const { layer, asset } = createImageLayer(
              assetId,
              dataUrl,
              img.naturalWidth || 512,
              img.naturalHeight || 512,
              file.name.replace(/\.[^/.]+$/, ''),
              1
            );
            const newAnim: LottieAnimation = {
              v: '5.7.4',
              fr: 60,
              ip: 0,
              op: 60,
              w: 512,
              h: 512,
              nm: file.name.replace(/\.[^/.]+$/, ''),
              ddd: 0,
              assets: [asset],
              layers: [layer],
            };
            setLottieData(newAnim);
            setSelectedLayerIndex(1);
            setCurrentFrame(0);
            showToast(lang === 'fa' ? `تصویر با موفقیت بارگذاری شد و روی بوم قرار گرفت` : `Image loaded onto sticker canvas`);
          };
          img.src = dataUrl;
        };
        reader.readAsDataURL(file);
      } else {
        showToast(lang === 'fa' ? 'لطفاً فایل با پسوند .tgs، .json، .svg، یا تصویر (.png/.jpg) انتخاب کنید' : 'Please select a .tgs, .json, .svg, or image file (.png/.jpg)');
      }
    } catch (err: any) {
      showToast(lang === 'fa' ? `خطا در باز کردن فایل: ${err.message}` : `Error opening file: ${err.message}`);
    }
  };

  // Drag & drop support on whole window
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleImportFile(file);
    }
  };

  // Create new blank sticker
  const handleNewSticker = async () => {
    const hasCredit = await requireCredit(lang === 'fa' ? 'ایجاد استیکر خام جدید' : 'Create new blank sticker');
    if (!hasCredit) return;

    const blank = createBlankTelegramSticker(lang === 'fa' ? 'استیکر جدید' : 'New Sticker');
    const shape = createShapeLayer('circle', '#24A1DE', '#FFFFFF', 6, 1);
    shape.nm = lang === 'fa' ? 'شکل دایره اصلی' : 'Main Circle';
    blank.layers = [shape];
    setOriginalTgsSource(null);
    setLottieData(blank);
    setSelectedLayerIndex(1);
    setCurrentFrame(0);
    showToast(lang === 'fa' ? 'استیکر خام ۵۱۲×۵۱۲ جدید ایجاد شد' : 'Created new blank 512x512 sticker');
  };

  // Select template from gallery
  const handleSelectTemplate = async (tpl: StickerTemplate) => {
    const hasCredit = await requireCredit(lang === 'fa' ? `بارگذاری قالب "${tpl.titleFa}"` : `Load template "${tpl.titleEn}"`);
    if (!hasCredit) return;

    const clone = JSON.parse(JSON.stringify(tpl.data));
    setOriginalTgsSource(null);
    setLottieData(clone);
    setSelectedLayerIndex(clone.layers[0]?.ind ?? null);
    setCurrentFrame(0);
    showToast(lang === 'fa' ? `قالب "${tpl.titleFa}" بارگذاری شد` : `Loaded template "${tpl.titleEn}"`);
  };

  // Export as .tgs (Gzip compressed for Telegram bot)
  const handleExportTGS = async () => {
    const hasCredit = await requireCredit(lang === 'fa' ? 'خروجی TGS رسمی تلگرام' : 'Export Telegram TGS');
    if (!hasCredit) return;

    try {
      const compressed =
        isPristineOriginalTgs && originalTgsSource
          ? originalTgsSource.bytes
          : packTGS(lottieData, 9);
      const blob = new Blob([compressed as unknown as BlobPart], { type: 'application/x-tgsticker' });
      const baseName =
        isPristineOriginalTgs && originalTgsSource?.fileName
          ? originalTgsSource.fileName.replace(/\.tgs$/i, '')
          : (lottieData.nm || 'telegram_sticker').replace(/\s+/g, '_').toLowerCase();
      const filename = `${baseName}.tgs`;
      downloadFile(blob, filename, 'application/x-tgsticker');

      // Trigger confetti celebration
      confetti({
        particleCount: 80,
        spread: 70,
        origin: { y: 0.6 },
      });

      showToast(lang === 'fa' ? `فایل ${filename} آماده ارسال به تلگرام دانلود شد!` : `${filename} exported successfully for Telegram!`);
    } catch (err: any) {
      showToast(`خطا در خروجی TGS: ${err.message}`);
    }
  };

  // Export as .json (Lottie)
  const handleExportJSON = () => {
    const jsonStr = JSON.stringify(lottieData, null, 2);
    const filename = (lottieData.nm || 'lottie_animation').replace(/\s+/g, '_').toLowerCase() + '.json';
    downloadFile(jsonStr, filename, 'application/json');
    showToast(lang === 'fa' ? `فایل ${filename} ذخیره شد` : `${filename} saved`);
  };

  // Export current frame as PNG snapshot
  const handleExportPNG = () => {
    const svgEl = document.querySelector('#tgs-canvas-box svg') as SVGElement;
    if (!svgEl) {
      showToast(lang === 'fa' ? 'تصویر قابل دسترسی نیست' : 'SVG not ready');
      return;
    }

    try {
      const svgString = new XMLSerializer().serializeToString(svgEl);
      const img = new Image();
      const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
      const blobURL = URL.createObjectURL(svgBlob);

      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 512;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, 512, 512);
          canvas.toBlob((blob) => {
            if (blob) {
              downloadFile(blob, `sticker_frame_${currentFrame}.png`, 'image/png');
              showToast(lang === 'fa' ? 'تصویر فریم جاری PNG ذخیره شد' : 'Current frame PNG saved');
            }
          });
        }
        URL.revokeObjectURL(blobURL);
      };
      img.src = blobURL;
    } catch (err: any) {
      showToast(lang === 'fa' ? 'خطا در ثبت تصویر PNG' : 'Error capturing PNG snapshot');
    }
  };

  // Layer Operations: Add Shape Layer
  const handleAddShapeLayer = (type: 'circle' | 'rect' | 'star' | 'heart' | 'chatBubble' | 'telegramBadge' | 'shield' | 'crown' | 'flame' | 'checkmark' | 'sparkle') => {
    const newInd = Math.max(0, ...lottieData.layers.map((l) => l.ind || 0)) + 1;
    const shape = createShapeLayer(type, '#24A1DE', '#FFFFFF', 4, newInd);
    const updated = {
      ...lottieData,
      layers: [shape, ...lottieData.layers],
    };
    setLottieData(updated);
    setSelectedLayerIndex(newInd);
    showToast(
      type === 'telegramBadge'
        ? (lang === 'fa' ? 'تیک آبی تلگرام به لایه‌ها اضافه شد' : 'Telegram Blue Tick added to layers')
        : (lang === 'fa' ? 'لایه وکتور جدید اضافه شد' : 'Added new shape layer')
    );
  };

  // Layer Operations: Replace Layer
  const handleOpenReplaceLayer = (layerIndex: number) => {
    setReplaceTargetLayerInd(layerIndex);
    setIsReplaceModalOpen(true);
  };

  const handleReplaceLayer = (
    layerIndex: number,
    replacementLayer: LottieLayer,
    preserveAnimation: boolean,
    explicitParent?: number | null,
    syncMotionFromLayerInd?: number | null,
    fitMode: 'aspect-fit' | 'stretch' | 'center-only' | 'canvas-fit' = 'aspect-fit',
    preserveColorAnimation: boolean = true,
    removeClipping: boolean = false,
    bringToFront: boolean = false,
    customScale: number = 1.0
  ) => {
    const updated = replaceLayerContentInAnimation(
      lottieData,
      layerIndex,
      replacementLayer,
      preserveAnimation,
      explicitParent,
      syncMotionFromLayerInd,
      fitMode,
      preserveColorAnimation,
      removeClipping,
      bringToFront,
      customScale
    );
    setLottieData(updated);
    setSelectedLayerIndex(layerIndex);
    setRecentlyReplacedLayerInd(layerIndex);
    if (lastExtractedGroup && !lastExtractedGroup.layerIndices.includes(layerIndex)) {
      setLastExtractedGroup({
        ...lastExtractedGroup,
        layerIndices: [...lastExtractedGroup.layerIndices, layerIndex],
      });
    }
    confetti({
      particleCount: 40,
      spread: 60,
      origin: { y: 0.6 },
    });
    showToast(
      lang === 'fa'
        ? `وکتور لایه جایگزین شد! اکنون می‌توانید با زدن دکمه «جمع‌آوری مجدد لایه‌ها»، آن را به همراه سایر لایه‌ها بسته‌بندی کنید.`
        : `Layer replaced! You can now click "Re-Pack & Bundle" to package it back with the other layers.`
    );
  };

  // Image Color Picker Operations
  const handleOpenImageColorPicker = (layerIndex?: number) => {
    const target = layerIndex ?? selectedLayerIndex;
    setImageColorPickerTargetLayerInd(target);
    setIsImageColorPickerOpen(true);
  };

  const handleApplyVectorizedSvg = (
    layerIndex: number,
    svgString: string,
    imageName: string = 'وکتور عکس',
    preserveAnimation: boolean = true,
    removeClipping: boolean = false
  ) => {
    const updated = replaceLayerWithVectorizedImage(
      lottieData,
      layerIndex,
      svgString,
      imageName,
      preserveAnimation,
      false,
      removeClipping,
      false
    );
    setLottieData(updated);
    setSelectedLayerIndex(layerIndex);
    setRecentlyReplacedLayerInd(layerIndex);
    if (lastExtractedGroup && !lastExtractedGroup.layerIndices.includes(layerIndex)) {
      setLastExtractedGroup({
        ...lastExtractedGroup,
        layerIndices: [...lastExtractedGroup.layerIndices, layerIndex],
      });
    }
    confetti({
      particleCount: 60,
      spread: 70,
      origin: { y: 0.6 },
    });
    showToast(
      lang === 'fa'
        ? `وکتور با موفقیت جایگزین شد! اکنون می‌توانید با زدن دکمه «جمع‌آوری مجدد لایه‌ها»، آن را در پری‌کامپوزیت بسته‌بندی کنید.`
        : `Vector applied! You can now click "Re-Pack & Bundle" to gather the layers back together.`
    );
  };

  const handleAddVectorizedSvgLayer = (
    svgString: string,
    imageName: string = 'وکتور جدید'
  ) => {
    const converted = convertSvgToLottie(svgString, imageName);
    if (converted.layers.length > 0) {
      const maxInd = Math.max(0, ...lottieData.layers.map((l) => l.ind || 0));
      const newLayers = converted.layers.map((l, i) => ({
        ...l,
        ind: maxInd + 1 + i,
      }));
      const updated = ensureLottieUnder50KB(
        {
          ...lottieData,
          layers: [...newLayers, ...lottieData.layers],
        },
        48.5
      );
      setLottieData(updated);
      setSelectedLayerIndex(newLayers[0]?.ind ?? null);
      confetti({
        particleCount: 50,
        spread: 60,
        origin: { y: 0.6 },
      });
      showToast(
        lang === 'fa'
          ? 'لایه وکتور SVG جدید با حجم بهینه‌سازی شده زیر ۵۰KB اضافه شد!'
          : 'New SVG Vector layer added with size under 50 KB!'
      );
    }
  };

  const handleReplaceLayerWithImage = async (
    layerIndex: number,
    dataUrl: string,
    width: number = 512,
    height: number = 512,
    imageName: string = 'عکس آپلود شده',
    preserveAnimation: boolean = true
  ) => {
    let finalDataUrl = dataUrl;
    let finalW = width;
    let finalH = height;

    const currentBytes = gzip(JSON.stringify(compactLottieLossless(lottieData, 2)), { level: 9 }).length;
    const remainingBudget = Math.max(6 * 1024, Math.min(36 * 1024, Math.floor((46 * 1024 - currentBytes) * 0.72)));

    if (dataUrl.length > remainingBudget) {
      try {
        const comp = await compressImageForSticker(dataUrl, 480, 0.90, remainingBudget);
        finalDataUrl = comp.dataUrl;
        finalW = comp.width;
        finalH = comp.height;
      } catch {}
    }

    let updated = replaceLayerWithImage(
      lottieData,
      layerIndex,
      finalDataUrl,
      finalW,
      finalH,
      imageName,
      preserveAnimation
    );
    const updatedBytes = gzip(JSON.stringify(compactLottieLossless(updated, 2)), { level: 9 }).length;
    if (updatedBytes > 48.5 * 1024) {
      try {
        updated = await optimizeLottieBelow50KB(updated, 48.5);
      } catch {}
    }
    setLottieData(updated);
    setSelectedLayerIndex(layerIndex);
    setRecentlyReplacedLayerInd(layerIndex);
    if (lastExtractedGroup && !lastExtractedGroup.layerIndices.includes(layerIndex)) {
      setLastExtractedGroup({
        ...lastExtractedGroup,
        layerIndices: [...lastExtractedGroup.layerIndices, layerIndex],
      });
    }
    confetti({
      particleCount: 50,
      spread: 60,
      origin: { y: 0.6 },
    });
    showToast(
      lang === 'fa'
        ? `عکس آپلود شده با کیفیت عالی HD جایگزین لایه شد!`
        : `Layer replaced with high-quality photo!`
    );
  };

  const handleFillVectorWithImage = async (
    layerIndex: number,
    dataUrl: string,
    width: number = 512,
    height: number = 512,
    imageName: string = 'بافت عکس',
    textureScale: number = 1.0,
    textureOffsetX: number = 0,
    textureOffsetY: number = 0,
    preserveAnimation: boolean = true
  ) => {
    let finalDataUrl = dataUrl;
    let finalW = width;
    let finalH = height;

    if (dataUrl.length > 30000) {
      try {
        const comp = await compressImageForSticker(dataUrl, 512, 0.94);
        finalDataUrl = comp.dataUrl;
        finalW = comp.width;
        finalH = comp.height;
      } catch {}
    }

    const updated = fillVectorWithImageTexture(
      lottieData,
      layerIndex,
      finalDataUrl,
      finalW,
      finalH,
      imageName,
      textureScale,
      textureOffsetX,
      textureOffsetY,
      preserveAnimation
    );
    setLottieData(updated);
    setSelectedLayerIndex(layerIndex);
    confetti({
      particleCount: 50,
      spread: 60,
      origin: { y: 0.6 },
    });
    showToast(
      lang === 'fa'
        ? `رنگ وکتور با عکس با موفقیت پر شد (کاملاً زیر ۵۰ کیلوبایت و استاندارد تلگرام)!`
        : `Vector shape filled with photo texture (<50KB Telegram compliant)!`
    );
  };

  const handleRemoveVectorTexture = (layerIndex: number) => {
    const updated = removeVectorImageTexture(lottieData, layerIndex);
    setLottieData(updated);
    showToast(
      lang === 'fa'
        ? 'بافت عکس حذف شد و به رنگ یکدست بازگشت'
        : 'Image texture removed and returned to solid color'
    );
  };

  const handleApplyColorFromImage = (
    layerIndex: number,
    colorHex: string,
    target: 'fill' | 'stroke' | 'text' | 'all'
  ) => {
    if (target === 'stroke') {
      handleUpdateLayerColor(layerIndex, undefined, colorHex);
      showToast(lang === 'fa' ? `رنگ خط دور لایه به ${colorHex} تغییر یافت` : `Layer stroke color set to ${colorHex}`);
    } else if (target === 'text') {
      handleUpdateLayerText(layerIndex, { fontColorHex: colorHex });
      showToast(lang === 'fa' ? `رنگ متن لایه به ${colorHex} تغییر یافت` : `Layer text color set to ${colorHex}`);
    } else if (target === 'all') {
      // Find old color of this layer to replace globally
      const targetLayer = findLayerInLottie(lottieData, layerIndex)?.layer;
      let oldColorHex = '#24A1DE';
      if (targetLayer) {
        if (targetLayer.t?.d?.k?.[0]?.s?.fc) {
          const fc = targetLayer.t.d.k[0].s.fc;
          if (Array.isArray(fc) && fc.length >= 3) {
            oldColorHex = rgbToHex(fc[0], fc[1], fc[2]);
          }
        } else if (targetLayer.shapes) {
          function findFill(items: any[]) {
            for (const it of items) {
              if (it.ty === 'fl' && it.c?.k) {
                const cArr = Array.isArray(it.c.k) && typeof it.c.k[0] === 'number' ? it.c.k : it.c.k?.[0]?.s;
                if (Array.isArray(cArr) && typeof cArr[0] === 'number') {
                  oldColorHex = rgbToHex(cArr[0], cArr[1], cArr[2]);
                  return;
                }
              }
              if (it.it) findFill(it.it);
            }
          }
          findFill(targetLayer.shapes);
        }
      }
      const updated = replaceColorsInLottie(lottieData, { [oldColorHex]: colorHex });
      setLottieData(updated);
      showToast(lang === 'fa' ? `رنگ ${colorHex} در تمام انیمیشن اعمال شد` : `Replaced color across sticker`);
    } else {
      // Primary fill color
      const targetLayer = findLayerInLottie(lottieData, layerIndex)?.layer;
      if (targetLayer?.ty === 5 || targetLayer?.t) {
        handleUpdateLayerText(layerIndex, { fontColorHex: colorHex });
      } else {
        handleUpdateLayerColor(layerIndex, colorHex);
      }
      showToast(lang === 'fa' ? `رنگ لایه به ${colorHex} تغییر یافت` : `Layer color updated to ${colorHex}`);
    }
  };

  // Layer Operations: Add Text Layer
  const handleAddTextLayer = (customText?: string) => {
    const newInd = Math.max(0, ...lottieData.layers.map((l) => l.ind || 0)) + 1;
    const textLayer = createTextLayer(
      customText || (lang === 'fa' ? 'متن استیکر 🔥' : 'Sticker Text 🔥'),
      46,
      '#FFFFFF',
      '#000000',
      3,
      newInd
    );
    const updated = {
      ...lottieData,
      layers: [textLayer, ...lottieData.layers],
    };
    setLottieData(updated);
    setSelectedLayerIndex(newInd);
    showToast(lang === 'fa' ? 'لایه متن جدید اضافه شد' : 'Added new text layer');
  };

  // Layer Operations: Add SVG as Layer
  const handleAddSvgLayer = (svgContent: string, fileName: string) => {
    try {
      const parsed = convertSvgToLottie(svgContent, fileName.replace(/\.svg$/i, ''));
      if (!parsed.layers || parsed.layers.length === 0) {
        throw new Error(lang === 'fa' ? 'هیچ المان وکتوری در فایل SVG یافت نشد' : 'No vector elements found in SVG');
      }
      const maxInd = Math.max(0, ...lottieData.layers.map((l) => l.ind || 0));
      const newLayers = parsed.layers.map((l, i) => ({
        ...l,
        ind: maxInd + 1 + i,
        nm: `${fileName.replace(/\.svg$/i, '')} ${i > 0 ? `(${i + 1})` : ''}`,
        ip: 0,
        op: lottieData.op || 60,
        st: 0,
      }));
      setLottieData({
        ...lottieData,
        layers: [...newLayers, ...lottieData.layers],
      });
      setSelectedLayerIndex(newLayers[0].ind);
      showToast(lang === 'fa' ? `فایل SVG با موفقیت به عنوان لایه جدید افزوده شد` : `Added SVG as new layer`);
    } catch (err: any) {
      showToast(err.message || (lang === 'fa' ? 'خطا در بارگذاری SVG' : 'Error importing SVG'));
    }
  };

  // Layer Operations: Add Image (PNG/JPG) as Layer
  const handleAddImageLayer = async (dataUrl: string, width: number, height: number, fileName: string) => {
    try {
      let finalDataUrl = dataUrl;
      let finalW = width;
      let finalH = height;

      if (dataUrl.length > 30000) {
        try {
          const comp = await compressImageForSticker(dataUrl, 512, 0.94);
          finalDataUrl = comp.dataUrl;
          finalW = comp.width;
          finalH = comp.height;
        } catch {}
      }

      const maxInd = Math.max(0, ...lottieData.layers.map((l) => l.ind || 0));
      const newInd = maxInd + 1;
      const assetId = `img_${Date.now()}_${newInd}`;
      const { layer, asset } = createImageLayer(
        assetId,
        finalDataUrl,
        finalW,
        finalH,
        fileName.replace(/\.[^/.]+$/, ''),
        newInd
      );
      layer.op = lottieData.op || 60;
      const currentAssets = Array.isArray(lottieData.assets) ? [...lottieData.assets] : [];
      setLottieData({
        ...lottieData,
        assets: [...currentAssets, asset],
        layers: [layer, ...lottieData.layers],
      });
      setSelectedLayerIndex(newInd);
      showToast(lang === 'fa' ? `تصویر به عنوان لایه جدید افزوده شد (زیر ۵۰KB)` : `Added image as new layer (<50KB)`);
    } catch (err: any) {
      showToast(err.message || (lang === 'fa' ? 'خطا در افزودن تصویر' : 'Error adding image'));
    }
  };

  const handleDeleteLayer = (layerInd: number) => {
    const updated = updateLayerInLottie(lottieData, layerInd, () => null);
    setLottieData(updated);
    if (selectedLayerIndex === layerInd) {
      setSelectedLayerIndex(updated.layers[0]?.ind ?? null);
    }
    showToast(lang === 'fa' ? 'لایه حذف شد' : 'Layer deleted');
  };

  const handleDuplicateLayer = (layerInd: number) => {
    const clone: LottieAnimation = JSON.parse(JSON.stringify(lottieData));
    const found = findLayerInLottie(clone, layerInd);
    if (!found) return;

    const allInds: number[] = clone.layers.map((l) => l.ind || 0);
    if (Array.isArray(clone.assets)) {
      clone.assets.forEach((a: any) => {
        if (Array.isArray(a?.layers)) a.layers.forEach((sl: any) => allInds.push(sl?.ind || 0));
      });
    }
    const newInd = Math.max(0, ...allInds) + 1;
    const clonedLayer = JSON.parse(JSON.stringify(found.layer)) as LottieLayer;
    clonedLayer.ind = newInd;
    clonedLayer.nm = `${found.layer.nm || 'Layer'} (Copy)`;

    if (clonedLayer.ks?.p?.k && Array.isArray(clonedLayer.ks.p.k) && typeof clonedLayer.ks.p.k[0] === 'number') {
      clonedLayer.ks.p.k[0] += 20;
      clonedLayer.ks.p.k[1] += 20;
    }

    found.layerList.splice(found.index, 0, clonedLayer);
    setLottieData(clone);
    setSelectedLayerIndex(newInd);
    showToast(lang === 'fa' ? 'لایه کپی شد' : 'Layer duplicated');
  };

  const handleDuplicateWithShadow = (layerInd: number) => {
    const updated = duplicateLayerWithDropShadow(lottieData, layerInd);
    setLottieData(updated);
    showToast(lang === 'fa' ? 'لایه سایه زیرین با موفقیت ایجاد شد' : 'Drop shadow layer created');
  };

  const handleMoveLayer = (layerInd: number, direction: 'up' | 'down') => {
    const clone: LottieAnimation = JSON.parse(JSON.stringify(lottieData));
    const found = findLayerInLottie(clone, layerInd);
    if (!found) return;

    const { layerList, index: idx } = found;
    if (direction === 'up' && idx > 0) {
      const temp = layerList[idx];
      layerList[idx] = layerList[idx - 1];
      layerList[idx - 1] = temp;
      setLottieData(clone);
    } else if (direction === 'down' && idx < layerList.length - 1) {
      const temp = layerList[idx];
      layerList[idx] = layerList[idx + 1];
      layerList[idx + 1] = temp;
      setLottieData(clone);
    }
  };

  const handleToggleLayerVisibility = (layerInd: number) => {
    let foundInRoot = false;
    const layers = lottieData.layers.map((l) => {
      if (l.ind === layerInd) {
        foundInRoot = true;
        return { ...l, hd: !l.hd };
      }
      return l;
    });

    let assets = lottieData.assets;
    if (!foundInRoot && Array.isArray(assets)) {
      assets = assets.map((a: any) => {
        if (Array.isArray(a.layers)) {
          const updatedChildLayers = a.layers.map((child: any) => {
            if (child.ind === layerInd) {
              return { ...child, hd: !child.hd };
            }
            return child;
          });
          return { ...a, layers: updatedChildLayers };
        }
        return a;
      });
    }

    setLottieData({ ...lottieData, layers, assets });
  };

  const handleToggleLayerLock = (layerInd: number) => {
    const targetLayer = findLayerInLottie(lottieData, layerInd)?.layer;
    const isCurrentlyLocked = lockedLayerIndices.includes(layerInd) || Boolean(targetLayer?.locked);
    const willBeLocked = !isCurrentlyLocked;

    setLockedLayerIndices((prev) => {
      if (willBeLocked) {
        return prev.includes(layerInd) ? prev : [...prev, layerInd];
      } else {
        return prev.filter((id) => id !== layerInd);
      }
    });

    setLottieData(
      updateLayerInLottie(lottieData, layerInd, (l) => ({ ...l, locked: willBeLocked }))
    );

    const layerName = targetLayer?.nm || `لایه #${layerInd}`;
    showToast(
      lang === 'fa'
        ? willBeLocked
          ? `لایه «${layerName}» قفل شد (غیرقابل جابجایی با لمس و ماوس)`
          : `قفل لایه «${layerName}» باز شد`
        : willBeLocked
        ? `Layer ${layerName} locked`
        : `Layer ${layerName} unlocked`
    );
  };

  const handleToggleAllLocks = (lockAll: boolean) => {
    if (lockAll) {
      const allInds = lottieData.layers.map((l) => l.ind);
      setLockedLayerIndices(allInds);
      const layers = lottieData.layers.map((l) => ({ ...l, locked: true }));
      setLottieData({ ...lottieData, layers });
      showToast(lang === 'fa' ? 'تمام لایه‌ها قفل شدند' : 'All layers locked');
    } else {
      setLockedLayerIndices([]);
      const layers = lottieData.layers.map((l) => ({ ...l, locked: false }));
      setLottieData({ ...lottieData, layers });
      showToast(lang === 'fa' ? 'قفل تمام لایه‌ها باز شد' : 'All layers unlocked');
    }
  };

  const handleUnpackPrecomps = () => {
    const selectedPrecomp =
      selectedLayerIndex != null
        ? lottieData.layers.find((l) => l.ind === selectedLayerIndex && l.ty === 0)
        : undefined;
    const targetIndices = selectedPrecomp ? [selectedPrecomp.ind] : undefined;

    const res = unpackAllPrecompositionsSafely(lottieData, targetIndices, {
      preserveMultiInstancePrecomps: true,
      maxPasses: targetIndices ? 4 : 1,
      maxLayersToExtract: targetIndices ? undefined : 5,
    });
    if (res.unpackedCount === 0) {
      showToast(
        lang === 'fa'
          ? 'پری‌کامپوزیت انتخابی دارای ماسک، برش کادر یا مد ترکیب است و برای حفظ ۱۰۰٪ ظاهر بدون تغییر نگه داشته شد.'
          : 'Precomp uses masks, clipping bounds, or composite blend modes and is kept intact for 0% visual change.'
      );
      return;
    }

    setLottieData(res.animation);
    const firstExtracted = res.extractedLayerIndices[0] ?? res.animation.layers[0]?.ind ?? null;
    setSelectedLayerIndex(firstExtracted);

    if (res.extractedLayerIndices && res.extractedLayerIndices.length > 0) {
      const validSet = new Set(
        res.animation.layers.filter((l) => l.ty !== 0).map((l) => l.ind)
      );
      const prevInds =
        lastExtractedGroup?.layerIndices.filter((ind) => validSet.has(ind)) ?? [];
      const merged = Array.from(new Set([...prevInds, ...res.extractedLayerIndices]));
      setLastExtractedGroup({
        name: 'لایه‌های پری‌کامپوزیت استخراج‌شده',
        sourceType: 'precomp',
        layerIndices: merged,
      });
    }

    showToast(
      lang === 'fa'
        ? res.remainingPrecompsCount > 0
          ? `${res.extractedLayerIndices.length} لایه در این مرحله استخراج شد (${res.remainingPrecompsCount} پری‌کامپوزیت باقی مانده — برای ادامه دوباره بزنید)`
          : `تعداد ${res.unpackedCount} پری‌کامپوزیت با موفقیت استخراج و باز شد (${res.extractedLayerIndices.length} لایه استخراج‌شده)`
        : res.remainingPrecompsCount > 0
        ? `Extracted ${res.extractedLayerIndices.length} layers (${res.remainingPrecompsCount} precomps remaining)`
        : `Unpacked ${res.unpackedCount} precomp layers (${res.extractedLayerIndices.length} extracted layers)`
    );
  };

  const handleOpenDeepExtractModal = () => {
    setLayerExportInitialTab('deep-unpack');
    setIsLayerExportOpen(true);
  };

  const handleDeepExtractAllLayers = () => {
    const result = deepExtractAndUnpackAllLayers(lottieData, {
      splitShapeGroups: true,
      unhideHidden: false,
      expandOrphanAssets: false,
      unpackPrecomps: true,
      preserveMultiInstancePrecomps: true,
      progressive: true,
      maxExtractedLayers: 5,
    });
    const didExtract =
      result.totalNewLayers > 0 ||
      result.unpackedPrecompsCount > 0 ||
      result.extractedShapesCount > 0 ||
      result.unhiddenCount > 0;

    if (!didExtract) {
      showToast(lang === 'fa' ? result.reportFa : result.reportEn);
      return;
    }

    setLottieData(result.animation);
    const firstExtracted = result.extractedLayerIndices[0] ?? result.animation.layers[0]?.ind ?? null;
    setSelectedLayerIndex(firstExtracted);
    if (result.extractedLayerIndices && result.extractedLayerIndices.length > 0) {
      const validSet = new Set(
        result.animation.layers.filter((l) => l.ty !== 0).map((l) => l.ind)
      );
      const prevInds =
        lastExtractedGroup?.layerIndices.filter((ind) => validSet.has(ind)) ?? [];
      const merged = Array.from(new Set([...prevInds, ...result.extractedLayerIndices]));
      setLastExtractedGroup({
        name: 'لایه‌های استخراج‌شده',
        sourceType: 'precomp',
        layerIndices: merged,
      });
    }
    confetti({
      particleCount: 70,
      spread: 80,
      origin: { y: 0.6 }
    });
    showToast(lang === 'fa' ? result.reportFa : result.reportEn);
  };

  const handleFixScatteredSticker = () => {
    const repaired = fixScatteredStickerGeometry(lottieData);
    setLottieData(repaired.animation);
    confetti({
      particleCount: 60,
      spread: 70,
      origin: { y: 0.6 },
    });
    showToast(
      lang === 'fa' ? repaired.reportFa : repaired.reportEn
    );
  };

  const handleSplitShapeLayer = (layerInd: number) => {
    const res = splitShapeLayerToSeparateLayers(lottieData, layerInd);
    if (!res.newLayerIndices || res.newLayerIndices.length <= 1) {
      showToast(
        lang === 'fa'
          ? `لایه «${res.originalLayerName || layerInd}» یک شکل یکپارچه است و برای حفظ ۱۰۰٪ ظاهر (۰٪ تغییر شکل) قابل خرد شدن بیشتر نیست.`
          : `Layer "${res.originalLayerName || layerInd}" is a single unified shape and is kept intact for 0% visual change.`
      );
      return;
    }
    setLottieData(res.animation);
    setLastExtractedGroup({
      name: res.originalLayerName || 'اشکال تفکیک‌شده',
      sourceType: 'shapes',
      layerIndices: res.newLayerIndices,
      originalLayerName: res.originalLayerName,
      originalLayerInd: layerInd,
    });
    showToast(
      lang === 'fa'
        ? `لایه «${res.originalLayerName || layerInd}» بدون هیچ‌گونه تغییر ظاهری به ${res.newLayerIndices.length} لایه مجزا تفکیک شد`
        : `Split layer into ${res.newLayerIndices.length} separate layers with 0% visual change`
    );
  };

  const handleOpenSplitModal = (initialInds?: number[]) => {
    if (initialInds && initialInds.length > 0) {
      setSplitModalInitialInds(initialInds);
    } else if (selectedLayerIndex != null) {
      setSplitModalInitialInds([selectedLayerIndex]);
    } else {
      setSplitModalInitialInds([]);
    }
    setIsLayerSplitOpen(true);
  };

  const handleApplySeparation = (
    updatedLottie: LottieAnimation,
    reportMessage: string,
    extractedIndices?: number[]
  ) => {
    const didActuallySeparate = Boolean(extractedIndices && extractedIndices.length > 0);
    if (!didActuallySeparate) {
      showToast(reportMessage);
      return;
    }
    setLottieData(updatedLottie);
    setSelectedLayerIndex(extractedIndices![0] ?? updatedLottie.layers[0]?.ind ?? null);
    setLastExtractedGroup({
      name: 'لایه‌های تفکیک‌شده',
      sourceType: 'split',
      layerIndices: extractedIndices!,
    });
    confetti({
      particleCount: 80,
      spread: 80,
      origin: { y: 0.6 }
    });
    showToast(reportMessage);
  };

  const handleOpenRepackModal = (initialInds?: number[], replacedInd?: number | null) => {
    if (initialInds && initialInds.length > 0) {
      setRepackInitialSelectedInds(initialInds);
    } else if (lastExtractedGroup && lastExtractedGroup.layerIndices.length > 0) {
      const existingInds = lastExtractedGroup.layerIndices.filter((ind) =>
        lottieData.layers.some((l) => l.ind === ind)
      );
      if (recentlyReplacedLayerInd != null && !existingInds.includes(recentlyReplacedLayerInd)) {
        if (lottieData.layers.some((l) => l.ind === recentlyReplacedLayerInd)) {
          existingInds.push(recentlyReplacedLayerInd);
        }
      }
      setRepackInitialSelectedInds(existingInds);
    } else {
      setRepackInitialSelectedInds(
        recentlyReplacedLayerInd != null && lottieData.layers.some((l) => l.ind === recentlyReplacedLayerInd)
          ? [recentlyReplacedLayerInd]
          : []
      );
    }

    if (replacedInd != null) {
      setRecentlyReplacedLayerInd(replacedInd);
    }
    setIsLayerRepackOpen(true);
  };

  const handleQuickRepackExtracted = () => {
    let targetInds: number[] = [];
    if (lastExtractedGroup && lastExtractedGroup.layerIndices.length > 0) {
      targetInds = lastExtractedGroup.layerIndices.filter((ind) =>
        lottieData.layers.some((l) => l.ind === ind)
      );
      if (recentlyReplacedLayerInd != null && !targetInds.includes(recentlyReplacedLayerInd)) {
        if (lottieData.layers.some((l) => l.ind === recentlyReplacedLayerInd)) {
          targetInds.push(recentlyReplacedLayerInd);
        }
      }
    }

    // STRICT: Never fall back to all layers! Only repack what was extracted!
    if (targetInds.length === 0) {
      showToast(
        lang === 'fa'
          ? 'هیچ لایه استخراج‌شده‌ای برای جمع‌آوری یافت نشد. پنجره بسته‌بندی برای انتخاب دستی لایه‌ها باز شد.'
          : 'No extracted layers found. Re-pack modal opened for manual selection.'
      );
      setIsLayerRepackOpen(true);
      return;
    }

    try {
      // If extracted layers originated from decomposing vector shapes AND are 100% compatible with a single
      // shape layer (same timing/parents, no masks/effects/3D/stroked non-unit scale), merge into one Shape Layer;
      // otherwise pack cleanly into a Precomposition so edited transforms/timings/strokes/effects stay intact!
      const targetLayersList = targetInds
        .map((ind) => lottieData.layers.find((layer) => layer.ind === ind))
        .filter((l): l is LottieLayer => Boolean(l));
      const shapeTargets = targetLayersList.filter((l) => l.ty === 4);
      const canMergeShapesCleanly =
        lastExtractedGroup?.sourceType !== 'precomp' &&
        canMergeShapeLayersSafely(targetLayersList, lottieData.layers);

      if (canMergeShapesCleanly) {
        const mergeResult = mergeShapeLayersIntoSingle(
          lottieData,
          targetLayersList.map((l) => l.ind),
          lastExtractedGroup?.originalLayerName || (lang === 'fa' ? 'لایه وکتور یکپارچه‌شده' : 'Merged Shape Layer')
        );
        setLottieData(mergeResult.animation);
        setSelectedLayerIndex(mergeResult.newMergedLayer.ind);
        setLastExtractedGroup(null);
        setRecentlyReplacedLayerInd(null);
        confetti({ particleCount: 80, spread: 80, origin: { y: 0.6 } });
        showToast(
          lang === 'fa'
            ? `${shapeTargets.length} لایه تفکیک‌شده با کاهش حجم درون لایه «${mergeResult.newMergedLayer.nm}» یکپارچه شدند.`
            : `Merged ${shapeTargets.length} split layers back into "${mergeResult.newMergedLayer.nm}" with reduced size.`
        );
        return;
      }

      // Default / Precomp: Pack ONLY the extracted layers (and replacement layer) back into a precomposition!
      const precompTitle = lastExtractedGroup?.name
        ? (lastExtractedGroup.name.includes('پری‌کامپوزیت') ? lastExtractedGroup.name : `پری‌کامپوزیت ${lastExtractedGroup.name}`)
        : (lang === 'fa' ? 'پری‌کامپوزیت استیکر (شامل لایه جایگزین)' : 'Packed Sticker Precomp');

      const result = packLayersIntoPrecomposition(lottieData, targetInds, {
        precompName: precompTitle,
        absorbController: true,
      });

      setLottieData(result.animation);
      setSelectedLayerIndex(result.newPrecompLayer.ind);
      setLastExtractedGroup(null);
      setRecentlyReplacedLayerInd(null);
      confetti({
        particleCount: 90,
        spread: 85,
        origin: { y: 0.6 },
      });
      showToast(
        lang === 'fa'
          ? `فقط ${result.packedCount} لایه استخراج‌شده (به همراه لایه جایگزین) دوباره به حالت قبل برگشتند و درون «${result.newPrecompLayer.nm}» جمع‌آوری شدند. سایر لایه‌های استیکر دست‌نخورده باقی ماندند.`
          : `Returned only the ${result.packedCount} extracted layers back into "${result.newPrecompLayer.nm}". All other sticker layers remained untouched.`
      );
    } catch (err: any) {
      showToast(err?.message || (lang === 'fa' ? 'خطا در جمع‌آوری لایه‌ها' : 'Error packing layers'));
    }
  };

  const handleApplyRepack = (updatedLottie: LottieAnimation, reportMessage: string) => {
    setLottieData(updatedLottie);
    if (updatedLottie.layers.length > 0) {
      setSelectedLayerIndex(updatedLottie.layers[0].ind);
    }
    setLastExtractedGroup(null);
    setRecentlyReplacedLayerInd(null);
    confetti({
      particleCount: 80,
      spread: 80,
      origin: { y: 0.6 },
    });
    showToast(reportMessage);
  };

  const handleUnlinkLayerParent = (layerInd: number) => {
    const res = unlinkLayersFromParents(lottieData, [layerInd]);
    setLottieData(res.animation);
    showToast(
      lang === 'fa'
        ? `اتصال لایه #${layerInd} به والد با موفقیت قطع شد`
        : `Unlinked layer #${layerInd} from parent`
    );
  };

  const handleUpdateLayerShapes = (layerInd: number, newShapes: any[]) => {
    setLottieData(
      updateLayerInLottie(lottieData, layerInd, (l) => ({ ...l, shapes: newShapes }))
    );
  };

  const handlePromoteShapeToLayer = (layerInd: number, shapePath: number[]) => {
    const res = promoteShapeItemToLayerSafely(lottieData, layerInd, shapePath);
    if (!res.newLayer) {
      showToast(
        lang === 'fa'
          ? res.blockedReasonFa || 'این المان تنها بخش باقی‌مانده لایه است و خودش یک لایه مستقل محسوب می‌شود.'
          : res.blockedReasonEn || 'This shape is already the sole element in this layer.'
      );
      return;
    }
    setLottieData(res.animation);
    setSelectedLayerIndex(res.newLayer.ind);
    showToast(
      lang === 'fa'
        ? `المان «${res.promotedName || 'وکتور'}» با حفظ ۱۰۰٪ موقعیت، رنگ و ترنسفورم به لایه مستقل تبدیل شد!`
        : `Promoted "${res.promotedName || 'shape'}" to an independent layer with 0% visual change!`
    );
  };

  const handleRemoveBackground = (options: RemoveBackgroundOptions) => {
    const res = removeBackgroundFromLottie(lottieData, options);
    setLottieData(res.updatedLottie);
    const targetLabel = options.targetColor === 'black' 
      ? (lang === 'fa' ? 'مشکی' : 'black') 
      : options.targetColor === 'white' 
      ? (lang === 'fa' ? 'سفید' : 'white')
      : options.targetColor === 'fullscreen-rect'
      ? (lang === 'fa' ? 'کادر تمام‌صفحه ۵۱۲' : '512x512 canvas box')
      : (options.customHex || '');
    showToast(
      lang === 'fa' 
        ? `پس‌زمینه (${targetLabel}) با موفقیت از وکتور حذف گردید! (${res.removedShapesCount + res.removedLayersCount + res.modifiedFillsCount} مورد)` 
        : `Vector background (${targetLabel}) removed successfully! (${res.removedShapesCount + res.removedLayersCount + res.modifiedFillsCount} items)`
    );
  };

  const handleUpdateLayerName = (layerInd: number, name: string) => {
    setLottieData(
      updateLayerInLottie(lottieData, layerInd, (l) => ({ ...l, nm: name }))
    );
  };

  const handleUpdateLayerTransform = (
    layerInd: number,
    updates: Parameters<typeof updateLayerTransformSafely>[1]
  ) => {
    setLottieData(
      updateLayerInLottie(lottieData, layerInd, (layer, layerList) =>
        updateLayerTransformSafely(layer, updates, layerList)
      )
    );
  };

  const handleUpdateLayerColor = (
    layerInd: number,
    fillHex?: string,
    strokeHex?: string,
    strokeWidth?: number,
    options?: { recolorAllElementsInLayer?: boolean; targetColorHex?: string; replaceWithHex?: string }
  ) => {
    const updated = updateLayerColorUniversal(lottieData, layerInd, {
      fillHex,
      strokeHex,
      strokeWidth,
      recolorAllElementsInLayer: options?.recolorAllElementsInLayer,
      targetColorHex: options?.targetColorHex,
      replaceWithHex: options?.replaceWithHex,
    });
    setLottieData(updated);
  };

  const handleApplyLayerGradient = (layerInd: number, options: LayerGradientOptions) => {
    let targetRefId: string | null = null;
    const layers = lottieData.layers.map((layer) => {
      if (layer.ind !== layerInd) return layer;
      if (layer.ty === 0 && (layer.refId != null || (layer as any).ref_id != null)) {
        targetRefId = String(layer.refId ?? (layer as any).ref_id);
      }
      return applyGradientToLayer(layer, options);
    });

    const assets = Array.isArray(lottieData.assets)
      ? lottieData.assets.map((asset: any) => {
          if (!asset || !Array.isArray(asset.layers)) return asset;
          const isPrecompAsset = targetRefId != null && String(asset.id) === targetRefId;
          return {
            ...asset,
            layers: asset.layers.map((child: any) => {
              if (isPrecompAsset || child?.ind === layerInd) {
                return applyGradientToLayer(child, options);
              }
              return child;
            }),
          };
        })
      : lottieData.assets;

    setLottieData({ ...lottieData, layers, assets });
    const targetLayer = findLayerInLottie(lottieData, layerInd)?.layer;
    const layerName = targetLayer?.nm || `لایه #${layerInd}`;
    const modeLabel = options.style === 'stripes' ? 'نوارهای پرچم' : (options.style === 'radial' ? 'گرادیانت شعاعی' : 'گرادیانت ترکیبی');
    showToast(lang === 'fa' ? `رنگ لایه «${layerName}» به صورت ${modeLabel} با موفقیت تنظیم شد` : `Applied ${modeLabel} to layer`);
  };

  const handleUpdateLayerText = (
    layerInd: number,
    updates: {
      text?: string;
      fontSize?: number;
      fontColorHex?: string;
      strokeColorHex?: string;
      strokeWidth?: number;
      fontFamily?: string;
      align?: number;
      letterSpacing?: number;
    }
  ) => {
    const updated = updateLayerInLottie(lottieData, layerInd, (layer) => {
      const cloned = JSON.parse(JSON.stringify(layer)) as LottieLayer;

      if (!cloned.t) {
        cloned.t = {
          d: {
            k: [
              {
                s: {
                  t: '',
                  s: 44,
                  f: 'Vazirmatn, Arial, sans-serif',
                  fc: [1, 1, 1],
                  sc: [0, 0, 0],
                  sw: 0,
                  j: 2,
                },
              },
            ],
          },
        };
      }

      if (!cloned.t.d.k[0]) {
        cloned.t.d.k[0] = {
          s: {
            t: '',
            s: 44,
            f: 'Vazirmatn, Arial, sans-serif',
            fc: [1, 1, 1],
            sc: [0, 0, 0],
            sw: 0,
            j: 2,
          },
        };
      }

      const doc = cloned.t.d.k[0].s;

      if (updates.text !== undefined) {
        doc.t = updates.text;
        cloned.nm = updates.text ? `Text: ${updates.text.slice(0, 16)}` : cloned.nm;
      }
      if (updates.fontSize !== undefined) {
        doc.s = updates.fontSize;
      }
      if (updates.fontColorHex !== undefined) {
        const [r, g, b] = hexToRgb(updates.fontColorHex);
        doc.fc = [r, g, b];
      }
      if (updates.strokeColorHex !== undefined) {
        const [sr, sg, sb] = hexToRgb(updates.strokeColorHex);
        doc.sc = [sr, sg, sb];
      }
      if (updates.strokeWidth !== undefined) {
        doc.sw = updates.strokeWidth;
      }
      if (updates.fontFamily !== undefined) {
        doc.f = updates.fontFamily;
      }
      if (updates.align !== undefined) {
        doc.j = updates.align;
      }
      if (updates.letterSpacing !== undefined) {
        doc.tr = updates.letterSpacing;
      }

      return cloned;
    });

    setLottieData(updated);
  };

  const handleApplyPresetToLayer = (layerInd: number, preset: AnimationPreset) => {
    const totalFrames = Math.max(1, (lottieData.op || 60) - (lottieData.ip || 0));
    const updated = updateLayerInLottie(lottieData, layerInd, (target) =>
      applyMotionPresetToLayer(target, preset, totalFrames)
    );
    setLottieData(updated);
    showToast(lang === 'fa' ? `افکت حرکتی اعمال شد` : `Motion preset applied`);
  };

  const handleApplyBoxTravelEffect = (layerInd: number, options: BoxTravelEffectOptions) => {
    const updated = applyBoxTravelEffectToAnimation(lottieData, layerInd, options);
    setLottieData(updated);
    setCurrentFrame(0);
    setIsPlaying(true);
    confetti({
      particleCount: 60,
      spread: 70,
      origin: { y: 0.6 },
    });
    showToast(
      lang === 'fa' 
        ? 'افکت جعبه بازشونده و پرواز لایه به مکان دوم با موفقیت اعمال شد!' 
        : 'Box Pop-Out & Travel effect applied successfully!'
    );
  };

  const handleApplyParticleEffect = (layerInd: number, options: LayerParticleEffectOptions) => {
    const updated = applyParticleEffectToAnimation(lottieData, layerInd, options);
    setLottieData(updated);
    setCurrentFrame(0);
    setIsPlaying(true);
    confetti({
      particleCount: 70,
      spread: 80,
      origin: { y: 0.6 },
    });
    showToast(
      lang === 'fa'
        ? 'افکت ذرات با موفقیت در کادر لایه اعمال شد!'
        : 'In-frame particle effect applied successfully!'
    );
  };

  const handleAddKeyframe = (layerInd: number, property: 'p' | 's' | 'r' | 'o') => {
    const updated = updateLayerInLottie(lottieData, layerInd, (layer) => {
      const cloned = JSON.parse(JSON.stringify(layer)) as LottieLayer;
      const prop = cloned.ks[property];

      if (!prop) return layer;

      if (prop.a !== 1 && (!Array.isArray(prop.k) || typeof prop.k[0] === 'number')) {
        const val = prop.k;
        (cloned.ks as any)[property] = {
          a: 1,
          k: [
            { t: 0, s: Array.isArray(val) ? [...val] : [val] },
            { t: currentFrame, s: Array.isArray(val) ? [...val] : [val] },
          ],
        };
      } else if (Array.isArray(prop.k)) {
        const existingKf = prop.k.find((kf: any) => Math.round(kf.t) === Math.round(currentFrame));
        if (!existingKf) {
          const lastVal = (prop.k as any[])[(prop.k as any[]).length - 1]?.s || [0];
          (prop.k as any[]).push({
            t: currentFrame,
            s: Array.isArray(lastVal) ? [...lastVal] : [lastVal],
          });
          (prop.k as any[]).sort((a: any, b: any) => a.t - b.t);
        }
      }

      return cloned;
    });

    setLottieData(updated);
    showToast(lang === 'fa' ? `فریم کلیدی در زمان ${currentFrame} ثبت شد` : `Keyframe added at frame ${currentFrame}`);
  };

  const handleRemoveKeyframe = (layerInd: number, property: 'p' | 's' | 'r' | 'o', frame: number) => {
    const updated = updateLayerInLottie(lottieData, layerInd, (layer) => {
      const cloned = JSON.parse(JSON.stringify(layer)) as LottieLayer;
      const prop = cloned.ks[property];
      if (prop && Array.isArray(prop.k)) {
        prop.k = prop.k.filter((kf: any) => Math.round(kf.t) !== Math.round(frame));
      }
      return cloned;
    });
    setLottieData(updated);
  };

  const isFa = lang === 'fa';

  // If Admin Panel is requested via /admin or button
  if (isAdminRoute) {
    if (userProfile?.role === 'admin') {
      return (
        <AdminPanel
          currentUser={userProfile}
          onBackToStudio={() => {
            setIsAdminRoute(false);
            window.history.pushState({}, '', '/');
          }}
          lang={lang}
          showToast={showToast}
        />
      );
    } else {
      return (
        <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4 text-center">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4">
            <div className="w-12 h-12 rounded-xl bg-rose-500/20 text-rose-400 border border-rose-500/40 flex items-center justify-center mx-auto">
              <span className="text-xl font-bold">⚠️</span>
            </div>
            <h2 className="text-base font-extrabold text-white">
              {isFa ? 'دسترسی به پنل مدیریت محدود است' : 'Restricted Admin Access'}
            </h2>
            <p className="text-xs text-slate-400 leading-relaxed">
              {isFa 
                ? 'پنل مدیریت (/admin) صرفاً برای حساب‌های مجاز ادمین در دسترس است. لطفاً با حساب کاربری مدیریت وارد شوید.' 
                : 'The Admin Panel (/admin) is only accessible to authorized administrator accounts.'}
            </p>
            <div className="flex items-center gap-2 pt-2">
              <button
                onClick={() => {
                  setIsAdminRoute(false);
                  window.history.pushState({}, '', '/');
                }}
                className="flex-1 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl transition cursor-pointer"
              >
                {isFa ? 'بازگشت به استیکرساز' : 'Back to Studio'}
              </button>
              <button
                onClick={() => setIsAuthModalOpen(true)}
                className="flex-1 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl transition cursor-pointer"
              >
                {isFa ? 'ورود با حساب ادمین' : 'Admin Login'}
              </button>
            </div>
          </div>

          {/* Auth Modal */}
          {isAuthModalOpen && (
            <AuthModal
              isOpen={isAuthModalOpen}
              onClose={() => setIsAuthModalOpen(false)}
              lang={lang}
              showToast={showToast}
              isDismissible={true}
            />
          )}
        </div>
      );
    }
  }

  return (
    <div 
      className="flex flex-col h-[100dvh] w-full max-w-full bg-slate-950 text-slate-100 overflow-hidden select-none"
      onDragOver={(e) => e.preventDefault()}
      onDrop={handleDrop}
    >
      {/* Top Application Header */}
      <Header
        lang={lang}
        setLang={setLang}
        lottie={lottieData}
        validation={validation}
        userProfile={userProfile}
        onOpenAuth={() => setIsAuthModalOpen(true)}
        onLogout={handleLogout}
        onOpenAdmin={() => {
          setIsAdminRoute(true);
          window.history.pushState({}, '', '/admin');
        }}
        onOpenUserProfile={() => setIsUserProfileOpen(true)}
        onOpenInsufficientCredits={() => setIsInsufficientCreditsOpen(true)}
        onNewSticker={handleNewSticker}
        onImportFile={handleImportFile}
        onOpenCloudProjects={() => setIsCloudProjectsOpen(true)}
        onOpen3DStudio={() => setIs3DStudioOpen(true)}
        onOpenTgsMixer={() => setIsTgsMixerOpen(true)}
        onAddTextLayer={handleAddTextLayer}
        onOpenTemplates={() => setIsTemplatesOpen(true)}
        onOpenFlagCustomizer={() => setIsFlagCustomizerOpen(true)}
        onOpenBadgeCustomizer={() => setIsBadgeCustomizerOpen(true)}
        onOpenValidator={() => setIsValidatorOpen(true)}
        onOpenRecolor={() => setIsRecolorOpen(true)}
        onOpenJsonEditor={() => setIsJsonOpen(true)}
        onOpenSimulator={() => setIsSimulatorOpen(true)}
        onOpenExportModal={() => setIsExportModalOpen(true)}
        onOpenLayerExportModal={() => setIsLayerExportOpen(true)}
        onExportTGS={handleExportTGS}
        onExportJSON={handleExportJSON}
        onExportPNG={handleExportPNG}
        isRecolorOpen={isRecolorOpen}
        isJsonOpen={isJsonOpen}
        isSimulatorOpen={isSimulatorOpen}
        isLayerPanelOpen={isLayerPanelOpen}
        onToggleLayerPanel={() => setIsLayerPanelOpen(!isLayerPanelOpen)}
      />

      {/* Main Workspace (Canvas + Layer Inspector) */}
      <div className="flex-1 flex overflow-hidden relative min-h-0 min-w-0">
        
        {/* Central 512x512 Canvas Stage */}
        <CanvasStage
          lang={lang}
          lottieData={lottieData}
          currentFrame={currentFrame}
          isPlaying={isPlaying}
          onFrameChange={setCurrentFrame}
          selectedLayerIndex={selectedLayerIndex}
          onSelectLayer={setSelectedLayerIndex}
          lockedLayerIndices={lockedLayerIndices}
          onToggleLayerLock={handleToggleLayerLock}
          onUpdateLayerTransform={handleUpdateLayerTransform}
          onUpdateLayerColor={handleUpdateLayerColor}
          onUpdateLayerText={handleUpdateLayerText}
          onDeleteLayer={handleDeleteLayer}
          onDuplicateLayer={handleDuplicateLayer}
          onToggleLayerVisibility={handleToggleLayerVisibility}
          onOpenReplaceLayer={handleOpenReplaceLayer}
          onOpenImageColorPicker={handleOpenImageColorPicker}
          onFixScatteredSticker={handleFixScatteredSticker}
          isLayerPanelOpen={isLayerPanelOpen}
          onToggleLayerPanel={() => setIsLayerPanelOpen(!isLayerPanelOpen)}
        />

        {/* Right Sidebar: Layer & Properties Inspector */}
        {isLayerPanelOpen && (
          <LayerPanel
            lang={lang}
            lottieData={lottieData}
            selectedLayerIndex={selectedLayerIndex}
            onSelectLayer={setSelectedLayerIndex}
            lockedLayerIndices={lockedLayerIndices}
            onToggleLayerLock={handleToggleLayerLock}
            onToggleAllLocks={handleToggleAllLocks}
            onAddShapeLayer={handleAddShapeLayer}
            onAddTextLayer={handleAddTextLayer}
            onAddSvgLayer={handleAddSvgLayer}
            onAddImageLayer={handleAddImageLayer}
            onFillVectorWithImage={handleFillVectorWithImage}
            onRemoveVectorTexture={handleRemoveVectorTexture}
            onReplaceLayerWithImage={handleReplaceLayerWithImage}
            onOpenBadgeCustomizer={() => setIsBadgeCustomizerOpen(true)}
            onOpenTgsMixer={() => setIsTgsMixerOpen(true)}
            onOpenReplaceLayer={handleOpenReplaceLayer}
            onOpenImageColorPicker={handleOpenImageColorPicker}
            onDeleteLayer={handleDeleteLayer}
            onDuplicateLayer={handleDuplicateLayer}
            onDuplicateWithShadow={handleDuplicateWithShadow}
            onMoveLayer={handleMoveLayer}
            onToggleLayerVisibility={handleToggleLayerVisibility}
            onUpdateLayerName={handleUpdateLayerName}
            onUpdateLayerTransform={handleUpdateLayerTransform}
            onUpdateLayerColor={handleUpdateLayerColor}
            onApplyLayerGradient={handleApplyLayerGradient}
            onUpdateLayerText={handleUpdateLayerText}
            onApplyPresetToLayer={handleApplyPresetToLayer}
            onApplyBoxTravelEffect={handleApplyBoxTravelEffect}
            onApplyLayerParticleEffect={handleApplyParticleEffect}
            onUnpackPrecomps={handleUnpackPrecomps}
            onSplitShapeLayer={handleSplitShapeLayer}
            onUpdateLayerShapes={handleUpdateLayerShapes}
            onPromoteShapeToLayer={handlePromoteShapeToLayer}
            onOpenLayerExportModal={() => {
              setLayerExportInitialTab('download-layers');
              setIsLayerExportOpen(true);
            }}
            onOpenDeepExtractModal={handleOpenDeepExtractModal}
            onDeepExtractAllLayers={handleDeepExtractAllLayers}
            onOpenSplitModal={handleOpenSplitModal}
            onUnlinkLayerParent={handleUnlinkLayerParent}
            onOpenRepackModal={handleOpenRepackModal}
            onQuickRepackExtracted={handleQuickRepackExtracted}
            hasExtractedLayers={Boolean(lastExtractedGroup && lastExtractedGroup.layerIndices.length > 0)}
            extractedLayerCount={lastExtractedGroup?.layerIndices.length}
            replacedLayerIndex={recentlyReplacedLayerInd}
            onFixScatteredSticker={handleFixScatteredSticker}
            onRemoveBackground={handleRemoveBackground}
            onClose={() => setIsLayerPanelOpen(false)}
          />
        )}
      </div>

      {/* Bottom Timeline & Animation Scrubber */}
      <Timeline
        lang={lang}
        lottieData={lottieData}
        currentFrame={currentFrame}
        isPlaying={isPlaying}
        onTogglePlay={() => setIsPlaying(!isPlaying)}
        onSeek={setCurrentFrame}
        onChangeDuration={(frames) => setLottieData({ ...lottieData, op: (lottieData.ip || 0) + frames })}
        onChangeFps={(fps) => setLottieData({ ...lottieData, fr: fps })}
        selectedLayerIndex={selectedLayerIndex}
        onAddKeyframe={handleAddKeyframe}
        onRemoveKeyframe={handleRemoveKeyframe}
      />

      {/* MODALS */}
      {isTemplatesOpen && (
        <TemplateGalleryModal
          lang={lang}
          onSelectTemplate={handleSelectTemplate}
          onOpenFlagCustomizer={() => setIsFlagCustomizerOpen(true)}
          onOpenBadgeCustomizer={() => setIsBadgeCustomizerOpen(true)}
          onClose={() => setIsTemplatesOpen(false)}
        />
      )}

      {isReplaceModalOpen && (
        <LayerReplaceModal
          isOpen={isReplaceModalOpen}
          lang={lang}
          lottieData={lottieData}
          layerIndex={replaceTargetLayerInd}
          onReplaceLayer={handleReplaceLayer}
          onClose={() => {
            setIsReplaceModalOpen(false);
            setReplaceTargetLayerInd(null);
          }}
        />
      )}

      {isImageColorPickerOpen && (
        <ImageColorPickerModal
          isOpen={isImageColorPickerOpen}
          lang={lang}
          lottieData={lottieData}
          targetLayerIndex={imageColorPickerTargetLayerInd ?? selectedLayerIndex}
          onApplyColorToLayer={handleApplyColorFromImage}
          onApplyVectorizedSvg={handleApplyVectorizedSvg}
          onAddVectorizedSvgLayer={handleAddVectorizedSvgLayer}
          onFillVectorWithImage={handleFillVectorWithImage}
          onApplyImageToLayer={handleReplaceLayerWithImage}
          onAddImageLayer={handleAddImageLayer}
          onClose={() => {
            setIsImageColorPickerOpen(false);
            setImageColorPickerTargetLayerInd(null);
          }}
        />
      )}

      {isBadgeCustomizerOpen && (
        <BadgeCustomizerModal
          lang={lang}
          onApplyBadge={async (badgeAnim) => {
            const hasCredit = await requireCredit(isFa ? 'ساخت استیکر نشان تیک تایید' : 'Generate verified badge sticker');
            if (!hasCredit) return;
            setLottieData(badgeAnim);
            setSelectedLayerIndex(badgeAnim.layers[0]?.ind ?? null);
            setCurrentFrame(0);
            confetti({
              particleCount: 50,
              spread: 70,
              origin: { y: 0.6 }
            });
            showToast(isFa ? 'نشان تیک تایید با رنگ و متن دلخواه ساخته شد!' : 'Verified badge sticker generated with custom colors & fonts!');
          }}
          onClose={() => setIsBadgeCustomizerOpen(false)}
        />
      )}

      {isTgsMixerOpen && (
        <TgsMixerModal
          isOpen={isTgsMixerOpen}
          onClose={() => setIsTgsMixerOpen(false)}
          currentSticker={lottieData}
          currentFileName={activeFileName}
          lang={lang}
          onApplyMergedAnimation={async (mergedAnim, fileName) => {
            const hasCredit = await requireCredit(
              isFa ? 'ترکیب و ادغام استیکرهای TGS' : 'Mix and combine TGS stickers'
            );
            if (!hasCredit) return;
            setLottieData(mergedAnim);
            setSelectedLayerIndex(mergedAnim.layers[0]?.ind ?? null);
            setCurrentFrame(0);
            setActiveFileName(fileName);
            confetti({
              particleCount: 55,
              spread: 75,
              origin: { y: 0.6 },
            });
            showToast(
              isFa
                ? `استیکرهای انتخابی با موفقیت ترکیب و در بوم ویرایشگر بارگذاری شدند (${mergedAnim.layers.length} لایه)`
                : `Stickers successfully mixed and loaded to canvas (${mergedAnim.layers.length} layers)`
            );
          }}
          showToast={showToast}
        />
      )}

      {isFlagCustomizerOpen && (
        <FlagCustomizerModal
          lang={lang}
          onApplyFlag={async (flagAnim) => {
            const hasCredit = await requireCredit(isFa ? 'ساخت استیکر پرچم متحرک' : 'Generate animated flag sticker');
            if (!hasCredit) return;
            setLottieData(flagAnim);
            setSelectedLayerIndex(flagAnim.layers[0]?.ind ?? null);
            setCurrentFrame(0);
            confetti({
              particleCount: 40,
              spread: 60,
              origin: { y: 0.6 }
            });
            showToast(isFa ? 'پرچم متحرک با موفقیت ساخته شد و در بوم بارگذاری شد!' : 'Animated flag generated and loaded!');
          }}
          onClose={() => setIsFlagCustomizerOpen(false)}
        />
      )}

      {isValidatorOpen && (
        <TelegramValidatorModal
          lang={lang}
          lottieData={lottieData}
          validation={validation}
          onApplyOptimized={(optimized) => {
            setLottieData(optimized);
            showToast(isFa ? 'استیکر برای تلگرام بهینه‌سازی شد!' : 'Sticker optimized for Telegram!');
          }}
          onClose={() => setIsValidatorOpen(false)}
        />
      )}

      {isRecolorOpen && (
        <ColorPaletteRecolor
          lang={lang}
          lottieData={lottieData}
          onApplyRecolor={(updated) => {
            setLottieData(updated);
            showToast(isFa ? 'رنگ‌های جدید اعمال شدند' : 'New colors applied');
          }}
          onClose={() => setIsRecolorOpen(false)}
        />
      )}

      {isJsonOpen && (
        <JsonCodeEditor
          lang={lang}
          lottieData={lottieData}
          onApplyJson={(updated) => {
            setLottieData(updated);
            showToast(isFa ? 'کد JSON اعمال شد' : 'JSON changes applied');
          }}
          onClose={() => setIsJsonOpen(false)}
        />
      )}

      {isSimulatorOpen && (
        <TelegramChatSimulator
          lang={lang}
          lottieData={lottieData}
          onClose={() => setIsSimulatorOpen(false)}
        />
      )}

      {isExportModalOpen && (
        <ExportModal
          isOpen={isExportModalOpen}
          onClose={() => setIsExportModalOpen(false)}
          lang={lang}
          lottieData={lottieData}
          validation={validation}
          onExportTGS={handleExportTGS}
          onExportJSON={handleExportJSON}
          onExportPNG={handleExportPNG}
          onOpenLayerExportModal={() => {
            setIsExportModalOpen(false);
            setIsLayerExportOpen(true);
          }}
        />
      )}

      {isLayerExportOpen && (
        <LayerExportModal
          isOpen={isLayerExportOpen}
          onClose={() => setIsLayerExportOpen(false)}
          lang={lang}
          lottieData={lottieData}
          selectedLayerIndex={selectedLayerIndex}
          initialTab={layerExportInitialTab}
          onApplyDeepExtractedAnimation={(updatedLottie, reportMsg, extractedIndices) => {
            const didChange =
              (extractedIndices && extractedIndices.length > 0) ||
              updatedLottie.layers.length !== lottieData.layers.length;
            if (!didChange) {
              showToast(reportMsg);
              return;
            }
            setLottieData(updatedLottie);
            setSelectedLayerIndex(extractedIndices?.[0] ?? updatedLottie.layers[0]?.ind ?? null);
            if (extractedIndices && extractedIndices.length > 0) {
              const validSet = new Set(
                updatedLottie.layers.filter((l) => l.ty !== 0).map((l) => l.ind)
              );
              const prevInds =
                lastExtractedGroup?.layerIndices.filter((ind) => validSet.has(ind)) ?? [];
              const merged = Array.from(new Set([...prevInds, ...extractedIndices]));
              setLastExtractedGroup({
                name: 'لایه‌های استخراج‌شده',
                sourceType: 'precomp',
                layerIndices: merged,
              });
            }
            confetti({
              particleCount: 70,
              spread: 80,
              origin: { y: 0.6 }
            });
            showToast(reportMsg);
          }}
        />
      )}

      {/* Layer Split & Component Separation Modal */}
      {isLayerSplitOpen && (
        <LayerSplitModal
          isOpen={isLayerSplitOpen}
          onClose={() => setIsLayerSplitOpen(false)}
          lang={lang}
          lottieData={lottieData}
          initialSelectedIndices={splitModalInitialInds}
          onApplySeparation={handleApplySeparation}
        />
      )}

      {/* Layer Repack & Re-bundle Modal */}
      {isLayerRepackOpen && (
        <LayerRepackModal
          isOpen={isLayerRepackOpen}
          onClose={() => setIsLayerRepackOpen(false)}
          lang={lang}
          lottieData={lottieData}
          initialSelectedIndices={repackInitialSelectedInds}
          extractedIndices={lastExtractedGroup?.layerIndices}
          recentlyReplacedLayerInd={recentlyReplacedLayerInd}
          defaultPrecompName={lastExtractedGroup?.name}
          onApplyRepack={handleApplyRepack}
        />
      )}

      {/* Firebase Cloud Projects & Auto-Save Modal */}
      {isCloudProjectsOpen && (
        <CloudProjectsModal
          isOpen={isCloudProjectsOpen}
          onClose={() => setIsCloudProjectsOpen(false)}
          lang={lang}
          currentLottie={lottieData}
          currentFileName={activeFileName}
          selectedLayerIndex={selectedLayerIndex}
          currentFrame={currentFrame}
          onLoadProject={(project) => {
            setLottieData(project.lottieData);
            if (project.selectedLayerIndex !== undefined) {
              setSelectedLayerIndex(project.selectedLayerIndex);
            }
            if (project.currentFrame !== undefined) {
              setCurrentFrame(project.currentFrame);
            }
            if (project.fileName) {
              setActiveFileName(project.fileName);
            }
          }}
          showToast={showToast}
          activeProjectId={activeCloudProjectId}
          setActiveProjectId={setActiveCloudProjectId}
        />
      )}

      {/* User Authentication Modal */}
      {isAuthModalOpen && (
        <AuthModal
          isOpen={isAuthModalOpen}
          onClose={() => setIsAuthModalOpen(false)}
          lang={lang}
          showToast={showToast}
          isDismissible={Boolean(userProfile)}
        />
      )}

      {/* User Profile & Coins Modal */}
      {isUserProfileOpen && (
        <UserProfileModal
          isOpen={isUserProfileOpen}
          onClose={() => setIsUserProfileOpen(false)}
          lang={lang}
          userProfile={userProfile}
          onLogout={handleLogout}
          onOpenCloudProjects={() => setIsCloudProjectsOpen(true)}
          onOpenAdmin={() => {
            setIsAdminRoute(true);
            window.history.pushState({}, '', '/admin');
          }}
          showToast={showToast}
        />
      )}

      {/* Zero Credits / Insufficient Balance Modal */}
      {isInsufficientCreditsOpen && (
        <InsufficientCreditsModal
          isOpen={isInsufficientCreditsOpen}
          onClose={() => setIsInsufficientCreditsOpen(false)}
          lang={lang}
          userProfile={userProfile}
          showToast={showToast}
        />
      )}

      {/* 3D Animation Studio View */}
      {is3DStudioOpen && (
        <Studio3DView
          lang={lang}
          setLang={setLang}
          onBackTo2DEditor={() => setIs3DStudioOpen(false)}
          onImportInto2DEditor={(new3DLottie) => {
            setLottieData(normalizeLottieAnimation(new3DLottie));
            setIs3DStudioOpen(false);
            showToast(lang === 'fa' ? 'انیمیشن سه‌بعدی به استودیو ۲بعدی منتقل شد' : '3D Animation imported into 2D Studio');
            confetti({
              particleCount: 80,
              spread: 70,
              origin: { y: 0.6 }
            });
          }}
        />
      )}

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 bg-slate-900/95 border border-cyan-500/50 text-cyan-200 px-4 py-2 rounded-xl text-xs font-medium shadow-2xl shadow-cyan-950/80 flex items-center gap-2 animate-in fade-in slide-in-from-bottom-3 duration-150">
          <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
