import React, { useState, useEffect } from 'react';
import { Code2, X, Check, Copy, AlertCircle, Sparkles } from 'lucide-react';
import { LottieAnimation } from '../types/tgs';

interface JsonCodeEditorProps {
  lang: 'fa' | 'en';
  lottieData: LottieAnimation;
  onApplyJson: (updated: LottieAnimation) => void;
  onClose: () => void;
}

export const JsonCodeEditor: React.FC<JsonCodeEditorProps> = ({
  lang,
  lottieData,
  onApplyJson,
  onClose,
}) => {
  const isFa = lang === 'fa';
  const [jsonText, setJsonText] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);

  useEffect(() => {
    try {
      setJsonText(JSON.stringify(lottieData, null, 2));
      setError(null);
    } catch (err: any) {
      setError('خطا در تبدیل داده به JSON');
    }
  }, [lottieData]);

  const handleApply = () => {
    try {
      const parsed = JSON.parse(jsonText);
      if (!parsed.layers) {
        setError(isFa ? 'ساختار نامعتبر است: آرایه layers یافت نشد.' : 'Invalid structure: missing layers array.');
        return;
      }
      onApplyJson(parsed);
      onClose();
    } catch (err: any) {
      setError(err.message || (isFa ? 'خطای سینتکس در کد JSON' : 'JSON Syntax error'));
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(jsonText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleFormat = () => {
    try {
      const parsed = JSON.parse(jsonText);
      setJsonText(JSON.stringify(parsed, null, 2));
      setError(null);
    } catch (err: any) {
      setError(err.message || 'Syntax error');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-3xl shadow-2xl overflow-hidden flex flex-col h-[700px] max-h-[92vh] animate-in fade-in zoom-in-95 duration-150">
        
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800 bg-slate-950/50">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
              <Code2 className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-bold text-slate-100 text-sm">
                {isFa ? 'ویرایشگر مستقیم کد Lottie JSON' : 'Lottie JSON Code Inspector'}
              </h2>
              <p className="text-xs text-slate-400">
                {isFa ? 'مشاهده و ویرایش پارامترها و لایه‌های خام انیمیشن' : 'Inspect and edit raw vector animation properties'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleFormat}
              className="px-2.5 py-1 text-xs text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-lg transition"
            >
              {isFa ? 'مرتب‌سازی (Format)' : 'Format'}
            </button>
            <button
              onClick={handleCopy}
              className="flex items-center gap-1.5 px-2.5 py-1 text-xs text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-lg transition"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>{copied ? (isFa ? 'کپی شد!' : 'Copied!') : (isFa ? 'کپی کد' : 'Copy')}</span>
            </button>
            <button
              onClick={onClose}
              className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Code Editor Area */}
        <div className="flex-1 p-3 flex flex-col bg-slate-950 overflow-hidden relative">
          <textarea
            id="json-code-textarea"
            value={jsonText}
            onChange={(e) => {
              setJsonText(e.target.value);
              if (error) setError(null);
            }}
            spellCheck={false}
            dir="ltr"
            className="w-full h-full bg-slate-950 font-mono text-xs text-emerald-400/90 leading-relaxed p-3 rounded-xl border border-slate-800 focus:outline-none focus:border-cyan-500 resize-none selection:bg-cyan-500 selection:text-white"
          />

          {error && (
            <div className="absolute bottom-5 left-5 right-5 bg-red-950/90 border border-red-800 text-red-200 px-3 py-2 rounded-xl text-xs flex items-center gap-2 shadow-xl animate-in slide-in-from-bottom-2">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
              <span className="font-mono">{error}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-5 py-3 border-t border-slate-800 bg-slate-950/50">
          <span className="text-[11px] text-slate-500 font-mono">
            {jsonText.length.toLocaleString()} {isFa ? 'کاراکتر' : 'chars'}
          </span>

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-1.5 text-xs text-slate-400 hover:text-white rounded-lg transition"
            >
              {isFa ? 'انصراف' : 'Cancel'}
            </button>
            <button
              onClick={handleApply}
              className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg shadow-md shadow-emerald-900/40 transition"
            >
              <Check className="w-4 h-4" />
              <span>{isFa ? 'اعمال روی استیکر' : 'Apply Changes'}</span>
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
