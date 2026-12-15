import React, { useState } from 'react';
import { 
  Download, 
  X, 
  CheckCircle, 
  AlertTriangle, 
  Zap, 
  Code2, 
  Image as ImageIcon, 
  Copy, 
  Check, 
  ExternalLink,
  Sparkles,
  Info,
  ShieldCheck,
  Send
} from 'lucide-react';
import { LottieAnimation, TelegramValidationResult } from '../types/tgs';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: 'fa' | 'en';
  lottieData: LottieAnimation;
  validation: TelegramValidationResult;
  onExportTGS: () => void;
  onExportJSON: () => void;
  onExportPNG: () => void;
  onOpenLayerExportModal?: () => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  isOpen,
  onClose,
  lang,
  lottieData,
  validation,
  onExportTGS,
  onExportJSON,
  onExportPNG,
  onOpenLayerExportModal,
}) => {
  const [copied, setCopied] = useState(false);
  const isFa = lang === 'fa';

  if (!isOpen) return null;

  const handleCopyJson = () => {
    try {
      const jsonStr = JSON.stringify(lottieData, null, 2);
      navigator.clipboard.writeText(jsonStr);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4 select-none">
      <div className="bg-slate-900 border border-slate-700/80 rounded-2xl w-full max-w-2xl shadow-2xl flex flex-col max-h-[92dvh] overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 bg-slate-950/60 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center text-white shadow-lg shadow-cyan-500/25">
              <Download className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-100">
                {isFa ? 'دانلود و خروجی استیکر تلگرام' : 'Download & Export Sticker'}
              </h2>
              <p className="text-xs text-slate-400">
                {isFa ? 'فرمت‌های رسمی TGS فشرده، لاتی JSON و تصویر شفاف' : 'Official Telegram .TGS, Lottie JSON, and PNG formats'}
              </p>
            </div>
          </div>
          
          <button
            id="btn-close-export-modal"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 overflow-y-auto space-y-5 flex-1 min-h-0">
          
          {/* Status Compliance Banner */}
          <div className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 ${
            validation.isValid 
              ? 'bg-emerald-950/40 border-emerald-800/80 text-emerald-300' 
              : 'bg-amber-950/40 border-amber-800/80 text-amber-300'
          }`}>
            <div className="flex items-center gap-2.5">
              {validation.isValid ? (
                <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
              ) : (
                <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
              )}
              <div className="text-xs">
                <div className="font-bold text-slate-100">
                  {validation.isValid 
                    ? (isFa ? 'کاملاً استاندارد و آماده آپلود در ربات تلگرام' : 'Fully Compliant with Telegram Guidelines')
                    : (isFa ? 'نیاز به بررسی استانداردهای تلگرام' : 'Sticker Warnings Found')}
                </div>
                <div className="text-slate-400 mt-0.5 text-[11px]">
                  512×512 px • {validation.compressedSizeKb} KB ({isFa ? 'سقف ۵۰ کیلوبایت' : 'Limit <= 50 KB'}) • {validation.durationSeconds} {isFa ? 'ثانیه' : 's'}
                </div>
              </div>
            </div>

            <div className="shrink-0 font-mono text-xs px-2.5 py-1 rounded-lg bg-slate-900/90 border border-slate-700 text-slate-200">
              {validation.compressedSizeKb} KB
            </div>
          </div>

          {/* Primary Main Action: Download .TGS */}
          <div className="p-4 rounded-xl bg-gradient-to-br from-cyan-950/50 via-slate-900 to-blue-950/40 border-2 border-cyan-500/50 shadow-xl relative overflow-hidden group">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative z-10">
              <div className="flex items-start gap-3">
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center text-white shrink-0 shadow-lg shadow-cyan-500/30">
                  <Zap className="w-6 h-6 animate-pulse" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-white">
                      {isFa ? 'دانلود استیکر متحرک تلگرام (.tgs)' : 'Download Telegram Sticker (.tgs)'}
                    </h3>
                    <span className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/40">
                      {isFa ? 'اصلی' : 'PRIMARY'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 mt-1">
                    {isFa 
                      ? 'فایل وکتور متحرک فشرده استاندارد Gzip برای ارسال مستقیم به ربات Stickers@' 
                      : 'Standard Gzip compressed vector animation ready for @Stickers bot'}
                  </p>
                </div>
              </div>

              <button
                id="btn-download-tgs-primary"
                onClick={() => {
                  onExportTGS();
                }}
                className="w-full sm:w-auto px-5 py-3 rounded-xl bg-gradient-to-r from-cyan-400 via-blue-500 to-cyan-500 hover:from-cyan-300 hover:to-blue-400 text-slate-950 font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg shadow-cyan-500/30 active:scale-95 transition shrink-0 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>{isFa ? 'دانلود فایل .TGS' : 'Download .TGS'}</span>
              </button>
            </div>
          </div>

          {/* Secondary Export Options Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            
            {/* Lottie JSON */}
            <div className="p-3.5 rounded-xl bg-slate-950/50 border border-slate-800 flex flex-col justify-between gap-3 hover:border-slate-700 transition">
              <div className="flex items-start gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0 font-mono font-bold text-xs">
                  JSON
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-200">
                    {isFa ? 'فایل سورس Lottie (.json)' : 'Lottie JSON Source (.json)'}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    {isFa ? 'کد کامل انیمیشن وکتور برای وب و افتر افکت' : 'Editable Lottie format'}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1 border-t border-slate-800/80">
                <button
                  id="btn-download-json-sub"
                  onClick={onExportJSON}
                  className="flex-1 py-2 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium flex items-center justify-center gap-1.5 transition"
                >
                  <Download className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{isFa ? 'دانلود .JSON' : 'Download .JSON'}</span>
                </button>
                <button
                  id="btn-copy-json-sub"
                  onClick={handleCopyJson}
                  className="py-2 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs transition"
                  title={isFa ? 'کپی کد JSON در کلیپ‌بورد' : 'Copy JSON'}
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            {/* PNG Snapshot */}
            <div className="p-3.5 rounded-xl bg-slate-950/50 border border-slate-800 flex flex-col justify-between gap-3 hover:border-slate-700 transition">
              <div className="flex items-start gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-purple-500/20 text-purple-400 flex items-center justify-center shrink-0 font-mono font-bold text-xs">
                  PNG
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-200">
                    {isFa ? 'تصویر با پس‌زمینه شفاف (.png)' : 'Transparent Frame (.png)'}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    512×512 پیکسل شفاف بدون پس‌زمینه
                  </div>
                </div>
              </div>

              <div className="pt-1 border-t border-slate-800/80">
                <button
                  id="btn-download-png-sub"
                  onClick={onExportPNG}
                  className="w-full py-2 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium flex items-center justify-center gap-1.5 transition"
                >
                  <ImageIcon className="w-3.5 h-3.5 text-purple-400" />
                  <span>{isFa ? 'دانلود فریم جاری (PNG)' : 'Download PNG'}</span>
                </button>
              </div>
            </div>

          </div>

          {/* Layer Exporter & Deep Extraction Dedicated Section */}
          {onOpenLayerExportModal && (
            <div className="p-4 rounded-xl bg-gradient-to-r from-indigo-950/50 via-slate-900 to-cyan-950/40 border border-indigo-500/40 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-600/30 text-indigo-300 border border-indigo-500/40 flex items-center justify-center shrink-0">
                  <Download className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-slate-100 flex items-center gap-2">
                    <span>{isFa ? 'دانلود مجزای لایه‌ها و پکیج ZIP (SVG / PNG / JSON)' : 'Layer Exporter & ZIP Package'}</span>
                    <span className="text-[10px] px-1.5 py-0.2 rounded bg-indigo-950 text-indigo-300 border border-indigo-800 font-mono">
                      {lottieData.layers.length} {isFa ? 'لایه' : 'layers'}
                    </span>
                  </h4>
                  <p className="text-[11px] text-slate-300 mt-0.5">
                    {isFa ? 'دانلود تک تک لایه‌ها، دریافت فایل ZIP و آشکارسازی لایه‌های مخفی و پری‌کامپوزیت‌ها' : 'Export individual layers, download complete ZIP bundle and unpack hidden layers'}
                  </p>
                </div>
              </div>

              <button
                id="btn-open-layer-export-from-modal"
                type="button"
                onClick={() => {
                  onClose();
                  onOpenLayerExportModal();
                }}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition active:scale-95 shadow-md shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{isFa ? 'مدیریت دانلود لایه‌ها 📥' : 'Export Layers 📥'}</span>
              </button>
            </div>
          )}

          {/* Quick Telegram Bot Guide */}
          <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800/90 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-cyan-300">
              <Send className="w-3.5 h-3.5" />
              <span>{isFa ? 'راهنمای ثبت استیکر در تلگرام با ربات رسمی @Stickers' : 'How to Add to Telegram via @Stickers:'}</span>
            </div>
            
            <ol className="text-[11px] text-slate-300 space-y-1 list-decimal list-inside pr-1">
              <li>{isFa ? 'در تلگرام وارد ربات رسمی Stickers@ شوید.' : 'Open @Stickers bot in Telegram.'}</li>
              <li>{isFa ? 'دستور newanimated/ را ارسال کنید و نام پک را بنویسید.' : 'Send /newanimated and choose a pack name.'}</li>
              <li>{isFa ? 'فایل .tgs دانلود شده را به عنوان فایل (Document بدون فشرده‌سازی) بفرستید.' : 'Send your downloaded .tgs as an uncompressed file.'}</li>
              <li>{isFa ? 'ایموجی متناظر را انتخاب کرده و دستور publish/ را بزنید!' : 'Assign an emoji and send /publish!'}</li>
            </ol>
          </div>

        </div>

        {/* Footer */}
        <div className="flex items-center justify-end px-5 py-3 border-t border-slate-800 bg-slate-950/80 shrink-0">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-xl transition"
          >
            {isFa ? 'بستن' : 'Close'}
          </button>
        </div>

      </div>
    </div>
  );
};
