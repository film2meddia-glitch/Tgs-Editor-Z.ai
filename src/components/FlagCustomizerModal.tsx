import React, { useState, useRef } from 'react';
import { 
  Flag, 
  Sparkles, 
  X, 
  Upload, 
  Palette, 
  Type, 
  Check, 
  Layers, 
  Sliders,
  Image as ImageIcon,
  Shield,
  Trash2
} from 'lucide-react';
import { LottieAnimation } from '../types/tgs';
import { buildAnimatedFlagSticker, FlagCustomizerConfig, FlagBannerStyle } from '../utils/flagGenerator';

interface FlagCustomizerModalProps {
  lang: 'fa' | 'en';
  onApplyFlag: (animation: LottieAnimation) => void;
  onClose: () => void;
}

const PRESET_FLAGS = [
  {
    id: 'shahbaz-imperial',
    nameFa: 'درفش شهباز زرین هخامنشی (دقیقا مانند تصویر)',
    nameEn: 'Imperial Shahbaz Banner',
    colors: ['#B91C1C'],
    borderColor: '#500707',
    bannerStyle: 'gonfalon-imperial' as FlagBannerStyle,
    emblem: 'shahbaz' as const,
    emblemColor: '#F59E0B',
    previewEmoji: '🦅',
  },
  {
    id: 'faravahar-banner',
    nameFa: 'درفش باستانی فروهر',
    nameEn: 'Faravahar Royal Banner',
    colors: ['#7F1D1D'],
    borderColor: '#450A0A',
    bannerStyle: 'gonfalon-imperial' as FlagBannerStyle,
    emblem: 'faravahar' as const,
    emblemColor: '#F59E0B',
    previewEmoji: '👑',
  },
  {
    id: 'custom-photo-banner',
    nameFa: 'درفش حماسی با عکس دلخواه شما',
    nameEn: 'Custom Photo Heraldic Banner',
    colors: ['#991B1B'],
    borderColor: '#450A0A',
    bannerStyle: 'gonfalon-imperial' as FlagBannerStyle,
    emblem: 'custom-image' as const,
    emblemColor: '#F59E0B',
    previewEmoji: '🖼️',
  },
  {
    id: 'iran-wavy',
    nameFa: 'پرچم سه رنگ مواج',
    nameEn: 'Tricolor Horizontal',
    colors: ['#22C55E', '#FFFFFF', '#EF4444'],
    borderColor: '#CBD5E1',
    bannerStyle: 'wavy-horizontal' as FlagBannerStyle,
    emblem: 'star' as const,
    emblemColor: '#F59E0B',
    previewEmoji: '🇮🇷',
  },
];

const POPULAR_COLORS = [
  '#B91C1C', // Royal Crimson (Like screenshot)
  '#991B1B', // Deep Red
  '#7F1D1D', // Dark Wine
  '#450A0A', // Dark Maroon
  '#000000', // Imperial Black
  '#1E3A8A', // Royal Navy
  '#24A1DE', // Telegram Blue
  '#065F46', // Emerald
  '#581C87', // Imperial Purple
  '#F59E0B', // Gold / Amber
  '#FFFFFF', // White
  '#64748B', // Slate
];

export const FlagCustomizerModal: React.FC<FlagCustomizerModalProps> = ({
  lang,
  onApplyFlag,
  onClose,
}) => {
  const isFa = lang === 'fa';
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Form State
  const [bannerStyle, setBannerStyle] = useState<FlagBannerStyle>('gonfalon-imperial');
  const [flagType, setFlagType] = useState<FlagCustomizerConfig['flagType']>('single');
  const [colors, setColors] = useState<string[]>(['#B91C1C']);
  const [borderColor, setBorderColor] = useState<string>('#500707');
  const [hasPole, setHasPole] = useState<boolean>(true);
  const [poleColor, setPoleColor] = useState<string>('#451A03');
  const [finialColor, setFinialColor] = useState<string>('#F59E0B');

  // Emblem State
  const [emblemType, setEmblemType] = useState<FlagCustomizerConfig['emblemSvgOrType']>('shahbaz');
  const [emblemColor, setEmblemColor] = useState<string>('#F59E0B');
  const [emblemText, setEmblemText] = useState<string>('کوروش بزرگ');
  const [uploadedImageDataUrl, setUploadedImageDataUrl] = useState<string | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [emblemScale, setEmblemScale] = useState<number>(100);
  const [emblemYOffset, setEmblemYOffset] = useState<number>(0);

  // Apply Preset
  const handleSelectPreset = (preset: typeof PRESET_FLAGS[0]) => {
    setBannerStyle(preset.bannerStyle);
    setColors([...preset.colors]);
    setBorderColor(preset.borderColor);
    setEmblemType(preset.emblem);
    setEmblemColor(preset.emblemColor);
  };

  const handleColorChange = (index: number, newColor: string) => {
    const updated = [...colors];
    updated[index] = newColor;
    setColors(updated);
  };

  // Upload ANY Image (PNG, JPG, SVG, WebP)
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadedFileName(file.name);

    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target?.result as string;
      if (dataUrl) {
        setUploadedImageDataUrl(dataUrl);
        setEmblemType('custom-image');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveUploadedImage = () => {
    setUploadedImageDataUrl(null);
    setUploadedFileName(null);
    setEmblemType('shahbaz');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleGenerateAndApply = () => {
    const anim = buildAnimatedFlagSticker({
      bannerStyle,
      flagType: bannerStyle === 'gonfalon-imperial' ? 'single' : flagType,
      colors,
      borderColor,
      hasPole,
      poleColor,
      poleFinialColor: finialColor,
      emblemSvgOrType: emblemType,
      emblemColor,
      emblemText,
      emblemImageDataUrl: uploadedImageDataUrl || undefined,
      emblemScale,
      emblemYOffset,
    });
    onApplyFlag(anim);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-slate-900 border border-slate-700/80 rounded-2xl w-full max-w-3xl shadow-2xl overflow-hidden flex flex-col my-auto max-h-[94vh] animate-in fade-in zoom-in-95 duration-150">
        
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 bg-slate-950/70">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-rose-600/30 to-amber-500/30 text-rose-400 border border-rose-500/40 flex items-center justify-center shadow-inner text-xl">
              🦅
            </div>
            <div>
              <h2 className="font-bold text-slate-100 text-sm flex items-center gap-2">
                {isFa ? 'استودیو ساخت درفش و پرچم اختصاصی با عکس دلخواه' : 'Custom Flag & Imperial Banner Studio'}
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40">
                  شهباز هخامنشی / لوگوی شخصی
                </span>
              </h2>
              <p className="text-xs text-slate-400">
                {isFa 
                  ? 'ساخت پرچم حماسی با لبه‌های قلعه‌ای ۵ دندانه، نشان شهباز زرین یا هر عکس و لوگوی دلخواه با انیمیشن موجی تلگرام' 
                  : 'Generate Imperial Gonfalon Banner with Shahbaz Falcon or any uploaded custom image with wave motion'}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1.5 rounded-xl hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 overflow-y-auto space-y-5 flex-1 text-slate-200">

          {/* Quick Presets Bar */}
          <div>
            <label className="text-xs font-semibold text-slate-400 mb-2 block flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              {isFa ? 'قالب‌های آماده برای شروع سریع:' : 'Fast Start Presets:'}
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              {PRESET_FLAGS.map((preset) => (
                <button
                  key={preset.id}
                  onClick={() => handleSelectPreset(preset)}
                  className="bg-slate-950/60 hover:bg-slate-800/80 border border-slate-800 hover:border-amber-500/50 rounded-xl p-2.5 flex items-center gap-2.5 text-right transition group"
                >
                  <span className="text-2xl group-hover:scale-110 transition-transform shrink-0">{preset.previewEmoji}</span>
                  <div className="overflow-hidden text-right">
                    <div className="text-xs font-bold text-slate-200 group-hover:text-amber-300 truncate">
                      {isFa ? preset.nameFa : preset.nameEn}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* 1. Flag & Banner Shape Style */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-slate-400 block">
              {isFa ? '۱. فرم و سبک ساختار درفش / پرچم:' : '1. Banner Shape & Style:'}
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                onClick={() => setBannerStyle('gonfalon-imperial')}
                className={`p-3.5 rounded-xl border text-xs font-medium flex items-center gap-3 transition text-start ${
                  bannerStyle === 'gonfalon-imperial'
                    ? 'bg-rose-950/40 border-rose-500/70 text-rose-200 shadow-md shadow-rose-950/50 ring-1 ring-rose-500/50'
                    : 'bg-slate-950/40 border-slate-800 text-slate-400 hover:bg-slate-800'
                }`}
              >
                <div className="w-12 h-14 bg-red-800 border-2 border-red-950 rounded-b-md relative flex items-center justify-center text-amber-300 font-bold text-sm shadow-inner shrink-0">
                  <div className="absolute -top-1.5 w-14 h-1.5 bg-amber-800 rounded" />
                  🦅
                </div>
                <div>
                  <div className="font-bold text-white text-xs flex items-center gap-1.5">
                    {isFa ? 'درفش حماسی شهباز (سپری ۵ لبه دندانه‌دار)' : 'Imperial Gonfalon Banner (5 Teeth)'}
                    <span className="text-[9px] bg-rose-500/30 text-rose-300 px-1.5 py-0.2 rounded font-mono">{isFa ? 'مطابق عکس' : 'Exact Match'}</span>
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    {isFa ? 'دقیقا مانند تصویر با ۵ لبه قلعه‌ای در پایین، حاشیه ضخیم و تیرک چوبی' : '5 crenellated teeth bottom, thick border, wood rod'}
                  </div>
                </div>
              </button>

              <button
                onClick={() => setBannerStyle('wavy-horizontal')}
                className={`p-3.5 rounded-xl border text-xs font-medium flex items-center gap-3 transition text-start ${
                  bannerStyle === 'wavy-horizontal'
                    ? 'bg-cyan-950/40 border-cyan-500/70 text-cyan-200 shadow-md shadow-cyan-950/50 ring-1 ring-cyan-500/50'
                    : 'bg-slate-950/40 border-slate-800 text-slate-400 hover:bg-slate-800'
                }`}
              >
                <div className="w-12 h-10 bg-cyan-700 border border-slate-700 rounded-sm relative flex items-center justify-center text-white shrink-0">
                  <div className="absolute -left-1.5 -top-1 w-1 h-12 bg-slate-400 rounded-full" />
                  ⭐
                </div>
                <div>
                  <div className="font-bold text-white text-xs">
                    {isFa ? 'پرچم مستطیلی مواج استاندارد' : 'Standard Flying Flag'}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    {isFa ? 'پرچم افقی شناور در باد با میله فلزی عمودی' : 'Horizontal flag waving in wind with vertical pole'}
                  </div>
                </div>
              </button>
            </div>
          </div>

          {/* 2. Emblem & Custom Photo Upload Section (Central Feature) */}
          <div className="space-y-3 bg-gradient-to-br from-slate-950/80 to-slate-900/80 border border-amber-500/30 rounded-2xl p-4 shadow-xl">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-amber-300 block flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-amber-400" />
                {isFa ? '۲. نماد یا بارگذاری عکس و لوگوی دلخواه شما:' : '2. Emblem or Upload Any Custom Photo:'}
              </label>
              {uploadedImageDataUrl && (
                <button
                  onClick={handleRemoveUploadedImage}
                  className="text-[11px] text-rose-400 hover:text-rose-300 flex items-center gap-1 hover:underline"
                >
                  <Trash2 className="w-3 h-3" />
                  {isFa ? 'حذف عکس آپلود شده' : 'Remove Photo'}
                </button>
              )}
            </div>

            {/* Emblem Choice Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
              {[
                { id: 'shahbaz', labelFa: 'شاهباز هخامنشی', labelEn: 'Shahbaz Falcon', icon: '🦅', desc: isFa ? 'مطابق عکس' : 'From image' },
                { id: 'custom-image', labelFa: 'عکس دلخواه شما', labelEn: 'Upload Photo', icon: '🖼️', desc: isFa ? 'هر عکسی' : 'Any photo' },
                { id: 'faravahar', labelFa: 'نشان فروهر', labelEn: 'Faravahar', icon: '👑', desc: isFa ? 'باستانی' : 'Ancient' },
                { id: 'star', labelFa: 'ستاره طلایی', labelEn: 'Golden Star', icon: '⭐', desc: isFa ? 'کلاسیک' : 'Star' },
                { id: 'text', labelFa: 'کتیبه و متن', labelEn: 'Custom Text', icon: '✍️', desc: isFa ? 'تایپ کنید' : 'Text' },
                { id: 'none', labelFa: 'بدون نماد', labelEn: 'None', icon: '🚫', desc: isFa ? 'خام' : 'Plain' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => {
                    setEmblemType(opt.id as any);
                    if (opt.id === 'custom-image' && !uploadedImageDataUrl) {
                      fileInputRef.current?.click();
                    }
                  }}
                  className={`p-2.5 rounded-xl border text-xs font-medium flex flex-col items-center gap-1 transition ${
                    emblemType === opt.id
                      ? 'bg-amber-500/20 border-amber-500/70 text-amber-200 shadow-md ring-1 ring-amber-500/40'
                      : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:bg-slate-800'
                  }`}
                >
                  <span className="text-xl">{opt.icon}</span>
                  <span className="font-bold text-slate-100">{isFa ? opt.labelFa : opt.labelEn}</span>
                  <span className="text-[9px] text-slate-500">{opt.desc}</span>
                </button>
              ))}
            </div>

            {/* Custom Photo Upload Dropzone if custom-image is selected */}
            {emblemType === 'custom-image' && (
              <div className="bg-slate-950/80 border-2 border-dashed border-amber-500/50 hover:border-amber-400 rounded-xl p-4 text-center transition cursor-pointer">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png, image/jpeg, image/jpg, image/webp, image/svg+xml"
                  onChange={handleImageUpload}
                  className="hidden"
                  id="flag-custom-photo-input"
                />
                
                {uploadedImageDataUrl ? (
                  <div className="flex items-center justify-center gap-4">
                    <div className="w-16 h-16 rounded-xl border-2 border-amber-400 bg-slate-900 overflow-hidden shadow-lg flex items-center justify-center p-1">
                      <img src={uploadedImageDataUrl} alt="Uploaded emblem" className="w-full h-full object-contain" />
                    </div>
                    <div className="text-start">
                      <div className="text-xs font-bold text-amber-300 flex items-center gap-1">
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        {isFa ? 'تصویر با موفقیت روی درفش قرار گرفت' : 'Photo loaded onto banner'}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate max-w-xs mt-0.5">
                        {uploadedFileName || 'custom-image.png'}
                      </div>
                      <button
                        onClick={() => fileInputRef.current?.click()}
                        className="text-[11px] text-cyan-400 hover:underline mt-1 block"
                      >
                        {isFa ? 'تغییر و انتخاب عکس دیگر' : 'Change photo'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <label htmlFor="flag-custom-photo-input" className="cursor-pointer block py-2">
                    <Upload className="w-8 h-8 text-amber-400 mx-auto mb-2" />
                    <div className="text-xs font-bold text-slate-200">
                      {isFa ? 'برای بارگذاری عکس یا لوگوی دلخواه کلیک کنید یا فایل را اینجا رها نمایید' : 'Click to upload any photo, logo, or image'}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-1">
                      {isFa ? 'پشتیبانی از فرمت‌های PNG، JPG، WebP، SVG' : 'Supports PNG, JPG, WebP, SVG'}
                    </div>
                  </label>
                )}
              </div>
            )}

            {/* Custom Text input */}
            {emblemType === 'text' && (
              <div className="flex items-center gap-2 pt-1">
                <input
                  type="text"
                  value={emblemText}
                  onChange={(e) => setEmblemText(e.target.value)}
                  placeholder={isFa ? 'متن کتیبه را بنویسید (مثلاً کوروش بزرگ، ایران، نام شما...)' : 'Enter banner text...'}
                  className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-slate-100 focus:outline-none focus:border-amber-500"
                />
              </div>
            )}

            {/* Emblem Controls (Scale & Y Offset) */}
            {emblemType !== 'none' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-800/80">
                <div>
                  <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
                    <span>{isFa ? 'اندازه و مقیاس نشان:' : 'Emblem Size:'}</span>
                    <span className="font-mono text-amber-400">{emblemScale}%</span>
                  </div>
                  <input
                    type="range"
                    min="40"
                    max="150"
                    value={emblemScale}
                    onChange={(e) => setEmblemScale(Number(e.target.value))}
                    className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-amber-500"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
                    <span>{isFa ? 'موقعیت عمودی روی پرچم:' : 'Vertical Offset:'}</span>
                    <span className="font-mono text-amber-400">{emblemYOffset > 0 ? `+${emblemYOffset}` : emblemYOffset} px</span>
                  </div>
                  <input
                    type="range"
                    min="-60"
                    max="60"
                    value={emblemYOffset}
                    onChange={(e) => setEmblemYOffset(Number(e.target.value))}
                    className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-amber-500"
                  />
                </div>
              </div>
            )}
          </div>

          {/* 3. Cloth & Border Colors */}
          <div className="space-y-3 bg-slate-950/40 border border-slate-800/80 rounded-xl p-3.5">
            <label className="text-xs font-semibold text-slate-300 block flex items-center justify-between">
              <span>{isFa ? '۳. رنگ پارچه و حاشیه درفش:' : '3. Cloth & Trim Colors:'}</span>
            </label>

            <div className="space-y-3">
              {/* Base Cloth Color */}
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-400 w-24">
                  {isFa ? 'رنگ پارچه:' : 'Cloth Color:'}
                </span>
                <input
                  type="color"
                  value={colors[0] || '#B91C1C'}
                  onChange={(e) => handleColorChange(0, e.target.value)}
                  className="w-8 h-8 rounded-lg border border-slate-700 bg-transparent cursor-pointer"
                />
                <div className="flex items-center gap-1 flex-wrap flex-1">
                  {POPULAR_COLORS.map((swatch) => (
                    <button
                      key={swatch}
                      onClick={() => handleColorChange(0, swatch)}
                      style={{ backgroundColor: swatch }}
                      className={`w-5 h-5 rounded-md border transition ${
                        (colors[0] || '').toLowerCase() === swatch.toLowerCase()
                          ? 'border-amber-400 scale-110 shadow-sm'
                          : 'border-slate-800 hover:scale-105'
                      }`}
                      title={swatch}
                    />
                  ))}
                </div>
              </div>

              {/* Border Trim Color */}
              {bannerStyle === 'gonfalon-imperial' && (
                <div className="flex items-center gap-2 pt-2 border-t border-slate-800/60">
                  <span className="text-xs text-slate-400 w-24">
                    {isFa ? 'رنگ حاشیه دور:' : 'Border Trim:'}
                  </span>
                  <input
                    type="color"
                    value={borderColor}
                    onChange={(e) => setBorderColor(e.target.value)}
                    className="w-8 h-8 rounded-lg border border-slate-700 bg-transparent cursor-pointer"
                  />
                  <div className="flex items-center gap-1 flex-wrap flex-1">
                    {['#500707', '#2A0404', '#000000', '#F59E0B', '#991B1B', '#E2E8F0'].map((swatch) => (
                      <button
                        key={swatch}
                        onClick={() => setBorderColor(swatch)}
                        style={{ backgroundColor: swatch }}
                        className={`w-5 h-5 rounded-md border transition ${
                          borderColor.toLowerCase() === swatch.toLowerCase()
                            ? 'border-amber-400 scale-110 shadow-sm'
                            : 'border-slate-800 hover:scale-105'
                        }`}
                        title={swatch}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 4. Pole & Hanging Rod Options */}
          <div className="flex items-center justify-between bg-slate-950/40 border border-slate-800/80 rounded-xl p-3.5">
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="hasPoleCheck"
                checked={hasPole}
                onChange={(e) => setHasPole(e.target.checked)}
                className="w-4 h-4 rounded text-amber-500 bg-slate-900 border-slate-700 focus:ring-0 cursor-pointer"
              />
              <label htmlFor="hasPoleCheck" className="text-xs text-slate-300 cursor-pointer select-none">
                {isFa 
                  ? 'نمایش تیرک چوبی نگهدارنده بالا با کلاهک‌های زرین' 
                  : 'Show wooden hanging rod with gold finials'}
              </label>
            </div>
          </div>

        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between px-5 py-4 border-t border-slate-800 bg-slate-950/80">
          <div className="text-xs text-slate-400 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>{isFa ? 'تولید استیکر متحرک با لایه‌های کاملاً باز و قابل ویرایش در بوم' : 'Outputs editable vector layers with Telegram TGS standard'}</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-400 hover:text-white rounded-xl transition hover:bg-slate-800"
            >
              {isFa ? 'انصراف' : 'Cancel'}
            </button>

            <button
              id="btn-apply-custom-flag"
              onClick={handleGenerateAndApply}
              className="px-5 py-2.5 text-xs font-bold text-slate-950 bg-gradient-to-r from-amber-400 to-rose-400 hover:from-amber-300 hover:to-rose-300 rounded-xl transition shadow-lg shadow-amber-950/50 flex items-center gap-1.5 active:scale-95"
            >
              <Check className="w-4 h-4" />
              {isFa ? 'ساخت و بارگذاری درفش در بوم' : 'Generate & Load Flag'}
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
