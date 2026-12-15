import React, { useState, useMemo, useEffect } from 'react';
import {
  PackagePlus,
  X,
  Layers,
  Sparkles,
  CheckCircle2,
  Info,
  FolderArchive,
  Split,
  Tag
} from 'lucide-react';
import { LottieAnimation, LottieLayer } from '../types/tgs';
import { LayerThumbnail } from './LayerThumbnail';
import {
  packLayersIntoPrecomposition,
  mergeShapeLayersIntoSingle,
  canMergeShapeLayersSafely,
  PackLayersOptions
} from '../utils/tgsConverter';

interface LayerRepackModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: 'fa' | 'en';
  lottieData: LottieAnimation;
  initialSelectedIndices?: number[];
  extractedIndices?: number[];
  replacedLayerIndex?: number | null;
  recentlyReplacedLayerInd?: number | null;
  defaultPrecompName?: string;
  onApplyRepack: (updatedLottie: LottieAnimation, reportMessage: string) => void;
}

const EMPTY_NUMBERS: number[] = [];

function computeInitialSelectedIndices(
  initialSelectedIndices: number[] | undefined,
  extractedIndices: number[] | undefined,
  activeReplacedLayerInd: number | null,
  layers: Array<{ ind: number }>
): number[] {
  let initial: number[] = [];
  if (initialSelectedIndices && initialSelectedIndices.length > 0) {
    initial = [...initialSelectedIndices];
  } else if (extractedIndices && extractedIndices.length > 0) {
    initial = [...extractedIndices];
  } else if (activeReplacedLayerInd != null) {
    initial = [activeReplacedLayerInd];
  }
  initial = initial.filter((ind) => layers.some((l) => l.ind === ind));
  if (activeReplacedLayerInd != null && !initial.includes(activeReplacedLayerInd)) {
    if (layers.some((l) => l.ind === activeReplacedLayerInd)) {
      initial.push(activeReplacedLayerInd);
    }
  }
  return initial;
}

export const LayerRepackModal: React.FC<LayerRepackModalProps> = ({
  isOpen,
  onClose,
  lang,
  lottieData,
  initialSelectedIndices = EMPTY_NUMBERS,
  extractedIndices = EMPTY_NUMBERS,
  replacedLayerIndex = null,
  recentlyReplacedLayerInd = null,
  defaultPrecompName = '',
  onApplyRepack,
}) => {
  const isFa = lang === 'fa';
  const activeReplacedLayerInd = replacedLayerIndex ?? recentlyReplacedLayerInd ?? null;

  // Selected layers to pack (strictly defaults to extracted layers, never falls back to all layers)
  const [selectedInds, setSelectedInds] = useState<number[]>(() =>
    computeInitialSelectedIndices(initialSelectedIndices, extractedIndices, activeReplacedLayerInd, lottieData.layers)
  );

  // Use stable primitive keys for dependencies to prevent infinite re-render loops
  const initialKey = (initialSelectedIndices || []).join(',');
  const extractedKey = (extractedIndices || []).join(',');
  const layerIdsKey = lottieData.layers.map((l) => l.ind).join(',');

  useEffect(() => {
    if (!isOpen) return;
    const nextSelected = computeInitialSelectedIndices(
      initialSelectedIndices,
      extractedIndices,
      activeReplacedLayerInd,
      lottieData.layers
    );
    setSelectedInds((prev) => {
      if (prev.length === nextSelected.length && prev.every((v, i) => v === nextSelected[i])) {
        return prev;
      }
      return nextSelected;
    });
  }, [isOpen, initialKey, extractedKey, activeReplacedLayerInd, layerIdsKey]);

  // Check if selected layers are safely mergeable vector shape layers (preserving timing, parenting, strokes, 3D & effects)
  const allSelectedAreShapes = useMemo(() => {
    const selectedLayers = selectedInds
      .map((ind) => lottieData.layers.find((l) => l.ind === ind))
      .filter((l): l is LottieLayer => Boolean(l));
    return canMergeShapeLayersSafely(selectedLayers, lottieData.layers);
  }, [lottieData, selectedInds]);

  // Pack mode: default to 'merge-shapes' when all selected layers are mergeable shapes for smallest output size
  const [packMode, setPackMode] = useState<'precomp' | 'merge-shapes'>(() =>
    allSelectedAreShapes ? 'merge-shapes' : 'precomp'
  );

  useEffect(() => {
    if (!isOpen) return;
    setPackMode(allSelectedAreShapes ? 'merge-shapes' : 'precomp');
  }, [isOpen, allSelectedAreShapes]);

  // Custom name
  const [customName, setCustomName] = useState<string>(() => {
    if (defaultPrecompName.trim()) return defaultPrecompName;
    return isFa ? 'لایه جمع‌آوری‌شده استیکر' : 'Packed Sticker Layer';
  });

  if (!isOpen) return null;

  const toggleLayerSelection = (ind: number) => {
    setSelectedInds((prev) =>
      prev.includes(ind) ? prev.filter((i) => i !== ind) : [...prev, ind]
    );
  };

  const handleSelectAll = () => {
    setSelectedInds(lottieData.layers.map((l) => l.ind));
  };

  const handleSelectExtractedOnly = () => {
    const list: number[] = [];
    if (extractedIndices && extractedIndices.length > 0) {
      list.push(...extractedIndices.filter((ind) => lottieData.layers.some((l) => l.ind === ind)));
    }
    if (activeReplacedLayerInd != null && !list.includes(activeReplacedLayerInd)) {
      if (lottieData.layers.some((l) => l.ind === activeReplacedLayerInd)) {
        list.push(activeReplacedLayerInd);
      }
    }
    setSelectedInds(list);
  };

  const handleDeselectAll = () => {
    setSelectedInds([]);
  };

  const handleExecuteRepack = () => {
    if (selectedInds.length === 0) return;

    try {
      if (packMode === 'merge-shapes' && allSelectedAreShapes) {
        const result = mergeShapeLayersIntoSingle(
          lottieData,
          selectedInds,
          customName.trim() || undefined
        );
        onApplyRepack(
          result.animation,
          isFa
            ? `لایه‌ها با موفقیت درون لایه وکتور «${result.newMergedLayer.nm}» ادغام شدند!`
            : `Layers successfully merged into "${result.newMergedLayer.nm}"!`
        );
      } else {
        const result = packLayersIntoPrecomposition(
          lottieData,
          selectedInds,
          {
            precompName: customName.trim() || undefined,
            absorbController: true,
          }
        );
        onApplyRepack(
          result.animation,
          isFa
            ? `تعداد ${result.packedCount} لایه با موفقیت درون پری‌کامپوزیت «${result.newPrecompLayer.nm}» جمع‌آوری و بسته‌بندی شدند!`
            : `Packed ${result.packedCount} layers into precomposition "${result.newPrecompLayer.nm}"!`
        );
      }
      onClose();
    } catch (err: any) {
      alert(err?.message || 'Error repacking layers');
    }
  };

  return (
    <div
      id="layer-repack-modal-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/80 backdrop-blur-md animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        id="layer-repack-modal-card"
        className="bg-slate-900 border border-emerald-500/40 rounded-2xl w-full max-w-3xl max-h-[92vh] flex flex-col shadow-2xl shadow-emerald-950/60 overflow-hidden text-slate-100"
        dir={isFa ? 'rtl' : 'ltr'}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-slate-800 bg-slate-950/80">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 shadow-inner">
              <PackagePlus className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
                <span>{isFa ? 'جمع‌آوری و بسته‌بندی مجدد لایه‌ها' : 'Re-Pack & Bundle Layers'}</span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-900/60 text-emerald-300 border border-emerald-600/40">
                  {selectedInds.length} {isFa ? 'لایه جهت بسته‌بندی' : 'layers to bundle'}
                </span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                {isFa
                  ? 'جمع کردن لایه‌های تفکیک‌شده به همراه لایه جایگزین در یک پری‌کامپوزیت واحد و مرتب'
                  : 'Bundle extracted layers together with your replacement layer into a clean precomp'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-slate-800 transition cursor-pointer"
            title={isFa ? 'بستن' : 'Close'}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* Method Selection */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Mode 1: Precomposition (Recommended) */}
            <label
              className={`flex flex-col p-3.5 rounded-2xl border transition cursor-pointer ${
                packMode === 'precomp'
                  ? 'bg-emerald-950/40 border-emerald-500/60 text-emerald-100 shadow-md ring-1 ring-emerald-500/30'
                  : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-xs font-bold flex items-center gap-2">
                  <FolderArchive className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>{isFa ? 'بسته‌بندی در پری‌کامپوزیت (پیشنهادی)' : 'Pack into Precomposition (Recommended)'}</span>
                </span>
                <input
                  type="radio"
                  name="packMode"
                  value="precomp"
                  checked={packMode === 'precomp'}
                  onChange={() => setPackMode('precomp')}
                  className="accent-emerald-500 w-4 h-4 cursor-pointer"
                />
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                {isFa
                  ? 'تمام لایه‌ها با حرکات، ماسک‌ها و زمان‌بندی کامل به درون یک پری‌کامپوزیت منتقل شده و تایم‌لاین اصلی مانند روز اول تمیز و مرتب می‌شود.'
                  : 'Encapsulates all layers with motion and timing into a nested precomposition.'}
              </p>
            </label>

            {/* Mode 2: Merge Vector Shapes */}
            <label
              className={`flex flex-col p-3.5 rounded-2xl border transition cursor-pointer ${
                packMode === 'merge-shapes'
                  ? 'bg-purple-950/40 border-purple-500/60 text-purple-100 shadow-md ring-1 ring-purple-500/30'
                  : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:border-slate-700'
              } ${!allSelectedAreShapes ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-xs font-bold flex items-center gap-2">
                  <Split className="w-4 h-4 text-purple-400 shrink-0" />
                  <span>{isFa ? 'ادغام اشکال در یک لایه وکتور' : 'Merge into Single Vector Shape'}</span>
                </span>
                <input
                  type="radio"
                  name="packMode"
                  value="merge-shapes"
                  disabled={!allSelectedAreShapes}
                  checked={packMode === 'merge-shapes'}
                  onChange={() => setPackMode('merge-shapes')}
                  className="accent-purple-500 w-4 h-4 cursor-pointer"
                />
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                {isFa
                  ? 'اگر لایه‌ها تماماً شکل وکتوری باشند، مسیرهای وکتوری آن‌ها درون یک لایه واحد ادغام می‌شوند.'
                  : 'Merges vector paths into a single shape layer (requires all selected to be shapes).'}
              </p>
            </label>
          </div>

          {/* Name Input */}
          <div className="p-3 bg-slate-950/70 rounded-xl border border-slate-800 space-y-1.5">
            <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
              <Tag className="w-3.5 h-3.5 text-emerald-400" />
              <span>{isFa ? 'نام لایه جمع‌آوری‌شده:' : 'Packed Layer Name:'}</span>
            </label>
            <input
              type="text"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              placeholder={isFa ? 'نام پری‌کامپوزیت...' : 'Precomp name...'}
              className="w-full py-2 px-3 bg-slate-900 border border-slate-700/80 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-400"
            />
          </div>

          {/* Layers List Selection */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-slate-400" />
                <span>{isFa ? 'لایه‌هایی که درون این بسته قرار می‌گیرند:' : 'Layers included in this bundle:'}</span>
              </span>

              <div className="flex items-center gap-1.5 text-xs flex-wrap">
                {extractedIndices && extractedIndices.length > 0 && (
                  <button
                    type="button"
                    onClick={handleSelectExtractedOnly}
                    className="px-2 py-1 bg-emerald-900/60 hover:bg-emerald-800/80 text-emerald-300 border border-emerald-500/40 rounded-lg transition"
                    title={isFa ? 'فقط لایه‌هایی که اخیراً استخراج شده‌اند را انتخاب کن' : 'Select only recently extracted layers'}
                  >
                    {isFa ? 'فقط استخراج‌شده‌ها' : 'Extracted Only'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleSelectAll}
                  className="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg transition"
                >
                  {isFa ? 'انتخاب همه' : 'Select All'}
                </button>
                <button
                  type="button"
                  onClick={handleDeselectAll}
                  className="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-slate-400 rounded-lg transition"
                >
                  {isFa ? 'لغو همه' : 'Deselect'}
                </button>
              </div>
            </div>

            <div className="bg-slate-950/90 rounded-2xl border border-slate-800 p-2.5 max-h-[38vh] overflow-y-auto space-y-1.5">
              {lottieData.layers.map((layer) => {
                const isSelected = selectedInds.includes(layer.ind);
                const isReplaced = activeReplacedLayerInd === layer.ind;

                return (
                  <div
                    key={`repack-layer-row-${layer.ind}`}
                    onClick={() => toggleLayerSelection(layer.ind)}
                    className={`flex items-center justify-between p-2.5 rounded-xl border transition cursor-pointer gap-2.5 ${
                      isReplaced
                        ? 'bg-amber-950/40 border-amber-500/60 ring-1 ring-amber-500/40 shadow-sm'
                        : isSelected
                        ? 'bg-emerald-950/40 border-emerald-500/50 text-white ring-1 ring-emerald-500/30'
                        : 'bg-slate-900/60 hover:bg-slate-800/60 border-slate-800 text-slate-300'
                    }`}
                  >
                    {/* Left details */}
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleLayerSelection(layer.ind)}
                        onClick={(e) => e.stopPropagation()}
                        className="accent-emerald-500 w-4 h-4 rounded cursor-pointer shrink-0"
                      />

                      <div className="shrink-0">
                        <LayerThumbnail
                          layer={layer}
                          animation={lottieData}
                          size={38}
                          showBadge={false}
                        />
                      </div>

                      <div className="flex flex-col min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 truncate">
                          <span className="text-xs font-bold text-slate-100 truncate">
                            {layer.nm || `لایه #${layer.ind}`}
                          </span>
                          <span className="text-[10px] text-slate-500 font-mono">
                            #{layer.ind}
                          </span>
                        </div>
                        <span className="text-[10px] text-slate-400 mt-0.5 truncate">
                          {layer.ty === 4
                            ? (isFa ? 'شکل وکتور' : 'Vector Shape')
                            : layer.ty === 0
                            ? (isFa ? 'پری‌کامپوزیت' : 'Precomp')
                            : layer.ty === 5
                            ? (isFa ? 'متن' : 'Text')
                            : layer.ty === 3
                            ? (isFa ? 'کنترلر' : 'Controller')
                            : 'Layer'}
                        </span>
                      </div>
                    </div>

                    {/* Right: Replaced Layer Badge */}
                    <div className="flex items-center gap-1.5 shrink-0">
                      {isReplaced && (
                        <span className="px-2.5 py-1 rounded-lg text-[10px] font-black bg-gradient-to-r from-amber-500/30 to-yellow-500/30 text-amber-300 border border-amber-500/50 flex items-center gap-1 shadow-sm">
                          <Sparkles className="w-3 h-3 text-amber-300" />
                          <span>{isFa ? 'لایه جایگزین‌شده شما' : 'Your Replaced Layer'}</span>
                        </span>
                      )}

                      {isSelected && !isReplaced && (
                        <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-emerald-950/80 text-emerald-300 border border-emerald-600/40">
                          {isFa ? 'در بسته' : 'Included'}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-4 sm:p-5 border-t border-slate-800 bg-slate-950/90 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="text-xs text-slate-400 flex items-center gap-2">
            <Info className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>
              {isFa
                ? `${selectedInds.length} لایه پس از بسته‌بندی به یک تک‌لایه مرتب در تایم‌لاین تبدیل خواهند شد.`
                : `${selectedInds.length} layers will be unified into a single clean layer.`}
            </span>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 sm:flex-none px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold transition cursor-pointer"
            >
              {isFa ? 'انصراف' : 'Cancel'}
            </button>

            <button
              type="button"
              onClick={handleExecuteRepack}
              disabled={selectedInds.length === 0}
              className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-6 py-2 rounded-xl text-xs font-black transition cursor-pointer shadow-lg active:scale-95 ${
                selectedInds.length > 0
                  ? 'bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 hover:from-emerald-500 hover:to-teal-500 text-white shadow-emerald-950/60'
                  : 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700'
              }`}
            >
              <PackagePlus className="w-4 h-4" />
              <span>
                {isFa
                  ? `بسته‌بندی مجدد (${selectedInds.length} لایه)`
                  : `Re-Pack (${selectedInds.length} Layers)`}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
