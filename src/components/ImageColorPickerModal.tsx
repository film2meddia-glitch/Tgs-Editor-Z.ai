import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { 
  X, 
  Upload, 
  Pipette, 
  Sparkles, 
  Image as ImageIcon, 
  Check, 
  Palette, 
  ZoomIn, 
  FolderOpen,
  Layers,
  CheckCircle2,
  Sliders,
  RotateCcw,
  Sparkle,
  RefreshCw,
  Zap,
  Download
} from 'lucide-react';
import { LottieAnimation } from '../types/tgs';
import { 
  extractPaletteFromImage, 
  ExtractedPaletteColor, 
  PRESET_GALLERY_IMAGES, 
} from '../utils/imagePaletteExtractor';
import { rgbToHex, compressImageForSticker, findLayerInLottie } from '../utils/tgsConverter';
import { extractShapeSvgElements } from '../utils/lottieShapePreview';
import { vectorizeImageToSvg, VectorizeResult } from '../utils/imageToSvgVector';

interface ImageColorPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: 'fa' | 'en';
  lottieData: LottieAnimation;
  selectedLayerIndex?: number | null;
  targetLayerIndex?: number | null;
  initialColor?: string;
  onApplyColorToLayer: (
    layerIndex: number, 
    colorHex: string, 
    target: 'fill' | 'stroke' | 'text' | 'all'
  ) => void;
  onApplyVectorizedSvg?: (
    layerIndex: number,
    svgString: string,
    imageName: string,
    preserveAnimation: boolean
  ) => void;
  onAddVectorizedSvgLayer?: (
    svgString: string,
    imageName: string
  ) => void;
  onFillVectorWithImage?: (
    layerIndex: number,
    dataUrl: string,
    width: number,
    height: number,
    imageName: string,
    textureScale: number,
    textureOffsetX: number,
    textureOffsetY: number,
    preserveAnimation: boolean
  ) => void;
  onApplyImageToLayer?: (
    layerIndex: number,
    dataUrl: string,
    width: number,
    height: number,
    imageName: string,
    preserveAnimation: boolean
  ) => void;
  onAddImageLayer?: (
    dataUrl: string,
    width: number,
    height: number,
    fileName: string
  ) => void;
  onApplyBatchRecolor?: (updated: LottieAnimation) => void;
}

export const ImageColorPickerModal: React.FC<ImageColorPickerModalProps> = ({
  isOpen,
  onClose,
  lang,
  lottieData,
  selectedLayerIndex,
  targetLayerIndex,
  initialColor = '#24A1DE',
  onApplyColorToLayer,
  onApplyVectorizedSvg,
  onAddVectorizedSvgLayer,
  onFillVectorWithImage,
  onApplyImageToLayer,
  onAddImageLayer,
}) => {
  const isFa = lang === 'fa';
  const fileInputRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const loupeCanvasRef = useRef<HTMLCanvasElement>(null);

  const effectiveLayerIndex = targetLayerIndex ?? selectedLayerIndex ?? (lottieData.layers[0]?.ind ?? null);
  const selectedLayer = effectiveLayerIndex != null ? findLayerInLottie(lottieData, effectiveLayerIndex)?.layer : undefined;
  const isTextLayer = selectedLayer?.ty === 5 || Boolean(selectedLayer?.t);
  const isShapeLayer = selectedLayer?.ty === 4 || Boolean(selectedLayer?.shapes);
  const canTexture = isShapeLayer || isTextLayer;

  // Application Modes:
  // 'vectorize_svg': Converts image to 100% pure SVG Vector shapes (100% Telegram TGS compatible, NEVER dropped by rlottie!)
  // 'vector_texture': Apply the image as a texture/fill inside the vector shape (alpha matte)
  // 'exact_photo': Replace layer with raw rectangular photo
  // 'color_palette': Sample solid hex colors using eyedropper / extracted palette
  const [applyMode, setApplyMode] = useState<'vectorize_svg' | 'vector_texture' | 'exact_photo' | 'color_palette'>('vectorize_svg');

  // Tabs: 'upload' | 'preset_gallery'
  const [sourceTab, setSourceTab] = useState<'upload' | 'preset_gallery'>('upload');

  // Image source state
  const [currentImageSrc, setCurrentImageSrc] = useState<string>(PRESET_GALLERY_IMAGES[0].thumbnailUrl);
  const [currentImageTitle, setCurrentImageTitle] = useState<string>(PRESET_GALLERY_IMAGES[0].titleFa);
  const [imageDimensions, setImageDimensions] = useState<{ width: number; height: number }>({ width: 512, height: 512 });
  const [isExtracting, setIsExtracting] = useState<boolean>(false);
  const [extractedPalette, setExtractedPalette] = useState<ExtractedPaletteColor[]>([]);

  // Vectorizer State
  const [vectorColorCount, setVectorColorCount] = useState<number>(16);
  const [vectorSmoothing, setVectorSmoothing] = useState<number>(0.6);
  const [vectorResult, setVectorResult] = useState<VectorizeResult | null>(null);
  const [isVectorizing, setIsVectorizing] = useState<boolean>(false);

  // Texture Customization Controls
  const [textureScale, setTextureScale] = useState<number>(1.0);
  const [textureOffsetX, setTextureOffsetX] = useState<number>(0);
  const [textureOffsetY, setTextureOffsetY] = useState<number>(0);

  // Selected Color & Target
  const [selectedColorHex, setSelectedColorHex] = useState<string>(initialColor);
  const [colorTarget, setColorTarget] = useState<'fill' | 'stroke' | 'text' | 'all'>(isTextLayer ? 'text' : 'fill');
  const [preserveAnimation, setPreserveAnimation] = useState<boolean>(true);

  // Eyedropper hover/loupe state
  const [hoverColor, setHoverColor] = useState<{ hex: string; rgb: [number, number, number] } | null>(null);
  const [cursorPos, setCursorPos] = useState<{ x: number; y: number; canvasX: number; canvasY: number } | null>(null);
  const [isHoveringImage, setIsHoveringImage] = useState<boolean>(false);

  // Image Element Ref
  const activeImageRef = useRef<HTMLImageElement | null>(null);

  // Extract SVG paths of the selected vector layer for live vector preview
  const vectorSvgInfo = useMemo(() => {
    if (!selectedLayer || !selectedLayer.shapes) return null;
    try {
      const { paths, bbox } = extractShapeSvgElements(selectedLayer.shapes);
      if (paths.length === 0) return null;
      const minX = bbox.minX === Infinity ? 0 : bbox.minX;
      const minY = bbox.minY === Infinity ? 0 : bbox.minY;
      const maxX = bbox.maxX === -Infinity ? 512 : bbox.maxX;
      const maxY = bbox.maxY === -Infinity ? 512 : bbox.maxY;
      const width = Math.max(10, maxX - minX);
      const height = Math.max(10, maxY - minY);
      const pad = 10;
      const viewBox = `${minX - pad} ${minY - pad} ${width + pad * 2} ${height + pad * 2}`;
      return { paths, viewBox, minX, minY, width, height };
    } catch (e) {
      return null;
    }
  }, [selectedLayer]);

  // Run image vectorization to pure SVG
  const runVectorization = useCallback(async (src: string, colors: number, smooth: number) => {
    if (!src) return;
    setIsVectorizing(true);
    try {
      const result = await vectorizeImageToSvg(src, {
        colorCount: Math.max(2, Math.min(24, colors)),
        smoothing: Math.max(0.35, smooth),
        resolution: 220,
        minArea: 2,
        mode: 'detailed',
        targetWidth: 512,
        targetHeight: 512,
      });
      setVectorResult(result);
    } catch (err) {
      console.warn('Vectorization error:', err);
    } finally {
      setIsVectorizing(false);
    }
  }, []);

  // Load and draw image to canvas & extract palette & vectorize
  const loadAndAnalyzeImage = useCallback(async (src: string, title?: string) => {
    setIsExtracting(true);
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = async () => {
        activeImageRef.current = img;
        const w = img.naturalWidth || img.width || 512;
        const h = img.naturalHeight || img.height || 512;
        setImageDimensions({ width: w, height: h });
        drawToCanvas(img);
        try {
          const palette = await extractPaletteFromImage(img, 14);
          setExtractedPalette(palette);
          if (palette.length > 0) {
            setSelectedColorHex(palette[0].hex);
          }
        } catch (e) {
          console.warn('Error extracting palette:', e);
        } finally {
          setIsExtracting(false);
        }

        // Trigger Vectorization in background
        runVectorization(src, vectorColorCount, vectorSmoothing);
      };
      img.onerror = () => {
        setIsExtracting(false);
      };
      img.src = src;
      setCurrentImageSrc(src);
      if (title) setCurrentImageTitle(title);
    } catch (err) {
      setIsExtracting(false);
    }
  }, [runVectorization, vectorColorCount, vectorSmoothing]);

  // When vector settings change, re-vectorize
  useEffect(() => {
    if (currentImageSrc) {
      const t = setTimeout(() => {
        runVectorization(currentImageSrc, vectorColorCount, vectorSmoothing);
      }, 150);
      return () => clearTimeout(t);
    }
  }, [currentImageSrc, vectorColorCount, vectorSmoothing, runVectorization]);

  // Draw image on main canvas
  const drawToCanvas = (img: HTMLImageElement) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    const maxWidth = 560;
    const maxHeight = 280;
    let w = img.naturalWidth || img.width || 400;
    let h = img.naturalHeight || img.height || 280;

    const ratio = Math.min(maxWidth / w, maxHeight / h, 1);
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  };

  // Initial load on open
  useEffect(() => {
    if (isOpen) {
      setSelectedColorHex(initialColor);
      setColorTarget(isTextLayer ? 'text' : 'fill');
      // Default to color_palette so opening the picker only changes color without altering/replacing the layer
      setApplyMode('color_palette');
      loadAndAnalyzeImage(currentImageSrc, currentImageTitle);
    }
  }, [isOpen, initialColor, isTextLayer]);

  // Handle local image file upload
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      const dataUrl = evt.target?.result as string;
      if (dataUrl) {
        loadAndAnalyzeImage(dataUrl, file.name);
        setSourceTab('upload');
        setApplyMode('color_palette');
      }
    };
    reader.readAsDataURL(file);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Handle drag and drop on image canvas area
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = (evt) => {
        const dataUrl = evt.target?.result as string;
        if (dataUrl) {
          loadAndAnalyzeImage(dataUrl, file.name);
          setApplyMode('color_palette');
        }
      };
      reader.readAsDataURL(file);
    }
  };

  // Handle mouse move on canvas for live color loupe & eyedropper
  const handleCanvasMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    const clientX = e.clientX - rect.left;
    const clientY = e.clientY - rect.top;

    const canvasX = Math.floor(clientX * scaleX);
    const canvasY = Math.floor(clientY * scaleY);

    if (canvasX < 0 || canvasX >= canvas.width || canvasY < 0 || canvasY >= canvas.height) {
      setIsHoveringImage(false);
      return;
    }

    setIsHoveringImage(true);
    setCursorPos({ x: clientX, y: clientY, canvasX, canvasY });

    // Read pixel color at mouse coordinate
    const pixel = ctx.getImageData(canvasX, canvasY, 1, 1).data;
    const r = pixel[0];
    const g = pixel[1];
    const b = pixel[2];
    const hex = rgbToHex(r / 255, g / 255, b / 255);

    setHoverColor({ hex, rgb: [r, g, b] });
    drawLoupe(canvasX, canvasY);
  };

  // Draw magnified loupe
  const drawLoupe = (centerX: number, centerY: number) => {
    const canvas = canvasRef.current;
    const loupe = loupeCanvasRef.current;
    if (!canvas || !loupe) return;

    const lCtx = loupe.getContext('2d');
    if (!lCtx) return;

    const loupeSize = 80;
    loupe.width = loupeSize;
    loupe.height = loupeSize;

    lCtx.clearRect(0, 0, loupeSize, loupeSize);
    lCtx.save();
    lCtx.beginPath();
    lCtx.arc(loupeSize / 2, loupeSize / 2, loupeSize / 2, 0, Math.PI * 2);
    lCtx.clip();
    lCtx.imageSmoothingEnabled = false;

    const sampleSize = 13;
    const srcX = centerX - Math.floor(sampleSize / 2);
    const srcY = centerY - Math.floor(sampleSize / 2);

    lCtx.drawImage(
      canvas,
      srcX,
      srcY,
      sampleSize,
      sampleSize,
      0,
      0,
      loupeSize,
      loupeSize
    );

    lCtx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    lCtx.lineWidth = 1.5;
    lCtx.strokeRect(loupeSize / 2 - 3, loupeSize / 2 - 3, 6, 6);
    lCtx.restore();
  };

  // Handle canvas click: Pick color
  const handleCanvasClick = () => {
    if (hoverColor) {
      setSelectedColorHex(hoverColor.hex);
      setApplyMode('color_palette');
    }
  };

  // ACTION 0: Apply Vectorized SVG to Layer (100% Telegram TGS Native Vector)
  const handleApplyVectorizedSvgToLayer = () => {
    if (!vectorResult || !vectorResult.svgString) return;
    if (effectiveLayerIndex !== null && onApplyVectorizedSvg) {
      onApplyVectorizedSvg(
        effectiveLayerIndex,
        vectorResult.svgString,
        currentImageTitle || 'وکتور عکس',
        preserveAnimation
      );
      onClose();
    } else if (onAddVectorizedSvgLayer) {
      onAddVectorizedSvgLayer(
        vectorResult.svgString,
        currentImageTitle || 'وکتور عکس'
      );
      onClose();
    }
  };

  // ACTION 0-B: Add as new vectorized SVG layer
  const handleAddNewVectorizedSvgLayer = () => {
    if (!vectorResult || !vectorResult.svgString) return;
    if (onAddVectorizedSvgLayer) {
      onAddVectorizedSvgLayer(
        vectorResult.svgString,
        currentImageTitle || 'وکتور جدید'
      );
      onClose();
    }
  };

  // ACTION 1: Fill Vector Shape with Image Texture (Preserves Vector curves & animation)
  const handleApplyVectorTexture = async () => {
    if (effectiveLayerIndex !== null && onFillVectorWithImage && currentImageSrc) {
      try {
        setIsExtracting(true);
        const comp = await compressImageForSticker(currentImageSrc, 512, 0.94);
        onFillVectorWithImage(
          effectiveLayerIndex,
          comp.dataUrl,
          comp.width,
          comp.height,
          currentImageTitle || 'بافت عکس HD',
          textureScale,
          textureOffsetX,
          textureOffsetY,
          preserveAnimation
        );
        onClose();
      } catch (err) {
        onFillVectorWithImage(
          effectiveLayerIndex,
          currentImageSrc,
          imageDimensions.width,
          imageDimensions.height,
          currentImageTitle || 'بافت عکس',
          textureScale,
          textureOffsetX,
          textureOffsetY,
          preserveAnimation
        );
        onClose();
      } finally {
        setIsExtracting(false);
      }
    }
  };

  // ACTION 2: Replace Layer Completely with Raw Rectangular Photo
  const handleApplyExactPhotoToLayer = async () => {
    if (effectiveLayerIndex !== null && onApplyImageToLayer && currentImageSrc) {
      try {
        setIsExtracting(true);
        const comp = await compressImageForSticker(currentImageSrc, 512, 0.94);
        onApplyImageToLayer(
          effectiveLayerIndex,
          comp.dataUrl,
          comp.width,
          comp.height,
          currentImageTitle || 'عکس HD',
          preserveAnimation
        );
        onClose();
      } catch {
        onApplyImageToLayer(
          effectiveLayerIndex,
          currentImageSrc,
          imageDimensions.width,
          imageDimensions.height,
          currentImageTitle || 'عکس',
          preserveAnimation
        );
        onClose();
      } finally {
        setIsExtracting(false);
      }
    }
  };

  // ACTION 3: Add as brand new image layer
  const handleAddNewImageLayer = async () => {
    if (onAddImageLayer && currentImageSrc) {
      try {
        setIsExtracting(true);
        const comp = await compressImageForSticker(currentImageSrc, 512, 0.94);
        onAddImageLayer(
          comp.dataUrl,
          comp.width,
          comp.height,
          currentImageTitle || 'عکس جدید HD'
        );
        onClose();
      } catch {
        onAddImageLayer(
          currentImageSrc,
          imageDimensions.width,
          imageDimensions.height,
          currentImageTitle || 'عکس جدید'
        );
        onClose();
      } finally {
        setIsExtracting(false);
      }
    }
  };

  // ACTION 4: Apply sampled solid color to layer
  const handleApplyColorOnly = () => {
    if (effectiveLayerIndex !== null) {
      onApplyColorToLayer(effectiveLayerIndex, selectedColorHex, colorTarget);
    }
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-150">
      <div className="bg-slate-900 border border-slate-700/80 rounded-2xl w-full max-w-3xl shadow-2xl overflow-hidden flex flex-col max-h-[94vh] animate-in zoom-in-95 duration-150">
        
        {/* Modal Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3 border-b border-slate-800 bg-slate-950/80">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-500/20 via-cyan-500/20 to-blue-500/20 border border-emerald-500/30 text-emerald-300 flex items-center justify-center shadow-inner">
              <Pipette className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-slate-100 text-sm sm:text-base flex items-center gap-2">
                <span>{isFa ? 'انتخاب رنگ از روی عکس برای لایه' : 'Pick Color from Image for Layer'}</span>
                {selectedLayer && (
                  <span className="text-xs font-normal text-cyan-300 bg-cyan-950/80 px-2 py-0.5 rounded-md border border-cyan-800/60 font-mono">
                    #{selectedLayer.ind} {selectedLayer.nm}
                  </span>
                )}
              </h2>
              <p className="text-xs text-slate-400">
                {isFa 
                  ? 'رنگ را از روی عکس یا پالت استخراج و بدون هیچ تغییری در ساختار لایه، روی آن اعمال کنید.' 
                  : 'Sample color from image/palette and apply directly to layer while keeping layer intact.'}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-5 flex-1 overflow-y-auto flex flex-col gap-4">
          
          {/* Main Action Mode Selector */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 bg-slate-950 rounded-2xl border border-slate-800 shadow-inner">
            <button
              id="mode-color-palette"
              onClick={() => setApplyMode('color_palette')}
              className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl font-bold text-xs transition active:scale-98 text-center ${
                applyMode === 'color_palette'
                  ? 'bg-gradient-to-r from-emerald-400 via-teal-400 to-cyan-400 text-slate-950 shadow-md shadow-emerald-500/25 ring-2 ring-emerald-400/50'
                  : 'text-emerald-400 hover:text-white hover:bg-slate-900/60'
              }`}
            >
              <Pipette className="w-3.5 h-3.5 shrink-0" />
              <span>{isFa ? '🧪 فقط تغییر رنگ (بدون تغییر لایه)' : '🧪 Color Only (Keep Layer)'}</span>
            </button>

            <button
              id="mode-vectorize-svg"
              onClick={() => setApplyMode('vectorize_svg')}
              className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl font-bold text-xs transition active:scale-98 text-center ${
                applyMode === 'vectorize_svg'
                  ? 'bg-gradient-to-r from-cyan-400 via-cyan-500 to-blue-600 text-slate-950 shadow-md shadow-cyan-500/25 ring-2 ring-cyan-400/50'
                  : 'text-cyan-300 hover:text-white hover:bg-slate-900/60'
              }`}
            >
              <Zap className="w-3.5 h-3.5 shrink-0" />
              <span>{isFa ? '✨ تبدیل به وکتور SVG' : '✨ Vectorize to SVG'}</span>
            </button>

            <button
              id="mode-vector-texture"
              onClick={() => setApplyMode('vector_texture')}
              className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl font-bold text-xs transition active:scale-98 text-center ${
                applyMode === 'vector_texture'
                  ? 'bg-gradient-to-r from-blue-500 to-indigo-600 text-white shadow-md shadow-blue-500/25 ring-2 ring-blue-400/40'
                  : 'text-slate-300 hover:text-white hover:bg-slate-900/60'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>{isFa ? '🎨 بافت روی وکتور' : '🎨 Texture Fill'}</span>
            </button>

            <button
              id="mode-exact-photo"
              onClick={() => setApplyMode('exact_photo')}
              className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl font-bold text-xs transition active:scale-98 text-center ${
                applyMode === 'exact_photo'
                  ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-slate-950 shadow-md shadow-amber-500/20 ring-2 ring-amber-400/40'
                  : 'text-slate-300 hover:text-white hover:bg-slate-900/60'
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5 shrink-0" />
              <span>{isFa ? '🖼️ عکس خام' : '🖼️ Raw Photo'}</span>
            </button>
          </div>

          {/* Top Source Tabs: Upload vs Preset Gallery */}
          <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
            <div className="flex items-center gap-1.5 bg-slate-950 p-1 rounded-xl border border-slate-800">
              <button
                onClick={() => setSourceTab('upload')}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition ${
                  sourceTab === 'upload'
                    ? 'bg-cyan-500 text-slate-950 shadow-md font-bold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{isFa ? 'آپلود عکس از سیستم / گالری گوشی' : 'Upload Photo'}</span>
              </button>

              <button
                onClick={() => setSourceTab('preset_gallery')}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition ${
                  sourceTab === 'preset_gallery'
                    ? 'bg-cyan-500 text-slate-950 shadow-md font-bold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>{isFa ? 'تصاویر و پترن‌های آماده' : 'Preset Patterns'}</span>
              </button>
            </div>

            {/* Hidden File Input */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileUpload}
              className="hidden"
            />

            <button
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-1.5 px-3.5 py-1.5 bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/40 rounded-xl text-xs font-bold transition active:scale-95 shadow-xs shrink-0"
            >
              <FolderOpen className="w-3.5 h-3.5 text-cyan-400" />
              <span>{isFa ? 'انتخاب فایل عکس...' : 'Browse Photo...'}</span>
            </button>
          </div>

          {/* Preset Gallery Carousel when Preset tab is active */}
          {sourceTab === 'preset_gallery' && (
            <div className="flex flex-col gap-1.5 animate-in fade-in duration-100">
              <span className="text-[11px] font-semibold text-slate-400">
                {isFa ? 'یک تصویر یا بافت از گالری انتخاب کنید:' : 'Select a pattern/image from gallery:'}
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {PRESET_GALLERY_IMAGES.map((preset) => (
                  <div
                    key={preset.id}
                    onClick={() => loadAndAnalyzeImage(preset.thumbnailUrl, isFa ? preset.titleFa : preset.titleEn)}
                    className={`relative rounded-xl border p-1.5 cursor-pointer transition flex flex-col gap-1.5 group ${
                      currentImageSrc === preset.thumbnailUrl
                        ? 'bg-cyan-950/60 border-cyan-400 ring-2 ring-cyan-500/40 shadow-md'
                        : 'bg-slate-950/60 hover:bg-slate-800/80 border-slate-800 text-slate-300'
                    }`}
                  >
                    <div className="w-full h-14 rounded-lg overflow-hidden relative shadow-inner bg-slate-900">
                      <img
                        src={preset.thumbnailUrl}
                        alt={preset.titleEn}
                        className="w-full h-full object-cover group-hover:scale-105 transition duration-200"
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-medium truncate text-slate-200 group-hover:text-cyan-300">
                        {isFa ? preset.titleFa : preset.titleEn}
                      </span>
                      <div className="flex gap-0.5">
                        {preset.palette.slice(0, 3).map((hex, i) => (
                          <div
                            key={i}
                            className="w-2 h-2 rounded-full border border-black/40"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* MODE 0: SVG VECTORIZER (PRIMARY REQUESTED FEATURE) */}
          {applyMode === 'vectorize_svg' && (
            <div className="flex flex-col gap-3.5 bg-gradient-to-br from-cyan-950/50 via-slate-950 to-blue-950/40 p-4 rounded-2xl border-2 border-cyan-400 shadow-2xl animate-in fade-in">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-xl bg-cyan-500/20 border border-cyan-400/60 text-cyan-300 flex items-center justify-center shrink-0 shadow-inner">
                    <Zap className="w-5 h-5 text-cyan-400" />
                  </div>
                  <div>
                    <h3 className="font-bold text-cyan-200 text-sm flex items-center gap-2">
                      <span>{isFa ? 'تبدیل هوشمند عکس به وکتور SVG خالص' : 'Convert Raster Image to Pure SVG Vector'}</span>
                      <span className="text-[10px] bg-emerald-500 text-slate-950 px-2 py-0.5 rounded-full font-black">
                        {isFa ? '۱۰۰٪ تضمین تلگرام TGS' : '100% Telegram TGS Safe'}
                      </span>
                    </h3>
                    <p className="text-xs text-slate-300">
                      {isFa 
                        ? 'این عکس مستقیماً به شکل‌ها و خطوط وکتور SVG با رنگ‌های تفکیک‌شده تبدیل می‌شود. تلگرام هیچ‌وقت لایه‌های وکتور را حذف نمی‌کند!' 
                        : 'Image is vectorized into native Lottie shape groups. Never dropped by Telegram rlottie!'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  <div className="flex items-center gap-1 px-2.5 py-1 bg-emerald-950/80 border border-emerald-400/60 rounded-lg text-emerald-300 text-[11px] font-bold">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>{isFa ? 'فرمت وکتور خالص Shape' : 'Pure Vector Shape'}</span>
                  </div>
                </div>
              </div>

              {/* Vectorizer Controls & Live SVG Preview */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 bg-slate-950/90 p-3.5 rounded-xl border border-cyan-500/40 shadow-inner">
                
                {/* Left (sm: 4 cols): Live Vector SVG Preview */}
                <div className="sm:col-span-4 flex flex-col items-center justify-center gap-2">
                  <div className="w-full aspect-square max-w-[180px] rounded-xl bg-slate-900 border-2 border-cyan-500/50 flex items-center justify-center p-2 relative overflow-hidden shadow-inner">
                    {isVectorizing ? (
                      <div className="flex flex-col items-center gap-2 text-cyan-300 text-xs">
                        <RefreshCw className="w-6 h-6 animate-spin text-cyan-400" />
                        <span className="font-bold">{isFa ? 'در حال وکتورایز کردن...' : 'Vectorizing...'}</span>
                      </div>
                    ) : vectorResult && vectorResult.svgString ? (
                      <div 
                        className="w-full h-full flex items-center justify-center overflow-hidden [&>svg]:w-full [&>svg]:h-full [&>svg]:max-w-full [&>svg]:max-h-full"
                        dangerouslySetInnerHTML={{ __html: vectorResult.svgString }}
                      />
                    ) : (
                      <div className="text-xs text-slate-500 text-center">
                        {isFa ? 'پیش‌نمایش وکتور...' : 'Vector preview...'}
                      </div>
                    )}
                  </div>

                  {vectorResult && (
                    <div className="flex items-center gap-2 text-[10px] text-slate-400 font-mono">
                      <span>{vectorResult.pathCount} {isFa ? 'مسیر رنگی' : 'paths'}</span>
                      <span>•</span>
                      <span>{vectorResult.palette.length} {isFa ? 'رنگ' : 'colors'}</span>
                    </div>
                  )}
                </div>

                {/* Right (sm: 8 cols): Vector Settings */}
                <div className="sm:col-span-8 flex flex-col gap-3 justify-center">
                  
                  {/* Color Level Selector */}
                  <div className="flex flex-col gap-1.5">
                    <span className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                      <Palette className="w-3.5 h-3.5 text-cyan-400" />
                      <span>{isFa ? 'دقت و تعداد رنگ‌های وکتور (Detail & Color Count):' : 'Vector Detail Level:'}</span>
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                      {[
                        { labelFa: '۱۶ رنگ (دقت فوق‌العاده)', labelEn: '16 Colors (Ultra Detail)', val: 16 },
                        { labelFa: '۱۲ رنگ (استاندارد لوگو)', labelEn: '12 Colors (Logo Crisp)', val: 12 },
                        { labelFa: '۸ رنگ (پوستری فلت)', labelEn: '8 Colors (Clean Flat)', val: 8 },
                        { labelFa: '۴ رنگ (فوق‌العاده سبک)', labelEn: '4 Colors (Minimal)', val: 4 },
                      ].map((preset, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setVectorColorCount(preset.val)}
                          className={`py-1.5 px-2 text-[10px] font-bold rounded-lg border transition text-center ${
                            vectorColorCount === preset.val
                              ? 'bg-cyan-500 text-slate-950 border-cyan-400 shadow-md font-black'
                              : 'bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800'
                          }`}
                        >
                          {isFa ? preset.labelFa : preset.labelEn}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Smoothing Tolerance Slider */}
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-300 flex items-center gap-1">
                        <Sliders className="w-3.5 h-3.5 text-cyan-400" />
                        <span>{isFa ? 'نرمی و صافی لبه‌های وکتور (Smoothness):' : 'Path Smoothing:'}</span>
                      </span>
                      <span className="font-mono text-cyan-300 text-[11px]" dir="ltr">
                        {vectorSmoothing.toFixed(1)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2" dir="ltr">
                      <input
                        type="range"
                        min="0.4"
                        max="3.0"
                        step="0.2"
                        value={vectorSmoothing}
                        onChange={(e) => setVectorSmoothing(parseFloat(e.target.value))}
                        className="w-full h-1.5 bg-slate-800 rounded-lg cursor-pointer accent-cyan-400"
                      />
                    </div>
                  </div>

                  {/* Palette Swatches Preview */}
                  {vectorResult && vectorResult.palette && (
                    <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                      <span className="text-[10px] text-slate-400">{isFa ? 'پالت وکتور:' : 'Palette:'}</span>
                      {vectorResult.palette.map((col, i) => (
                        <div
                          key={i}
                          className="w-4 h-4 rounded-md border border-black/50 shadow-xs"
                          style={{ backgroundColor: col }}
                          title={col}
                        />
                      ))}
                    </div>
                  )}

                  {/* Animation preservation checkbox */}
                  <label className="flex items-center gap-2 text-slate-300 text-xs cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={preserveAnimation}
                      onChange={(e) => setPreserveAnimation(e.target.checked)}
                      className="w-4 h-4 rounded text-cyan-500 bg-slate-800 border-slate-700 focus:ring-cyan-400"
                    />
                    <span>{isFa ? 'حرکت، چرخش و انیمیشن‌های لایه فعلی حفظ شوند' : 'Keep existing layer animation & motion'}</span>
                  </label>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  id="btn-apply-vectorized-svg"
                  onClick={handleApplyVectorizedSvgToLayer}
                  disabled={isVectorizing || !vectorResult}
                  className="w-full py-3 px-4 bg-gradient-to-r from-cyan-400 via-cyan-500 to-blue-500 hover:from-cyan-300 hover:to-blue-400 text-slate-950 font-black text-xs sm:text-sm rounded-xl shadow-lg shadow-cyan-500/30 flex items-center justify-center gap-2 transition active:scale-98 disabled:opacity-50"
                >
                  <Zap className="w-4 h-4 sm:w-5 sm:h-5 text-slate-950" />
                  <span>{isFa ? '✨ تبدیل و جایگزینی روی این لایه (تضمین ۱۰۰٪)' : '✨ Apply Vector to this Layer'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleAddNewVectorizedSvgLayer}
                  disabled={isVectorizing || !vectorResult}
                  className="w-full py-3 px-4 bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-slate-700 font-bold text-xs rounded-xl flex items-center justify-center gap-2 transition active:scale-95 disabled:opacity-50"
                >
                  <Layers className="w-4 h-4 text-cyan-400" />
                  <span>{isFa ? '➕ افزودن به عنوان لایه وکتور جدید' : '➕ Add as New Vector Layer'}</span>
                </button>
              </div>
            </div>
          )}

          {/* MODE 1: VECTOR TEXTURE FILL */}
          {applyMode === 'vector_texture' && (
            <div className="flex flex-col gap-3.5 bg-gradient-to-br from-blue-950/40 via-slate-950 to-indigo-950/30 p-4 rounded-2xl border-2 border-blue-500/50 shadow-xl animate-in fade-in">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-blue-500/20 border border-blue-500/40 text-blue-300 flex items-center justify-center shrink-0">
                    <Sparkle className="w-5 h-5 text-blue-400" />
                  </div>
                  <div>
                    <h3 className="font-bold text-blue-200 text-sm">
                      {isFa ? 'رنگ‌آمیزی فرم وکتور با تصویر (Alpha Matte Texture)' : 'Fill Vector Shape with Image Texture'}
                    </h3>
                    <p className="text-xs text-slate-300">
                      {isFa 
                        ? 'شکل و انحناهای وکتور و انیمیشن آن کاملاً حفظ شده و درون آن با این عکس رنگ‌آمیزی و پر می‌شود.' 
                        : 'Vector contours & animation are preserved while photo fills the vector interior.'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  <div className="flex items-center gap-1 px-2.5 py-1 bg-cyan-950/70 border border-cyan-500/50 rounded-lg text-cyan-300 text-[11px] font-semibold">
                    <Sparkles className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                    <span>{isFa ? 'کیفیت فوق‌العاده HD' : 'Crystal-Clear HD'}</span>
                  </div>
                </div>
              </div>

              {/* LIVE VECTOR SHAPE WITH TEXTURE PREVIEW */}
              <div className="flex flex-col sm:flex-row items-center gap-4 bg-slate-950/90 p-3 rounded-xl border border-blue-500/30">
                <div className="flex flex-col items-center gap-1.5 shrink-0">
                  <span className="text-[11px] font-bold text-slate-400">
                    {isFa ? 'پیش‌نمایش زنده شکل وکتور:' : 'Live Shape Preview:'}
                  </span>
                  
                  {/* SVG Shape with image pattern */}
                  <div className="w-32 h-32 rounded-xl bg-slate-900 border border-blue-500/40 flex items-center justify-center p-2 relative overflow-hidden shadow-inner">
                    {vectorSvgInfo ? (
                      <svg
                        viewBox={vectorSvgInfo.viewBox}
                        className="w-full h-full object-contain overflow-visible"
                        xmlns="http://www.w3.org/2000/svg"
                      >
                        <defs>
                          <pattern
                            id="modal-vector-texture-pat"
                            patternUnits="userSpaceOnUse"
                            x={textureOffsetX}
                            y={textureOffsetY}
                            width={512 * textureScale}
                            height={512 * textureScale}
                          >
                            <image
                              href={currentImageSrc}
                              x="0"
                              y="0"
                              width={512 * textureScale}
                              height={512 * textureScale}
                              preserveAspectRatio="xMidYMid slice"
                            />
                          </pattern>
                        </defs>
                        {vectorSvgInfo.paths.map((p, idx) => (
                          <path
                            key={`preview-vector-path-${idx}`}
                            d={p.d}
                            fill="url(#modal-vector-texture-pat)"
                            stroke={p.stroke || 'none'}
                            strokeWidth={p.strokeWidth || 0}
                            transform={p.transform || undefined}
                          />
                        ))}
                      </svg>
                    ) : (
                      <div className="relative w-full h-full flex items-center justify-center">
                        <img
                          src={currentImageSrc}
                          alt="Texture"
                          className="w-full h-full object-cover rounded-lg opacity-90"
                        />
                        <div className="absolute inset-0 border-2 border-blue-400/80 rounded-lg pointer-events-none" />
                      </div>
                    )}
                  </div>
                </div>

                {/* Texture Fine-Tuning Controls */}
                <div className="flex-1 w-full flex flex-col gap-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-300 flex items-center gap-1">
                      <Sliders className="w-3.5 h-3.5 text-cyan-400" />
                      <span>{isFa ? 'تنظیم بزرگنمایی بافت تصویر (Zoom / Scale):' : 'Texture Scale / Zoom:'}</span>
                    </span>
                    <span className="font-mono text-cyan-300 text-[11px]" dir="ltr">
                      {Math.round(textureScale * 100)}%
                    </span>
                  </div>

                  <div className="flex items-center gap-2" dir="ltr">
                    <input
                      type="range"
                      min="0.4"
                      max="3.0"
                      step="0.05"
                      value={textureScale}
                      onChange={(e) => setTextureScale(parseFloat(e.target.value))}
                      className="w-full h-1.5 bg-slate-800 rounded-lg cursor-pointer accent-cyan-400"
                    />
                  </div>

                  {/* Preset Scale Buttons */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {[
                      { labelFa: 'کاور کامل (100%)', labelEn: '100%', val: 1.0 },
                      { labelFa: 'بزرگنمایی (135%)', labelEn: '135%', val: 1.35 },
                      { labelFa: 'تراکم بالا (60%)', labelEn: '60%', val: 0.6 },
                      { labelFa: '۲ برابر (200%)', labelEn: '200%', val: 2.0 },
                    ].map((p, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => setTextureScale(p.val)}
                        className={`px-2 py-1 text-[10px] font-bold rounded-lg border transition ${
                          Math.abs(textureScale - p.val) < 0.05
                            ? 'bg-cyan-500 text-slate-950 border-cyan-400'
                            : 'bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800'
                        }`}
                      >
                        {isFa ? p.labelFa : p.labelEn}
                      </button>
                    ))}
                    
                    <button
                      type="button"
                      onClick={() => { setTextureScale(1.0); setTextureOffsetX(0); setTextureOffsetY(0); }}
                      className="px-2 py-1 text-[10px] text-slate-400 hover:text-slate-200 flex items-center gap-1 border border-slate-800 rounded-lg bg-slate-900/60"
                      title={isFa ? 'بازنشانی مقیاس' : 'Reset'}
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>{isFa ? 'ریست' : 'Reset'}</span>
                    </button>
                  </div>

                  {/* Animation preservation checkbox */}
                  <label className="flex items-center gap-2 text-slate-300 text-xs cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={preserveAnimation}
                      onChange={(e) => setPreserveAnimation(e.target.checked)}
                      className="w-4 h-4 rounded text-blue-500 bg-slate-800 border-slate-700 focus:ring-blue-400"
                    />
                    <span>{isFa ? 'حرکت و انیمیشن‌های لایه وکتور حفظ شوند' : 'Keep vector motion and keyframes'}</span>
                  </label>
                </div>
              </div>

              {/* Main Action Button */}
              <button
                type="button"
                id="btn-apply-vector-texture"
                onClick={handleApplyVectorTexture}
                className="w-full py-3 px-4 bg-gradient-to-r from-blue-400 via-blue-500 to-indigo-500 hover:from-blue-300 hover:to-indigo-400 text-white font-black text-xs sm:text-sm rounded-xl shadow-lg shadow-blue-500/30 flex items-center justify-center gap-2 transition active:scale-98"
              >
                <Check className="w-4 h-4 sm:w-5 sm:h-5" />
                <span>{isFa ? '✨ تایید: رنگ‌آمیزی وکتور با این تصویر (حفظ کامل شکل)' : '✨ Apply Texture to Vector Shape'}</span>
              </button>
            </div>
          )}

          {/* MODE 2: RAW RECTANGULAR PHOTO REPLACE */}
          {applyMode === 'exact_photo' && (
            <div className="flex flex-col gap-3 bg-gradient-to-br from-amber-950/40 via-slate-950 to-cyan-950/30 p-4 rounded-2xl border-2 border-amber-500/50 shadow-xl animate-in fade-in">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-300 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-amber-200 text-sm">
                      {isFa ? 'جایگزینی کامل لایه با عکس مستطیلی خام' : 'Replace Layer with Raw Rectangular Photo'}
                    </h3>
                    <p className="text-xs text-slate-300">
                      {isFa 
                        ? 'این تصویر مستطیلی مستقیماً به عنوان لایه عکس جدید جایگزین می‌شود.' 
                        : 'Replaces the layer with a rectangular image layer.'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Animation preservation toggle */}
              <div className="flex items-center justify-between bg-slate-900/90 p-2.5 rounded-xl border border-slate-800 text-xs">
                <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={preserveAnimation}
                    onChange={(e) => setPreserveAnimation(e.target.checked)}
                    className="w-4 h-4 rounded text-amber-500 bg-slate-800 border-slate-700 focus:ring-amber-400"
                  />
                  <span>{isFa ? 'حفظ انیمیشن، چرخش و موقعیت لایه فعلی' : 'Keep existing layer animation & motion'}</span>
                </label>
                <span className="text-[11px] text-amber-300/80 font-mono">
                  512×512 Standard
                </span>
              </div>

              {/* Action Buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleApplyExactPhotoToLayer}
                  className="w-full py-2.5 px-4 bg-gradient-to-r from-amber-400 via-amber-500 to-amber-600 hover:from-amber-300 hover:to-amber-500 text-slate-950 font-black text-xs rounded-xl shadow-lg shadow-amber-500/30 flex items-center justify-center gap-2 transition active:scale-95"
                >
                  <Check className="w-4 h-4" />
                  <span>{isFa ? '🖼️ جایگزینی کامل لایه با عکس' : 'Replace Layer with this Photo'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleAddNewImageLayer}
                  className="w-full py-2.5 px-4 bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-slate-700 font-bold text-xs rounded-xl flex items-center justify-center gap-2 transition active:scale-95"
                >
                  <Layers className="w-4 h-4" />
                  <span>{isFa ? '➕ افزودن به عنوان لایه عکس جدید' : 'Add as New Image Layer'}</span>
                </button>
              </div>
            </div>
          )}

          {/* MODE 3: COLOR PALETTE & EYEDROPPER SECTION */}
          {applyMode === 'color_palette' && (
            <div className="flex flex-col gap-3.5 animate-in fade-in">
              {/* Extracted Swatches Grid */}
              <div className="flex flex-col gap-2 bg-slate-950/70 p-3.5 rounded-2xl border border-slate-800">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-200 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                    <span>{isFa ? 'پالت رنگ‌های استخراج شده از این عکس:' : 'Extracted Photo Color Palette:'}</span>
                  </span>
                  <span className="text-[11px] text-slate-400 font-mono">
                    {extractedPalette.length} {isFa ? 'رنگ شاخص' : 'swatches'}
                  </span>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  {extractedPalette.map((col, idx) => {
                    const isSelected = selectedColorHex.toUpperCase() === col.hex.toUpperCase();
                    return (
                      <button
                        key={`palette-col-${idx}-${col.hex}`}
                        onClick={() => setSelectedColorHex(col.hex)}
                        style={{ backgroundColor: col.hex }}
                        className={`relative w-8 h-8 rounded-xl border transition-transform transform hover:scale-115 active:scale-95 shadow-sm ${
                          isSelected
                            ? 'border-white ring-2 ring-cyan-400 ring-offset-2 ring-offset-slate-900 scale-110 z-10'
                            : 'border-slate-700/80 hover:border-white/80'
                        }`}
                        title={`${col.hex} (${isFa ? col.labelFa : col.labelEn}) - ${col.percentage}%`}
                      >
                        {isSelected && (
                          <div className="absolute inset-0 flex items-center justify-center text-white drop-shadow">
                            <Check className="w-4 h-4" />
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Selected Color Details & Target Selection */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-950/80 p-3.5 rounded-2xl border border-cyan-500/40 shadow-md">
                {/* Left: Selected Color Preview & Hex Input */}
                <div className="flex items-center gap-3">
                  <div
                    className="w-12 h-12 rounded-xl border-2 border-white/40 shadow-inner flex items-center justify-center shrink-0 relative overflow-hidden"
                    style={{ backgroundColor: selectedColorHex }}
                  >
                    <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent pointer-events-none" />
                  </div>
                  <div className="flex flex-col gap-1 min-w-0">
                    <span className="text-[11px] font-semibold text-slate-400">
                      {isFa ? 'رنگ انتخاب شده:' : 'Selected Color:'}
                    </span>
                    <div className="flex items-center gap-2" dir="ltr">
                      <input
                        type="text"
                        value={selectedColorHex}
                        onChange={(e) => setSelectedColorHex(e.target.value.toUpperCase())}
                        className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs font-mono font-bold text-cyan-300 w-24 uppercase text-center"
                      />
                      <input
                        type="color"
                        value={selectedColorHex.startsWith('#') && selectedColorHex.length === 7 ? selectedColorHex : '#24A1DE'}
                        onChange={(e) => setSelectedColorHex(e.target.value.toUpperCase())}
                        className="w-8 h-8 rounded-lg cursor-pointer bg-transparent border-0"
                        title={isFa ? 'تنظیم دقیق با پالت' : 'Fine tune color'}
                      />
                    </div>
                  </div>
                </div>

                {/* Right: Target Selector (Fill vs Stroke vs Text vs All) */}
                <div className="flex flex-col gap-1.5">
                  <span className="text-[11px] font-semibold text-slate-400">
                    {isFa ? 'محل اعمال رنگ روی لایه:' : 'Apply color to:'}
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {isTextLayer ? (
                      <button
                        onClick={() => setColorTarget('text')}
                        className={`py-1.5 px-2 text-[11px] font-bold rounded-lg transition text-center ${
                          colorTarget === 'text'
                            ? 'bg-cyan-500 text-slate-950 shadow'
                            : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        {isFa ? 'رنگ متن' : 'Text'}
                      </button>
                    ) : (
                      <button
                        onClick={() => setColorTarget('fill')}
                        className={`py-1.5 px-2 text-[11px] font-bold rounded-lg transition text-center ${
                          colorTarget === 'fill'
                            ? 'bg-cyan-500 text-slate-950 shadow'
                            : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        {isFa ? 'داخل (Fill)' : 'Fill'}
                      </button>
                    )}

                    <button
                      onClick={() => setColorTarget('stroke')}
                      className={`py-1.5 px-2 text-[11px] font-bold rounded-lg transition text-center ${
                        colorTarget === 'stroke'
                          ? 'bg-cyan-500 text-slate-950 shadow'
                          : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      {isFa ? 'دورخط (Stroke)' : 'Stroke'}
                    </button>

                    <button
                      onClick={() => setColorTarget('all')}
                      className={`py-1.5 px-2 text-[11px] font-bold rounded-lg transition text-center ${
                        colorTarget === 'all'
                          ? 'bg-cyan-500 text-slate-950 shadow'
                          : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                      }`}
                      title={isFa ? 'جایگزینی در کل انیمیشن' : 'Replace in whole sticker'}
                    >
                      {isFa ? 'کل استیکر' : 'All Layers'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Interactive Image Stage for all modes */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-300 flex items-center gap-1.5">
                {applyMode === 'color_palette' ? (
                  <>
                    <Pipette className="w-3.5 h-3.5 text-cyan-400" />
                    <span>{isFa ? 'برای نمونه‌برداری رنگ، روی عکس کلیک کنید (ذره‌بین فعال است):' : 'Click on image to sample color:'}</span>
                  </>
                ) : (
                  <>
                    <ImageIcon className="w-3.5 h-3.5 text-cyan-400" />
                    <span>{isFa ? 'تصویر مبدا بارگذاری شده:' : 'Loaded source photo:'}</span>
                  </>
                )}
              </span>
              <span className="text-[11px] text-cyan-300 font-mono truncate max-w-[220px]">
                {currentImageTitle} ({imageDimensions.width}×{imageDimensions.height}px)
              </span>
            </div>

            {/* Canvas Container with Drag & Drop */}
            <div
              onDrop={handleDrop}
              onDragOver={(e) => e.preventDefault()}
              className="relative w-full rounded-2xl overflow-hidden border-2 border-dashed border-slate-700/80 bg-slate-950 flex items-center justify-center p-2 min-h-[160px] max-h-[240px] group/canvas select-none shadow-inner"
            >
              {/* Main Image Canvas */}
              <canvas
                ref={canvasRef}
                onMouseMove={handleCanvasMouseMove}
                onMouseLeave={() => setIsHoveringImage(false)}
                onClick={handleCanvasClick}
                className={`max-w-full max-h-[220px] rounded-xl object-contain shadow-lg ${
                  applyMode === 'color_palette' ? 'cursor-crosshair' : 'cursor-pointer'
                }`}
                title={isFa ? 'برای انتخاب رنگ کلیک کنید' : 'Click to sample color'}
              />

              {/* Magnifying Loupe Overlay when hovering */}
              {isHoveringImage && hoverColor && cursorPos && applyMode === 'color_palette' && (
                <div
                  className="pointer-events-none absolute z-30 flex flex-col items-center gap-1 -translate-x-1/2 -translate-y-[110%] transition-transform duration-75"
                  style={{
                    left: `${cursorPos.x + 10}px`,
                    top: `${cursorPos.y - 10}px`,
                  }}
                >
                  <div className="w-20 h-20 rounded-full border-2 border-white shadow-2xl bg-slate-950 overflow-hidden relative ring-4 ring-cyan-500/50 flex items-center justify-center">
                    <canvas ref={loupeCanvasRef} className="w-full h-full rounded-full" />
                  </div>
                  <div 
                    className="px-2 py-0.5 rounded-md text-[11px] font-mono font-bold shadow-lg border border-white/20 text-white flex items-center gap-1.5 backdrop-blur-md"
                    style={{ backgroundColor: hoverColor.hex }}
                  >
                    <span>{hoverColor.hex}</span>
                  </div>
                </div>
              )}

              {/* Extraction Loading Overlay */}
              {isExtracting && (
                <div className="absolute inset-0 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center gap-2 z-20 text-cyan-300 text-xs font-semibold">
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>{isFa ? 'در حال پردازش تصویر...' : 'Processing image...'}</span>
                </div>
              )}
            </div>
          </div>

        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3 border-t border-slate-800 bg-slate-950/80">
          <div className="flex items-center gap-2">
            <button
              onClick={() => fileInputRef.current?.click()}
              className="text-xs text-slate-400 hover:text-cyan-300 flex items-center gap-1 transition"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{isFa ? 'انتخاب عکس دیگر...' : 'Change Photo...'}</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 text-xs text-slate-400 hover:text-white rounded-xl hover:bg-slate-800 transition"
            >
              {isFa ? 'انصراف' : 'Cancel'}
            </button>

            {applyMode === 'vectorize_svg' ? (
              <button
                onClick={handleApplyVectorizedSvgToLayer}
                disabled={isVectorizing || !vectorResult}
                className="flex items-center gap-1.5 px-5 py-2 text-xs font-black text-slate-950 bg-gradient-to-r from-cyan-400 via-cyan-500 to-blue-500 hover:from-cyan-300 hover:to-blue-400 rounded-xl shadow-lg shadow-cyan-500/25 transition active:scale-95 disabled:opacity-50"
              >
                <Zap className="w-4 h-4" />
                <span>{isFa ? '✨ تبدیل به وکتور و اعمال' : 'Vectorize & Apply'}</span>
              </button>
            ) : applyMode === 'vector_texture' ? (
              <button
                onClick={handleApplyVectorTexture}
                className="flex items-center gap-1.5 px-5 py-2 text-xs font-black text-white bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-400 hover:to-indigo-500 rounded-xl shadow-lg shadow-blue-500/25 transition active:scale-95"
              >
                <Check className="w-4 h-4" />
                <span>{isFa ? '✨ رنگ‌آمیزی بافت وکتور' : 'Fill Vector Texture'}</span>
              </button>
            ) : applyMode === 'exact_photo' ? (
              <button
                onClick={handleApplyExactPhotoToLayer}
                className="flex items-center gap-1.5 px-5 py-2 text-xs font-black text-slate-950 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 rounded-xl shadow-lg shadow-amber-500/25 transition active:scale-95"
              >
                <Check className="w-4 h-4" />
                <span>{isFa ? '🖼️ جایگزینی با عکس' : 'Replace with Photo'}</span>
              </button>
            ) : (
              <button
                onClick={handleApplyColorOnly}
                className="flex items-center gap-1.5 px-5 py-2 text-xs font-bold text-slate-950 bg-gradient-to-r from-emerald-400 to-teal-400 hover:from-emerald-300 hover:to-teal-300 rounded-xl shadow-lg shadow-emerald-500/25 transition active:scale-95"
              >
                <Check className="w-4 h-4" />
                <span>{isFa ? 'اعمال رنگ استخراج شده' : 'Apply Sampled Color'}</span>
              </button>
            )}
          </div>
        </div>

      </div>
    </div>
  );
};

