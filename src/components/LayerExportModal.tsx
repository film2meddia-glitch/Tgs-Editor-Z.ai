import React, { useState, useEffect } from 'react';
import {
  Download,
  X,
  Layers,
  PackageOpen,
  FileCode,
  Image as ImageIcon,
  Check,
  Zap,
  Sparkles,
  Archive,
  Info,
  Split,
  Eye,
  Scissors,
  CheckCircle2
} from 'lucide-react';
import { LottieAnimation, LottieLayer } from '../types/tgs';
import { LayerThumbnail } from './LayerThumbnail';
import { 
  downloadSingleLayer, 
  batchDownloadAllLayersAsZip, 
  deepExtractAndUnpackAllLayers 
} from '../utils/layerExportUtils';
import { fixScatteredStickerGeometry, getLayerSplittableInfo } from '../utils/tgsConverter';

interface LayerExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: 'fa' | 'en';
  lottieData: LottieAnimation;
  selectedLayerIndex: number | null;
  onApplyDeepExtractedAnimation: (updatedLottie: LottieAnimation, reportMessage: string, extractedIndices?: number[]) => void;
  initialTab?: 'download-layers' | 'deep-unpack';
}

export const LayerExportModal: React.FC<LayerExportModalProps> = ({
  isOpen,
  onClose,
  lang,
  lottieData,
  selectedLayerIndex,
  onApplyDeepExtractedAnimation,
  initialTab = 'download-layers',
}) => {
  const isFa = lang === 'fa';
  const [activeTab, setActiveTab] = useState<'download-layers' | 'deep-unpack'>(initialTab);
  const [targetLayerInd, setTargetLayerInd] = useState<number>(() => {
    return selectedLayerIndex ?? (lottieData.layers[0]?.ind ?? 1);
  });

  // Sync initialTab when modal opens or initialTab changes
  useEffect(() => {
    if (isOpen && initialTab) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  // Batch download state
  const [includeSvg, setIncludeSvg] = useState<boolean>(true);
  const [includePng, setIncludePng] = useState<boolean>(true);
  const [includeJson, setIncludeJson] = useState<boolean>(true);
  const [includeTgs, setIncludeTgs] = useState<boolean>(false);
  const [isZipping, setIsZipping] = useState<boolean>(false);
  const [downloadSuccessMsg, setDownloadSuccessMsg] = useState<string | null>(null);

  // Deep extraction options - Safe Anti-Scatter & Size-Safe defaults:
  // progressiveMode: true (extracts first batch only, prevents file bloat), splitShapes: true (with 0%-distortion guards)
  const [progressiveMode, setProgressiveMode] = useState<boolean>(true);
  const [splitShapes, setSplitShapes] = useState<boolean>(true);
  const [unhideHidden, setUnhideHidden] = useState<boolean>(false);
  const [expandOrphans, setExpandOrphans] = useState<boolean>(false);
  const [unpackPrecomps, setUnpackPrecomps] = useState<boolean>(true);
  const [extractionResult, setExtractionResult] = useState<string | null>(null);

  if (!isOpen) return null;

  const currentLayer = lottieData.layers.find((l) => l.ind === targetLayerInd) || lottieData.layers[0];

  const handleDownloadSingle = async (format: 'svg' | 'png' | 'json' | 'tgs') => {
    if (!currentLayer) return;
    try {
      await downloadSingleLayer(currentLayer, lottieData, format, 'sticker');
      setDownloadSuccessMsg(
        isFa 
          ? `فایل لایه "${currentLayer.nm || currentLayer.ind}" با فرمت .${format.toUpperCase()} دانلود شد.` 
          : `Layer "${currentLayer.nm || currentLayer.ind}" downloaded as .${format.toUpperCase()}`
      );
      setTimeout(() => setDownloadSuccessMsg(null), 3500);
    } catch (err: any) {
      console.error(err);
    }
  };

  const handleBatchZipDownload = async () => {
    setIsZipping(true);
    setDownloadSuccessMsg(null);
    try {
      const { totalFiles } = await batchDownloadAllLayersAsZip(lottieData, {
        includeSvg,
        includePng,
        includeJson,
        includeTgs,
        zipName: `all_layers_${lottieData.nm || 'sticker'}`,
      });
      setDownloadSuccessMsg(
        isFa 
          ? `پکیج ZIP شامل ${totalFiles} فایل از ${lottieData.layers.length} لایه با موفقیت دانلود شد.` 
          : `ZIP package containing ${totalFiles} files downloaded successfully.`
      );
      setTimeout(() => setDownloadSuccessMsg(null), 4000);
    } catch (err: any) {
      console.error(err);
    } finally {
      setIsZipping(false);
    }
  };

  const handleExecuteDeepExtraction = () => {
    const result = deepExtractAndUnpackAllLayers(lottieData, {
      splitShapeGroups: splitShapes,
      unhideHidden,
      expandOrphanAssets: expandOrphans,
      unpackPrecomps,
      preserveMultiInstancePrecomps: true,
      progressive: progressiveMode,
      maxExtractedLayers: 5,
    });

    const msg = isFa ? result.reportFa : result.reportEn;
    setExtractionResult(msg);
    onApplyDeepExtractedAnimation(result.animation, msg, result.extractedLayerIndices);
  };

  const handleRepairScatteredSticker = () => {
    const repaired = fixScatteredStickerGeometry(lottieData);
    const msg = isFa ? repaired.reportFa : repaired.reportEn;
    setExtractionResult(msg);
    onApplyDeepExtractedAnimation(repaired.animation, msg);
  };

  // Inspect precompositions and hidden layers info
  const precompsCount = lottieData.layers.filter((l) => l.ty === 0).length;
  const assetPrecompsCount = Array.isArray(lottieData.assets)
    ? lottieData.assets.filter((a: any) => Array.isArray(a.layers) && a.layers.length > 0).length
    : 0;
  const multiShapeLayersCount = lottieData.layers.filter(
    (l) => getLayerSplittableInfo(l, lottieData).isCompoundShape
  ).length;

  return (
    <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-md z-50 flex items-center justify-center p-3 sm:p-4 select-none">
      <div className="bg-slate-900 border border-slate-700/80 rounded-2xl w-full max-w-3xl shadow-2xl flex flex-col max-h-[92dvh] overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 bg-slate-950/80 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500 via-blue-600 to-indigo-600 flex items-center justify-center text-white shadow-lg shadow-cyan-500/25">
              <Download className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
                <span>{isFa ? 'دانلود و استخراج عمیق لایه‌ها' : 'Layer Exporter & Deep Unpacker'}</span>
                <span className="text-xs px-2 py-0.5 rounded-full bg-cyan-950 text-cyan-300 border border-cyan-800/60 font-mono">
                  {lottieData.layers.length} {isFa ? 'لایه' : 'layers'}
                </span>
              </h2>
              <p className="text-xs text-slate-400">
                {isFa 
                  ? 'دانلود لایه‌ها به صورت SVG خالص، PNG شفاف و آشکارسازی تمام لایه‌های مخفی .tgs' 
                  : 'Export layers to pure SVG, transparent PNG & uncover hidden/nested shapes in .tgs'}
              </p>
            </div>
          </div>

          <button
            id="btn-close-layer-export-modal"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Navigation Tabs */}
        <div className="flex items-center border-b border-slate-800 bg-slate-950/50 px-5 pt-2 gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('download-layers')}
            className={`pb-2.5 px-3 text-xs font-bold transition border-b-2 flex items-center gap-2 cursor-pointer ${
              activeTab === 'download-layers'
                ? 'border-cyan-400 text-cyan-300'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Download className="w-4 h-4" />
            <span>{isFa ? 'دانلود لایه‌ها (SVG / PNG / ZIP)' : 'Download Layers (SVG/PNG/ZIP)'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('deep-unpack')}
            className={`pb-2.5 px-3 text-xs font-bold transition border-b-2 flex items-center gap-2 cursor-pointer ${
              activeTab === 'deep-unpack'
                ? 'border-cyan-400 text-cyan-300'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <PackageOpen className="w-4 h-4 text-amber-400" />
            <span>{isFa ? 'استخراج و آشکارسازی لایه‌های مخفی TGS' : 'Deep Hidden Layers Extractor'}</span>
            {(precompsCount > 0 || assetPrecompsCount > 0 || multiShapeLayersCount > 0) && (
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
            )}
          </button>
        </div>

        {/* Success / Notification Banner */}
        {downloadSuccessMsg && (
          <div className="mx-5 mt-4 p-3 rounded-xl bg-emerald-950/80 border border-emerald-500/50 text-emerald-200 text-xs flex items-center gap-2 animate-in fade-in slide-in-from-top-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="font-semibold">{downloadSuccessMsg}</span>
          </div>
        )}

        {/* Content Body */}
        <div className="p-5 overflow-y-auto space-y-6 flex-1 min-h-0">
          
          {/* TAB 1: DOWNLOAD & EXPORT LAYERS */}
          {activeTab === 'download-layers' && (
            <div className="space-y-6">
              
              {/* SECTION A: SINGLE LAYER DOWNLOAD WITH LIVE PREVIEW */}
              <div className="bg-slate-950/60 rounded-2xl border border-slate-800 p-4 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Layers className="w-4 h-4 text-cyan-400" />
                    <h3 className="text-sm font-bold text-slate-100">
                      {isFa ? 'دانلود یک لایه خاص (انتخابی)' : 'Download Single Layer'}
                    </h3>
                  </div>
                  <span className="text-xs text-slate-400">
                    {isFa ? 'لایه مورد نظر خود را انتخاب کنید:' : 'Select layer:'}
                  </span>
                </div>

                {/* Layer Selector Dropdown */}
                <div className="flex items-center gap-2">
                  <select
                    value={targetLayerInd}
                    onChange={(e) => setTargetLayerInd(Number(e.target.value))}
                    className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs font-semibold text-slate-200 focus:outline-none focus:border-cyan-400"
                  >
                    {lottieData.layers.map((layer, idx) => (
                      <option key={`layer-opt-${layer.ind}`} value={layer.ind}>
                        #{layer.ind} — {layer.nm || `Layer ${idx + 1}`} ({layer.ty === 5 ? (isFa ? 'متن' : 'Text') : layer.ty === 4 ? (isFa ? 'وکتور' : 'Shape') : layer.ty === 2 ? (isFa ? 'عکس' : 'Image') : (isFa ? 'لایه' : 'Layer')})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Preview Box & Download Buttons */}
                {currentLayer && (
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center bg-slate-900/90 rounded-xl p-3.5 border border-slate-800/90">
                    
                    {/* Thumbnail */}
                    <div className="sm:col-span-4 flex items-center justify-center">
                      <div className="w-28 h-28 rounded-xl bg-slate-950 border border-slate-700/80 p-1 flex items-center justify-center relative overflow-hidden shadow-inner">
                        <LayerThumbnail
                          layer={currentLayer}
                          animation={lottieData}
                          size={100}
                          viewMode="contained"
                          className="w-full h-full border-0 rounded-lg"
                        />
                      </div>
                    </div>

                    {/* Metadata & Direct Download Buttons */}
                    <div className="sm:col-span-8 space-y-2.5">
                      <div>
                        <div className="text-xs font-bold text-slate-100 flex items-center gap-1.5">
                          <span>{currentLayer.nm || `Layer ${currentLayer.ind}`}</span>
                          <span className="text-[10px] px-1.5 py-0.2 rounded bg-cyan-950 text-cyan-300 font-mono">
                            #{currentLayer.ind}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {isFa ? 'ابعاد وکتور: ۵۱۲×۵۱۲ پیکسل • بدون افت کیفیت برداری' : 'Vector canvas: 512x512 px • Lossless Vector'}
                        </p>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                        <button
                          id="btn-dl-layer-svg"
                          type="button"
                          onClick={() => handleDownloadSingle('svg')}
                          className="px-2.5 py-2 rounded-xl bg-cyan-950/80 hover:bg-cyan-900/90 text-cyan-200 border border-cyan-500/50 hover:border-cyan-400 font-bold text-xs flex flex-col items-center justify-center gap-1 transition shadow-xs cursor-pointer active:scale-95"
                          title={isFa ? 'دانلود فایل وکتور استاندارد SVG' : 'Download SVG Vector'}
                        >
                          <FileCode className="w-4 h-4 text-cyan-400" />
                          <span>.SVG وکتور</span>
                        </button>

                        <button
                          id="btn-dl-layer-png"
                          type="button"
                          onClick={() => handleDownloadSingle('png')}
                          className="px-2.5 py-2 rounded-xl bg-blue-950/80 hover:bg-blue-900/90 text-blue-200 border border-blue-500/50 hover:border-blue-400 font-bold text-xs flex flex-col items-center justify-center gap-1 transition shadow-xs cursor-pointer active:scale-95"
                          title={isFa ? 'دانلود تصویر شفاف PNG' : 'Download Transparent PNG'}
                        >
                          <ImageIcon className="w-4 h-4 text-blue-400" />
                          <span>.PNG شفاف</span>
                        </button>

                        <button
                          id="btn-dl-layer-json"
                          type="button"
                          onClick={() => handleDownloadSingle('json')}
                          className="px-2.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-bold text-xs flex flex-col items-center justify-center gap-1 transition shadow-xs cursor-pointer active:scale-95"
                          title={isFa ? 'دانلود به عنوان فایل لاتی مجزا' : 'Download isolated Lottie JSON'}
                        >
                          <FileCode className="w-4 h-4 text-purple-400" />
                          <span>.JSON لاتی</span>
                        </button>

                        <button
                          id="btn-dl-layer-tgs"
                          type="button"
                          onClick={() => handleDownloadSingle('tgs')}
                          className="px-2.5 py-2 rounded-xl bg-amber-950/80 hover:bg-amber-900/90 text-amber-200 border border-amber-500/50 hover:border-amber-400 font-bold text-xs flex flex-col items-center justify-center gap-1 transition shadow-xs cursor-pointer active:scale-95"
                          title={isFa ? 'دانلود این لایه به صورت استیکر متحرک مستقل تلگرام' : 'Download isolated Telegram sticker'}
                        >
                          <Zap className="w-4 h-4 text-amber-400" />
                          <span>.TGS تلگرام</span>
                        </button>
                      </div>
                    </div>

                  </div>
                )}
              </div>

              {/* SECTION B: BATCH DOWNLOAD ALL LAYERS IN ZIP ARCHIVE */}
              <div className="bg-gradient-to-br from-slate-950 via-slate-900 to-cyan-950/40 rounded-2xl border border-cyan-500/40 p-4 space-y-4 shadow-xl">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-cyan-500/20 text-cyan-400 flex items-center justify-center border border-cyan-500/30">
                      <Archive className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-white">
                        {isFa ? 'دانلود دسته‌جمعی تمام لایه‌ها به صورت فایل ZIP' : 'Batch Download All Layers as ZIP'}
                      </h3>
                      <p className="text-xs text-slate-400">
                        {isFa 
                          ? `خروجی گرفتن همزمان از هر ${lottieData.layers.length} لایه استیکر در یک فایل فشرده مرتب` 
                          : `Package all ${lottieData.layers.length} sticker layers into an organized ZIP archive`}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Formats Checklist */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                  <label className="flex items-center gap-2 p-2 rounded-xl bg-slate-900/80 border border-slate-800 cursor-pointer hover:border-cyan-500/50 transition">
                    <input
                      type="checkbox"
                      checked={includeSvg}
                      onChange={(e) => setIncludeSvg(e.target.checked)}
                      className="accent-cyan-400 w-4 h-4 rounded"
                    />
                    <div className="text-xs">
                      <span className="font-bold text-slate-200">وکتورهای SVG</span>
                      <span className="block text-[10px] text-slate-400">Pure Vector</span>
                    </div>
                  </label>

                  <label className="flex items-center gap-2 p-2 rounded-xl bg-slate-900/80 border border-slate-800 cursor-pointer hover:border-cyan-500/50 transition">
                    <input
                      type="checkbox"
                      checked={includePng}
                      onChange={(e) => setIncludePng(e.target.checked)}
                      className="accent-cyan-400 w-4 h-4 rounded"
                    />
                    <div className="text-xs">
                      <span className="font-bold text-slate-200">تصاویر شفاف PNG</span>
                      <span className="block text-[10px] text-slate-400">512×512 PNG</span>
                    </div>
                  </label>

                  <label className="flex items-center gap-2 p-2 rounded-xl bg-slate-900/80 border border-slate-800 cursor-pointer hover:border-cyan-500/50 transition">
                    <input
                      type="checkbox"
                      checked={includeJson}
                      onChange={(e) => setIncludeJson(e.target.checked)}
                      className="accent-cyan-400 w-4 h-4 rounded"
                    />
                    <div className="text-xs">
                      <span className="font-bold text-slate-200">فایل‌های JSON لاتی</span>
                      <span className="block text-[10px] text-slate-400">Isolated JSON</span>
                    </div>
                  </label>

                  <label className="flex items-center gap-2 p-2 rounded-xl bg-slate-900/80 border border-slate-800 cursor-pointer hover:border-cyan-500/50 transition">
                    <input
                      type="checkbox"
                      checked={includeTgs}
                      onChange={(e) => setIncludeTgs(e.target.checked)}
                      className="accent-cyan-400 w-4 h-4 rounded"
                    />
                    <div className="text-xs">
                      <span className="font-bold text-slate-200">استیکرهای TGS</span>
                      <span className="block text-[10px] text-slate-400">Isolated .TGS</span>
                    </div>
                  </label>
                </div>

                {/* Big Action Download ZIP button */}
                <button
                  id="btn-download-all-layers-zip"
                  type="button"
                  onClick={handleBatchZipDownload}
                  disabled={isZipping || (!includeSvg && !includePng && !includeJson && !includeTgs)}
                  className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-cyan-500 via-blue-600 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 text-slate-950 font-black text-sm flex items-center justify-center gap-2 shadow-lg shadow-cyan-500/25 transition active:scale-98 disabled:opacity-50 cursor-pointer"
                >
                  <Archive className={`w-5 h-5 ${isZipping ? 'animate-spin' : ''}`} />
                  <span>
                    {isZipping 
                      ? (isFa ? 'در حال بسته‌بندی فایل‌های لایه‌ها...' : 'Packaging layer files into ZIP...') 
                      : (isFa ? `دانلود تمام ${lottieData.layers.length} لایه در یک پکیج ZIP` : `Download All ${lottieData.layers.length} Layers in ZIP Package`)}
                  </span>
                </button>
              </div>

            </div>
          )}

          {/* TAB 2: DEEP UNPACK & HIDDEN LAYERS EXTRACTOR */}
          {activeTab === 'deep-unpack' && (
            <div className="space-y-5">
              
              {/* Explanatory Banner */}
              <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-950/50 via-slate-900 to-cyan-950/40 border border-amber-500/40 space-y-2">
                <div className="flex items-center gap-2.5 text-amber-300 font-bold text-sm">
                  <Sparkles className="w-5 h-5 text-amber-400 shrink-0" />
                  <span>{isFa ? 'چرا بعضی از لایه‌ها در فایل .tgs معلوم نیستند؟' : 'Why are some layers hidden in .tgs?'}</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {isFa 
                    ? 'در بسیاری از استیکرهای دانلودی تلگرام، طراح ده‌ها شکل (چشم، دست، سایه، متن و جزئیات) را درون «پری‌کامپوزیت‌های تودرتو» یا داخل «یک لایه شکل واحد» بسته‌بندی کرده است. ابزار استخراج عمیق، تمام این لایه‌ها و زیرمجموعه‌ها را آشکار و تفکیک کرده و به لایه‌های مستقل و قابل ویرایش در لیست لایه‌ها تبدیل می‌کند!' 
                    : 'In many Telegram sticker files, creators bundle dozens of vector elements into nested precompositions or single compound shape layers. This tool unrolls all precomps and splits shape groups into dedicated, directly selectable layers.'}
                </p>
              </div>

              {/* Status Breakdown of current file */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between">
                  <div className="text-xs">
                    <span className="text-slate-400 block">{isFa ? 'پری‌کامپوزیت‌های تودرتو:' : 'Nested Precompositions:'}</span>
                    <span className="font-bold text-slate-100 text-sm">{precompsCount + assetPrecompsCount} مورد</span>
                  </div>
                  <PackageOpen className="w-5 h-5 text-cyan-400" />
                </div>

                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between">
                  <div className="text-xs">
                    <span className="text-slate-400 block">{isFa ? 'لایه‌های چندشکله قابل تفکیک:' : 'Compound Shape Layers:'}</span>
                    <span className="font-bold text-slate-100 text-sm">{multiShapeLayersCount} لایه</span>
                  </div>
                  <Split className="w-5 h-5 text-amber-400" />
                </div>

                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between">
                  <div className="text-xs">
                    <span className="text-slate-400 block">{isFa ? 'لایه‌های فعلی در لیست:' : 'Current Root Layers:'}</span>
                    <span className="font-bold text-emerald-400 text-sm">{lottieData.layers.length} لایه</span>
                  </div>
                  <Layers className="w-5 h-5 text-emerald-400" />
                </div>
              </div>

              {/* Deep Extraction Options */}
              {/* Safe Extraction Banner */}
              <div className="p-3.5 rounded-2xl bg-emerald-950/40 border border-emerald-500/40 text-emerald-200 text-xs flex items-center gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                <div>
                  <p className="font-bold text-emerald-300">
                    {isFa ? 'سیستم استخراج ضدپراکندگی فعال است' : 'Anti-Scatter Protection Active'}
                  </p>
                  <p className="text-[11px] text-emerald-200/80 mt-0.5">
                    {isFa
                      ? 'مختصات لایه‌ها، ترنسفورم‌ها و ساختار والد-فرزندی ایموجی با کنترلرهای دقیق Null حفظ شده و شکل ایموجی خراب یا پراکنده نمی‌شود.'
                      : 'Emoji geometry, relative coordinates, and hierarchy are strictly anchored using Null Controllers.'}
                  </p>
                </div>
              </div>

              {/* Extraction Options */}
              <div className="p-4 rounded-2xl bg-slate-950/60 border border-slate-800 space-y-3">
                <h4 className="text-xs font-bold text-slate-200">
                  {isFa ? 'تنظیمات استخراج و آشکارسازی ایمن:' : 'Safe Extraction Options:'}
                </h4>

                <div className="space-y-2.5">
                  <label className="flex items-start gap-3 p-2.5 rounded-xl bg-slate-900/80 border border-slate-800/80 cursor-pointer hover:border-cyan-500/40 transition">
                    <input
                      type="checkbox"
                      checked={unhideHidden}
                      onChange={(e) => setUnhideHidden(e.target.checked)}
                      className="accent-emerald-400 w-4 h-4 mt-0.5 rounded"
                    />
                    <div className="text-xs">
                      <span className="font-bold text-slate-100 flex items-center gap-1.5">
                        <Eye className="w-3.5 h-3.5 text-emerald-400" />
                        <span>{isFa ? 'آشکارسازی لایه‌ها و اشکال مخفی بدون تغییر مختصات (توصیه شده)' : 'Unhide Hidden Layers & Shapes (Recommended)'}</span>
                      </span>
                      <span className="text-[11px] text-slate-400 block mt-0.5">
                        {isFa ? 'تمام لایه‌ها، چشم‌ها، دهان و اجزای برداری که مخفی یا با شفافیت صفر هستند را بدون به‌هم ریختن فرم نمایان می‌کند.' : 'Restores hidden vector shapes and zero-opacity layers without altering coordinates.'}
                      </span>
                    </div>
                  </label>

                  <label className="flex items-start gap-3 p-2.5 rounded-xl bg-slate-900/80 border border-slate-800/80 cursor-pointer hover:border-amber-500/40 transition">
                    <input
                      type="checkbox"
                      checked={splitShapes}
                      onChange={(e) => setSplitShapes(e.target.checked)}
                      className="accent-amber-400 w-4 h-4 mt-0.5 rounded"
                    />
                    <div className="text-xs">
                      <span className="font-bold text-slate-100 flex items-center gap-1.5">
                        <Scissors className="w-3.5 h-3.5 text-amber-400" />
                        <span>{isFa ? 'تجزیه اشکال ترکیبی به لایه‌های مجزا (Split Vector Groups)' : 'Split Vector Shapes into Independent Layers'}</span>
                      </span>
                      <span className="text-[11px] text-amber-300/80 block mt-0.5">
                        {isFa 
                          ? '⚠️ نکته مهم: برای جلوگیری از پراکنده شدن قطعات ایموجی، این گزینه به صورت پیش‌فرض خاموش است. تنها در صورتی فعال کنید که بخواهید وکتورها را تک‌تک استخراج کنید.' 
                          : '⚠️ Recommended OFF to keep emoji features unified. Only enable if you specifically want each shape split.'}
                      </span>
                    </div>
                  </label>

                  <label className="flex items-start gap-3 p-2.5 rounded-xl bg-slate-900/80 border border-slate-800/80 cursor-pointer hover:border-cyan-500/40 transition">
                    <input
                      type="checkbox"
                      checked={unpackPrecomps}
                      onChange={(e) => setUnpackPrecomps(e.target.checked)}
                      className="accent-cyan-400 w-4 h-4 mt-0.5 rounded"
                    />
                    <div className="text-xs">
                      <span className="font-bold text-slate-100 flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5 text-cyan-400" />
                        <span>{isFa ? 'استخراج تمام لایه‌ها از درون پری‌کامپوزیت‌ها (ضدپراکندگی ۱۰۰٪)' : 'Unpack Precompositions (100% Anti-Scatter Protected)'}</span>
                      </span>
                      <span className="text-[11px] text-cyan-300/80 block mt-0.5">
                        {isFa 
                          ? '✨ با استفاده از کنترلرهای هوشمند، تمام اجزا (چشم‌ها، دهان، دست‌ها، سایه‌ها و...) بدون تغییر موقعیت، بدون چرخش و بدون پراکنده شدن قطعات به لایه‌های مستقل تبدیل می‌شوند.' 
                          : '✨ Safely unpacks nested components into root layers using Null Controllers to ensure 0% scattering and 100% coordinate precision.'}
                      </span>
                    </div>
                  </label>

                  <label className="flex items-start gap-3 p-2.5 rounded-xl bg-slate-900/80 border border-slate-800/80 cursor-pointer hover:border-cyan-500/40 transition">
                    <input
                      type="checkbox"
                      checked={progressiveMode}
                      onChange={(e) => setProgressiveMode(e.target.checked)}
                      className="accent-cyan-400 w-4 h-4 mt-0.5 rounded"
                    />
                    <div className="text-xs">
                      <span className="font-bold text-slate-100 flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5 text-cyan-400" />
                        <span>{isFa ? 'استخراج مرحله‌ای (اول فقط چند لایه استخراج شود — توصیه شده)' : 'Progressive Extraction (First a few layers only — Recommended)'}</span>
                      </span>
                      <span className="text-[11px] text-slate-400 block mt-0.5">
                        {isFa ? 'برای جلوگیری از شلوغی و افزایش حجم فایل، ابتدا فقط چند لایه استخراج می‌شود و بقیه بسته‌بندی می‌مانند.' : 'Extracts a small batch first instead of exploding all nested layers at once, keeping file size minimal.'}
                      </span>
                    </div>
                  </label>

                  <label className="flex items-start gap-3 p-2.5 rounded-xl bg-slate-900/80 border border-slate-800/80 cursor-pointer hover:border-cyan-500/40 transition">
                    <input
                      type="checkbox"
                      checked={expandOrphans}
                      onChange={(e) => setExpandOrphans(e.target.checked)}
                      className="accent-purple-400 w-4 h-4 mt-0.5 rounded"
                    />
                    <div className="text-xs">
                      <span className="font-bold text-slate-100 flex items-center gap-1.5">
                        <PackageOpen className="w-3.5 h-3.5 text-purple-400" />
                        <span>{isFa ? 'استخراج لایه‌های بایگانی‌شده در Assets (Orphan Assets)' : 'Extract Orphan / Nested Assets'}</span>
                      </span>
                      <span className="text-[11px] text-slate-400 block mt-0.5">
                        {isFa ? 'لایه‌های بلااستفاده‌ای که طراح در فایل ذخیره کرده اما در صحنه نیستند را بازمی‌یابد (پیش‌فرض: خاموش برای جلوگیری از شلوغی).' : 'Recovers unreferenced design drafts stored in file.'}
                      </span>
                    </div>
                  </label>
                </div>
              </div>

              {/* Extraction Feedback Message */}
              {extractionResult && (
                <div className="p-3.5 rounded-xl bg-cyan-950/80 border border-cyan-500/60 text-cyan-200 text-xs flex items-center gap-2.5 animate-in fade-in">
                  <Sparkles className="w-5 h-5 text-cyan-400 shrink-0" />
                  <span className="font-semibold">{extractionResult}</span>
                </div>
              )}

              {/* Action Buttons: Deep Extraction and Anti-Scatter Repair */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  id="btn-execute-deep-extraction"
                  type="button"
                  onClick={handleExecuteDeepExtraction}
                  className="py-3.5 px-4 rounded-xl bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black text-xs flex items-center justify-center gap-2 shadow-lg shadow-amber-500/25 transition active:scale-98 cursor-pointer"
                >
                  <PackageOpen className="w-4 h-4" />
                  <span>{isFa ? '✨ استخراج عمیق لایه‌ها' : '✨ Execute Deep Extraction'}</span>
                </button>

                <button
                  id="btn-repair-scattered-geometry"
                  type="button"
                  onClick={handleRepairScatteredSticker}
                  className="py-3.5 px-4 rounded-xl bg-gradient-to-r from-purple-600 via-indigo-600 to-violet-600 hover:from-purple-500 hover:to-indigo-500 text-white font-black text-xs flex items-center justify-center gap-2 shadow-lg shadow-purple-600/25 transition active:scale-98 cursor-pointer"
                  title={isFa ? 'رفع پراکندگی قطعات، بازسازی پیوند والدها و مرتب‌سازی در مرکز کادر' : 'Fix scattering and re-align sticker pieces'}
                >
                  <Sparkles className="w-4 h-4 text-purple-200 animate-pulse" />
                  <span>{isFa ? '🪄 مرمت و ضدپراکندگی قطعات' : '🪄 Fix Scattered Geometry'}</span>
                </button>
              </div>

            </div>
          )}

        </div>

      </div>
    </div>
  );
};
