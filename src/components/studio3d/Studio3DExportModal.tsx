import React, { useEffect, useRef, useState } from 'react';
import lottie from 'lottie-web';
import { 
  Download, 
  CheckCircle, 
  AlertTriangle, 
  X, 
  FileCode, 
  Send, 
  Layers, 
  Clock, 
  HardDrive, 
  Sparkles,
  ArrowRight
} from 'lucide-react';
import { Studio3DScene } from '../../types/studio3d';
import { checkTGSCompatibility } from '../../utils/studio3d/tgsCompatibilityChecker';
import { downloadFile } from '../../utils/tgsConverter';

interface Studio3DExportModalProps {
  lang: 'fa' | 'en';
  scene: Studio3DScene;
  onClose: () => void;
  onImportIntoEditor: (lottieData: any) => void;
}

export const Studio3DExportModal: React.FC<Studio3DExportModalProps> = ({
  lang,
  scene,
  onClose,
  onImportIntoEditor,
}) => {
  const isFa = lang === 'fa';
  const previewContainerRef = useRef<HTMLDivElement>(null);
  const animInstanceRef = useRef<any>(null);

  const [exportState, setExportState] = useState<{
    report: any;
    lottie: any;
    tgsBytes: Uint8Array;
  } | null>(null);

  useEffect(() => {
    const result = checkTGSCompatibility(scene, lang);
    setExportState(result);

    // Play preview in Lottie
    if (previewContainerRef.current) {
      if (animInstanceRef.current) {
        animInstanceRef.current.destroy();
      }
      animInstanceRef.current = lottie.loadAnimation({
        container: previewContainerRef.current,
        renderer: 'svg',
        loop: true,
        autoplay: true,
        animationData: result.lottie,
      });
    }

    return () => {
      if (animInstanceRef.current) {
        animInstanceRef.current.destroy();
      }
    };
  }, [scene, lang]);

  if (!exportState) return null;

  const { report, lottie: lottieData, tgsBytes } = exportState;

  const handleDownloadTGS = () => {
    downloadFile(tgsBytes, `${scene.name.toLowerCase().replace(/\s+/g, '-')}.tgs`, 'application/x-tgsticker');
  };

  const handleDownloadJSON = () => {
    downloadFile(JSON.stringify(lottieData, null, 2), `${scene.name.toLowerCase().replace(/\s+/g, '-')}.json`, 'application/json');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md select-none">
      <div className="bg-slate-900 border border-slate-700/80 rounded-2xl max-w-2xl w-full flex flex-col overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-200">
        
        {/* Modal Header */}
        <div className="p-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/60">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center text-white shadow-md">
              <Download className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-bold text-slate-100 text-sm">
                {isFa ? 'خروجی استیکر تلگرام (.TGS) و اعتبارسنجی' : 'Telegram .TGS Export & Validation'}
              </h2>
              <p className="text-[11px] text-slate-400">
                {isFa ? 'تبدیل کامل صحنه سه‌بعدی به وکتورهای لاتی و فشرده‌سازی استاندارد تلگرام' : 'Converts 3D scene to Lottie vector layers with Gzip compression'}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-4 flex flex-col md:flex-row gap-4 max-h-[75vh] overflow-y-auto">
          
          {/* Left/Preview column */}
          <div className="flex flex-col items-center gap-2 shrink-0 md:w-56">
            <div className="w-52 h-52 bg-[#0b1120] rounded-xl border border-slate-800 flex items-center justify-center relative overflow-hidden shadow-inner bg-[linear-gradient(45deg,#1e293b_25%,transparent_25%),linear-gradient(-45deg,#1e293b_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#1e293b_75%),linear-gradient(-45deg,transparent_75%,#1e293b_75%)] bg-[size:16px_16px]">
              <div ref={previewContainerRef} className="w-full h-full" />
              <div className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded bg-slate-950/80 text-[10px] font-mono text-cyan-400 border border-slate-700">
                512×512
              </div>
            </div>
            <span className="text-[11px] text-slate-400 text-center">
              {isFa ? 'پیش‌نمایش زنده در پلیر لاتی تلگرام' : 'Live Telegram Lottie Player'}
            </span>
          </div>

          {/* Right/Validation specs column */}
          <div className="flex-1 flex flex-col gap-3">
            
            {/* Status Banner */}
            <div className={`p-3 rounded-xl border flex items-start gap-2.5 ${
              report.valid 
                ? 'bg-emerald-950/40 border-emerald-600/40 text-emerald-300' 
                : 'bg-rose-950/40 border-rose-600/40 text-rose-300'
            }`}>
              {report.valid ? (
                <CheckCircle className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
              )}
              <div className="text-xs">
                <span className="font-semibold block text-sm mb-0.5">
                  {report.valid 
                    ? (isFa ? 'سازگار با تمام استانداردهای استیکر تلگرام' : '100% Telegram TGS Compliant')
                    : (isFa ? 'نیازمند اصلاح برای تلگرام' : 'Requires Adjustment for Telegram')}
                </span>
                <span className="text-[11px] opacity-90 leading-relaxed">
                  {isFa 
                    ? 'این انیمیشن دارای ابعاد ۵۱۲×۵۱۲، فریم ریت ۶۰، حجم بسیار سبک و ساختار برداری خالص است.'
                    : 'The animation is 512x512, 60fps, pure vector, and well within the 64KB size limit.'}
                </span>
              </div>
            </div>

            {/* Metrics Grid */}
            <div className="grid grid-cols-3 gap-2 text-xs">
              <div className="bg-slate-950/60 p-2 rounded-lg border border-slate-800 flex flex-col">
                <span className="text-[10px] text-slate-400 flex items-center gap-1">
                  <HardDrive className="w-3 h-3 text-cyan-400" />
                  <span>{isFa ? 'حجم Gzip (.TGS)' : 'TGS Size'}</span>
                </span>
                <span className="font-mono text-slate-100 font-bold mt-1">
                  {(report.estimatedGzipSizeBytes / 1024).toFixed(1)} KB
                </span>
                <span className="text-[9px] text-emerald-400 font-mono mt-0.5">
                  &lt; 64 KB Max
                </span>
              </div>

              <div className="bg-slate-950/60 p-2 rounded-lg border border-slate-800 flex flex-col">
                <span className="text-[10px] text-slate-400 flex items-center gap-1">
                  <Clock className="w-3 h-3 text-cyan-400" />
                  <span>{isFa ? 'مدت زمان' : 'Duration'}</span>
                </span>
                <span className="font-mono text-slate-100 font-bold mt-1">
                  {report.durationSeconds}s
                </span>
                <span className="text-[9px] text-emerald-400 font-mono mt-0.5">
                  &le; 3.0s Max
                </span>
              </div>

              <div className="bg-slate-950/60 p-2 rounded-lg border border-slate-800 flex flex-col">
                <span className="text-[10px] text-slate-400 flex items-center gap-1">
                  <Layers className="w-3 h-3 text-cyan-400" />
                  <span>{isFa ? 'لایه‌های برداری' : 'Vector Layers'}</span>
                </span>
                <span className="font-mono text-slate-100 font-bold mt-1">
                  {report.layerCount}
                </span>
                <span className="text-[9px] text-emerald-400 font-mono mt-0.5">
                  {isFa ? 'روان و بهینه' : 'Smooth'}
                </span>
              </div>
            </div>

            {/* Tips / Details list */}
            <div className="flex flex-col gap-1 text-[11px] text-slate-300 bg-slate-950/40 p-2.5 rounded-lg border border-slate-800">
              {report.tips.map((tip: string, idx: number) => (
                <div key={idx} className="flex items-center gap-1.5">
                  <CheckCircle className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                  <span>{tip}</span>
                </div>
              ))}
            </div>

            {/* Export Action Buttons */}
            <div className="flex flex-col gap-2 mt-2">
              <button
                id="btn-download-tgs"
                onClick={handleDownloadTGS}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-bold text-xs shadow-lg shadow-cyan-600/30 transition"
              >
                <Download className="w-4 h-4" />
                <span>{isFa ? 'دانلود استیکر تلگرام (.TGS)' : 'Download Telegram Sticker (.TGS)'}</span>
                <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-cyan-950/60 text-cyan-200 border border-cyan-400/40">
                  {(report.estimatedGzipSizeBytes / 1024).toFixed(1)} KB
                </span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  id="btn-download-json"
                  onClick={handleDownloadJSON}
                  className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium text-xs border border-slate-700 transition"
                >
                  <FileCode className="w-3.5 h-3.5 text-amber-400" />
                  <span>{isFa ? 'دانلود سورس لاتی (.JSON)' : 'Download Lottie (.JSON)'}</span>
                </button>

                <button
                  id="btn-import-editor"
                  onClick={() => {
                    onImportIntoEditor(lottieData);
                    onClose();
                  }}
                  className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-purple-950/60 hover:bg-purple-900/80 text-purple-200 font-medium text-xs border border-purple-700/60 transition"
                >
                  <Sparkles className="w-3.5 h-3.5 text-purple-400" />
                  <span>{isFa ? 'انتقال به ادیتور ۲بعدی' : 'Open in 2D Studio'}</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
