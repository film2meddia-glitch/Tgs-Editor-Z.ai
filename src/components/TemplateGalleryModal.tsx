import React, { useState } from 'react';
import { Sparkles, X, Check, ArrowRight, ArrowLeft, Flag, BadgeCheck } from 'lucide-react';
import { StickerTemplate, LottieAnimation } from '../types/tgs';
import { STICKER_TEMPLATES } from '../data/templates';

interface TemplateGalleryModalProps {
  lang: 'fa' | 'en';
  onSelectTemplate: (template: StickerTemplate) => void;
  onOpenFlagCustomizer?: () => void;
  onOpenBadgeCustomizer?: () => void;
  onClose: () => void;
}

export const TemplateGalleryModal: React.FC<TemplateGalleryModalProps> = ({
  lang,
  onSelectTemplate,
  onOpenFlagCustomizer,
  onOpenBadgeCustomizer,
  onClose,
}) => {
  const isFa = lang === 'fa';
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  const categories = [
    { id: 'all', labelFa: 'همه قالب‌ها', labelEn: 'All Templates' },
    { id: 'flags', labelFa: '🚩 پرچم متحرک', labelEn: 'Flags' },
    { id: 'telegram', labelFa: 'تلگرام رسمی', labelEn: 'Telegram Official' },
    { id: 'emoji', labelFa: 'اموجی‌ها', labelEn: 'Emojis' },
    { id: 'reaction', labelFa: 'واکنش و ترند', labelEn: 'Reactions' },
    { id: 'badge', labelFa: 'نشان و مدال', labelEn: 'Badges' },
    { id: 'dynamic', labelFa: 'حرکتی و فضایی', labelEn: 'Dynamic' },
  ];

  const filteredTemplates = selectedCategory === 'all'
    ? STICKER_TEMPLATES
    : STICKER_TEMPLATES.filter((t) => t.category === selectedCategory);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-3xl shadow-2xl overflow-hidden flex flex-col h-[650px] max-h-[90vh] animate-in fade-in zoom-in-95 duration-150">
        
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 bg-slate-950/50">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-500/20 text-amber-400 flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-bold text-slate-100 text-sm">
                {isFa ? 'بانک قالب‌های آماده استیکر متحرک' : 'Ready-made Sticker Templates'}
              </h2>
              <p className="text-xs text-slate-400">
                {isFa ? 'یک طرح اولیه با استانداردهای ۵۱۲×۵۱۲ تلگرام انتخاب کرده و آن را شخصی‌سازی کنید' : 'Pick a template with standard 512x512 Telegram specs and customize it'}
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

        {/* Categories Bar */}
        <div className="flex items-center gap-1.5 px-5 py-2.5 border-b border-slate-800 bg-slate-950/30 overflow-x-auto">
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-3 py-1 text-xs font-medium rounded-lg transition whitespace-nowrap ${
                selectedCategory === cat.id
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 font-bold'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800 border border-transparent'
              }`}
            >
              {isFa ? cat.labelFa : cat.labelEn}
            </button>
          ))}
        </div>

        {/* Templates Grid */}
        <div className="flex-1 p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {/* Special Verified Badge Generator Card if badge, telegram or all category */}
          {(selectedCategory === 'all' || selectedCategory === 'badge' || selectedCategory === 'telegram') && onOpenBadgeCustomizer && (
            <div
              onClick={() => {
                onClose();
                onOpenBadgeCustomizer();
              }}
              className="col-span-1 sm:col-span-2 group bg-gradient-to-r from-cyan-950/80 via-slate-900 to-blue-950/60 hover:from-cyan-900/80 hover:to-blue-900/70 border border-cyan-500/50 hover:border-cyan-400 rounded-2xl p-4 flex items-center justify-between gap-4 cursor-pointer transition shadow-xl hover:shadow-cyan-950/40"
            >
              <div className="flex items-center gap-3.5">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-cyan-600 to-blue-500 text-white border border-cyan-400/50 flex items-center justify-center text-3xl shadow-inner shrink-0 group-hover:scale-110 transition-transform">
                  <BadgeCheck className="w-8 h-8 text-white" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-white text-sm group-hover:text-cyan-200 transition">
                      {isFa ? '✨ استودیو ساخت نشان تیک تایید و تغییر رنگ با فونت دلخواه' : '✨ Custom Verified Badge & Typography Studio'}
                    </h3>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-cyan-500/30 text-cyan-300 border border-cyan-400/40">
                      {isFa ? 'جدید و پیشرفته' : 'New Studio'}
                    </span>
                  </div>
                  <p className="text-xs text-cyan-200/80 mt-1">
                    {isFa 
                      ? 'تغییر رنگ تیک به آبی، طلایی، سبز، قرمز، بنفش، مشکی + نوشتن متن روی تیک با فونت‌های فارسی و آپلود فونت از گوشی' 
                      : 'Customize badge color, symbol, caption text with Persian fonts and custom device font upload'}
                  </p>
                </div>
              </div>

              <div className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cyan-500 text-slate-950 text-xs font-bold shadow-md shadow-cyan-900/50 group-hover:bg-cyan-400 transition">
                <span>{isFa ? 'ساخت نشان' : 'Create Badge'}</span>
                {isFa ? <ArrowLeft className="w-3.5 h-3.5" /> : <ArrowRight className="w-3.5 h-3.5" />}
              </div>
            </div>
          )}

          {/* Special Flag Generator Card if flags or all category */}
          {(selectedCategory === 'all' || selectedCategory === 'flags') && onOpenFlagCustomizer && (
            <div
              onClick={() => {
                onClose();
                onOpenFlagCustomizer();
              }}
              className="col-span-1 sm:col-span-2 group bg-gradient-to-r from-rose-950/70 via-slate-900 to-amber-950/50 hover:from-rose-900/80 hover:to-amber-900/60 border border-rose-600/40 hover:border-rose-400/80 rounded-2xl p-4 flex items-center justify-between gap-4 cursor-pointer transition shadow-xl hover:shadow-rose-950/40"
            >
              <div className="flex items-center gap-3.5">
                <div className="w-14 h-14 rounded-2xl bg-rose-900/60 border border-rose-500/50 flex items-center justify-center text-3xl shadow-inner shrink-0 group-hover:scale-110 transition-transform">
                  🚩
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-white text-sm group-hover:text-rose-200 transition">
                      {isFa ? '✨ استودیو ساخت پرچم متحرک با طرح و رنگ دلخواه' : '✨ Custom Animated Flag Creator Studio'}
                    </h3>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-500/30 text-rose-300 border border-rose-400/40">
                      {isFa ? 'سازنده پیشرفته' : 'Generator'}
                    </span>
                  </div>
                  <p className="text-xs text-rose-200/80 mt-1">
                    {isFa 
                      ? 'انتخاب تعداد خطوط، رنگ‌های ۳ گانه/۲ گانه، آرم و نشان (ستاره، ماه، عقاب، متن دلخواه) و میله پرچم متحرک' 
                      : 'Customize stripes, colors, emblems (star, crescent, custom text) with wave physics'}
                  </p>
                </div>
              </div>

              <div className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-500 text-white text-xs font-bold shadow-md shadow-rose-900/50 group-hover:bg-rose-400 transition">
                <span>{isFa ? 'شروع ساخت' : 'Create Flag'}</span>
                {isFa ? <ArrowLeft className="w-3.5 h-3.5" /> : <ArrowRight className="w-3.5 h-3.5" />}
              </div>
            </div>
          )}

          {filteredTemplates.map((template) => (
            <div
              key={template.id}
              onClick={() => {
                onSelectTemplate(template);
                onClose();
              }}
              className="group bg-slate-950/70 hover:bg-slate-800/90 border border-slate-800 hover:border-cyan-500/60 rounded-2xl p-4 flex flex-col justify-between gap-3 cursor-pointer transition shadow-lg hover:shadow-cyan-950/30"
            >
              <div className="flex items-start gap-3.5">
                <div className="w-14 h-14 rounded-2xl bg-slate-900 border border-slate-800 group-hover:border-cyan-500/40 flex items-center justify-center text-3xl shadow-inner shrink-0 group-hover:scale-105 transition-transform">
                  {template.thumbnailEmoji}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-bold text-slate-100 text-sm group-hover:text-cyan-300 transition truncate">
                      {isFa ? template.titleFa : template.titleEn}
                    </h3>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">
                      512px
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                    {isFa ? template.descriptionFa : template.descriptionEn}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between text-[11px] text-slate-500 pt-2 border-t border-slate-900">
                <span>{template.data.layers.length} {isFa ? 'لایه وکتور' : 'vector layers'}</span>
                <span className="text-cyan-400 font-medium group-hover:translate-x-1 transition-transform flex items-center gap-1">
                  {isFa ? 'انتخاب و ویرایش' : 'Use Template'}
                  {isFa ? <ArrowLeft className="w-3 h-3" /> : <ArrowRight className="w-3 h-3" />}
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end px-5 py-3 border-t border-slate-800 bg-slate-950/50">
          <button
            onClick={onClose}
            className="px-4 py-1.5 text-xs text-slate-400 hover:text-white rounded-lg transition"
          >
            {isFa ? 'بستن' : 'Close'}
          </button>
        </div>

      </div>
    </div>
  );
};
