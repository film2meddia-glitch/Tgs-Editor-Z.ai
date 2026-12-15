import React, { useState } from 'react';
import { 
  CheckCircle, 
  AlertTriangle, 
  X, 
  Sparkles, 
  Zap, 
  Layers, 
  Clock, 
  HardDrive, 
  Maximize2,
  Check,
  ShieldCheck
} from 'lucide-react';
import { LottieAnimation, TelegramValidationResult } from '../types/tgs';
import { optimizeLottieForTelegram, optimizeLottieBelow50KB } from '../utils/tgsConverter';

interface TelegramValidatorModalProps {
  lang: 'fa' | 'en';
  lottieData: LottieAnimation;
  validation: TelegramValidationResult;
  onApplyOptimized: (optimized: LottieAnimation) => void;
  onClose: () => void;
}

export const TelegramValidatorModal: React.FC<TelegramValidatorModalProps> = ({
  lang,
  lottieData,
  validation,
  onApplyOptimized,
  onClose,
}) => {
  const [isOptimizing, setIsOptimizing] = useState(false);
  const isFa = lang === 'fa';

  const handleAutoFix = async () => {
    setIsOptimizing(true);
    try {
      const optimized = await optimizeLottieBelow50KB(lottieData, 48);
      onApplyOptimized(optimized);
    } catch {
      const fallback = optimizeLottieForTelegram(lottieData, 2);
      onApplyOptimized(fallback);
    } finally {
      setIsOptimizing(false);
    }
  };

  const sizePercent = Math.min(100, Math.round((validation.compressedSizeKb / 50) * 100));

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 select-none">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 bg-slate-950/50">
          <div className="flex items-center gap-2.5">
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
              validation.isValid ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-400'
            }`}>
              {validation.isValid ? <ShieldCheck className="w-5 h-5" /> : <AlertTriangle className="w-5 h-5" />}
            </div>
            <div>
              <h2 className="font-bold text-slate-100 text-sm">
                {isFa ? 'بررسی استاندارد ۵۰ کیلوبایت استیکر تلگرام' : 'Telegram 50 KB Standard Checklist'}
              </h2>
              <p className="text-xs text-slate-400">
                {isFa ? 'حجم فایل نباید بالای ۵۰ کیلوبایت باشد' : 'File size must strictly stay <= 50 KB'}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-5 flex flex-col gap-4 max-h-[70vh] overflow-y-auto">
          
          {/* Overall Status Banner */}
          <div className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 ${
            validation.isValid 
              ? 'bg-emerald-950/50 border-emerald-800 text-emerald-200' 
              : 'bg-amber-950/50 border-amber-800 text-amber-200'
          }`}>
            <div className="flex items-center gap-2.5">
              {validation.isValid ? (
                <CheckCircle className="w-5 h-5 text-emerald-400 shrink-0" />
              ) : (
                <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
              )}
              <div className="text-xs">
                <div className="font-bold">
                  {validation.isValid 
                    ? (isFa ? 'استیکر استاندارد و زیر ۵۰ کیلوبایت است! ✅' : 'Sticker meets 50 KB criteria! ✅') 
                    : (isFa ? 'نیاز به بهینه‌سازی زیر ۵۰ کیلوبایت' : 'Requires optimization for <= 50 KB')}
                </div>
                <div className="opacity-80 text-[11px] mt-0.5">
                  {validation.isValid 
                    ? (isFa ? `حجم فعلی: ${validation.compressedSizeKb} KB (کمتر از ۵۰ KB)` : `Current: ${validation.compressedSizeKb} KB (under 50 KB)`) 
                    : (isFa ? 'روی دکمه فشرده‌سازی زیر ۵۰KB کلیک کنید.' : 'Click the button below to compress under 50 KB.')}
                </div>
              </div>
            </div>

            <button
              id="btn-autofix-telegram"
              onClick={handleAutoFix}
              disabled={isOptimizing}
              className={`shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold shadow-md transition ${
                validation.isValid
                  ? 'bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-slate-700'
                  : 'bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white animate-pulse'
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              <span>{isOptimizing ? (isFa ? 'در حال بهینه‌سازی...' : 'Compressing...') : (isFa ? '⚡ فشرده‌سازی زیر ۵۰KB' : '⚡ Compress < 50KB')}</span>
            </button>
          </div>

          {/* Checklist Items */}
          <div className="space-y-2.5 text-xs">
            
            {/* 1. File Size strictly < 50 KB */}
            <div className="flex flex-col gap-2 p-3 rounded-xl bg-slate-950/70 border border-slate-800">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <HardDrive className="w-4 h-4 text-cyan-400" />
                  <div>
                    <div className="font-semibold text-slate-200">
                      {isFa ? 'حجم فایل فشرده (سقف قطعی: ۵۰ کیلوبایت)' : 'Compressed TGS Size (Limit: <= 50 KB)'}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {isFa ? 'حجم نباید بیشتر از ۵۰ کیلوبایت باشد' : 'Max allowable size is 50 KB'}
                    </div>
                  </div>
                </div>
                <div className="font-mono font-bold text-xs">
                  <span className={validation.compressedSizeKb <= 50 ? 'text-emerald-400' : 'text-red-400 font-black'}>
                    {validation.compressedSizeKb} KB
                  </span>
                  <span className="text-slate-500"> / 50 KB</span>
                </div>
              </div>

              {/* Progress bar */}
              <div className="w-full h-2.5 bg-slate-800 rounded-full overflow-hidden">
                <div 
                  className={`h-full rounded-full transition-all duration-300 ${
                    validation.compressedSizeKb > 50 ? 'bg-red-500' : validation.compressedSizeKb > 40 ? 'bg-amber-500' : 'bg-emerald-500'
                  }`}
                  style={{ width: `${Math.min(100, sizePercent)}%` }}
                />
              </div>
            </div>

            {/* 2. Resolution 512x512 */}
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-950/60 border border-slate-800">
              <div className="flex items-center gap-2">
                <Maximize2 className="w-4 h-4 text-blue-400" />
                <div>
                  <div className="font-semibold text-slate-200">
                    {isFa ? 'ابعاد تصویر (Resolution)' : 'Canvas Resolution'}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {isFa ? 'باید دقیقاً ۵۱۲×۵۱۲ پیکسل باشد' : 'Must be exactly 512x512 px'}
                  </div>
                </div>
              </div>
              <div className="text-end">
                {validation.width === 512 && validation.height === 512 ? (
                  <span className="text-emerald-400 font-mono font-bold flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" /> 512×512
                  </span>
                ) : (
                  <span className="text-red-400 font-mono font-bold">
                    {validation.width}×{validation.height}
                  </span>
                )}
              </div>
            </div>

            {/* 3. Duration max 3s */}
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-950/60 border border-slate-800">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-purple-400" />
                <div>
                  <div className="font-semibold text-slate-200">
                    {isFa ? 'مدت زمان انیمیشن (Duration)' : 'Animation Duration'}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {isFa ? 'حداکثر ۳ ثانیه (کمتر از ۱۸۰ فریم)' : 'Maximum 3.0 seconds'}
                  </div>
                </div>
              </div>
              <div className="text-end">
                {validation.durationSeconds <= 3.05 ? (
                  <span className="text-emerald-400 font-mono font-bold flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" /> {validation.durationSeconds.toFixed(2)}s
                  </span>
                ) : (
                  <span className="text-red-400 font-mono font-bold">
                    {validation.durationSeconds.toFixed(2)}s
                  </span>
                )}
              </div>
            </div>

            {/* 4. FPS: 30 or 60 */}
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-950/60 border border-slate-800">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-400" />
                <div>
                  <div className="font-semibold text-slate-200">
                    {isFa ? 'نرخ فریم (Frame Rate)' : 'Frame Rate (FPS)'}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {isFa ? 'باید ۳۰ یا ۶۰ فریم بر ثانیه باشد' : 'Must be 30 or 60 FPS'}
                  </div>
                </div>
              </div>
              <div className="text-end">
                {[30, 60].includes(validation.fps) ? (
                  <span className="text-emerald-400 font-mono font-bold flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" /> {validation.fps} FPS
                  </span>
                ) : (
                  <span className="text-amber-400 font-mono font-bold">
                    {validation.fps} FPS
                  </span>
                )}
              </div>
            </div>

          </div>

          {/* Errors / Warnings List if any */}
          {(validation.errors.length > 0 || validation.warnings.length > 0) && (
            <div className="flex flex-col gap-1.5 p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs">
              {validation.errors.map((err, i) => (
                <div key={`val-err-${i}`} className="text-red-400 flex items-start gap-1.5">
                  <span className="font-bold">•</span>
                  <span>{err}</span>
                </div>
              ))}
              {validation.warnings.map((warn, i) => (
                <div key={`val-warn-${i}`} className="text-amber-400 flex items-start gap-1.5">
                  <span className="font-bold">•</span>
                  <span>{warn}</span>
                </div>
              ))}
            </div>
          )}

        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-5 py-3 border-t border-slate-800 bg-slate-950/50">
          <button
            onClick={handleAutoFix}
            className="px-3 py-1.5 text-xs font-semibold text-cyan-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-lg flex items-center gap-1.5 transition"
          >
            <Zap className="w-3.5 h-3.5 text-cyan-400" />
            <span>{isFa ? 'فشرده‌سازی خودکار' : 'Auto Compress'}</span>
          </button>

          <button
            onClick={onClose}
            className="px-4 py-1.5 text-xs text-slate-300 bg-slate-800 hover:bg-slate-700 rounded-lg transition"
          >
            {isFa ? 'بستن' : 'Close'}
          </button>
        </div>

      </div>
    </div>
  );
};
