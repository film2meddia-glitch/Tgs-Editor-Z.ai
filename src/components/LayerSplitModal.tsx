import React, { useState, useMemo } from 'react';
import {
  Scissors,
  X,
  Layers,
  PackageOpen,
  Link2Off,
  Split,
  CheckCircle2,
  Filter,
  Check,
  Search,
  Sparkles,
  Info
} from 'lucide-react';
import { LottieAnimation } from '../types/tgs';
import { LayerThumbnail } from './LayerThumbnail';
import {
  getLayerSplittableInfo,
  splitMultipleLayers,
  LayerSplittableInfo
} from '../utils/tgsConverter';

interface LayerSplitModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: 'fa' | 'en';
  lottieData: LottieAnimation;
  initialSelectedIndices?: number[];
  onApplySeparation: (updatedLottie: LottieAnimation, reportMessage: string, extractedIndices?: number[]) => void;
}

export const LayerSplitModal: React.FC<LayerSplitModalProps> = ({
  isOpen,
  onClose,
  lang,
  lottieData,
  initialSelectedIndices = [],
  onApplySeparation,
}) => {
  const isFa = lang === 'fa';

  // Diagnostic analysis of all layers
  const layersInfo = useMemo<LayerSplittableInfo[]>(() => {
    if (!Array.isArray(lottieData.layers)) return [];
    return lottieData.layers.map((l) => getLayerSplittableInfo(l, lottieData));
  }, [lottieData]);

  // Smart initial selection: if a single non-splittable layer was preselected while splittable layers exist, pick splittable layers automatically
  const [selectedInds, setSelectedInds] = useState<number[]>(() => {
    const splittable = layersInfo.filter((info) => info.isSplittable).map((i) => i.ind);
    if (initialSelectedIndices && initialSelectedIndices.length > 0) {
      const anyInitialSplittable = initialSelectedIndices.some((ind) =>
        layersInfo.some((info) => info.ind === ind && info.isSplittable)
      );
      if (anyInitialSplittable || splittable.length === 0) {
        return initialSelectedIndices;
      }
    }
    return splittable.length > 0 ? splittable.slice(0, 5) : (lottieData.layers[0] ? [lottieData.layers[0].ind] : []);
  });

  // Separation options: auto-enable unlinkParents if selected layer(s) are only splittable via parent detachment
  const [splitShapes, setSplitShapes] = useState<boolean>(true);
  const [unpackPrecomps, setUnpackPrecomps] = useState<boolean>(true);
  const [unlinkParents, setUnlinkParents] = useState<boolean>(() => {
    if (!initialSelectedIndices || initialSelectedIndices.length === 0) return false;
    const selectedInfos = layersInfo.filter((info) => initialSelectedIndices.includes(info.ind));
    return (
      selectedInfos.length > 0 &&
      selectedInfos.every((info) => info.hasParent && !info.isCompoundShape && !(info.isPrecomp && info.isSplittable))
    );
  });

  // Search/filter query
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [filterType, setFilterType] = useState<'all' | 'splittable' | 'precomp' | 'parented'>('all');

  // Stats calculation
  const totalLayers = lottieData.layers.length;
  const compoundCount = layersInfo.filter((i) => i.isCompoundShape).length;
  const precompCount = layersInfo.filter((i) => i.isPrecomp && i.sublayerCount > 0).length;
  const parentedCount = layersInfo.filter((i) => i.hasParent).length;
  const splittableCount = layersInfo.filter((i) => i.isSplittable).length;
  const actionableSelectedCount = useMemo(() => {
    return layersInfo.filter((info) => {
      if (!selectedInds.includes(info.ind)) return false;
      return (
        (splitShapes && info.isCompoundShape) ||
        (unpackPrecomps && info.isPrecomp && info.isSplittable && info.sublayerCount > 0) ||
        (unlinkParents && info.hasParent)
      );
    }).length;
  }, [layersInfo, selectedInds, splitShapes, unpackPrecomps, unlinkParents]);

  // Filtered layers for display
  const filteredLayers = useMemo(() => {
    return layersInfo.filter((info) => {
      const matchSearch =
        !searchQuery.trim() ||
        info.nm.toLowerCase().includes(searchQuery.toLowerCase()) ||
        String(info.ind).includes(searchQuery);

      if (!matchSearch) return false;

      if (filterType === 'splittable') return info.isSplittable;
      if (filterType === 'precomp') return info.isPrecomp;
      if (filterType === 'parented') return info.hasParent;
      return true;
    });
  }, [layersInfo, searchQuery, filterType]);

  if (!isOpen) return null;

  const toggleSelectLayer = (ind: number) => {
    setSelectedInds((prev) =>
      prev.includes(ind) ? prev.filter((i) => i !== ind) : [...prev, ind]
    );
  };

  const handleSelectAll = () => {
    setSelectedInds(lottieData.layers.map((l) => l.ind));
  };

  const handleSelectSplittableOnly = () => {
    const splittable = layersInfo.filter((i) => i.isSplittable).map((i) => i.ind);
    setSelectedInds(splittable);
  };

  const handleDeselectAll = () => {
    setSelectedInds([]);
  };

  const handleExecuteSplit = () => {
    if (selectedInds.length === 0) return;

    const result = splitMultipleLayers(lottieData, selectedInds, {
      splitShapes,
      unpackPrecomps,
      unlinkParents,
    });

    onApplySeparation(result.animation, isFa ? result.reportFa : result.reportEn, result.extractedLayerIndices);
    onClose();
  };

  return (
    <div
      id="layer-split-modal-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/80 backdrop-blur-md animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        id="layer-split-modal-card"
        className="bg-slate-900 border border-purple-500/40 rounded-2xl w-full max-w-4xl max-h-[92vh] flex flex-col shadow-2xl shadow-purple-950/60 overflow-hidden text-slate-100"
        dir={isFa ? 'rtl' : 'ltr'}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-slate-800 bg-slate-950/70">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-purple-500/20 text-purple-400 border border-purple-500/40 shadow-inner">
              <Scissors className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
                <span>{isFa ? 'تفکیک چند لایه و المان‌ها' : 'Split & Separate Multiple Layers'}</span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-purple-900/60 text-purple-300 border border-purple-600/40">
                  {selectedInds.length} {isFa ? 'لایه انتخابی' : 'Selected'}
                </span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                {isFa
                  ? 'تفکیک وکتورهای چندشکلی، باز کردن پری‌کامپوزیت‌ها و جدا کردن اتصالات لایه‌ها از یکدیگر'
                  : 'Decompose compound shapes, unpack precomps, and decouple linked layers safely'}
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
          {/* Quick Metrics Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800 flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-slate-900 text-cyan-400 border border-slate-800">
                <Layers className="w-4 h-4" />
              </div>
              <div className="text-xs min-w-0">
                <span className="text-slate-400 block text-[11px] truncate">{isFa ? 'کل لایه‌ها' : 'Total Layers'}</span>
                <span className="font-bold text-slate-100 font-mono text-sm">{totalLayers}</span>
              </div>
            </div>

            <div className="p-2.5 rounded-xl bg-slate-950/60 border border-purple-500/30 flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-purple-950/80 text-purple-400 border border-purple-500/40">
                <Split className="w-4 h-4" />
              </div>
              <div className="text-xs min-w-0">
                <span className="text-purple-300 block text-[11px] truncate">{isFa ? 'چندشکلی‌ها' : 'Compound Shapes'}</span>
                <span className="font-bold text-purple-200 font-mono text-sm">{compoundCount} {isFa ? 'لایه' : ''}</span>
              </div>
            </div>

            <div className="p-2.5 rounded-xl bg-slate-950/60 border border-amber-500/30 flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-amber-950/80 text-amber-400 border border-amber-500/40">
                <PackageOpen className="w-4 h-4" />
              </div>
              <div className="text-xs min-w-0">
                <span className="text-amber-300 block text-[11px] truncate">{isFa ? 'پری‌کامپوزیت‌ها' : 'Precomps'}</span>
                <span className="font-bold text-amber-200 font-mono text-sm">{precompCount} {isFa ? 'مورد' : ''}</span>
              </div>
            </div>

            <div className="p-2.5 rounded-xl bg-slate-950/60 border border-blue-500/30 flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-blue-950/80 text-blue-400 border border-blue-500/40">
                <Link2Off className="w-4 h-4" />
              </div>
              <div className="text-xs min-w-0">
                <span className="text-blue-300 block text-[11px] truncate">{isFa ? 'متصل به والد' : 'Parent Linked'}</span>
                <span className="font-bold text-blue-200 font-mono text-sm">{parentedCount} {isFa ? 'لایه' : ''}</span>
              </div>
            </div>
          </div>

          {/* Mode Selection Options */}
          <div className="p-3.5 bg-slate-950/70 rounded-2xl border border-slate-800 space-y-3">
            <h4 className="text-xs font-bold text-slate-200 flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5 text-purple-400" />
              <span>{isFa ? 'تنظیمات روش تفکیک لایه‌ها:' : 'Separation Settings & Methods:'}</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {/* Option 1: Split Shapes */}
              <label
                className={`flex flex-col p-3 rounded-xl border transition cursor-pointer ${
                  splitShapes
                    ? 'bg-purple-950/40 border-purple-500/50 text-purple-100 shadow-sm'
                    : 'bg-slate-900/60 border-slate-800 text-slate-400 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="text-xs font-bold flex items-center gap-1.5">
                    <Scissors className="w-4 h-4 text-purple-400 shrink-0" />
                    <span>{isFa ? 'تفکیک اشکال وکتور' : 'Split Vector Shapes'}</span>
                  </span>
                  <input
                    type="checkbox"
                    checked={splitShapes}
                    onChange={(e) => setSplitShapes(e.target.checked)}
                    className="accent-purple-500 w-4 h-4 rounded cursor-pointer"
                  />
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  {isFa
                    ? 'هر گروه یا مسیر وکتور درون لایه‌ها به یک لایه اختصاصی و مستقل تبدیل می‌شود.'
                    : 'Decomposes each compound shape group into an individual layer.'}
                </p>
              </label>

              {/* Option 2: Unpack Precompositions */}
              <label
                className={`flex flex-col p-3 rounded-xl border transition cursor-pointer ${
                  unpackPrecomps
                    ? 'bg-amber-950/40 border-amber-500/50 text-amber-100 shadow-sm'
                    : 'bg-slate-900/60 border-slate-800 text-slate-400 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="text-xs font-bold flex items-center gap-1.5">
                    <PackageOpen className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>{isFa ? 'تفکیک پری‌کامپوزیت‌ها' : 'Unpack Precomps'}</span>
                  </span>
                  <input
                    type="checkbox"
                    checked={unpackPrecomps}
                    onChange={(e) => setUnpackPrecomps(e.target.checked)}
                    className="accent-amber-500 w-4 h-4 rounded cursor-pointer"
                  />
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  {isFa
                    ? 'لایه‌های پنهان داخل پری‌کامپوزیت بدون پراکندگی به لایه‌های اصلی انیمیشن منتقل می‌شوند.'
                    : 'Safely extracts internal layers of precomps to the root timeline.'}
                </p>
              </label>

              {/* Option 3: Unlink Parents */}
              <label
                className={`flex flex-col p-3 rounded-xl border transition cursor-pointer ${
                  unlinkParents
                    ? 'bg-blue-950/40 border-blue-500/50 text-blue-100 shadow-sm'
                    : 'bg-slate-900/60 border-slate-800 text-slate-400 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="text-xs font-bold flex items-center gap-1.5">
                    <Link2Off className="w-4 h-4 text-blue-400 shrink-0" />
                    <span>{isFa ? 'قطع اتصالات به هم (Unlink)' : 'Unlink Parent Connections'}</span>
                  </span>
                  <input
                    type="checkbox"
                    checked={unlinkParents}
                    onChange={(e) => setUnlinkParents(e.target.checked)}
                    className="accent-blue-500 w-4 h-4 rounded cursor-pointer"
                  />
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  {isFa
                    ? 'لایه‌ها از والد خود جدا می‌شوند تا حرکت یکی روی دیگری اثر نگذارد (موقعیت بصری حفظ می‌شود).'
                    : 'Decouples layers from parents while baking absolute world coordinates.'}
                </p>
              </label>
            </div>
          </div>

          {/* Layer Selection & Filter Bar */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 pt-1">
            {/* Search Input & Filter Pills */}
            <div className="flex items-center gap-2 flex-1">
              <div className="relative flex-1 max-w-xs">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-2.5 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={isFa ? 'جستجوی نام یا شناسه لایه...' : 'Search layer name or index...'}
                  className="w-full py-1.5 pr-8 pl-3 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-purple-400"
                />
              </div>

              <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800 text-xs">
                <button
                  type="button"
                  onClick={() => setFilterType('all')}
                  className={`px-2 py-1 rounded-lg transition ${
                    filterType === 'all'
                      ? 'bg-slate-800 text-white font-bold'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {isFa ? 'همه' : 'All'}
                </button>
                <button
                  type="button"
                  onClick={() => setFilterType('splittable')}
                  className={`px-2 py-1 rounded-lg transition ${
                    filterType === 'splittable'
                      ? 'bg-purple-900/70 text-purple-200 font-bold'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {isFa ? `قابل تفکیک (${splittableCount})` : `Splittable (${splittableCount})`}
                </button>
                <button
                  type="button"
                  onClick={() => setFilterType('precomp')}
                  className={`px-2 py-1 rounded-lg transition ${
                    filterType === 'precomp'
                      ? 'bg-amber-900/70 text-amber-200 font-bold'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {isFa ? 'پری‌کامپوزیت' : 'Precomp'}
                </button>
              </div>
            </div>

            {/* Bulk Selection Actions */}
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleSelectSplittableOnly}
                className="py-1 px-2.5 bg-purple-950/80 hover:bg-purple-900 text-purple-300 border border-purple-500/40 rounded-lg text-xs font-bold transition active:scale-95"
              >
                {isFa ? 'انتخاب قابل تفکیک‌ها' : 'Select Splittable'}
              </button>
              <button
                type="button"
                onClick={handleSelectAll}
                className="py-1 px-2.5 bg-slate-950 hover:bg-slate-800 text-slate-300 border border-slate-800 rounded-lg text-xs transition active:scale-95"
              >
                {isFa ? 'انتخاب همه' : 'Select All'}
              </button>
              <button
                type="button"
                onClick={handleDeselectAll}
                className="py-1 px-2 bg-slate-950 hover:bg-slate-800 text-slate-400 hover:text-slate-200 border border-slate-800 rounded-lg text-xs transition active:scale-95"
              >
                {isFa ? 'لغو همه' : 'Clear'}
              </button>
            </div>
          </div>

          {/* Layer List */}
          <div className="bg-slate-950/90 rounded-2xl border border-slate-800/80 p-2 sm:p-3 max-h-[42vh] overflow-y-auto space-y-1.5">
            {filteredLayers.length === 0 ? (
              <div className="text-center py-8 text-slate-500 text-xs">
                {isFa ? 'هیچ لایه‌ای با این فیلتر یافت نشد.' : 'No layers match current filter.'}
              </div>
            ) : (
              filteredLayers.map((info) => {
                const layer = lottieData.layers.find((l) => l.ind === info.ind);
                const isSelected = selectedInds.includes(info.ind);

                return (
                  <div
                    key={`split-layer-row-${info.ind}`}
                    onClick={() => toggleSelectLayer(info.ind)}
                    className={`flex items-center justify-between p-2.5 rounded-xl border transition cursor-pointer gap-2.5 ${
                      isSelected
                        ? 'bg-purple-950/50 border-purple-500/60 shadow-sm text-white ring-1 ring-purple-500/30'
                        : 'bg-slate-900/60 hover:bg-slate-800/60 border-slate-800/80 text-slate-300'
                    }`}
                  >
                    {/* Left: Checkbox & Thumbnail & Details */}
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleSelectLayer(info.ind)}
                        onClick={(e) => e.stopPropagation()}
                        className="accent-purple-500 w-4 h-4 rounded cursor-pointer shrink-0"
                      />

                      {layer && (
                        <div className="shrink-0">
                          <LayerThumbnail
                            layer={layer}
                            animation={lottieData}
                            size={40}
                            showBadge={false}
                          />
                        </div>
                      )}

                      <div className="flex flex-col min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 truncate">
                          <span className="text-xs font-bold text-slate-100 truncate">
                            {info.nm}
                          </span>
                          <span className="text-[10px] text-slate-500 font-mono">
                            #{info.ind}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 text-[10px] text-slate-400 mt-0.5 truncate">
                          <span>
                            {info.ty === 4
                              ? (isFa ? 'وکتور' : 'Vector')
                              : info.ty === 0
                              ? (isFa ? 'پری‌کامپوزیت' : 'Precomp')
                              : info.ty === 5
                              ? (isFa ? 'متن' : 'Text')
                              : info.ty === 2
                              ? (isFa ? 'تصویر' : 'Image')
                              : 'Layer'}
                          </span>
                          <span>•</span>
                          <span className={info.isSplittable ? 'text-purple-300 font-medium' : 'text-slate-400'}>
                            {isFa ? info.summaryFa : info.summaryEn}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Right: Splittable Badges */}
                    <div className="flex items-center gap-1.5 shrink-0">
                      {info.isCompoundShape && (
                        <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-purple-950/80 text-purple-300 border border-purple-600/40">
                          {isFa ? `✂️ ${info.shapeCount} شکل` : `✂️ ${info.shapeCount} shapes`}
                        </span>
                      )}

                      {info.isPrecomp && (
                        <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-amber-950/80 text-amber-300 border border-amber-600/40">
                          {isFa ? `📦 ${info.sublayerCount} لایه` : `📦 ${info.sublayerCount} layers`}
                        </span>
                      )}

                      {info.hasParent && (
                        <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-blue-950/80 text-blue-300 border border-blue-600/40">
                          {isFa ? `🔗 والد #${info.parentId}` : `🔗 Parent #${info.parentId}`}
                        </span>
                      )}

                      {!info.isSplittable && (
                        <span className="px-2 py-0.5 rounded-lg text-[10px] text-slate-400 bg-slate-900 border border-slate-800">
                          {isFa ? 'تک‌شکل' : 'Single'}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-4 sm:p-5 border-t border-slate-800 bg-slate-950/90 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="text-xs text-slate-400 flex items-center gap-2">
            <Info className={`w-4 h-4 shrink-0 ${selectedInds.length > 0 && actionableSelectedCount === 0 ? 'text-amber-400' : 'text-purple-400'}`} />
            <span className={selectedInds.length > 0 && actionableSelectedCount === 0 ? 'text-amber-300 font-medium' : ''}>
              {selectedInds.length > 0 && actionableSelectedCount === 0
                ? (isFa
                    ? 'لایه‌های تیک‌خورده با تنظیمات فعلی قابل تفکیک نیستند — «انتخاب قابل تفکیک‌ها» را بزنید یا «قطع اتصالات به هم» را فعال کنید.'
                    : 'Selected layers have no splittable items for active options — click Select Splittable or enable Unlink Parents.')
                : (isFa
                    ? `${selectedInds.length} لایه انتخاب شده (${actionableSelectedCount} مورد قابل تفکیک با تنظیمات فعلی).`
                    : `${selectedInds.length} layers selected (${actionableSelectedCount} separable with current options).`)}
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
              onClick={handleExecuteSplit}
              disabled={selectedInds.length === 0}
              className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-6 py-2 rounded-xl text-xs font-black transition cursor-pointer shadow-lg active:scale-95 ${
                selectedInds.length > 0
                  ? 'bg-gradient-to-r from-purple-600 via-indigo-600 to-violet-600 hover:from-purple-500 hover:to-violet-500 text-white shadow-purple-950/60'
                  : 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700'
              }`}
            >
              <Scissors className="w-4 h-4" />
              <span>
                {isFa
                  ? `تفکیک ${selectedInds.length} لایه انتخاب‌شده`
                  : `Separate ${selectedInds.length} Selected Layers`}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
