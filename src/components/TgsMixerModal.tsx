import React, { useState, useEffect, useRef, useMemo } from 'react';
import lottie, { AnimationItem } from 'lottie-web';
import {
  Layers,
  Plus,
  Trash2,
  Play,
  Pause,
  RotateCw,
  Sliders,
  Download,
  Check,
  X,
  ChevronUp,
  ChevronDown,
  Upload,
  Eye,
  EyeOff,
  Sparkles,
  Move,
  Film,
  Zap,
  CheckCircle2,
  FileCheck,
} from 'lucide-react';
import { LottieAnimation } from '../types/tgs';
import { unpackTGS, packTGS, downloadFile, validateTelegramSticker } from '../utils/tgsConverter';
import { STICKER_TEMPLATES } from '../data/templates';
import {
  TgsMixItem,
  TgsMixPresetLayout,
  createTgsMixItem,
  applyPresetLayoutToMixItems,
  mergeTgsAnimations,
} from '../utils/tgsMixer';

interface TgsMixerModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentSticker: LottieAnimation;
  currentFileName?: string;
  lang: 'fa' | 'en';
  onApplyMergedAnimation: (merged: LottieAnimation, fileName: string) => void;
  showToast: (msg: string) => void;
}

export const TgsMixerModal: React.FC<TgsMixerModalProps> = ({
  isOpen,
  onClose,
  currentSticker,
  currentFileName = 'sticker.tgs',
  lang,
  onApplyMergedAnimation,
  showToast,
}) => {
  const isFa = lang === 'fa';

  // Master Items list
  const [items, setItems] = useState<TgsMixItem[]>(() => {
    // Initial Item 1: Current sticker
    const item1 = createTgsMixItem(
      currentFileName.replace(/\.(tgs|json)$/i, ''),
      currentSticker,
      {
        sourceType: 'current',
        posX: 160,
        posY: 256,
        scale: 68,
      }
    );

    // Initial Item 2: Popular default template (Verified Badge or Flame)
    const defaultTemplate = STICKER_TEMPLATES[0] || STICKER_TEMPLATES[1];
    const item2 = createTgsMixItem(
      defaultTemplate.titleFa || 'نشان تیک آبی',
      defaultTemplate.data,
      {
        sourceType: 'template',
        posX: 352,
        posY: 256,
        scale: 68,
      }
    );

    return [item1, item2];
  });

  const [activePresetLayout, setActivePresetLayout] = useState<TgsMixPresetLayout>('side-by-side');
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);

  // Playback state for preview
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [currentFrame, setCurrentFrame] = useState<number>(0);
  const [masterFps, setMasterFps] = useState<30 | 60>(60);
  const [isExporting, setIsExporting] = useState<boolean>(false);

  // Preview container & Lottie instance ref
  const previewContainerRef = useRef<HTMLDivElement>(null);
  const animInstanceRef = useRef<AnimationItem | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const targetUploadSlotIndex = useRef<number | null>(null);

  // Reset/sync item1 if modal opens fresh
  useEffect(() => {
    if (isOpen) {
      setItems((prev) => {
        if (prev.length === 0) {
          const item1 = createTgsMixItem(
            currentFileName.replace(/\.(tgs|json)$/i, ''),
            currentSticker,
            { sourceType: 'current', posX: 160, posY: 256, scale: 68 }
          );
          const defaultTemplate = STICKER_TEMPLATES[0];
          const item2 = createTgsMixItem(
            defaultTemplate.titleFa || 'تیک آبی رسمی',
            defaultTemplate.data,
            { sourceType: 'template', posX: 352, posY: 256, scale: 68 }
          );
          return [item1, item2];
        }
        return prev;
      });
    }
  }, [isOpen, currentFileName, currentSticker]);

  // Set default selected item
  useEffect(() => {
    if (!selectedItemId && items.length > 0) {
      setSelectedItemId(items[0].id);
    }
  }, [items, selectedItemId]);

  // Compute merged animation using memoization
  const mergedResult = useMemo(() => {
    try {
      return mergeTgsAnimations(items, {
        targetFps: masterFps,
        masterName: 'Merged_Telegram_Sticker',
      });
    } catch (e) {
      console.warn('Error merging animations:', e);
      return null;
    }
  }, [items, masterFps]);

  // Validation results of the merged animation
  const validation = useMemo(() => {
    if (!mergedResult?.animation) return null;
    try {
      return validateTelegramSticker(mergedResult.animation);
    } catch {
      return null;
    }
  }, [mergedResult]);

  // Initialize and update Lottie Live Player
  useEffect(() => {
    if (!isOpen || !previewContainerRef.current || !mergedResult?.animation) return;

    if (animInstanceRef.current) {
      try {
        animInstanceRef.current.destroy();
      } catch {}
      animInstanceRef.current = null;
    }

    try {
      const anim = lottie.loadAnimation({
        container: previewContainerRef.current,
        renderer: 'svg',
        loop: true,
        autoplay: isPlaying,
        animationData: JSON.parse(JSON.stringify(mergedResult.animation)),
      });

      anim.addEventListener('enterFrame', (e: any) => {
        if (typeof e.currentTime === 'number') {
          setCurrentFrame(Math.round(e.currentTime));
        }
      });

      animInstanceRef.current = anim;
    } catch (e) {
      console.warn('Failed to load merged Lottie preview:', e);
    }

    return () => {
      if (animInstanceRef.current) {
        try {
          animInstanceRef.current.destroy();
        } catch {}
        animInstanceRef.current = null;
      }
    };
  }, [isOpen, mergedResult?.animation]);

  // Handle Play/Pause
  const togglePlayPause = () => {
    if (!animInstanceRef.current) return;
    if (isPlaying) {
      animInstanceRef.current.pause();
      setIsPlaying(false);
    } else {
      animInstanceRef.current.play();
      setIsPlaying(true);
    }
  };

  // Handle frame scrub
  const handleScrubFrame = (frame: number) => {
    if (!animInstanceRef.current || !mergedResult) return;
    animInstanceRef.current.goToAndStop(frame, true);
    setCurrentFrame(frame);
    setIsPlaying(false);
  };

  // Apply layout preset
  const handleSelectPreset = (preset: TgsMixPresetLayout) => {
    setActivePresetLayout(preset);
    setItems((prev) => applyPresetLayoutToMixItems(prev, preset));
  };

  // Add new empty slot
  const handleAddSlot = () => {
    if (items.length >= 5) {
      showToast(isFa ? 'حداکثر ۵ استیکر قابل ترکیب همزمان است' : 'Maximum 5 stickers can be mixed');
      return;
    }

    // Pick next available template
    const templateIdx = items.length % STICKER_TEMPLATES.length;
    const template = STICKER_TEMPLATES[templateIdx];
    const newSlot = createTgsMixItem(
      template.titleFa || `استیکر ${items.length + 1}`,
      template.data,
      {
        sourceType: 'template',
      }
    );

    const updated = [...items, newSlot];
    // Re-apply preset layout so all are nicely arranged
    const rearranged = applyPresetLayoutToMixItems(updated, activePresetLayout);
    setItems(rearranged);
    setSelectedItemId(newSlot.id);
  };

  // Remove slot
  const handleRemoveSlot = (id: string) => {
    if (items.length <= 1) {
      showToast(isFa ? 'حداقل یک استیکر باید باقی بماند' : 'At least one sticker is required');
      return;
    }
    const updated = items.filter((it) => it.id !== id);
    const rearranged = applyPresetLayoutToMixItems(updated, activePresetLayout);
    setItems(rearranged);
    if (selectedItemId === id) {
      setSelectedItemId(rearranged[0]?.id || null);
    }
  };

  // Toggle visibility
  const handleToggleEnable = (id: string) => {
    setItems((prev) =>
      prev.map((it) => (it.id === id ? { ...it, enabled: !it.enabled } : it))
    );
  };

  // Move slot up in render hierarchy (top layer)
  const handleMoveOrder = (index: number, direction: 'up' | 'down') => {
    const targetIdx = direction === 'up' ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= items.length) return;

    setItems((prev) => {
      const next = [...prev];
      const temp = next[index];
      next[index] = next[targetIdx];
      next[targetIdx] = temp;
      return next;
    });
  };

  // Update specific property on selected item
  const updateItemProperty = (id: string, updates: Partial<TgsMixItem>) => {
    setItems((prev) =>
      prev.map((it) => (it.id === id ? { ...it, ...updates } : it))
    );
  };

  // Trigger file upload for a slot
  const handleTriggerUpload = (slotIndex: number) => {
    targetUploadSlotIndex.current = slotIndex;
    fileInputRef.current?.click();
  };

  // Handle file input change (.tgs, .json, .svg)
  const handleFileInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || targetUploadSlotIndex.current === null) return;
    const slotIdx = targetUploadSlotIndex.current;
    const fileName = file.name.toLowerCase();

    try {
      let loadedAnimation: LottieAnimation;

      if (fileName.endsWith('.tgs')) {
        const buf = await file.arrayBuffer();
        loadedAnimation = unpackTGS(buf);
      } else if (fileName.endsWith('.json')) {
        const text = await file.text();
        loadedAnimation = JSON.parse(text);
      } else {
        showToast(isFa ? 'لطفاً فایل معتبر با پسوند .tgs یا .json انتخاب کنید' : 'Please select a valid .tgs or .json file');
        return;
      }

      setItems((prev) => {
        if (!prev[slotIdx]) return prev;
        const targetId = prev[slotIdx].id;
        return prev.map((it) =>
          it.id === targetId
            ? {
                ...it,
                name: file.name.replace(/\.(tgs|json)$/i, ''),
                animation: loadedAnimation,
                durationFrames: Math.max(1, (loadedAnimation.op ?? 60) - (loadedAnimation.ip ?? 0)),
                sourceType: 'file',
              }
            : it
        );
      });

      showToast(isFa ? `فایل ${file.name} در اسلات ${slotIdx + 1} بارگذاری شد` : `Loaded ${file.name} into slot ${slotIdx + 1}`);
    } catch (err: any) {
      showToast(isFa ? `خطا در باز کردن فایل: ${err.message}` : `Error opening file: ${err.message}`);
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      targetUploadSlotIndex.current = null;
    }
  };

  // Switch slot to template
  const handleSelectTemplateForSlot = (id: string, templateId: string) => {
    const tmpl = STICKER_TEMPLATES.find((t) => t.id === templateId);
    if (!tmpl) return;

    updateItemProperty(id, {
      name: tmpl.titleFa || tmpl.titleEn,
      animation: JSON.parse(JSON.stringify(tmpl.data)),
      durationFrames: Math.max(1, (tmpl.data.op ?? 60) - (tmpl.data.ip ?? 0)),
      sourceType: 'template',
    });
  };

  // Action: Apply merged animation into main editor
  const handleApplyToCanvas = () => {
    if (!mergedResult?.animation) return;
    onApplyMergedAnimation(
      mergedResult.animation,
      `merged_tgs_${Date.now()}.tgs`
    );
    onClose();
    showToast(
      isFa
        ? `✅ استیکرهای ترکیبی با ${mergedResult.activeCount} لایه مجزا در بوم بارگذاری شدند`
        : `✅ Mixed stickers loaded to canvas with ${mergedResult.activeCount} distinct layers`
    );
  };

  // Action: Direct .tgs download
  const handleDirectDownloadTgs = () => {
    if (!mergedResult?.animation) return;
    setIsExporting(true);
    try {
      const compressed = packTGS(mergedResult.animation, 9, true);
      const blob = new Blob([compressed], { type: 'application/x-tgsticker' });
      const filename = `mixed_sticker_${Date.now()}.tgs`;
      downloadFile(blob, filename, 'application/x-tgsticker');
      showToast(
        isFa
          ? `دانلود استیکر متحرک تلگرام انجام شد (${(compressed.length / 1024).toFixed(1)} KB)`
          : `Downloaded Telegram sticker (${(compressed.length / 1024).toFixed(1)} KB)`
      );
    } catch (err: any) {
      showToast(isFa ? `خطا در تولید TGS: ${err.message}` : `Error generating TGS: ${err.message}`);
    } finally {
      setIsExporting(false);
    }
  };

  // Selected item object
  const selectedItem = items.find((it) => it.id === selectedItemId) || items[0];

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 md:p-6 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-6xl max-h-[95vh] bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-slate-100">
        
        {/* Hidden File Input for uploading to slots */}
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileInputChange}
          accept=".tgs,.json"
          className="hidden"
        />

        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800 bg-slate-950/60">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-cyan-600 to-blue-500 flex items-center justify-center shadow-md shadow-cyan-600/30">
              <Layers className="w-4 h-4 text-white" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                {isFa ? 'میکس و ادغام استیکرهای TGS تلگرام' : 'Telegram TGS Sticker Mixer'}
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-cyan-950 text-cyan-400 border border-cyan-800/80 font-mono">
                  {items.filter((it) => it.enabled).length} {isFa ? 'استیکر' : 'Stickers'}
                </span>
              </h2>
              <p className="text-xs text-slate-400">
                {isFa
                  ? 'ترکیب ۲، ۳ یا چند انیمیشن متحرک TGS با چیدمان دلخواه و همگام‌سازی زمان در بوم ۵۱۲×۵۱۲ تلگرام'
                  : 'Combine 2, 3 or more animated TGS stickers with custom layouts & frame sync'}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
            title={isFa ? 'بستن' : 'Close'}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Main Content Body */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          
          {/* Left Column: Live Composite Preview & Controls (5 cols) */}
          <div className="lg:col-span-5 p-4 flex flex-col items-center justify-between border-b lg:border-b-0 lg:border-r border-slate-800 bg-slate-950/40 overflow-y-auto">
            
            {/* Live Canvas Viewport */}
            <div className="w-full flex flex-col items-center">
              <div className="text-xs font-medium text-slate-400 mb-2 flex items-center justify-between w-full max-w-[340px]">
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                  {isFa ? 'پیش‌نمایش زنده ترکیب استیکرها' : 'Live Mixed Preview'}
                </span>
                <span className="font-mono text-[11px] text-cyan-400">
                  512 × 512 px
                </span>
              </div>

              {/* Lottie Container Box with Telegram Grid Background */}
              <div className="relative w-full max-w-[340px] aspect-square rounded-2xl bg-gradient-to-b from-slate-900 to-slate-950 border-2 border-slate-700/80 shadow-inner flex items-center justify-center overflow-hidden group">
                {/* Checkerboard subtle background */}
                <div
                  className="absolute inset-0 opacity-10"
                  style={{
                    backgroundImage: `radial-gradient(#64748b 1px, transparent 1px)`,
                    backgroundSize: '16px 16px',
                  }}
                />

                {/* Animated Lottie Player Element */}
                <div
                  ref={previewContainerRef}
                  className="w-full h-full relative z-10"
                />

                {/* Telegram 512 corner marker overlay */}
                <div className="absolute top-2 right-2 px-1.5 py-0.5 rounded bg-slate-900/80 text-[10px] font-mono text-slate-400 border border-slate-700/60 pointer-events-none z-20">
                  TGS Standard
                </div>
              </div>

              {/* Player Timeline & Controls */}
              <div className="w-full max-w-[340px] mt-3 space-y-2">
                {/* Progress bar */}
                <div className="flex items-center gap-2">
                  <button
                    onClick={togglePlayPause}
                    className="w-8 h-8 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white flex items-center justify-center transition shadow-sm shrink-0"
                    title={isPlaying ? (isFa ? 'توقف' : 'Pause') : (isFa ? 'پخش' : 'Play')}
                  >
                    {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
                  </button>

                  <input
                    type="range"
                    min={0}
                    max={mergedResult?.totalFrames ? mergedResult.totalFrames - 1 : 60}
                    value={currentFrame}
                    onChange={(e) => handleScrubFrame(Number(e.target.value))}
                    className="flex-1 h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-cyan-500"
                  />

                  <div className="text-[11px] font-mono text-slate-300 w-16 text-right shrink-0">
                    {currentFrame} / {mergedResult?.totalFrames || 60}f
                  </div>
                </div>

                {/* Telegram Specs Compliance Bar */}
                {validation && (
                  <div className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-slate-800/80 border border-slate-700 text-[11px]">
                    <span className="flex items-center gap-1.5 text-slate-300">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                      {isFa ? 'استاندارد تلگرام' : 'Telegram Standard'}:
                    </span>
                    <span className="font-mono text-cyan-300">
                      {mergedResult?.durationSeconds}s @ {mergedResult?.fps}fps
                    </span>
                    <span
                      className={`font-mono font-medium ${
                        validation.compressedSizeKb <= 50 ? 'text-emerald-400' : 'text-amber-400'
                      }`}
                    >
                      {validation.compressedSizeKb.toFixed(1)} KB
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Quick Layout Presets Bar */}
            <div className="w-full max-w-[340px] mt-4 pt-3 border-t border-slate-800/80">
              <div className="text-xs font-semibold text-slate-300 mb-2 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                {isFa ? 'چیدمان‌های آماده با ۱ کلیک:' : 'Quick Layout Presets:'}
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {/* Side-by-side */}
                <button
                  onClick={() => handleSelectPreset('side-by-side')}
                  className={`px-2 py-1.5 text-xs rounded-lg border transition text-center ${
                    activePresetLayout === 'side-by-side'
                      ? 'bg-cyan-600/30 border-cyan-500 text-cyan-200 font-semibold'
                      : 'bg-slate-800/70 border-slate-700 text-slate-300 hover:bg-slate-700'
                  }`}
                  title={isFa ? 'کنار هم در دو طرف چپ و راست' : 'Side by Side'}
                >
                  👥 {isFa ? 'کنار هم' : 'Side-by-Side'}
                </button>

                {/* Trio Row */}
                <button
                  onClick={() => handleSelectPreset('trio-row')}
                  className={`px-2 py-1.5 text-xs rounded-lg border transition text-center ${
                    activePresetLayout === 'trio-row'
                      ? 'bg-cyan-600/30 border-cyan-500 text-cyan-200 font-semibold'
                      : 'bg-slate-800/70 border-slate-700 text-slate-300 hover:bg-slate-700'
                  }`}
                  title={isFa ? 'سه استیکر در یک ردیف افقی' : 'Trio in one row'}
                >
                  ⚡ {isFa ? '۳تایی ردیف' : 'Trio Row'}
                </button>

                {/* Stacked Overlay */}
                <button
                  onClick={() => handleSelectPreset('stacked-overlay')}
                  className={`px-2 py-1.5 text-xs rounded-lg border transition text-center ${
                    activePresetLayout === 'stacked-overlay'
                      ? 'bg-cyan-600/30 border-cyan-500 text-cyan-200 font-semibold'
                      : 'bg-slate-800/70 border-slate-700 text-slate-300 hover:bg-slate-700'
                  }`}
                  title={isFa ? 'روی هم / لایه‌ای (کاراکتر + افکت یا ماسک)' : 'Overlay / Layered'}
                >
                  🎭 {isFa ? 'روی هم' : 'Overlay'}
                </button>

                {/* Top & Bottom */}
                <button
                  onClick={() => handleSelectPreset('top-bottom')}
                  className={`px-2 py-1.5 text-xs rounded-lg border transition text-center ${
                    activePresetLayout === 'top-bottom'
                      ? 'bg-cyan-600/30 border-cyan-500 text-cyan-200 font-semibold'
                      : 'bg-slate-800/70 border-slate-700 text-slate-300 hover:bg-slate-700'
                  }`}
                  title={isFa ? 'یکی در بالا و دیگری در پایین' : 'Top and Bottom'}
                >
                  ↕️ {isFa ? 'بالا و پایین' : 'Top-Bottom'}
                </button>

                {/* Corner Badge */}
                <button
                  onClick={() => handleSelectPreset('corner-badge')}
                  className={`px-2 py-1.5 text-xs rounded-lg border transition text-center ${
                    activePresetLayout === 'corner-badge'
                      ? 'bg-cyan-600/30 border-cyan-500 text-cyan-200 font-semibold'
                      : 'bg-slate-800/70 border-slate-700 text-slate-300 hover:bg-slate-700'
                  }`}
                  title={isFa ? 'استیکر اصلی در مرکز + نشان/تیک در گوشه' : 'Main Center + Corner Badge'}
                >
                  🏷️ {isFa ? 'نشان در گوشه' : 'Corner Badge'}
                </button>

                {/* Sequential / Story */}
                <button
                  onClick={() => handleSelectPreset('sequential')}
                  className={`px-2 py-1.5 text-xs rounded-lg border transition text-center ${
                    activePresetLayout === 'sequential'
                      ? 'bg-cyan-600/30 border-cyan-500 text-cyan-200 font-semibold'
                      : 'bg-slate-800/70 border-slate-700 text-slate-300 hover:bg-slate-700'
                  }`}
                  title={isFa ? 'پخش پشت سر هم در تایم‌لاین (انیمیشن زنجیره‌ای)' : 'Sequential playback'}
                >
                  🔄 {isFa ? 'پشت سر هم' : 'Sequential'}
                </button>
              </div>
            </div>
          </div>

          {/* Right Column: Stickers Slots & Individual Tuning (7 cols) */}
          <div className="lg:col-span-7 p-4 flex flex-col overflow-y-auto bg-slate-900/60">
            
            {/* Slots Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-cyan-400" />
                <h3 className="text-sm font-bold text-white">
                  {isFa ? 'فهرست استیکرهای ترکیبی:' : 'Mixed Stickers List:'}
                </h3>
              </div>

              {/* Add New Slot Button */}
              <button
                onClick={handleAddSlot}
                disabled={items.length >= 5}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 rounded-lg shadow-sm transition disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isFa ? 'افزودن استیکر دیگر' : 'Add Another Sticker'}</span>
              </button>
            </div>

            {/* Slots Cards List */}
            <div className="mt-3 space-y-2.5">
              {items.map((item, idx) => {
                const isSelected = item.id === selectedItemId;
                return (
                  <div
                    key={item.id}
                    onClick={() => setSelectedItemId(item.id)}
                    className={`p-3 rounded-xl border transition cursor-pointer ${
                      isSelected
                        ? 'bg-slate-800/95 border-cyan-500 shadow-md shadow-cyan-950/40'
                        : 'bg-slate-800/40 border-slate-700 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        {/* Eye toggle */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleEnable(item.id);
                          }}
                          className={`p-1 rounded transition ${
                            item.enabled
                              ? 'text-cyan-400 hover:bg-cyan-950'
                              : 'text-slate-500 hover:bg-slate-700'
                          }`}
                          title={item.enabled ? (isFa ? 'مخفی کردن' : 'Hide') : (isFa ? 'نمایش' : 'Show')}
                        >
                          {item.enabled ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                        </button>

                        <div className="w-6 h-6 rounded bg-slate-700 flex items-center justify-center text-xs font-bold text-slate-300 shrink-0">
                          {idx + 1}
                        </div>

                        <div className="min-w-0">
                          <input
                            type="text"
                            value={item.name}
                            onChange={(e) => updateItemProperty(item.id, { name: e.target.value })}
                            onClick={(e) => e.stopPropagation()}
                            className="text-xs font-bold text-white bg-transparent border-b border-transparent hover:border-slate-600 focus:border-cyan-500 focus:bg-slate-900/60 px-1 py-0.5 rounded outline-none w-full max-w-[200px] truncate"
                          />
                          <div className="text-[10px] text-slate-400 flex items-center gap-2">
                            <span>
                              {item.animation.layers?.length || 0} {isFa ? 'لایه' : 'layers'}
                            </span>
                            <span>•</span>
                            <span>
                              {item.animation.op || 60}f ({item.animation.fr || 30}fps)
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Card Action buttons (Move Up, Down, Replace, Delete) */}
                      <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                        {/* Replace with file */}
                        <button
                          type="button"
                          onClick={() => handleTriggerUpload(idx)}
                          className="px-2 py-1 text-[11px] rounded bg-slate-700/80 hover:bg-slate-600 text-cyan-300 flex items-center gap-1 border border-slate-600 transition"
                          title={isFa ? 'جایگزینی با فایل TGS / JSON' : 'Replace with TGS/JSON'}
                        >
                          <Upload className="w-3 h-3" />
                          <span className="hidden sm:inline">{isFa ? 'تغییر فایل' : 'Change'}</span>
                        </button>

                        {/* Move Up/Down in layer stack */}
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => handleMoveOrder(idx, 'up')}
                          className="p-1 rounded text-slate-400 hover:text-white disabled:opacity-30"
                          title={isFa ? 'انتقال به لایه بالایی' : 'Move Up'}
                        >
                          <ChevronUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === items.length - 1}
                          onClick={() => handleMoveOrder(idx, 'down')}
                          className="p-1 rounded text-slate-400 hover:text-white disabled:opacity-30"
                          title={isFa ? 'انتقال به لایه پایینی' : 'Move Down'}
                        >
                          <ChevronDown className="w-3.5 h-3.5" />
                        </button>

                        {/* Delete slot */}
                        {items.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveSlot(item.id)}
                            className="p-1 rounded text-rose-400 hover:bg-rose-950/60 transition ml-1"
                            title={isFa ? 'حذف این استیکر' : 'Delete'}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Quick Template Picker dropdown if user wants to swap to a built-in template */}
                    <div className="mt-2 pt-2 border-t border-slate-700/50 flex items-center gap-2 text-[11px]">
                      <span className="text-slate-400 shrink-0">
                        {isFa ? 'یا انتخاب قالب:' : 'Or template:'}
                      </span>
                      <select
                        onChange={(e) => {
                          if (e.target.value) {
                            handleSelectTemplateForSlot(item.id, e.target.value);
                          }
                        }}
                        defaultValue=""
                        className="flex-1 bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-200 text-[11px] outline-none focus:border-cyan-500"
                      >
                        <option value="" disabled>
                          {isFa ? '-- انتخاب از قالب‌های آماده تلگرام --' : '-- Choose template --'}
                        </option>
                        {STICKER_TEMPLATES.map((tmpl) => (
                          <option key={tmpl.id} value={tmpl.id}>
                            {tmpl.thumbnailEmoji} {isFa ? tmpl.titleFa : tmpl.titleEn}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Selected Sticker Precise Transform & Timing Controls */}
            {selectedItem && (
              <div className="mt-4 p-3.5 rounded-xl bg-slate-950/80 border border-slate-800">
                <div className="flex items-center justify-between mb-3">
                  <div className="text-xs font-bold text-cyan-300 flex items-center gap-1.5">
                    <Sliders className="w-3.5 h-3.5" />
                    <span>
                      {isFa ? 'تنظیم دقیق موقعیت و مقیاس:' : 'Precise Transform & Timing:'} {selectedItem.name}
                    </span>
                  </div>

                  {/* Reset to center */}
                  <button
                    onClick={() =>
                      updateItemProperty(selectedItem.id, {
                        posX: 256,
                        posY: 256,
                        scale: 100,
                        rotation: 0,
                        opacity: 100,
                      })
                    }
                    className="text-[11px] text-slate-400 hover:text-white flex items-center gap-1"
                    title={isFa ? 'بازنشانی به مرکز و ۱۰۰٪' : 'Reset to center'}
                  >
                    <RotateCw className="w-3 h-3" />
                    <span>{isFa ? 'ریست' : 'Reset'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  {/* Scale slider */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-slate-400">
                      <span>{isFa ? 'مقیاس (اندازه)' : 'Scale'}:</span>
                      <span className="font-mono text-cyan-400">{Math.round(selectedItem.scale)}%</span>
                    </div>
                    <input
                      type="range"
                      min={20}
                      max={150}
                      value={selectedItem.scale}
                      onChange={(e) =>
                        updateItemProperty(selectedItem.id, { scale: Number(e.target.value) })
                      }
                      className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-cyan-500"
                    />
                  </div>

                  {/* Opacity slider */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-slate-400">
                      <span>{isFa ? 'شفافیت' : 'Opacity'}:</span>
                      <span className="font-mono text-cyan-400">{Math.round(selectedItem.opacity)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={selectedItem.opacity}
                      onChange={(e) =>
                        updateItemProperty(selectedItem.id, { opacity: Number(e.target.value) })
                      }
                      className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-cyan-500"
                    />
                  </div>

                  {/* Position X */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-slate-400">
                      <span>{isFa ? 'موقعیت افقی (X)' : 'Position X'}:</span>
                      <span className="font-mono text-cyan-400">{Math.round(selectedItem.posX)} px</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={512}
                      value={selectedItem.posX}
                      onChange={(e) =>
                        updateItemProperty(selectedItem.id, { posX: Number(e.target.value) })
                      }
                      className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-cyan-500"
                    />
                  </div>

                  {/* Position Y */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-slate-400">
                      <span>{isFa ? 'موقعیت عمودی (Y)' : 'Position Y'}:</span>
                      <span className="font-mono text-cyan-400">{Math.round(selectedItem.posY)} px</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={512}
                      value={selectedItem.posY}
                      onChange={(e) =>
                        updateItemProperty(selectedItem.id, { posY: Number(e.target.value) })
                      }
                      className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-cyan-500"
                    />
                  </div>

                  {/* Rotation */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-slate-400">
                      <span>{isFa ? 'چرخش' : 'Rotation'}:</span>
                      <span className="font-mono text-cyan-400">{Math.round(selectedItem.rotation)}°</span>
                    </div>
                    <input
                      type="range"
                      min={-180}
                      max={180}
                      value={selectedItem.rotation}
                      onChange={(e) =>
                        updateItemProperty(selectedItem.id, { rotation: Number(e.target.value) })
                      }
                      className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-cyan-500"
                    />
                  </div>

                  {/* Start Frame (Timeline offset) */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-slate-400">
                      <span>{isFa ? 'فریم شروع (تاخیر)' : 'Start Frame'}:</span>
                      <span className="font-mono text-cyan-400">{selectedItem.startFrame}f</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={120}
                      value={selectedItem.startFrame}
                      onChange={(e) =>
                        updateItemProperty(selectedItem.id, { startFrame: Number(e.target.value) })
                      }
                      className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-cyan-500"
                    />
                  </div>
                </div>

                {/* Looping checkbox */}
                <div className="mt-3 pt-2.5 border-t border-slate-800 flex items-center justify-between text-xs">
                  <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedItem.loop}
                      onChange={(e) => updateItemProperty(selectedItem.id, { loop: e.target.checked })}
                      className="w-4 h-4 rounded bg-slate-800 border-slate-700 text-cyan-500 focus:ring-0 cursor-pointer"
                    />
                    <span>
                      {isFa
                        ? 'تکرار پیوسته و لوپ این استیکر تا پایان انیمیشن مستر'
                        : 'Loop continuously until master animation ends'}
                    </span>
                  </label>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Modal Footer Bar */}
        <div className="px-5 py-3.5 border-t border-slate-800 bg-slate-950 flex flex-wrap items-center justify-between gap-3">
          {/* Left / Info note */}
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Zap className="w-4 h-4 text-cyan-400" />
            <span>
              {isFa
                ? 'هر استیکر به صورت لایه مجزا و ایزوله در بوم ادغام می‌شود و بعداً قابل ویرایش و تفکیک است.'
                : 'Each sticker is embedded as an isolated layer in the canvas and can be further unpacked or edited.'}
            </span>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2.5">
            <button
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-xl transition"
            >
              {isFa ? 'انصراف' : 'Cancel'}
            </button>

            {/* Direct TGS Download */}
            <button
              onClick={handleDirectDownloadTgs}
              disabled={isExporting || !mergedResult}
              className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-cyan-200 bg-cyan-950/80 hover:bg-cyan-900 border border-cyan-700/80 rounded-xl shadow-sm transition disabled:opacity-50"
              title={isFa ? 'دانلود مستقیم فایل TGS تلگرام' : 'Download direct .tgs'}
            >
              <Download className="w-4 h-4 text-cyan-400" />
              <span>{isFa ? 'دانلود مستقیم TGS' : 'Download .tgs'}</span>
            </button>

            {/* Apply & Open in Canvas */}
            <button
              onClick={handleApplyToCanvas}
              disabled={!mergedResult}
              className="flex items-center gap-1.5 px-5 py-2 text-xs font-bold text-white bg-gradient-to-r from-cyan-500 via-blue-600 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 rounded-xl shadow-lg shadow-cyan-600/30 transition disabled:opacity-50 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>{isFa ? 'ادغام و بارگذاری در ادیتور' : 'Apply & Open in Canvas'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
