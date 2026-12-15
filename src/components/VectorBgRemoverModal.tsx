import React, { useState, useMemo } from 'react';
import { 
  Eraser, 
  Trash2, 
  EyeOff, 
  Sparkles, 
  Pipette, 
  Check, 
  X, 
  Layers, 
  Square, 
  Sliders, 
  Info,
  Palette
} from 'lucide-react';
import { LottieAnimation } from '../types/tgs';
import { 
  RemoveBackgroundOptions,
  isColorMatchingBackground,
  isHexMatchingBackground,
  hexToRgb,
  rgbToHex,
  findLayerInLottie
} from '../utils/tgsConverter';

interface VectorBgRemoverModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: 'fa' | 'en';
  lottieData: LottieAnimation;
  selectedLayerIndex: number | null;
  onApplyRemoveBackground: (options: RemoveBackgroundOptions) => void;
}

const COMMON_BG_COLORS = [
  { nameFa: 'مشکی خالص', nameEn: 'Pure Black', hex: '#000000' },
  { nameFa: 'مشکی کربن', nameEn: 'Dark Charcoal', hex: '#12131A' },
  { nameFa: 'سفید خالص', nameEn: 'Pure White', hex: '#FFFFFF' },
  { nameFa: 'خاکستری روشن', nameEn: 'Light Gray', hex: '#F0F2F5' },
  { nameFa: 'سبز پرده سبز', nameEn: 'Green Screen', hex: '#00FF00' },
  { nameFa: 'آبی پرده آبی', nameEn: 'Blue Screen', hex: '#0000FF' },
  { nameFa: 'زرد پس‌زمینه', nameEn: 'Yellow BG', hex: '#FFEB3B' },
  { nameFa: 'سرمه‌ای تیره', nameEn: 'Dark Navy', hex: '#0B132B' },
];

export const VectorBgRemoverModal: React.FC<VectorBgRemoverModalProps> = ({
  isOpen,
  onClose,
  lang,
  lottieData,
  selectedLayerIndex,
  onApplyRemoveBackground,
}) => {
  const isFa = lang === 'fa';

  const [targetType, setTargetType] = useState<'black' | 'white' | 'fullscreen-rect' | 'custom'>('black');
  const [customHex, setCustomHex] = useState<string>('#000000');
  const [tolerance, setTolerance] = useState<number>(15);
  const [scope, setScope] = useState<'selected' | 'all'>(selectedLayerIndex != null ? 'selected' : 'all');
  const [mode, setMode] = useState<'delete-shape' | 'transparent'>('delete-shape');

  // Calculate estimated match count in real-time (including keyframed fills/rects & Precomp layers)
  const matchStats = useMemo(() => {
    let solidMatches = 0;
    let shapeMatches = 0;

    const allLayersPool: any[] = [...lottieData.layers];
    if (Array.isArray(lottieData.assets)) {
      lottieData.assets.forEach((a: any) => {
        if (Array.isArray(a?.layers)) allLayersPool.push(...a.layers);
      });
    }

    const targetIndices = new Set<number>();
    if (scope === 'selected' && selectedLayerIndex != null) {
      targetIndices.add(selectedLayerIndex);
    } else {
      allLayersPool.forEach((l) => targetIndices.add(l.ind));
    }

    const readColorVec = (cProp: any): [number, number, number] | null => {
      if (!cProp?.k) return null;
      if (Array.isArray(cProp.k) && typeof cProp.k[0] === 'number') {
        return [cProp.k[0] || 0, cProp.k[1] || 0, cProp.k[2] || 0];
      }
      if (Array.isArray(cProp.k) && Array.isArray(cProp.k[0]?.s)) {
        return [cProp.k[0].s[0] || 0, cProp.k[0].s[1] || 0, cProp.k[0].s[2] || 0];
      }
      return null;
    };

    const readSizeVec = (sProp: any): [number, number] | null => {
      if (!sProp?.k) return null;
      if (Array.isArray(sProp.k) && typeof sProp.k[0] === 'number') {
        return [sProp.k[0] || 0, sProp.k[1] || 0];
      }
      if (Array.isArray(sProp.k) && Array.isArray(sProp.k[0]?.s)) {
        return [sProp.k[0].s[0] || 0, sProp.k[0].s[1] || 0];
      }
      return null;
    };

    for (const layer of allLayersPool) {
      if (!layer || !targetIndices.has(layer.ind)) continue;

      if (layer.ty === 1) {
        const solidHex = layer.sc || '#000000';
        const isMatch = targetType === 'fullscreen-rect' 
          ? ((layer.sw || 512) >= 400 && (layer.sh || 512) >= 400)
          : isHexMatchingBackground(solidHex, targetType, customHex, tolerance);
        if (isMatch) solidMatches++;
      }

      if (layer.ty === 4 && Array.isArray(layer.shapes)) {
        function checkShapes(items: any[]) {
          for (const item of items) {
            if (item.ty === 'gr' && Array.isArray(item.it)) {
              let groupFillColor: [number, number, number] | null = null;
              let hasFullscreenRect = false;

              for (const sub of item.it) {
                if (sub.ty === 'fl') {
                  const vec = readColorVec(sub.c);
                  if (vec) groupFillColor = vec;
                }
                if (sub.ty === 'rc') {
                  const sArr = readSizeVec(sub.s);
                  if (sArr && sArr[0] >= 420 && sArr[1] >= 420) {
                    hasFullscreenRect = true;
                  }
                }
              }

              const isGroupMatch = targetType === 'fullscreen-rect'
                ? hasFullscreenRect
                : (groupFillColor ? isColorMatchingBackground(groupFillColor, targetType, customHex, tolerance) : false);

              if (isGroupMatch) {
                shapeMatches++;
              }
              checkShapes(item.it);
            } else if (item.ty === 'fl') {
              const fillRgb = readColorVec(item.c);
              if (fillRgb && targetType !== 'fullscreen-rect' && isColorMatchingBackground(fillRgb, targetType, customHex, tolerance)) {
                shapeMatches++;
              }
            } else if (item.ty === 'rc' && targetType === 'fullscreen-rect') {
              const sArr = readSizeVec(item.s);
              if (sArr && sArr[0] >= 420 && sArr[1] >= 420) {
                shapeMatches++;
              }
            }
          }
        }
        checkShapes(layer.shapes);
      }
    }

    return {
      solidMatches,
      shapeMatches,
      total: solidMatches + shapeMatches,
    };
  }, [lottieData, targetType, customHex, tolerance, scope, selectedLayerIndex]);

  if (!isOpen) return null;

  const handleApply = () => {
    onApplyRemoveBackground({
      targetColor: targetType,
      customHex,
      tolerance,
      scope,
      layerIndex: selectedLayerIndex ?? undefined,
      mode,
    });
    onClose();
  };

  const selectedLayer = selectedLayerIndex != null ? findLayerInLottie(lottieData, selectedLayerIndex)?.layer : undefined;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
      <div 
        className="bg-slate-900 border border-cyan-500/40 rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        dir={isFa ? 'rtl' : 'ltr'}
      >
        {/* Header */}
        <div className="p-4 bg-gradient-to-r from-cyan-950/90 via-slate-900 to-indigo-950/90 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-cyan-500/20 text-cyan-400 border border-cyan-500/40 rounded-xl shadow-xs">
              <Eraser className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-black text-slate-100 flex items-center gap-2">
                <span>{isFa ? 'حذف پس‌زمینه وکتور و استیکر' : 'Vector & Sticker Background Remover'}</span>
                <span className="text-[10px] bg-cyan-950 text-cyan-300 px-2 py-0.5 rounded-full border border-cyan-800/60 font-bold">
                  {isFa ? 'مشکی، سفید و رنگی' : 'Black, White & Custom'}
                </span>
              </h3>
              <p className="text-[11px] text-slate-400">
                {isFa 
                  ? 'حذف خودکار کادرها و پس‌زمینه‌های مشکی/سفید بدون افت کیفیت خطوط اصلی' 
                  : 'Automatically strip black, white or custom background shapes from vector layers'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-4 overflow-y-auto space-y-4 text-xs">
          {/* Quick Target Color Selection */}
          <div className="space-y-2">
            <label className="font-bold text-slate-200 block">
              {isFa ? '۱. رنگ یا نوع پس‌زمینه موردنظر برای حذف:' : '1. Background Color or Type to Remove:'}
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {/* Black */}
              <button
                type="button"
                onClick={() => {
                  setTargetType('black');
                  setTolerance(15);
                }}
                className={`p-3 rounded-2xl border flex flex-col items-center gap-2 transition active:scale-95 text-center ${
                  targetType === 'black'
                    ? 'bg-cyan-950/80 border-cyan-400 text-white shadow-lg ring-1 ring-cyan-500/50'
                    : 'bg-slate-950/60 hover:bg-slate-800/60 border-slate-800 text-slate-300'
                }`}
              >
                <div className="w-8 h-8 rounded-xl bg-black border-2 border-slate-700 shadow-inner flex items-center justify-center text-slate-400">
                  {targetType === 'black' && <Check className="w-4 h-4 text-cyan-400" />}
                </div>
                <span className="font-bold text-[11px]">{isFa ? '🖤 پس‌زمینه مشکی' : 'Black BG'}</span>
                <span className="text-[9px] text-slate-400">{isFa ? 'تیره و مشکی خالص' : 'Pure Black & Dark'}</span>
              </button>

              {/* White */}
              <button
                type="button"
                onClick={() => {
                  setTargetType('white');
                  setTolerance(15);
                }}
                className={`p-3 rounded-2xl border flex flex-col items-center gap-2 transition active:scale-95 text-center ${
                  targetType === 'white'
                    ? 'bg-cyan-950/80 border-cyan-400 text-white shadow-lg ring-1 ring-cyan-500/50'
                    : 'bg-slate-950/60 hover:bg-slate-800/60 border-slate-800 text-slate-300'
                }`}
              >
                <div className="w-8 h-8 rounded-xl bg-white border-2 border-slate-300 shadow-inner flex items-center justify-center text-slate-900">
                  {targetType === 'white' && <Check className="w-4 h-4 text-cyan-600" />}
                </div>
                <span className="font-bold text-[11px]">{isFa ? '🤍 پس‌زمینه سفید' : 'White BG'}</span>
                <span className="text-[9px] text-slate-400">{isFa ? 'سفید و روشن' : 'Pure White & Light'}</span>
              </button>

              {/* Fullscreen Box */}
              <button
                type="button"
                onClick={() => setTargetType('fullscreen-rect')}
                className={`p-3 rounded-2xl border flex flex-col items-center gap-2 transition active:scale-95 text-center ${
                  targetType === 'fullscreen-rect'
                    ? 'bg-cyan-950/80 border-cyan-400 text-white shadow-lg ring-1 ring-cyan-500/50'
                    : 'bg-slate-950/60 hover:bg-slate-800/60 border-slate-800 text-slate-300'
                }`}
              >
                <div className="w-8 h-8 rounded-xl bg-slate-800 border-2 border-dashed border-cyan-400/60 flex items-center justify-center text-cyan-300">
                  <Square className="w-4 h-4" />
                </div>
                <span className="font-bold text-[11px]">{isFa ? '⏹️ کادر تمام‌صفحه' : 'Full Canvas Box'}</span>
                <span className="text-[9px] text-slate-400">{isFa ? 'مستطیل‌های ۵۱۲ بوم' : '512x512 Rectangles'}</span>
              </button>

              {/* Custom Color */}
              <button
                type="button"
                onClick={() => setTargetType('custom')}
                className={`p-3 rounded-2xl border flex flex-col items-center gap-2 transition active:scale-95 text-center ${
                  targetType === 'custom'
                    ? 'bg-cyan-950/80 border-cyan-400 text-white shadow-lg ring-1 ring-cyan-500/50'
                    : 'bg-slate-950/60 hover:bg-slate-800/60 border-slate-800 text-slate-300'
                }`}
              >
                <div 
                  className="w-8 h-8 rounded-xl border-2 border-white/40 shadow-inner flex items-center justify-center"
                  style={{ backgroundColor: customHex }}
                >
                  <Pipette className="w-4 h-4 text-white drop-shadow" />
                </div>
                <span className="font-bold text-[11px]">{isFa ? '🎨 رنگ دلخواه' : 'Custom Color'}</span>
                <span className="text-[9px] text-slate-400">{isFa ? 'پرده سبز، آبی، زرد...' : 'Chroma / Custom'}</span>
              </button>
            </div>
          </div>

          {/* Custom Color Picker & Swatches (If Custom is selected) */}
          {targetType === 'custom' && (
            <div className="p-3 bg-slate-950/70 border border-slate-800 rounded-2xl space-y-2.5 animate-in fade-in duration-150">
              <div className="flex items-center justify-between">
                <span className="text-slate-300 font-semibold">{isFa ? 'انتخاب رنگ دقیق پس‌زمینه:' : 'Select exact background color:'}</span>
                <span className="font-mono text-cyan-300 uppercase">{customHex}</span>
              </div>
              
              <div className="flex items-center gap-2" dir="ltr">
                <input
                  type="color"
                  value={customHex}
                  onChange={(e) => setCustomHex(e.target.value)}
                  className="w-10 h-10 rounded-xl border-0 cursor-pointer bg-transparent"
                />
                <input
                  type="text"
                  value={customHex}
                  onChange={(e) => setCustomHex(e.target.value)}
                  className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs font-mono text-slate-200 flex-1 uppercase"
                />
              </div>

              {/* Swatches */}
              <div className="flex gap-1.5 flex-wrap pt-1">
                {COMMON_BG_COLORS.map((col) => (
                  <button
                    key={`custom-bg-col-${col.hex}`}
                    type="button"
                    onClick={() => setCustomHex(col.hex)}
                    style={{ backgroundColor: col.hex }}
                    className={`w-7 h-7 rounded-xl border transition ${
                      customHex.toUpperCase() === col.hex.toUpperCase() 
                        ? 'border-cyan-400 ring-2 ring-cyan-500/50 scale-110' 
                        : 'border-slate-700 hover:border-slate-500'
                    }`}
                    title={isFa ? col.nameFa : col.nameEn}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Tolerance Slider */}
          {targetType !== 'fullscreen-rect' && (
            <div className="p-3 bg-slate-950/70 border border-slate-800 rounded-2xl space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-300 flex items-center gap-1.5">
                  <Sliders className="w-3.5 h-3.5 text-cyan-400" />
                  <span>{isFa ? '۲. آستانه تحمل و نرمی رنگ (Tolerance):' : '2. Color Tolerance:'}</span>
                </span>
                <span className="font-mono text-cyan-400 font-bold" dir="ltr">{tolerance}%</span>
              </div>
              <div dir="ltr">
                <input
                  type="range"
                  min="0"
                  max="60"
                  value={tolerance}
                  onChange={(e) => setTolerance(Number(e.target.value))}
                  className="w-full h-2 bg-slate-800 rounded-lg cursor-pointer accent-cyan-400"
                />
              </div>
              <div className="flex justify-between text-[10px] text-slate-400">
                <span>{isFa ? 'فقط رنگ دقیق (۰٪)' : 'Exact match only (0%)'}</span>
                <span>{isFa ? 'متوسط (۱۵٪ استاندارد)' : 'Standard (15%)'}</span>
                <span>{isFa ? 'طیف‌های سایه‌دار (۶۰٪)' : 'Include shades (60%)'}</span>
              </div>
            </div>
          )}

          {/* Scope Selection */}
          <div className="space-y-2">
            <label className="font-bold text-slate-200 block">
              {isFa ? '۳. محدوده اعمال حذف:' : '3. Removal Scope:'}
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setScope('selected')}
                disabled={selectedLayerIndex == null}
                className={`p-3 rounded-2xl border flex flex-col items-start gap-1 transition ${
                  selectedLayerIndex == null
                    ? 'opacity-40 cursor-not-allowed border-slate-800 bg-slate-950'
                    : scope === 'selected'
                    ? 'bg-cyan-950/70 border-cyan-400 text-white ring-1 ring-cyan-500/40'
                    : 'bg-slate-950/60 hover:bg-slate-800/60 border-slate-800 text-slate-300'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold">
                  <Layers className="w-3.5 h-3.5 text-cyan-400" />
                  <span>{isFa ? 'فقط لایه انتخابی' : 'Selected Layer Only'}</span>
                </div>
                <span className="text-[10px] text-slate-400 truncate w-full">
                  {selectedLayer ? (selectedLayer.nm || `Layer #${selectedLayer.ind}`) : (isFa ? 'هیچ لایه‌ای انتخاب نشده' : 'No layer selected')}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setScope('all')}
                className={`p-3 rounded-2xl border flex flex-col items-start gap-1 transition ${
                  scope === 'all'
                    ? 'bg-cyan-950/70 border-cyan-400 text-white ring-1 ring-cyan-500/40'
                    : 'bg-slate-950/60 hover:bg-slate-800/60 border-slate-800 text-slate-300'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold">
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                  <span>{isFa ? 'تمامی لایه‌های استیکر' : 'All Layers in Sticker'}</span>
                </div>
                <span className="text-[10px] text-slate-400">
                  {isFa ? `بررسی هر ${lottieData.layers.length} لایه استیکر` : `Scan all ${lottieData.layers.length} layers`}
                </span>
              </button>
            </div>
          </div>

          {/* Action Mode (Delete Shape vs Transparent) */}
          <div className="space-y-2">
            <label className="font-bold text-slate-200 block">
              {isFa ? '۴. روش حذف پس‌زمینه:' : '4. Removal Action Mode:'}
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setMode('delete-shape')}
                className={`p-2.5 rounded-2xl border flex items-center gap-2 transition ${
                  mode === 'delete-shape'
                    ? 'bg-indigo-950/80 border-indigo-400 text-white shadow-sm'
                    : 'bg-slate-950/60 hover:bg-slate-800/60 border-slate-800 text-slate-400'
                }`}
              >
                <Trash2 className="w-4 h-4 text-indigo-400" />
                <div className="text-right">
                  <div className="font-bold text-slate-100">{isFa ? 'حذف کامل شکل (توصیه شده)' : 'Delete Shape (Recommended)'}</div>
                  <div className="text-[9px] text-slate-400">{isFa ? 'کاهش حجم فایل زیر ۵۰KB' : 'Reduces size <50KB'}</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setMode('transparent')}
                className={`p-2.5 rounded-2xl border flex items-center gap-2 transition ${
                  mode === 'transparent'
                    ? 'bg-indigo-950/80 border-indigo-400 text-white shadow-sm'
                    : 'bg-slate-950/60 hover:bg-slate-800/60 border-slate-800 text-slate-400'
                }`}
              >
                <EyeOff className="w-4 h-4 text-cyan-400" />
                <div className="text-right">
                  <div className="font-bold text-slate-100">{isFa ? 'شفاف‌سازی و مخفی‌سازی' : 'Make Transparent'}</div>
                  <div className="text-[9px] text-slate-400">{isFa ? 'تنظیم شفافیت روی ۰٪' : 'Set opacity to 0%'}</div>
                </div>
              </button>
            </div>
          </div>

          {/* Real-time Match Summary Preview Card */}
          <div className="p-3 bg-slate-950 border border-cyan-800/40 rounded-2xl flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-cyan-950 text-cyan-400 border border-cyan-700/50">
                <Info className="w-4 h-4" />
              </div>
              <div>
                <span className="text-[11px] font-bold text-slate-200 block">
                  {isFa ? 'نتیجه شناسایی پس‌زمینه:' : 'Detected Background Elements:'}
                </span>
                <span className="text-[10px] text-slate-400">
                  {matchStats.total > 0
                    ? (isFa 
                        ? `${matchStats.shapeMatches} شکل و ${matchStats.solidMatches} لایه پس‌زمینه آماده حذف هستند` 
                        : `${matchStats.shapeMatches} shapes & ${matchStats.solidMatches} solid layers ready to remove`)
                    : (isFa ? 'عنصری با این مشخصات یافت نشد (تحمل رنگ را افزایش دهید)' : 'No elements found with current criteria')}
                </span>
              </div>
            </div>
            <span className={`text-xs font-mono font-black px-2.5 py-1 rounded-xl border ${
              matchStats.total > 0 
                ? 'bg-emerald-950 text-emerald-300 border-emerald-600/50' 
                : 'bg-slate-900 text-slate-400 border-slate-800'
            }`}>
              {matchStats.total} {isFa ? 'مورد' : 'items'}
            </span>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-4 bg-slate-950 border-t border-slate-800 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-slate-300 rounded-xl text-xs font-bold transition"
          >
            {isFa ? 'انصراف' : 'Cancel'}
          </button>

          <button
            type="button"
            onClick={handleApply}
            className="px-5 py-2 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 font-black rounded-xl text-xs shadow-lg shadow-cyan-950/50 flex items-center gap-1.5 transition active:scale-95"
          >
            <Eraser className="w-4 h-4" />
            <span>{isFa ? 'حذف پس‌زمینه وکتور' : 'Remove Background Now'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
