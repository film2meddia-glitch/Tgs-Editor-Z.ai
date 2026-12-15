import React, { useState, useRef, useEffect, useMemo } from 'react';
import { 
  X, 
  Upload, 
  Sparkles, 
  Type, 
  Shield, 
  Crown, 
  Star, 
  Heart, 
  Flame, 
  MessageSquare, 
  CheckCircle, 
  Circle, 
  Square, 
  BadgeCheck, 
  ArrowLeftRight,
  Palette,
  Sliders,
  FolderOpen,
  Check,
  Image as ImageIcon,
  Wand2,
  Layers,
  RefreshCw,
  Zap,
  Link,
  Target,
  Scissors,
  Maximize2,
  ZoomIn
} from 'lucide-react';
import { LottieAnimation, LottieLayer } from '../types/tgs';
import { 
  createShapeLayer, 
  createTextLayer, 
  rgbToHex, 
  detectLayerColorAnimation, 
  detectLayerWaveEffect,
  detectLayerClippingInfo,
  findLayerInLottie
} from '../utils/tgsConverter';
import { convertSvgToUnifiedLottieShapes } from '../utils/svgToLottie';
import { 
  vectorizeImageToSvg, 
  convertVectorizedSvgToLottieShapes,
  VectorizeResult,
  VectorizeOptions,
  applyOriginalColorsToNewLayer,
  extractOriginalLayerColors
} from '../utils/imageToSvgVector';
import { PRESET_FONTS, getSavedCustomFonts, CustomFontItem } from '../utils/fontManager';
import { detectLayer3DFeatures } from '../utils/vector3dGeometryEngine';

interface LayerReplaceModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: 'fa' | 'en';
  lottieData: LottieAnimation;
  layerIndex: number | null;
  onReplaceLayer: (
    layerIndex: number,
    replacementLayer: LottieLayer,
    preserveAnimation: boolean,
    explicitParent?: number | null,
    syncMotionFromLayerInd?: number | null,
    fitMode?: 'aspect-fit' | 'stretch' | 'center-only' | 'canvas-fit',
    preserveColorAnimation?: boolean,
    removeClipping?: boolean,
    bringToFront?: boolean,
    customScale?: number
  ) => void;
}

const PRESET_SHAPE_ITEMS = [
  { id: 'telegramBadge', nameFa: 'تیک آبی تلگرام', nameEn: 'Telegram Badge', icon: BadgeCheck, color: '#24A1DE' },
  { id: 'crown', nameFa: 'تاج پادشاهی', nameEn: 'Royal Crown', icon: Crown, color: '#F59E0B' },
  { id: 'shield', nameFa: 'سپر امنیتی', nameEn: 'Shield', icon: Shield, color: '#10B981' },
  { id: 'flame', nameFa: 'شعله آتش داغ', nameEn: 'Hot Flame', icon: Flame, color: '#EF4444' },
  { id: 'star', nameFa: 'ستاره طلایی', nameEn: '5-Star', icon: Star, color: '#F59E0B' },
  { id: 'heart', nameFa: 'قلب ولنتاین', nameEn: 'Heart', icon: Heart, color: '#EC4899' },
  { id: 'sparkle', nameFa: 'درخشش و نور', nameEn: 'Sparkle Star', icon: Sparkles, color: '#06B6D4' },
  { id: 'chatBubble', nameFa: 'حباب گفتگوی پیام', nameEn: 'Chat Bubble', icon: MessageSquare, color: '#24A1DE' },
  { id: 'checkmark', nameFa: 'تیک تایید', nameEn: 'Checkmark', icon: CheckCircle, color: '#10B981' },
  { id: 'circle', nameFa: 'دایره', nameEn: 'Circle', icon: Circle, color: '#8B5CF6' },
  { id: 'rect', nameFa: 'مستطیل گوشه‌گرد', nameEn: 'Rounded Rect', icon: Square, color: '#64748B' },
];

const COLOR_SWATCHES = [
  '#24A1DE', // Telegram Blue
  '#0088CC', // Deep Blue
  '#F59E0B', // Gold Amber
  '#EF4444', // Red
  '#10B981', // Mint Green
  '#8B5CF6', // Purple
  '#EC4899', // Pink
  '#F97316', // Orange
  '#06B6D4', // Cyan
  '#FFFFFF', // White
  '#0F172A', // Slate Dark
  '#000000', // Black
];

const QUICK_EMOJIS = ['🔥', '❤️', '😂', '👍', '🎉', '✨', '⚡', '💥', '🚀', '⭐', '💯', '👑', '✅', '🔷', '🛡️', '🎯', '💎', '🏆'];

export const LayerReplaceModal: React.FC<LayerReplaceModalProps> = ({
  isOpen,
  onClose,
  lang,
  lottieData,
  layerIndex,
  onReplaceLayer,
}) => {
  const isFa = lang === 'fa';
  const fileInputRef = useRef<HTMLInputElement>(null);
  const jpgFileInputRef = useRef<HTMLInputElement>(null);

  // Active replacement category tab: 'shapes' | 'svg' | 'jpg-to-svg' | 'text'
  const [activeTab, setActiveTab] = useState<'shapes' | 'svg' | 'jpg-to-svg' | 'text'>('jpg-to-svg');

  // Shapes configuration
  const [selectedShapeId, setSelectedShapeId] = useState<string>('telegramBadge');
  const [shapeColor, setShapeColor] = useState<string>('#24A1DE');
  const [strokeColor, setStrokeColor] = useState<string>('#FFFFFF');
  const [strokeWidth, setStrokeWidth] = useState<number>(0);

  // SVG configuration
  const [uploadedSvgName, setUploadedSvgName] = useState<string | null>(null);
  const [uploadedSvgLayer, setUploadedSvgLayer] = useState<LottieLayer | null>(null);
  const [svgError, setSvgError] = useState<string | null>(null);

  // JPG to SVG Vectorization configuration
  const [uploadedImageSrc, setUploadedImageSrc] = useState<string | null>(null);
  const [uploadedImageName, setUploadedImageName] = useState<string | null>(null);
  const [isVectorizing, setIsVectorizing] = useState<boolean>(false);
  const [vectorizeError, setVectorizeError] = useState<string | null>(null);
  const [vectorizeResult, setVectorizeResult] = useState<VectorizeResult | null>(null);
  const [vectorizedLayer, setVectorizedLayer] = useState<LottieLayer | null>(null);
  const [vectorColorCount, setVectorColorCount] = useState<number>(16);
  const [vectorResolution, setVectorResolution] = useState<number>(240);
  const [vectorSmoothing, setVectorSmoothing] = useState<number>(0.65);
  const [vectorFidelityPreset, setVectorFidelityPreset] = useState<'ultra' | 'high' | 'balanced'>('ultra');
  const [vectorMode, setVectorMode] = useState<'detailed' | 'flat' | 'poster' | 'silhouette'>('detailed');

  // Text configuration
  const [textVal, setTextVal] = useState<string>('استیکر جدید 🔥');
  const [fontSize, setFontSize] = useState<number>(48);
  const [fontColor, setFontColor] = useState<string>('#FFFFFF');
  const [textStrokeColor, setTextStrokeColor] = useState<string>('#000000');
  const [textStrokeWidth, setTextStrokeWidth] = useState<number>(3);
  const [fontFamily, setFontFamily] = useState<string>('Vazirmatn, Arial, sans-serif');

  // Animation retention
  const [preserveAnimation, setPreserveAnimation] = useState<boolean>(true);

  // Parent & Link synchronization
  const [selectedParent, setSelectedParent] = useState<number | null | 'keep'>('keep');
  // Motion synchronization from another layer (or keep original)
  const [motionSyncSource, setMotionSyncSource] = useState<number | 'keep_original'>('keep_original');

  // Vector alignment and bounding box fitting mode
  const [fitMode, setFitMode] = useState<'aspect-fit' | 'stretch' | 'center-only' | 'canvas-fit'>('aspect-fit');

  // Bring replaced vector to front (topmost layer) so other sticker character layers never cover or cut it
  const [bringToFront, setBringToFront] = useState<boolean>(false);
  // Custom Vector Scale multiplier (0.5 to 2.0, default 1.0)
  const [customScale, setCustomScale] = useState<number>(1.0);
  // Extracted SVG stats
  const [uploadedSvgStats, setUploadedSvgStats] = useState<{ shapesCount: number } | null>(null);

  // Color retention: If false (default), keeps new vector's original colors. If true, recolors with previous layer's colors.
  const [preserveColors, setPreserveColors] = useState<boolean>(false);
  // Dynamic moment-to-moment color animation retention (Color Cycling)
  const [preserveColorAnimation, setPreserveColorAnimation] = useState<boolean>(true);
  // Restrictive Clipping & Matte Removal: Defaults to false so 100% of original masks, mattes, and transforms remain untouched
  const [removeClipping, setRemoveClipping] = useState<boolean>(false);

  const foundLayerEntry = useMemo(
    () => (layerIndex !== null ? findLayerInLottie(lottieData, layerIndex) : null),
    [lottieData, layerIndex]
  );
  const currentLayer = foundLayerEntry?.layer;
  const currentLayerList = foundLayerEntry?.layerList || lottieData.layers;

  const isLayer3D = useMemo(() => {
    if (!currentLayer) return false;
    return detectLayer3DFeatures(currentLayer).is3D;
  }, [currentLayer]);

  const colorAnimInfo = useMemo(() => {
    if (!currentLayer) return null;
    return detectLayerColorAnimation(currentLayer, lottieData);
  }, [currentLayer, lottieData]);

  const waveInfo = useMemo(() => {
    if (!currentLayer) return null;
    return detectLayerWaveEffect(currentLayer, lottieData);
  }, [currentLayer, lottieData]);

  const clippingInfo = useMemo(() => {
    if (!currentLayer) return null;
    return detectLayerClippingInfo(currentLayer, currentLayerList, lottieData);
  }, [currentLayer, currentLayerList, lottieData]);

  const allSelectableMotionLayers = useMemo(() => {
    const list: Array<{ ind: number; label: string }> = [];
    const seen = new Set<number>();
    lottieData.layers.forEach((l) => {
      if (l && l.ind !== currentLayer?.ind && !seen.has(l.ind)) {
        seen.add(l.ind);
        list.push({ ind: l.ind, label: `#${l.ind} (${l.nm || 'Layer'})` });
      }
    });
    if (Array.isArray(lottieData.assets)) {
      lottieData.assets.forEach((asset: any) => {
        if (Array.isArray(asset?.layers)) {
          asset.layers.forEach((sub: any) => {
            if (sub && sub.ind !== currentLayer?.ind && !seen.has(sub.ind)) {
              seen.add(sub.ind);
              list.push({
                ind: sub.ind,
                label: `#${sub.ind} (${sub.nm || 'Sub-Layer'} • Precomp)`,
              });
            }
          });
        }
      });
    }
    return list;
  }, [lottieData, currentLayer?.ind]);

  // Automatically extract layer's original colors whenever modal opens or layer changes
  useEffect(() => {
    if (isOpen && currentLayer) {
      const orig = extractOriginalLayerColors(currentLayer, lottieData);
      setShapeColor(orig.primaryFillHex || '#24A1DE');
      if (orig.primaryStrokeHex) {
        setStrokeColor(orig.primaryStrokeHex);
        setStrokeWidth(orig.strokeWidth || 2);
      }
      setFontColor(orig.primaryFillHex || '#FFFFFF');
      if (orig.primaryStrokeHex) {
        setTextStrokeColor(orig.primaryStrokeHex);
        setTextStrokeWidth(orig.strokeWidth || 2);
      }
      setPreserveColors(false);
      setPreserveAnimation(true);
      setPreserveColorAnimation(true);
      setRemoveClipping(false);

      // Default to exact bounds fit, keep original layer stack position, keep parent & scale 1:1
      setFitMode('aspect-fit');
      setBringToFront(false);
      setCustomScale(1.0);
      setSelectedParent('keep');
      setMotionSyncSource('keep_original');
    }
  }, [isOpen, currentLayer?.ind]);

  if (!isOpen || layerIndex === null || !currentLayer) return null;

  const currentLayerName = currentLayer.nm || `Layer ${currentLayer.ind}`;

  // Handle SVG Upload
  const handleSvgFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.svg') && file.type !== 'image/svg+xml') {
      setSvgError(isFa ? 'لطفاً یک فایل وکتور با پسوند .svg انتخاب کنید' : 'Please upload a valid .svg vector file');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const svgContent = event.target?.result as string;
        // Extract all vector shapes in correct forward SVG DOM order (background first, details on top)
        const combinedShapes = convertSvgToUnifiedLottieShapes(svgContent);
        if (!combinedShapes || combinedShapes.length === 0) {
          throw new Error(isFa ? 'هیچ المان وکتوری در فایل SVG یافت نشد' : 'No vector elements found in SVG');
        }

        setUploadedSvgStats({
          shapesCount: combinedShapes.length,
        });

        // Ensure preserveColors is reset to false so the SVG's rich multi-colors are 100% preserved
        setPreserveColors(false);

        const primaryLayer: LottieLayer = JSON.parse(JSON.stringify(currentLayer));
        primaryLayer.nm = `وکتور: ${file.name.replace(/\.svg$/i, '')}`;
        primaryLayer.ty = 4;
        primaryLayer.shapes = combinedShapes;
        delete (primaryLayer as any).t;
        delete (primaryLayer as any).refId;
        delete (primaryLayer as any).sc;
        delete (primaryLayer as any).sw;
        delete (primaryLayer as any).sh;
        delete (primaryLayer as any).w;
        delete (primaryLayer as any).h;
        delete (primaryLayer as any).td;
        
        setUploadedSvgLayer(primaryLayer);
        setUploadedSvgName(file.name);
        setSvgError(null);
      } catch (err: any) {
        setSvgError(err.message || (isFa ? 'خطا در خواندن فایل SVG' : 'Failed to parse SVG file'));
      }
    };
    reader.readAsText(file);
  };

  // Convert JPG / Image to Pure SVG Vector
  const performImageVectorization = async (
    imgSrc: string,
    name: string,
    overrideOpts?: {
      colorCount?: number;
      resolution?: number;
      smoothing?: number;
      mode?: 'detailed' | 'flat' | 'poster' | 'silhouette';
    }
  ) => {
    setIsVectorizing(true);
    setVectorizeError(null);

    try {
      const options: VectorizeOptions = {
        colorCount: overrideOpts?.colorCount ?? vectorColorCount,
        resolution: overrideOpts?.resolution ?? vectorResolution,
        smoothing: overrideOpts?.smoothing ?? vectorSmoothing,
        minArea: 2,
        mode: overrideOpts?.mode ?? vectorMode,
        targetWidth: 512,
        targetHeight: 512,
      };

      const result = await vectorizeImageToSvg(imgSrc, options);
      setVectorizeResult(result);

      // Compute exact coordinate center from currentLayer to prevent any position drift
      let px = 256;
      let py = 256;
      let ax = 0;
      let ay = 0;

      if (currentLayer.ks?.p) {
        const pk = currentLayer.ks.p.k;
        if (Array.isArray(pk) && typeof pk[0] === 'number') {
          px = pk[0];
          py = pk[1] ?? pk[0];
        } else if (Array.isArray(pk) && pk[0]?.s && Array.isArray(pk[0].s)) {
          px = pk[0].s[0];
          py = pk[0].s[1] ?? pk[0].s[0];
        }
      }

      if (currentLayer.ks?.a) {
        const ak = currentLayer.ks.a.k;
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

      // Convert the pure SVG to native Lottie Shape groups (ty: 4) keeping exact original multi-colors
      let shapeGroups = convertSvgToUnifiedLottieShapes(result.svgString);
      if (!shapeGroups || shapeGroups.length === 0) {
        shapeGroups = convertVectorizedSvgToLottieShapes(result.svgString, 1.0, centerX, centerY);
      }

      const pureVectorLayer: LottieLayer = JSON.parse(JSON.stringify(currentLayer));
      pureVectorLayer.ty = 4; // Shape Layer
      pureVectorLayer.nm = `وکتور: ${name.replace(/\.[^/.]+$/, '')}`;
      pureVectorLayer.shapes = shapeGroups;
      delete (pureVectorLayer as any).t;
      delete (pureVectorLayer as any).refId;
      delete (pureVectorLayer as any).sc;
      delete (pureVectorLayer as any).sw;
      delete (pureVectorLayer as any).sh;
      delete (pureVectorLayer as any).w;
      delete (pureVectorLayer as any).h;
      delete (pureVectorLayer as any).td;

      setVectorizedLayer(pureVectorLayer);
    } catch (err: any) {
      console.error('Vectorization error:', err);
      setVectorizeError(err.message || (isFa ? 'خطا در برداری‌سازی تصویر' : 'Error vectorizing image'));
    } finally {
      setIsVectorizing(false);
    }
  };

  // Handle JPG / PNG Upload
  const handleJpgFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      setUploadedImageSrc(dataUrl);
      setUploadedImageName(file.name);
      performImageVectorization(dataUrl, file.name);
    };
    reader.readAsDataURL(file);
  };

  // Re-run vectorization with new parameter tweaks
  const handleReVectorize = () => {
    if (uploadedImageSrc && uploadedImageName) {
      performImageVectorization(uploadedImageSrc, uploadedImageName);
    }
  };

  // Perform Layer Replacement
  const handleExecuteReplacement = () => {
    let newLayer: LottieLayer | null = null;

    if (activeTab === 'jpg-to-svg') {
      if (!vectorizedLayer) {
        setVectorizeError(isFa ? 'لطفاً ابتدا یک تصویر JPG آپلود کنید تا تبدیل شود' : 'Please upload and convert a JPG image first');
        return;
      }
      newLayer = vectorizedLayer;
    } else if (activeTab === 'shapes') {
      newLayer = createShapeLayer(
        selectedShapeId as any,
        shapeColor,
        strokeWidth > 0 ? strokeColor : undefined,
        strokeWidth,
        currentLayer.ind
      );
    } else if (activeTab === 'svg') {
      if (!uploadedSvgLayer) {
        setSvgError(isFa ? 'لطفاً ابتدا یک فایل SVG آپلود کنید' : 'Please upload an SVG first');
        return;
      }
      newLayer = uploadedSvgLayer;
    } else if (activeTab === 'text') {
      newLayer = createTextLayer(
        textVal || 'متن استیکر',
        fontSize,
        fontColor,
        textStrokeColor,
        textStrokeWidth,
        currentLayer.ind,
        fontFamily,
        256,
        256
      );
    }

    if (newLayer) {
      let finalLayer = newLayer;
      if (preserveColors && (activeTab === 'jpg-to-svg' || activeTab === 'shapes' || activeTab === 'svg')) {
        finalLayer = applyOriginalColorsToNewLayer(newLayer, currentLayer, lottieData);
      }
      const explicitParent = selectedParent === 'keep' ? (currentLayer.parent ?? null) : selectedParent;
      const syncMotion = motionSyncSource === 'keep_original' ? null : motionSyncSource;

      onReplaceLayer(
        currentLayer.ind,
        finalLayer,
        preserveAnimation,
        explicitParent,
        syncMotion,
        fitMode,
        preserveColorAnimation,
        removeClipping,
        bringToFront,
        customScale
      );
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
      <div 
        className="w-full max-w-2xl bg-slate-900 border border-cyan-500/40 rounded-2xl shadow-2xl shadow-cyan-950/80 flex flex-col max-h-[90vh] overflow-hidden"
        dir={isFa ? 'rtl' : 'ltr'}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between p-4 border-b border-slate-800 bg-slate-950/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-cyan-600 to-blue-600 flex items-center justify-center text-white shadow-lg shadow-cyan-950">
              <ArrowLeftRight className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <span>{isFa ? 'جایگزینی و تبدیل تصویر به وکتور' : 'Replace Layer & Image to Vector'}</span>
                <span className="px-2 py-0.5 rounded text-[10px] bg-cyan-950 text-cyan-300 border border-cyan-800">
                  {currentLayerName}
                </span>
              </h2>
              <p className="text-xs text-slate-400">
                {isFa 
                  ? 'تبدیل خودکار JPG به SVG با دقت کامل، یا استفاده از SVG و نمادهای آماده' 
                  : 'Convert JPG to pure SVG vector with high accuracy or use ready shapes'}
              </p>
            </div>
          </div>
          <button
            id="btn-close-replace-modal"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 3D Geometry Preservation Banner */}
        {isLayer3D && (
          <div className="mx-4 mt-3 p-3 rounded-xl bg-gradient-to-r from-blue-950/80 via-indigo-950/80 to-purple-950/80 border border-blue-400/50 flex items-center gap-2.5 text-xs text-blue-200 shadow-md">
            <Sparkles className="w-5 h-5 text-cyan-400 shrink-0 animate-pulse" />
            <div>
              <div className="font-bold text-cyan-300 flex items-center gap-1.5">
                <span>{isFa ? '💎 لایه ۳ بعدی لوکس شناسایی شد (هندسه Facet و Bevel فعال است)' : '💎 3D Luxury Layer Detected (Facets & Bevel Active)'}</span>
              </div>
              <p className="text-[11px] text-blue-200/90 mt-0.5">
                {isFa
                  ? 'با تعویض این لایه، فقط شکل کلی وکتور عوض می‌شود و تمامی سطوح چندوجهی الماس، شکست نور، Bevel و انعکاس‌های ۳ بعدی به وکتور جدید منتقل خواهند شد.'
                  : 'When replacing this layer, only the vector silhouette changes: diamond facets, refraction, bevel, and 3D reflections are preserved on the new vector.'}
              </p>
            </div>
          </div>
        )}

        {/* Dynamic Moment-to-Moment Color Changing (Color Cycling) Banner */}
        {colorAnimInfo?.hasAnimatedColor && (
          <div className="mx-4 mt-3 p-3 rounded-xl bg-gradient-to-r from-amber-950/90 via-rose-950/80 to-purple-950/90 border border-amber-500/60 flex items-center justify-between gap-3 text-xs text-amber-200 shadow-lg shadow-amber-950/40">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-amber-400 via-rose-500 to-purple-500 flex items-center justify-center text-slate-950 font-bold shrink-0 shadow">
                🌈
              </div>
              <div>
                <div className="font-bold text-amber-300 flex items-center gap-1.5 flex-wrap">
                  <span>{isFa ? 'تغییر لحظه‌ای رنگ لایه فعال است (Color Cycling / انیمیشن رنگ)' : 'Moment-to-Moment Dynamic Color Changing Active'}</span>
                  <span className="px-1.5 py-0.2 rounded text-[9px] bg-amber-400 text-slate-950 font-bold">
                    {isFa ? `${colorAnimInfo.keyframesCount} فریم تغییر رنگ` : `${colorAnimInfo.keyframesCount} color keyframes`}
                  </span>
                </div>
                <p className="text-[11px] text-amber-200/90 mt-0.5">
                  {isFa
                    ? 'رنگ این لایه در طول زمان به صورت پیوسته تغییر می‌کند. این قابلیت و تمام کی‌فریم‌های تغییر رنگ به شکل جدید منتقل خواهند شد.'
                    : 'This layer dynamically shifts its colors over time. All color-cycling keyframes will be seamlessly mapped onto the replacement shape.'}
                </p>
              </div>
            </div>
            {colorAnimInfo.sampleColors.length > 0 && (
              <div className="flex items-center gap-1 bg-slate-950/70 p-1.5 rounded-lg border border-amber-500/30 shrink-0">
                {colorAnimInfo.sampleColors.map((hex, idx) => (
                  <div
                    key={idx}
                    className="w-3.5 h-3.5 rounded-full border border-white/40 shadow-sm"
                    style={{ backgroundColor: hex }}
                    title={hex}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* Wave / Wind / Morph Effect Preservation Banner */}
        {waveInfo?.hasWave && (
          <div className="mx-4 mt-3 p-3 rounded-xl bg-gradient-to-r from-cyan-950/90 via-teal-950/80 to-emerald-950/90 border border-cyan-500/50 flex items-center gap-2.5 text-xs text-cyan-100 shadow-lg shadow-cyan-950/40">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-cyan-400 to-teal-500 flex items-center justify-center text-slate-950 font-bold shrink-0 shadow">
              🌊
            </div>
            <div>
              <div className="font-bold text-cyan-300 flex items-center gap-1.5 flex-wrap">
                <span>{isFa ? 'افکت موج و تکان خوردن در باد (Wave / Morph) فعال است' : 'Wave / Wind Deformation Effect Detected'}</span>
                {waveInfo.keyframesCount > 0 && (
                  <span className="px-1.5 py-0.2 rounded text-[9px] bg-cyan-400 text-slate-950 font-bold">
                    {isFa ? `${waveInfo.keyframesCount} کی‌فریم موج` : `${waveInfo.keyframesCount} wave keyframes`}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-cyan-200/90 mt-0.5">
                {isFa
                  ? 'افکت موج پرچم، تغییر فرم بردار و خم‌شدگی لایه به صورت خودکار روی شکل وکتور جدید منتقل و حفظ می‌شود.'
                  : 'Original wind waving, morph deformation, and twist/zigzag modifiers will be automatically transferred onto your replacement vector.'}
              </p>
            </div>
          </div>
        )}

        {/* Category Tabs */}
        <div className="flex items-center gap-1.5 p-3 bg-slate-950/30 border-b border-slate-800/80 overflow-x-auto">
          <button
            id="tab-replace-jpg-to-svg"
            onClick={() => setActiveTab('jpg-to-svg')}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
              activeTab === 'jpg-to-svg'
                ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
            }`}
          >
            <Wand2 className="w-4 h-4 text-cyan-400 shrink-0" />
            <span>{isFa ? 'تبدیل JPG به SVG وکتور' : 'JPG to Pure SVG'}</span>
            <span className="px-1.5 py-0.2 rounded text-[9px] bg-cyan-500 text-slate-950 font-bold">جدید</span>
          </button>

          <button
            id="tab-replace-svg"
            onClick={() => setActiveTab('svg')}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
              activeTab === 'svg'
                ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
            }`}
          >
            <Upload className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{isFa ? 'فایل SVG آماده' : 'SVG File'}</span>
          </button>

          <button
            id="tab-replace-shapes"
            onClick={() => setActiveTab('shapes')}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
              activeTab === 'shapes'
                ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
            }`}
          >
            <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
            <span>{isFa ? 'نمادهای آماده' : 'Preset Shapes'}</span>
          </button>

          <button
            id="tab-replace-text"
            onClick={() => setActiveTab('text')}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
              activeTab === 'text'
                ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
            }`}
          >
            <Type className="w-4 h-4 text-purple-400 shrink-0" />
            <span>{isFa ? 'متن و ایموجی' : 'Text & Emoji'}</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 max-h-[55vh]">
          {/* TAB 1: Convert JPG to SVG Vector */}
          {activeTab === 'jpg-to-svg' && (
            <div className="space-y-4">
              <input
                type="file"
                ref={jpgFileInputRef}
                accept=".jpg,.jpeg,.png,.webp"
                onChange={handleJpgFileUpload}
                className="hidden"
              />

              {/* Upload Dropzone */}
              <div
                onClick={() => jpgFileInputRef.current?.click()}
                className="p-5 border-2 border-dashed border-cyan-500/40 hover:border-cyan-400 bg-cyan-950/20 hover:bg-cyan-950/30 rounded-2xl flex flex-col items-center justify-center gap-2.5 cursor-pointer transition text-center group"
              >
                <div className="w-12 h-12 rounded-2xl bg-cyan-500/20 group-hover:bg-cyan-500/30 text-cyan-400 flex items-center justify-center shadow-lg shadow-cyan-950">
                  <ImageIcon className="w-6 h-6" />
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-100 flex items-center justify-center gap-1.5">
                    <span>{isFa ? 'انتخاب تصویر JPG یا PNG جهت تبدیل خودکار به SVG' : 'Select JPG/PNG for auto SVG vectorization'}</span>
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1">
                    {isFa 
                      ? 'عکس را آپلود کنید تا هوشمندانه به منحنی‌ها و خطوط وکتور SVG خالص با رنگ تفکیک‌شده تبدیل شود.' 
                      : 'Upload photo to convert into pure SVG vector curves with color clustering.'}
                  </div>
                </div>
              </div>

              {/* Vectorization In-Progress State */}
              {isVectorizing && (
                <div className="p-4 bg-cyan-950/60 border border-cyan-500/40 rounded-xl flex items-center justify-center gap-3 text-xs text-cyan-300 animate-pulse">
                  <RefreshCw className="w-4 h-4 animate-spin text-cyan-400" />
                  <span>{isFa ? 'در حال برداری‌سازی تصویر و محاسبه خطوط دقیق SVG...' : 'Vectorizing image and calculating precise SVG paths...'}</span>
                </div>
              )}

              {/* Vectorization Error */}
              {vectorizeError && (
                <div className="p-3 bg-red-950/40 border border-red-500/40 rounded-xl text-xs text-red-300">
                  {vectorizeError}
                </div>
              )}

              {/* Vectorization Result & Fine-tuning */}
              {vectorizeResult && !isVectorizing && (
                <div className="p-3.5 bg-slate-950/80 rounded-xl border border-slate-800 space-y-3.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span className="text-xs font-bold text-emerald-300">
                        {isFa ? `تبدیل شد: ${uploadedImageName}` : `Vectorized: ${uploadedImageName}`}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-[10px] font-mono text-slate-400">
                      <span className="px-2 py-0.5 bg-slate-900 rounded border border-slate-800">
                        {vectorizeResult.shapeCount} {isFa ? 'شکل وکتور' : 'shapes'}
                      </span>
                      <span className="px-2 py-0.5 bg-cyan-950 text-cyan-300 rounded border border-cyan-800">
                        {vectorizeResult.palette.length} {isFa ? 'رنگ' : 'colors'}
                      </span>
                    </div>
                  </div>

                  {/* Side-by-side comparison (Original vs SVG) */}
                  <div className="grid grid-cols-2 gap-2">
                    <div className="bg-slate-900/90 rounded-xl p-2 border border-slate-800 flex flex-col items-center gap-1.5">
                      <span className="text-[10px] text-slate-400 font-semibold">{isFa ? 'تصویر اولیه (JPG)' : 'Original (JPG)'}</span>
                      {uploadedImageSrc && (
                        <img 
                          src={uploadedImageSrc} 
                          alt="Original" 
                          className="w-24 h-24 object-contain rounded-lg border border-slate-800 bg-slate-950" 
                        />
                      )}
                    </div>

                    <div className="bg-slate-900/90 rounded-xl p-2 border border-cyan-500/30 flex flex-col items-center gap-1.5">
                      <span className="text-[10px] text-cyan-300 font-semibold">{isFa ? 'وکتور خالص تلگرام (SVG)' : 'Telegram Pure Vector (SVG)'}</span>
                      {vectorizeResult.svgDataUrl && (
                        <img 
                          src={vectorizeResult.svgDataUrl} 
                          alt="SVG Result" 
                          className="w-24 h-24 object-contain rounded-lg border border-cyan-500/20 bg-slate-950" 
                        />
                      )}
                    </div>
                  </div>

                  {/* Extracted Color Palette */}
                  <div className="space-y-1">
                    <span className="text-[11px] text-slate-400">{isFa ? 'پالت رنگ‌های استخراج‌شده وکتور:' : 'Extracted Vector Palette:'}</span>
                    <div className="flex flex-wrap gap-1.5">
                      {vectorizeResult.palette.map((hex, idx) => (
                        <div 
                          key={idx} 
                          className="w-5 h-5 rounded-md border border-slate-700 shadow-sm"
                          style={{ backgroundColor: hex }}
                          title={hex}
                        />
                      ))}
                    </div>
                  </div>

                  {/* 1-Click Fidelity Presets */}
                  <div className="space-y-1.5 pt-1">
                    <span className="text-[11px] font-bold text-slate-300 flex items-center gap-1">
                      <Zap className="w-3.5 h-3.5 text-amber-400" />
                      <span>{isFa ? 'سطح دقت برداری‌سازی (بدون افت کیفیت):' : 'Vector Fidelity Preset:'}</span>
                    </span>
                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        onClick={() => {
                          setVectorFidelityPreset('ultra');
                          setVectorColorCount(18);
                          setVectorResolution(256);
                          setVectorSmoothing(0.55);
                          setVectorMode('detailed');
                          if (uploadedImageSrc && uploadedImageName) {
                            performImageVectorization(uploadedImageSrc, uploadedImageName, {
                              colorCount: 18,
                              resolution: 256,
                              smoothing: 0.55,
                              mode: 'detailed',
                            });
                          }
                        }}
                        className={`p-2 rounded-xl border text-center transition cursor-pointer ${
                          vectorFidelityPreset === 'ultra'
                            ? 'bg-gradient-to-b from-cyan-950 to-blue-950 border-cyan-400 text-cyan-200 shadow-md ring-1 ring-cyan-500/50'
                            : 'bg-slate-900/80 border-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        <div className="text-[11px] font-bold">{isFa ? '💎 حداکثر دقت (Ultra)' : 'Ultra Fidelity'}</div>
                        <div className="text-[9px] text-slate-400">{isFa ? '۱۸ رنگ + وضوح ۲۵۶px' : '18 colors, 256px'}</div>
                      </button>

                      <button
                        onClick={() => {
                          setVectorFidelityPreset('high');
                          setVectorColorCount(12);
                          setVectorResolution(180);
                          setVectorSmoothing(0.8);
                          setVectorMode('detailed');
                          if (uploadedImageSrc && uploadedImageName) {
                            performImageVectorization(uploadedImageSrc, uploadedImageName, {
                              colorCount: 12,
                              resolution: 180,
                              smoothing: 0.8,
                              mode: 'detailed',
                            });
                          }
                        }}
                        className={`p-2 rounded-xl border text-center transition cursor-pointer ${
                          vectorFidelityPreset === 'high'
                            ? 'bg-gradient-to-b from-cyan-950 to-blue-950 border-cyan-400 text-cyan-200 shadow-md ring-1 ring-cyan-500/50'
                            : 'bg-slate-900/80 border-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        <div className="text-[11px] font-bold">{isFa ? '⚡ استاندارد تلگرام' : 'High Vector'}</div>
                        <div className="text-[9px] text-slate-400">{isFa ? '۱۲ رنگ + وضوح ۱۸۰px' : '12 colors, 180px'}</div>
                      </button>

                      <button
                        onClick={() => {
                          setVectorFidelityPreset('balanced');
                          setVectorColorCount(6);
                          setVectorResolution(128);
                          setVectorSmoothing(1.2);
                          setVectorMode('flat');
                          if (uploadedImageSrc && uploadedImageName) {
                            performImageVectorization(uploadedImageSrc, uploadedImageName, {
                              colorCount: 6,
                              resolution: 128,
                              smoothing: 1.2,
                              mode: 'flat',
                            });
                          }
                        }}
                        className={`p-2 rounded-xl border text-center transition cursor-pointer ${
                          vectorFidelityPreset === 'balanced'
                            ? 'bg-gradient-to-b from-cyan-950 to-blue-950 border-cyan-400 text-cyan-200 shadow-md ring-1 ring-cyan-500/50'
                            : 'bg-slate-900/80 border-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        <div className="text-[11px] font-bold">{isFa ? '🎨 فلت آرت مینیمال' : 'Flat Minimal'}</div>
                        <div className="text-[9px] text-slate-400">{isFa ? '۶ رنگ + سبک فلت' : '6 colors, flat'}</div>
                      </button>
                    </div>
                  </div>

                  {/* Precision & Resolution Controls */}
                  <div className="pt-2 border-t border-slate-800/80 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-slate-300">
                        <span>{isFa ? 'تعداد رنگ‌های تفکیکی:' : 'Color Count:'}</span>
                        <span className="font-mono text-cyan-300 font-bold">{vectorColorCount}</span>
                      </div>
                      <input
                        type="range"
                        min={2}
                        max={24}
                        value={vectorColorCount}
                        onChange={(e) => setVectorColorCount(Number(e.target.value))}
                        className="w-full accent-cyan-400"
                      />
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-slate-300">
                        <span>{isFa ? 'دقت و رزولوشن وکتور:' : 'Vector Resolution:'}</span>
                        <span className="font-mono text-cyan-300 font-bold">{vectorResolution}px</span>
                      </div>
                      <input
                        type="range"
                        min={64}
                        max={320}
                        step={16}
                        value={vectorResolution}
                        onChange={(e) => setVectorResolution(Number(e.target.value))}
                        className="w-full accent-cyan-400"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => {
                          setVectorMode('detailed');
                          if (uploadedImageSrc && uploadedImageName) {
                            performImageVectorization(uploadedImageSrc, uploadedImageName, { mode: 'detailed' });
                          }
                        }}
                        className={`px-2 py-1 rounded-lg text-[11px] font-semibold transition ${
                          vectorMode === 'detailed' ? 'bg-cyan-500/30 text-cyan-300 border border-cyan-500/50' : 'text-slate-400 hover:text-white bg-slate-900'
                        }`}
                      >
                        {isFa ? 'حالت دقیق و پرجزئیات' : 'Detailed'}
                      </button>
                      <button
                        onClick={() => {
                          setVectorMode('flat');
                          if (uploadedImageSrc && uploadedImageName) {
                            performImageVectorization(uploadedImageSrc, uploadedImageName, { mode: 'flat' });
                          }
                        }}
                        className={`px-2 py-1 rounded-lg text-[11px] font-semibold transition ${
                          vectorMode === 'flat' ? 'bg-cyan-500/30 text-cyan-300 border border-cyan-500/50' : 'text-slate-400 hover:text-white bg-slate-900'
                        }`}
                      >
                        {isFa ? 'حالت فلت و مینیمال' : 'Flat Style'}
                      </button>
                    </div>

                    <button
                      onClick={handleReVectorize}
                      className="flex items-center gap-1 px-3 py-1.5 bg-cyan-950 hover:bg-cyan-900 border border-cyan-600/50 text-cyan-300 rounded-lg text-xs font-bold transition cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>{isFa ? 'اعمال مجدد تنظیمات' : 'Re-calculate'}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: Upload Custom SVG */}
          {activeTab === 'svg' && (
            <div className="space-y-4">
              <div className="text-xs font-semibold text-slate-300">
                {isFa ? 'فایل وکتور SVG خود را انتخاب کنید:' : 'Upload your vector SVG file:'}
              </div>

              <input
                type="file"
                ref={fileInputRef}
                accept=".svg"
                onChange={handleSvgFileUpload}
                className="hidden"
              />

              <div
                onClick={() => fileInputRef.current?.click()}
                className="p-6 border-2 border-dashed border-cyan-500/40 hover:border-cyan-400 bg-cyan-950/10 hover:bg-cyan-950/20 rounded-2xl flex flex-col items-center justify-center gap-3 cursor-pointer transition text-center group"
              >
                <div className="w-12 h-12 rounded-2xl bg-cyan-500/20 group-hover:bg-cyan-500/30 text-cyan-400 flex items-center justify-center shadow-lg shadow-cyan-950">
                  <FolderOpen className="w-6 h-6" />
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-200">
                    {isFa ? 'برای انتخاب فایل وکتور SVG کلیک کنید' : 'Click to browse SVG vector file'}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {isFa ? 'آیکون‌ها، لوگوها یا طراحی‌های ایلوستریتور با فرمت SVG' : 'Icons, logos, or Illustrator SVG exports'}
                  </div>
                </div>
              </div>

              {uploadedSvgName && (
                <div className="p-3 bg-emerald-950/40 border border-emerald-500/40 rounded-xl flex items-center justify-between text-xs text-emerald-300">
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
                    <div>
                      <span className="font-bold">{isFa ? `فایل آماده جایگزینی: ${uploadedSvgName}` : `Ready to replace: ${uploadedSvgName}`}</span>
                      {uploadedSvgStats && (
                        <div className="text-[10px] text-emerald-400/90 font-mono mt-0.5 space-y-0.5">
                          <div>
                            {isFa 
                              ? `✓ تمام المان‌های وکتور (${uploadedSvgStats.shapesCount} گروه مسیر) با موفقیت شناسایی و آماده شد`
                              : `✓ All vector elements (${uploadedSvgStats.shapesCount} groups) parsed successfully`}
                          </div>
                          <div className="text-cyan-300 font-sans font-semibold">
                            {isFa
                              ? '✨ تمام رنگ‌های چندگانه و اصلی SVG به‌صورت ۱۰۰٪ حفظ می‌شوند'
                              : '✨ All rich multi-colors of the SVG are 100% preserved'}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="text-[11px] underline text-emerald-400 hover:text-white cursor-pointer shrink-0"
                  >
                    {isFa ? 'تغییر فایل' : 'Change'}
                  </button>
                </div>
              )}

              {svgError && (
                <div className="p-3 bg-red-950/40 border border-red-500/40 rounded-xl text-xs text-red-300">
                  {svgError}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: Preset Shapes & Icons */}
          {activeTab === 'shapes' && (
            <div className="space-y-4">
              <div className="text-xs font-semibold text-slate-300">
                {isFa ? 'شکل یا نماد جایگزین را انتخاب کنید:' : 'Select a shape or symbol to replace with:'}
              </div>

              {/* Grid of Preset Shapes */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {PRESET_SHAPE_ITEMS.map((item) => {
                  const IconComp = item.icon;
                  const isSelected = selectedShapeId === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => {
                        setSelectedShapeId(item.id);
                        setShapeColor(item.color);
                      }}
                      className={`flex items-center gap-3 p-3 rounded-xl border text-start transition cursor-pointer ${
                        isSelected
                          ? 'bg-cyan-950/80 border-cyan-500 shadow-md shadow-cyan-950/60 ring-1 ring-cyan-500/50'
                          : 'bg-slate-950/50 hover:bg-slate-800 border-slate-800 text-slate-300'
                      }`}
                    >
                      <div 
                        className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 shadow-inner"
                        style={{ backgroundColor: `${item.color}22`, color: item.color }}
                      >
                        <IconComp className="w-5 h-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold truncate text-slate-200">
                          {isFa ? item.nameFa : item.nameEn}
                        </div>
                        <div className="text-[10px] text-slate-500 font-mono truncate">
                          {item.id}
                        </div>
                      </div>
                      {isSelected && <Check className="w-4 h-4 text-cyan-400 shrink-0" />}
                    </button>
                  );
                })}
              </div>

              {/* Shape Color & Styling */}
              <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                    <Palette className="w-3.5 h-3.5 text-cyan-400" />
                    {isFa ? 'رنگ شکل انتخابی:' : 'Shape Color:'}
                  </span>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={shapeColor}
                      onChange={(e) => setShapeColor(e.target.value)}
                      className="w-6 h-6 rounded border border-slate-700 bg-transparent cursor-pointer"
                    />
                    <span className="font-mono text-xs text-slate-400">{shapeColor.toUpperCase()}</span>
                  </div>
                </div>

                {/* Color Swatches */}
                <div className="flex flex-wrap gap-1.5">
                  {COLOR_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      onClick={() => setShapeColor(hex)}
                      className={`w-6 h-6 rounded-lg border transition cursor-pointer ${
                        shapeColor.toUpperCase() === hex.toUpperCase()
                          ? 'border-white scale-110 shadow'
                          : 'border-slate-800 hover:scale-105'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>

                {/* Optional Stroke */}
                <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-xs">
                  <span className="text-slate-400">{isFa ? 'ضخامت حاشیه (Stroke):' : 'Stroke Width:'}</span>
                  <div className="flex items-center gap-2">
                    <input
                      type="range"
                      min={0}
                      max={24}
                      value={strokeWidth}
                      onChange={(e) => setStrokeWidth(Number(e.target.value))}
                      className="w-28 accent-cyan-400"
                    />
                    <span className="font-mono text-cyan-300 w-6 text-end">{strokeWidth}px</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: Custom Text & Emoji */}
          {activeTab === 'text' && (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300">
                  {isFa ? 'متن یا ایموجی جدید:' : 'New Text or Emoji:'}
                </label>
                <input
                  type="text"
                  value={textVal}
                  onChange={(e) => setTextVal(e.target.value)}
                  placeholder={isFa ? 'متن خود را بنویسید...' : 'Type text...'}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
                />
              </div>

              {/* Quick Emojis */}
              <div className="space-y-1.5">
                <span className="text-[11px] text-slate-400">{isFa ? 'افزودن ایموجی‌های سریع:' : 'Quick Emojis:'}</span>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_EMOJIS.map((em) => (
                    <button
                      key={em}
                      onClick={() => setTextVal((prev) => prev + em)}
                      className="w-8 h-8 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 flex items-center justify-center text-sm hover:scale-110 transition active:scale-95 cursor-pointer"
                    >
                      {em}
                    </button>
                  ))}
                </div>
              </div>

              {/* Text Size & Colors */}
              <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300">{isFa ? 'اندازه فونت:' : 'Font Size:'}</span>
                  <div className="flex items-center gap-2">
                    <input
                      type="range"
                      min={16}
                      max={120}
                      value={fontSize}
                      onChange={(e) => setFontSize(Number(e.target.value))}
                      className="w-32 accent-cyan-400"
                    />
                    <span className="font-mono text-cyan-300 w-8 text-end">{fontSize}px</span>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300">{isFa ? 'رنگ متن:' : 'Text Color:'}</span>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={fontColor}
                      onChange={(e) => setFontColor(e.target.value)}
                      className="w-6 h-6 rounded border border-slate-700 bg-transparent cursor-pointer"
                    />
                    <span className="font-mono text-xs text-slate-400">{fontColor.toUpperCase()}</span>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300">{isFa ? 'فونت:' : 'Font Family:'}</span>
                  <select
                    value={fontFamily}
                    onChange={(e) => setFontFamily(e.target.value)}
                    className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs text-slate-200"
                  >
                    {PRESET_FONTS.map((f) => (
                      <option key={f.id} value={f.fontFamily}>
                        {isFa ? (f.labelFa || f.name) : (f.labelEn || f.name)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* Setting: Preserve Colors (Only vector shape changes) */}
          {(() => {
            const layerColorInfo = extractOriginalLayerColors(currentLayer, lottieData);
            return (
              <div className="p-3.5 bg-gradient-to-r from-purple-950/40 to-indigo-950/40 rounded-xl border border-purple-500/30 flex flex-col gap-2 text-xs">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <input
                      id="chk-preserve-colors"
                      type="checkbox"
                      checked={preserveColors}
                      onChange={(e) => setPreserveColors(e.target.checked)}
                      className="w-4 h-4 rounded text-purple-500 bg-slate-900 border-slate-700 focus:ring-purple-500/40 accent-purple-500 cursor-pointer"
                    />
                    <label htmlFor="chk-preserve-colors" className="text-purple-200 cursor-pointer font-bold flex items-center gap-1.5">
                      <Palette className="w-3.5 h-3.5 text-purple-400" />
                      <span>{isFa ? 'رنگ‌آمیزی با رنگ لایه فعلی (به جای رنگ‌های اورجینال وکتور جدید)' : 'Recolor with current layer palette (instead of vector original colors)'}</span>
                    </label>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {/* Palette swatches preview */}
                    <div className="flex items-center gap-1 bg-slate-900/80 px-2 py-0.5 rounded-lg border border-purple-800/40">
                      {layerColorInfo.palette.slice(0, 4).map((c, i) => (
                        <div
                          key={i}
                          className="w-3.5 h-3.5 rounded-full border border-white/20 shadow-sm"
                          style={{ backgroundColor: c }}
                          title={c}
                        />
                      ))}
                    </div>
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-purple-900/60 text-purple-300 border border-purple-700/50">
                      {preserveColors ? (isFa ? 'فعال' : 'Active') : (isFa ? 'رنگ اورجینال ✓' : 'Original Colors ✓')}
                    </span>
                  </div>
                </div>
                <p className="text-[11px] text-slate-400 ps-6">
                  {isFa 
                    ? (preserveColors 
                        ? 'رنگ‌های وکتور جدید با رنگ‌بندی لایه فعلی جایگزین خواهند شد.' 
                        : 'رنگ‌های واقعی، گرادیان و پالت اصلی وکتور آپلود شده به‌صورت ۱۰۰٪ دقیق حفظ و نمایش داده می‌شوند.') 
                    : (preserveColors 
                        ? 'The new vector is recolored to match the current layer palette.' 
                        : 'The exact original colors, fills, and palette of the newly uploaded vector are 100% preserved.')}
                </p>
              </div>
            );
          })()}

          {/* Setting: Preserve Animation Keyframes & Effects */}
          <div className="p-3.5 bg-gradient-to-r from-cyan-950/40 to-blue-950/40 rounded-xl border border-cyan-500/30 flex flex-col gap-2 text-xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <input
                  id="chk-preserve-anim"
                  type="checkbox"
                  checked={preserveAnimation}
                  onChange={(e) => setPreserveAnimation(e.target.checked)}
                  className="w-4 h-4 rounded text-cyan-500 bg-slate-900 border-slate-700 focus:ring-cyan-500/40 accent-cyan-500 cursor-pointer"
                />
                <label htmlFor="chk-preserve-anim" className="text-cyan-200 cursor-pointer font-bold flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                  <span>{isFa ? 'حفظ کامل افکت‌ها، انیمیشن و فریم‌های کلیدی لایه' : 'Preserve all effects, motion keyframes & transforms'}</span>
                </label>
              </div>
              <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-cyan-900/60 text-cyan-300 border border-cyan-700/50">
                {preserveAnimation ? (isFa ? 'فعال ✓' : 'Active ✓') : (isFa ? 'غیرفعال' : 'Off')}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 ps-6">
              {isFa 
                ? 'فقط طرح وکتور لایه عوض می‌شود؛ تمام افکت‌ها، مسیرهای حرکتی، چرخش، تغییر اندازه، شفافیت و ترنسفورم دست‌نخورده باقی می‌مانند.' 
                : 'Only the vector artwork changes; all effects, motion paths, rotation, scale, opacity, and transforms remain 100% untouched.'}
            </p>
          </div>

          {/* Setting: Preserve Dynamic Color Changing (Color Cycling) */}
          {colorAnimInfo?.hasAnimatedColor && (
            <div className="p-3.5 bg-gradient-to-r from-amber-950/40 via-rose-950/30 to-purple-950/40 rounded-xl border border-amber-500/40 flex flex-col gap-2 text-xs">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <input
                    id="chk-preserve-color-anim"
                    type="checkbox"
                    checked={preserveColorAnimation}
                    onChange={(e) => setPreserveColorAnimation(e.target.checked)}
                    className="w-4 h-4 rounded text-amber-500 bg-slate-900 border-slate-700 focus:ring-amber-500/40 accent-amber-500 cursor-pointer"
                  />
                  <label htmlFor="chk-preserve-color-anim" className="text-amber-200 cursor-pointer font-bold flex items-center gap-1.5">
                    <span className="text-sm">🌈</span>
                    <span>{isFa ? 'حفظ تغییر لحظه‌ای و پیوسته رنگ لایه (Color Cycling)' : 'Preserve Dynamic Color Cycling Animation'}</span>
                  </label>
                </div>
                <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-amber-900/60 text-amber-300 border border-amber-700/50">
                  {preserveColorAnimation ? (isFa ? 'فعال ✓' : 'Active ✓') : (isFa ? 'غیرفعال' : 'Off')}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 ps-6">
                {isFa 
                  ? 'این لایه دارای تغییر مداوم رنگ است. با فعال بودن این گزینه، شکل جدید دقیقاً طبق فریم‌های کلیدی لایه قبلی هر لحظه تغییر رنگ خواهد داد.' 
                  : 'This layer features continuous moment-to-moment color shifting. When active, the new shape will animate its colors along the exact same keyframes.'}
              </p>
            </div>
          )}

          {/* Setting: Remove Restrictive Clipping Masks & Mattes (جلوگیری از تکه شدن و برش لایه) */}
          <div className={`p-3.5 rounded-xl border flex flex-col gap-2.5 text-xs transition ${
            clippingInfo && (clippingInfo.hasMasks || clippingInfo.hasTrackMatte || clippingInfo.hasTrimPaths || clippingInfo.isVerySmall)
              ? 'bg-gradient-to-r from-rose-950/40 via-amber-950/30 to-purple-950/40 border-amber-500/50 shadow-md'
              : 'bg-gradient-to-r from-slate-950/60 to-slate-900/60 border-slate-800'
          }`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <input
                  id="chk-remove-clipping"
                  type="checkbox"
                  checked={removeClipping}
                  onChange={(e) => setRemoveClipping(e.target.checked)}
                  className="w-4 h-4 rounded text-rose-500 bg-slate-900 border-slate-700 focus:ring-rose-500/40 accent-rose-500 cursor-pointer"
                />
                <label htmlFor="chk-remove-clipping" className="text-white cursor-pointer font-bold flex items-center gap-1.5">
                  <Scissors className="w-4 h-4 text-rose-400 rotate-90" />
                  <span>
                    {isFa 
                      ? 'حذف ماسک‌ها و برش‌های محدودکننده (نمایش ۱۰۰٪ کامل وکتور بدون تکه شدن)' 
                      : 'Remove Restrictive Masks & Mattes (Show 100% Full Uncut Vector)'}
                  </span>
                </label>
              </div>
              <span className={`px-2 py-0.5 rounded text-[10px] font-mono border ${
                removeClipping
                  ? 'bg-rose-900/70 text-rose-200 border-rose-600/60'
                  : 'bg-slate-900 text-slate-400 border-slate-700'
              }`}>
                {removeClipping ? (isFa ? 'رفع برش و تکه شدن ✓' : 'Uncut & Full ✓') : (isFa ? 'حفظ ماسک‌ها' : 'Keep Masks')}
              </span>
            </div>

            {/* Detailed clipping reasons if detected */}
            {clippingInfo && (clippingInfo.hasMasks || clippingInfo.hasTrackMatte || clippingInfo.hasTrimPaths || clippingInfo.isVerySmall) && (
              <div className="p-2.5 bg-black/40 rounded-lg border border-amber-500/30 text-[11px] text-amber-200/90 flex flex-col gap-1.5">
                <div className="font-bold flex items-center gap-1.5 text-amber-300">
                  <span>⚠️</span>
                  <span>{isFa ? 'علت تکه شدن یا کوچک آمدن لایه در فایل اصلی شناسایی شد:' : 'Clipping detected in the original sticker layer:'}</span>
                </div>
                <ul className="list-disc list-inside ps-1 space-y-0.5 text-slate-300">
                  {clippingInfo.reasonsForClipping.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
                <p className="text-[10px] text-emerald-300 font-semibold mt-1">
                  {isFa
                    ? '💡 با روشن بودن گزینه بالا، تمام ماسک‌های برش حذف می‌شوند و وکتور جدید به‌صورت کاملاً سالم و یکپارچه ظاهر می‌شود.'
                    : '💡 With this active, clipping masks are eliminated so the new vector displays completely intact.'}
                </p>
              </div>
            )}

            <p className="text-[11px] text-slate-400 ps-6">
              {isFa
                ? 'در صورتی که لایه قبلی دارای ماسک (Mask) یا ترک‌مت (Track Matte) بوده باشد، با این گزینه لایه جدید بریده و تکه‌تکه نمی‌شود و تمام اجزای آن به نمایش درمی‌آیند.'
                : 'Prevents the new vector from being sliced or cropped by masks or track mattes left over from the original layer.'}
            </p>
          </div>

          {/* Setting: Bring to Front (جلوترین لایه جهت جلوگیری از پوشانده شدن توسط سایر لایه‌ها) */}
          <div className="p-3.5 bg-gradient-to-r from-blue-950/40 via-cyan-950/30 to-indigo-950/40 rounded-xl border border-cyan-500/40 flex flex-col gap-2 text-xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <input
                  id="chk-bring-to-front"
                  type="checkbox"
                  checked={bringToFront}
                  onChange={(e) => setBringToFront(e.target.checked)}
                  className="w-4 h-4 rounded text-cyan-500 bg-slate-900 border-slate-700 focus:ring-cyan-500/40 accent-cyan-500 cursor-pointer"
                />
                <label htmlFor="chk-bring-to-front" className="text-white cursor-pointer font-bold flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-cyan-400" />
                  <span>
                    {isFa 
                      ? 'انتقال به بالاترین سطح (جلوترین لایه - مانع از پوشانده شدن توسط سایر لایه‌ها)' 
                      : 'Bring to Front (Topmost Layer - Prevents other layers from covering)'}
                  </span>
                </label>
              </div>
              <span className={`px-2 py-0.5 rounded text-[10px] font-mono border ${
                bringToFront
                  ? 'bg-cyan-900/70 text-cyan-200 border-cyan-600/60'
                  : 'bg-slate-900 text-slate-400 border-slate-700'
              }`}>
                {bringToFront ? (isFa ? 'بالاترین سطح ✓' : 'Front ✓') : (isFa ? 'موقعیت فعلی' : 'Original')}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 ps-6">
              {isFa
                ? 'با فعال بودن این گزینه، لایه جدید به بالاترین سطح استیکر منتقل می‌شود تا اجزای دیگر (مثل سر، مو یا بدن کاراکتر) روی آن نیفتند و وکتور جدید به‌صورت ۱۰۰٪ کامل و واضح دیده شود.'
                : 'Places the replaced vector at the very front of the layer stack so other character elements cannot cover, crop, or hide parts of it.'}
            </p>
          </div>

          {/* Setting: Vector Alignment & Exact Fit (چسبیدن و قرارگیری دقیق سر جای لایه قبلی) */}
          <div className="p-3.5 bg-gradient-to-r from-emerald-950/30 to-teal-950/30 rounded-xl border border-emerald-500/30 flex flex-col gap-2.5 text-xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Target className="w-4 h-4 text-emerald-400" />
                <span className="text-emerald-200 font-bold">
                  {isFa ? 'موقعیت و انطباق ابعاد لایه (Auto-Fit & Bounds)' : 'Position & Bounds Fitting'}
                </span>
              </div>
              <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-900/60 text-emerald-300 border border-emerald-700/50">
                {fitMode === 'aspect-fit' 
                  ? (isFa ? 'چسبیدن به کادر قبلی ✓' : 'Exact Fit ✓')
                  : fitMode === 'canvas-fit'
                  ? (isFa ? 'اندازه کامل بوم ✓' : 'Full Canvas ✓')
                  : fitMode === 'stretch' 
                  ? (isFa ? 'پر کردن کادر' : 'Stretch') 
                  : (isFa ? 'مرکز لایه' : 'Center Only')}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button
                type="button"
                onClick={() => setFitMode('canvas-fit')}
                className={`flex flex-col items-center justify-center p-2.5 rounded-xl border transition text-center cursor-pointer ${
                  fitMode === 'canvas-fit'
                    ? 'bg-gradient-to-b from-emerald-500/30 to-teal-600/30 border-emerald-400 text-emerald-200 shadow-md shadow-emerald-950/60 font-black ring-1 ring-emerald-400/50'
                    : 'bg-slate-950/50 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                }`}
              >
                <span className="text-xs flex items-center gap-1 font-bold">
                  <Maximize2 className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{isFa ? 'اندازه کامل بوم (پیشنهادی)' : 'Full Canvas (Best)'}</span>
                </span>
                <span className="text-[10px] text-emerald-300/80 mt-0.5">{isFa ? 'کامل، بدون تکه شدن' : 'Full scale, unclipped'}</span>
              </button>

              <button
                type="button"
                onClick={() => setFitMode('aspect-fit')}
                className={`flex flex-col items-center justify-center p-2.5 rounded-xl border transition text-center cursor-pointer ${
                  fitMode === 'aspect-fit'
                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200 shadow-sm shadow-emerald-950/50 font-bold'
                    : 'bg-slate-950/50 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                }`}
              >
                <span className="text-xs">{isFa ? 'کادر قبلی' : 'Exact Fit'}</span>
                <span className="text-[10px] text-slate-400 mt-0.5">{isFa ? 'اندازه لایه قبلی' : 'Original bounds'}</span>
              </button>

              <button
                type="button"
                onClick={() => setFitMode('stretch')}
                className={`flex flex-col items-center justify-center p-2.5 rounded-xl border transition text-center cursor-pointer ${
                  fitMode === 'stretch'
                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200 shadow-sm shadow-emerald-950/50 font-bold'
                    : 'bg-slate-950/50 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                }`}
              >
                <span className="text-xs">{isFa ? 'انطباق (Stretch)' : 'Stretch'}</span>
                <span className="text-[10px] text-slate-400 mt-0.5">{isFa ? 'پر کردن کامل کادر' : 'Fill bounds'}</span>
              </button>

              <button
                type="button"
                onClick={() => setFitMode('center-only')}
                className={`flex flex-col items-center justify-center p-2.5 rounded-xl border transition text-center cursor-pointer ${
                  fitMode === 'center-only'
                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200 shadow-sm shadow-emerald-950/50 font-bold'
                    : 'bg-slate-950/50 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                }`}
              >
                <span className="text-xs">{isFa ? 'فقط مرکز (1:1)' : 'Center 1:1'}</span>
                <span className="text-[10px] text-slate-400 mt-0.5">{isFa ? 'بدون تغییر مقیاس' : 'No scaling'}</span>
              </button>
            </div>

            {/* Custom Scale Slider */}
            <div className="pt-2 border-t border-slate-800/80 space-y-1">
              <div className="flex items-center justify-between text-slate-300">
                <span className="flex items-center gap-1 font-medium">
                  <ZoomIn className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{isFa ? 'بزرگنمایی و اندازه اختصاصی وکتور:' : 'Custom Vector Scale:'}</span>
                </span>
                <span className="font-mono text-emerald-300 font-bold">{Math.round(customScale * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.5}
                max={2.0}
                step={0.05}
                value={customScale}
                onChange={(e) => setCustomScale(Number(e.target.value))}
                className="w-full accent-emerald-400"
              />
              <div className="flex justify-between text-[10px] text-slate-500 font-mono">
                <span>50%</span>
                <span>100% (پیش‌فرض)</span>
                <span>200%</span>
              </div>
            </div>

            <p className="text-[11px] text-slate-400 leading-relaxed">
              {isFa
                ? '🎯 در صورتی که لایه قبلی خیلی ریز بوده، گزینه «اندازه کامل بوم» را انتخاب کنید تا وکتور جدید در ابعاد کامل و خوانا قرار گیرد.'
                : '🎯 If the original layer was tiny, select "Full Canvas" to ensure the new vector displays at full legible scale.'}
            </p>
          </div>

          {/* Setting: Parent & Link Synchronization */}
          <div className="p-3.5 bg-slate-950/60 rounded-xl border border-slate-800 flex flex-col gap-3 text-xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Link className="w-4 h-4 text-cyan-400" />
                <span className="text-slate-200 font-bold">
                  {isFa ? 'اتصال و هماهنگی حرکت با سایر لایه‌ها (Parent & Sync)' : 'Link & Synchronize Motion with Other Layers'}
                </span>
              </div>
              <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-slate-900 text-slate-300 border border-slate-700">
                {selectedParent !== null && selectedParent !== 'keep'
                  ? (isFa ? `متصل به #${selectedParent}` : `Linked to #${selectedParent}`)
                  : selectedParent === 'keep' && currentLayer.parent !== undefined
                  ? (isFa ? `والد فعلی #${currentLayer.parent}` : `Current Parent #${currentLayer.parent}`)
                  : (isFa ? 'مستقل' : 'Independent')}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {/* Parent Layer Select */}
              <div className="space-y-1.5">
                <label className="text-[11px] text-slate-400 font-medium flex items-center gap-1">
                  <span>{isFa ? 'لایه والد (حرکت و جابجایی پیوسته):' : 'Parent Layer (Move & Scale together):'}</span>
                </label>
                <select
                  value={selectedParent === 'keep' ? (currentLayer.parent !== undefined ? currentLayer.parent : '') : (selectedParent !== null ? selectedParent : '')}
                  onChange={(e) => setSelectedParent(e.target.value === '' ? null : Number(e.target.value))}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:border-cyan-500 focus:outline-hidden"
                >
                  <option value="">{isFa ? 'بدون والد (لایه مستقل)' : 'None (Independent)'}</option>
                  {currentLayerList
                    .filter((l) => l.ind !== currentLayer.ind)
                    .map((l) => (
                      <option key={l.ind} value={l.ind}>
                        #{l.ind} - {l.nm || `Layer ${l.ind}`} {currentLayer.parent === l.ind ? (isFa ? '(والد فعلی ✓)' : '(Current Parent ✓)') : ''}
                      </option>
                    ))}
                </select>
              </div>

              {/* Synchronize Motion Keyframes from Another Layer */}
              <div className="space-y-1.5">
                <label className="text-[11px] text-slate-400 font-medium flex items-center gap-1">
                  <span>{isFa ? 'همگام‌سازی حرکت از لایه دیگر:' : 'Synchronize Motion From:'}</span>
                </label>
                <select
                  value={motionSyncSource}
                  onChange={(e) => setMotionSyncSource(e.target.value === 'keep_original' ? 'keep_original' : Number(e.target.value))}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:border-cyan-500 focus:outline-hidden"
                >
                  <option value="keep_original">{isFa ? 'حفظ انیمیشن لایه اصلی (پیش‌فرض)' : 'Keep original layer animation'}</option>
                  {allSelectableMotionLayers.map((item) => (
                    <option key={item.ind} value={item.ind}>
                      {isFa ? `کپی حرکت یکسان از: ${item.label}` : `Copy exact motion from: ${item.label}`}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <p className="text-[11px] text-slate-400 leading-relaxed">
              {isFa
                ? '💡 برای چسبیدن کامل به سایر لایه‌ها و حرکت یکدست، لایه والد را انتخاب کنید یا فریم‌های کلیدی حرکت را از لایه دلخواه کپی نمایید.'
                : '💡 To ensure the replaced layer remains tightly glued and synchronized with other elements, select a parent layer or copy motion keyframes.'}
            </p>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-4 border-t border-slate-800 bg-slate-950/50 flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 px-2.5 py-1 bg-emerald-950/70 border border-emerald-500/40 rounded-lg text-emerald-300 text-[11px] font-bold">
            <CheckCircle className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>{isFa ? 'وکتور خالص ۱۰۰٪ سازگار با تلگرام' : 'Pure Vector 100% Telegram Ready'}</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              id="btn-cancel-replace"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition cursor-pointer"
            >
              {isFa ? 'انصراف' : 'Cancel'}
            </button>

            <button
              id="btn-confirm-replace"
              onClick={handleExecuteReplacement}
              className="flex items-center gap-2 px-5 py-2 text-xs font-bold text-slate-950 bg-gradient-to-r from-cyan-400 to-blue-400 hover:from-cyan-300 hover:to-blue-300 rounded-xl shadow-lg shadow-cyan-950/60 transition active:scale-95 cursor-pointer"
            >
              <ArrowLeftRight className="w-4 h-4" />
              <span>{isFa ? 'تایید و جایگزینی وکتور' : 'Confirm & Replace Vector'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

