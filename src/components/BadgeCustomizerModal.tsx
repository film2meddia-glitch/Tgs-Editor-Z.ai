import React, { useState, useRef, useEffect } from 'react';
import { 
  BadgeCheck, 
  Sparkles, 
  X, 
  Upload, 
  Palette, 
  Type, 
  Check, 
  Sliders, 
  Layers, 
  Trash2, 
  Star, 
  Crown,
  Smile,
  ShieldCheck,
  FolderOpen,
  Download,
  Zap
} from 'lucide-react';
import { LottieAnimation } from '../types/tgs';
import { buildAnimatedBadgeSticker, BadgeCustomizerConfig, generateRosetteSvgPath } from '../utils/badgeGenerator';
import { packTGS, downloadFile } from '../utils/tgsConverter';
import { 
  PRESET_FONTS, 
  getSavedCustomFonts, 
  registerCustomFontFile, 
  removeCustomFont, 
  CustomFontItem, 
  initializePresetWebFonts 
} from '../utils/fontManager';

interface BadgeCustomizerModalProps {
  lang: 'fa' | 'en';
  onApplyBadge: (animation: LottieAnimation) => void;
  onClose: () => void;
}

const BADGE_PRESETS = [
  {
    id: 'telegram-official',
    nameFa: 'تیک آبی رسمی تلگرام',
    nameEn: 'Official Telegram Blue',
    badgeColor: '#24A1DE',
    checkmarkColor: '#FFFFFF',
    badgeShape: 'rosette-8' as const,
    centerSymbolType: 'check' as const,
    captionText: 'VERIFIED',
    hasCaptionText: false,
    previewEmoji: '🔷',
  },
  {
    id: 'gold-vip',
    nameFa: 'نشان طلایی پریمیوم (VIP)',
    nameEn: 'Imperial VIP Gold',
    badgeColor: '#D4AF37',
    checkmarkColor: '#FFFFFF',
    badgeShape: 'rosette-12' as const,
    centerSymbolType: 'check' as const,
    captionText: 'VIP MEMBER',
    hasCaptionText: true,
    previewEmoji: '🥇',
  },
  {
    id: 'silver-chrome',
    nameFa: 'نشان نقره‌ای کروم (Silver)',
    nameEn: 'Silver Chrome Badge',
    badgeColor: '#94A3B8',
    checkmarkColor: '#FFFFFF',
    badgeShape: 'rosette-12' as const,
    centerSymbolType: 'check' as const,
    captionText: 'SILVER VIP',
    hasCaptionText: true,
    previewEmoji: '🥈',
  },
  {
    id: 'rose-gold-luxury',
    nameFa: 'نشان رزگلد لوکس (Rose Gold)',
    nameEn: 'Luxury Rose Gold',
    badgeColor: '#E11D48',
    checkmarkColor: '#FFE4E6',
    badgeShape: 'rosette-12' as const,
    centerSymbolType: 'star' as const,
    captionText: 'LUXURY ✨',
    hasCaptionText: true,
    previewEmoji: '🌸',
  },
  {
    id: 'bronze-medal',
    nameFa: 'نشان برنزی ویژه (Bronze)',
    nameEn: 'Antique Bronze Badge',
    badgeColor: '#CD7F32',
    checkmarkColor: '#FEF3C7',
    badgeShape: 'shield-hex' as const,
    centerSymbolType: 'check' as const,
    captionText: 'PRO',
    hasCaptionText: true,
    previewEmoji: '🥉',
  },
  {
    id: 'crimson-special',
    nameFa: 'نشان سرخ کانال ویژه',
    nameEn: 'Crimson Official',
    badgeColor: '#EF4444',
    checkmarkColor: '#FFFFFF',
    badgeShape: 'rosette-8' as const,
    centerSymbolType: 'check' as const,
    captionText: 'تایید رسمی',
    hasCaptionText: true,
    previewEmoji: '🔴',
  },
  {
    id: 'emerald-admin',
    nameFa: 'تیک سبز زمردی مدیر / ادمین',
    nameEn: 'Emerald Admin Tick',
    badgeColor: '#10B981',
    checkmarkColor: '#FFFFFF',
    badgeShape: 'rosette-8' as const,
    centerSymbolType: 'check' as const,
    captionText: 'ADMIN',
    hasCaptionText: true,
    previewEmoji: '🟢',
  },
  {
    id: 'purple-creator',
    nameFa: 'نشان بنفش آرتیست و سازنده',
    nameEn: 'Purple Creator Badge',
    badgeColor: '#8B5CF6',
    checkmarkColor: '#FDE047',
    badgeShape: 'rosette-12' as const,
    centerSymbolType: 'star' as const,
    captionText: 'CREATOR ✨',
    hasCaptionText: true,
    previewEmoji: '🟣',
  },
  {
    id: 'black-onyx',
    nameFa: 'نشان مشکی لوکس (Onyx)',
    nameEn: 'Luxury Onyx Black',
    badgeColor: '#0F172A',
    checkmarkColor: '#38BDF8',
    badgeShape: 'shield-hex' as const,
    centerSymbolType: 'check' as const,
    captionText: 'OFFICIAL',
    hasCaptionText: true,
    previewEmoji: '⚫',
  },
];

const COLOR_SWATCHES = [
  '#D4AF37', // Royal 24K Gold
  '#FFD700', // Bright Gold
  '#C0C0C0', // Sterling Silver
  '#94A3B8', // Metallic Chrome Silver
  '#E2E8F0', // Platinum
  '#CD7F32', // Metallic Bronze
  '#B87333', // Copper
  '#E6A4B4', // Rose Gold
  '#24A1DE', // Telegram Blue
  '#0088CC', // Darker Telegram
  '#F59E0B', // Amber / Gold
  '#EF4444', // Crimson Red
  '#B91C1C', // Imperial Red
  '#10B981', // Emerald Green
  '#8B5CF6', // Purple
  '#EC4899', // Pink
  '#0F172A', // Midnight Black
  '#FFFFFF', // White
];

export const BadgeCustomizerModal: React.FC<BadgeCustomizerModalProps> = ({
  lang,
  onApplyBadge,
  onClose,
}) => {
  const isFa = lang === 'fa';
  const fontFileInputRef = useRef<HTMLInputElement>(null);

  // Initialize Fonts
  const [customFonts, setCustomFonts] = useState<CustomFontItem[]>([]);
  const [isUploadingFont, setIsUploadingFont] = useState<boolean>(false);
  const [fontUploadMessage, setFontUploadMessage] = useState<string | null>(null);

  useEffect(() => {
    initializePresetWebFonts();
    setCustomFonts(getSavedCustomFonts());
  }, []);

  // Form State
  const [badgeShape, setBadgeShape] = useState<BadgeCustomizerConfig['badgeShape']>('rosette-8');
  const [badgeColor, setBadgeColor] = useState<string>('#24A1DE');
  const [checkmarkColor, setCheckmarkColor] = useState<string>('#FFFFFF');
  const [centerSymbolType, setCenterSymbolType] = useState<BadgeCustomizerConfig['centerSymbolType']>('check');
  const [centerMonogramText, setCenterMonogramText] = useState<string>('T');
  
  // Text Options
  const [hasCaptionText, setHasCaptionText] = useState<boolean>(true);
  const [captionText, setCaptionText] = useState<string>('تایید شده (Verified)');
  const [captionPosition, setCaptionPosition] = useState<'below' | 'inside'>('below');
  const [captionFontSize, setCaptionFontSize] = useState<number>(38);
  const [captionFontColor, setCaptionFontColor] = useState<string>('#FFFFFF');
  const [captionStrokeColor, setCaptionStrokeColor] = useState<string>('#000000');
  const [captionStrokeWidth, setCaptionStrokeWidth] = useState<number>(3);
  const [selectedFontFamily, setSelectedFontFamily] = useState<string>("'Vazirmatn', Arial, sans-serif");

  // Transform & Animation
  const [badgeScale, setBadgeScale] = useState<number>(100);
  const [badgePosY, setBadgePosY] = useState<number>(0);
  const [animationStyle, setAnimationStyle] = useState<BadgeCustomizerConfig['animationStyle']>('bounce-pop');

  // Handle Font Upload from mobile or PC (.ttf, .otf, .woff, .woff2)
  const handleFontFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploadingFont(true);
    setFontUploadMessage(null);

    try {
      const newFont = await registerCustomFontFile(file);
      const updatedList = getSavedCustomFonts();
      setCustomFonts(updatedList);
      setSelectedFontFamily(`'${newFont.name}', sans-serif`);
      setFontUploadMessage(isFa ? `فونت "${newFont.name}" با موفقیت بارگذاری و اعمال شد!` : `Font "${newFont.name}" uploaded successfully!`);
    } catch (err: any) {
      setFontUploadMessage(isFa ? `خطا در بارگذاری فونت: ${err.message || 'فایل نامعتبر است'}` : `Font error: ${err.message}`);
    } finally {
      setIsUploadingFont(false);
      if (fontFileInputRef.current) {
        fontFileInputRef.current.value = '';
      }
    }
  };

  const handleDeleteFont = (fontId: string, fontName: string, ev: React.MouseEvent) => {
    ev.stopPropagation();
    const updated = removeCustomFont(fontId);
    setCustomFonts(updated);
    if (selectedFontFamily.includes(fontName)) {
      setSelectedFontFamily("'Vazirmatn', Arial, sans-serif");
    }
  };

  // Apply Preset
  const handleSelectPreset = (preset: typeof BADGE_PRESETS[0]) => {
    setBadgeColor(preset.badgeColor);
    setCheckmarkColor(preset.checkmarkColor);
    setBadgeShape(preset.badgeShape);
    setCenterSymbolType(preset.centerSymbolType);
    setHasCaptionText(preset.hasCaptionText);
    if (preset.captionText) {
      setCaptionText(preset.captionText);
    }
  };

  const handleGenerateAndApply = () => {
    const animation = buildAnimatedBadgeSticker({
      badgeShape,
      badgeColor,
      checkmarkColor,
      hasCheckmark: centerSymbolType === 'check',
      centerSymbolType,
      centerMonogramText,
      hasCaptionText,
      captionText,
      captionPosition,
      captionFontSize,
      captionFontColor,
      captionFontFamily: selectedFontFamily,
      captionStrokeColor,
      captionStrokeWidth,
      badgeScale,
      badgePosY,
      animationStyle,
    });

    onApplyBadge(animation);
    onClose();
  };

  const handleDirectDownloadTGS = () => {
    try {
      const animation = buildAnimatedBadgeSticker({
        badgeShape,
        badgeColor,
        checkmarkColor,
        hasCheckmark: centerSymbolType === 'check',
        centerSymbolType,
        centerMonogramText,
        hasCaptionText,
        captionText,
        captionPosition,
        captionFontSize,
        captionFontColor,
        captionFontFamily: selectedFontFamily,
        captionStrokeColor,
        captionStrokeWidth,
        badgeScale,
        badgePosY,
        animationStyle,
      });

      const compressed = packTGS(animation, 9);
      const filename = `telegram_badge_${Date.now()}.tgs`;
      downloadFile(compressed, filename, 'application/x-tgsticker');
    } catch (e: any) {
      console.error('Download error:', e);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-slate-900 border border-slate-700/80 rounded-2xl w-full max-w-3xl shadow-2xl overflow-hidden flex flex-col my-auto max-h-[94vh] animate-in fade-in zoom-in-95 duration-150">
        
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 bg-slate-950/70">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-cyan-500/20 to-blue-600/30 text-cyan-400 border border-cyan-500/40 flex items-center justify-center shadow-inner">
              <BadgeCheck className="w-6 h-6 text-cyan-400" />
            </div>
            <div>
              <h2 className="font-bold text-slate-100 text-sm flex items-center gap-2">
                {isFa ? 'استودیو ساخت تیک تایید و نشان اختصاصی با رنگ و فونت دلخواه' : 'Telegram Verified Badge & Monogram Studio'}
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/40">
                  ۵۱۲×۵۱۲ TGS
                </span>
              </h2>
              <p className="text-xs text-slate-400">
                {isFa 
                  ? 'شخصی‌سازی کامل رنگ تیک، نشان، نوشتن متن روی تیک و آپلود فونت از گوشی' 
                  : 'Customize badge color, symbol, add caption text and upload custom fonts from mobile'}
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

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-5 flex-1 text-slate-200">

          {/* Quick Presets Bar */}
          <div>
            <label className="text-xs font-semibold text-slate-400 mb-2 block flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              {isFa ? 'قالب‌های سریع نشان تایید:' : 'Quick Badge Presets:'}
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
              {BADGE_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  onClick={() => handleSelectPreset(preset)}
                  className="bg-slate-950/60 hover:bg-slate-800/80 border border-slate-800 hover:border-cyan-500/50 rounded-xl p-2.5 flex flex-col items-center gap-1 text-center transition group"
                >
                  <span className="text-2xl group-hover:scale-110 transition-transform">{preset.previewEmoji}</span>
                  <span className="text-[11px] font-bold text-slate-200 group-hover:text-cyan-300 truncate w-full">
                    {isFa ? preset.nameFa : preset.nameEn}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Live Mini Preview Box */}
          <div className="bg-slate-950/90 border border-cyan-500/30 rounded-2xl p-4 flex flex-col items-center justify-center text-center shadow-inner relative overflow-hidden">
            <div className="absolute top-2 end-3 text-[10px] text-slate-500 font-mono">
              {isFa ? 'پیش‌نمایش زنده رنگ و متن' : 'Live Preview'}
            </div>

            <div className="flex flex-col items-center justify-center py-2 animate-bounce-subtle">
              {/* Badge Visual Vector SVG (Telegram Rosette 8-petal / 12-petal / Shield / Circle) */}
              <div className="relative flex items-center justify-center filter drop-shadow-2xl">
                <svg 
                  viewBox="-130 -130 260 260" 
                  className="w-24 h-24 sm:w-28 sm:h-28 transition-all duration-200"
                >
                  {/* Rosette or Shape Base */}
                  {badgeShape === 'smooth-circle' ? (
                    <circle 
                      cx="0" 
                      cy="0" 
                      r="110" 
                      fill={badgeColor} 
                      stroke={badgeColor.toUpperCase() === '#FFFFFF' ? '#94A3B8' : 'none'} 
                      strokeWidth="2" 
                    />
                  ) : (
                    <path 
                      d={generateRosetteSvgPath(
                        badgeShape === 'rosette-8' ? 8 : (badgeShape === 'rosette-12' ? 12 : 6),
                        badgeShape === 'rosette-8' ? 112 : (badgeShape === 'rosette-12' ? 114 : 115),
                        badgeShape === 'rosette-8' ? 90 : (badgeShape === 'rosette-12' ? 98 : 102),
                        badgeShape === 'shield-hex' ? 0.35 : 0.48
                      )}
                      fill={badgeColor}
                      stroke={badgeColor.toUpperCase() === '#FFFFFF' ? '#94A3B8' : 'none'}
                      strokeWidth="2"
                    />
                  )}

                  {/* Center Symbol (Check / Star / Crown / Monogram) */}
                  {centerSymbolType === 'check' && (
                    <path 
                      d="M -36 6 L -10 32 L 38 -20" 
                      fill="none" 
                      stroke={checkmarkColor} 
                      strokeWidth="18" 
                      strokeLinecap="round" 
                      strokeLinejoin="round" 
                    />
                  )}
                  {centerSymbolType === 'star' && (
                    <polygon
                      points="0,-48 14,-15 48,-15 20,6 31,40 0,20 -31,40 -20,6 -48,-15 -14,-15"
                      fill={checkmarkColor}
                    />
                  )}
                  {centerSymbolType === 'crown' && (
                    <path
                      d="M -35 20 L -45 -15 L -15 0 L 0 -30 L 15 0 L 45 -15 L 35 20 Z"
                      fill={checkmarkColor}
                    />
                  )}
                  {centerSymbolType === 'custom-monogram' && (
                    <text
                      x="0"
                      y="14"
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fill={checkmarkColor}
                      fontSize="56"
                      fontWeight="900"
                      fontFamily="sans-serif"
                    >
                      {centerMonogramText || 'T'}
                    </text>
                  )}
                </svg>
              </div>

              {/* Text Caption Live Preview */}
              {hasCaptionText && captionText.trim() && (
                <div 
                  className="mt-3 text-base font-bold transition-all px-3 py-1 rounded max-w-sm truncate"
                  style={{
                    color: captionFontColor,
                    fontFamily: selectedFontFamily,
                    textShadow: captionStrokeWidth > 0 ? `0 0 4px ${captionStrokeColor}, 0 0 2px ${captionStrokeColor}` : 'none',
                  }}
                >
                  {captionText}
                </div>
              )}
            </div>
          </div>

          {/* 1. Color Customization Section (Main Request) */}
          <div className="space-y-4 bg-slate-950/60 border border-slate-800/80 rounded-2xl p-4">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-cyan-300 block flex items-center gap-1.5">
                <Palette className="w-4 h-4 text-cyan-400" />
                {isFa ? '۱. تنظیم و تغییر رنگ تیک و نماد به هر رنگ دلخواه:' : '1. Badge & Checkmark Color Settings:'}
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Badge Background Color */}
              <div className="space-y-2 bg-slate-900/80 p-3 rounded-xl border border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-200">
                    {isFa ? 'رنگ بدنه و پس‌زمینه نشان:' : 'Badge Base Color:'}
                  </span>
                  <span className="text-[11px] font-mono text-cyan-400 uppercase" dir="ltr">{badgeColor}</span>
                </div>

                <div className="flex items-center gap-2.5" dir="ltr">
                  <input
                    type="color"
                    value={badgeColor}
                    onChange={(e) => setBadgeColor(e.target.value)}
                    className="w-10 h-10 rounded-xl border border-slate-700 bg-transparent cursor-pointer shrink-0"
                  />
                  <input
                    type="text"
                    value={badgeColor}
                    onChange={(e) => setBadgeColor(e.target.value)}
                    className="flex-1 bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-200 uppercase"
                  />
                </div>

                <div className="flex gap-1.5 flex-wrap pt-1">
                  {COLOR_SWATCHES.map((swatch) => (
                    <button
                      key={swatch}
                      onClick={() => setBadgeColor(swatch)}
                      style={{ backgroundColor: swatch }}
                      className={`w-5 h-5 rounded-md border transition ${
                        badgeColor.toLowerCase() === swatch.toLowerCase()
                          ? 'border-cyan-400 scale-125 shadow-md'
                          : 'border-slate-800 hover:scale-110'
                      }`}
                      title={swatch}
                    />
                  ))}
                </div>
              </div>

              {/* Checkmark Symbol Color */}
              <div className="space-y-2 bg-slate-900/80 p-3 rounded-xl border border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-200">
                    {isFa ? 'رنگ علامت تیک / ستاره در مرکز:' : 'Center Checkmark Color:'}
                  </span>
                  <span className="text-[11px] font-mono text-cyan-400 uppercase" dir="ltr">{checkmarkColor}</span>
                </div>

                <div className="flex items-center gap-2.5" dir="ltr">
                  <input
                    type="color"
                    value={checkmarkColor}
                    onChange={(e) => setCheckmarkColor(e.target.value)}
                    className="w-10 h-10 rounded-xl border border-slate-700 bg-transparent cursor-pointer shrink-0"
                  />
                  <input
                    type="text"
                    value={checkmarkColor}
                    onChange={(e) => setCheckmarkColor(e.target.value)}
                    className="flex-1 bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-200 uppercase"
                  />
                </div>

                <div className="flex gap-1.5 flex-wrap pt-1">
                  {['#FFFFFF', '#000000', '#F59E0B', '#38BDF8', '#10B981', '#EF4444', '#E2E8F0'].map((swatch) => (
                    <button
                      key={swatch}
                      onClick={() => setCheckmarkColor(swatch)}
                      style={{ backgroundColor: swatch }}
                      className={`w-5 h-5 rounded-md border transition ${
                        checkmarkColor.toLowerCase() === swatch.toLowerCase()
                          ? 'border-cyan-400 scale-125 shadow-md'
                          : 'border-slate-800 hover:scale-110'
                      }`}
                      title={swatch}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Badge Shape & Symbol Selector */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <div>
                <label className="text-[11px] text-slate-400 block mb-1.5">
                  {isFa ? 'فرم هندسی لبه‌های نشان:' : 'Badge Outer Geometry:'}
                </label>
                <div className="grid grid-cols-4 gap-1.5">
                  {[
                    { id: 'rosette-8', label: isFa ? '۸ پره تلگرام' : '8-Star Rosette', icon: '✦' },
                    { id: 'rosette-12', label: isFa ? '۱۲ پره سلطنتی' : '12-Star VIP', icon: '❂' },
                    { id: 'shield-hex', label: isFa ? 'سپری امنیتی' : 'Shield', icon: '⬢' },
                    { id: 'smooth-circle', label: isFa ? 'دایره ساده' : 'Circle', icon: '●' },
                  ].map((s) => (
                    <button
                      key={s.id}
                      onClick={() => setBadgeShape(s.id as any)}
                      className={`py-2 px-1.5 rounded-xl border text-[11px] font-medium flex flex-col items-center justify-center gap-0.5 transition ${
                        badgeShape === s.id
                          ? 'bg-cyan-500/25 border-cyan-400 text-cyan-300 font-bold shadow-md shadow-cyan-950'
                          : 'bg-slate-900/90 border-slate-800 text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                      }`}
                    >
                      <span className="text-base">{s.icon}</span>
                      <span className="truncate w-full text-center">{s.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-[11px] text-slate-400 block mb-1.5">
                  {isFa ? 'نماد یا حرف داخل تیک:' : 'Center Symbol:'}
                </label>
                <div className="grid grid-cols-4 gap-1.5">
                  {[
                    { id: 'check', label: isFa ? 'تیک' : 'Check', icon: '✓' },
                    { id: 'star', label: isFa ? 'ستاره' : 'Star', icon: '★' },
                    { id: 'crown', label: isFa ? 'تاج' : 'Crown', icon: '👑' },
                    { id: 'custom-monogram', label: isFa ? 'حرف/عدد' : 'Letter', icon: '✍️' },
                  ].map((s) => (
                    <button
                      key={s.id}
                      onClick={() => setCenterSymbolType(s.id as any)}
                      className={`py-1.5 px-2 rounded-lg border text-xs font-medium flex items-center justify-center gap-1 transition ${
                        centerSymbolType === s.id
                          ? 'bg-cyan-500/20 border-cyan-500/80 text-cyan-300 font-bold'
                          : 'bg-slate-900 border-slate-800 text-slate-400 hover:bg-slate-800'
                      }`}
                    >
                      <span>{s.icon}</span>
                      <span>{s.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {centerSymbolType === 'custom-monogram' && (
              <div className="pt-2">
                <input
                  type="text"
                  maxLength={4}
                  value={centerMonogramText}
                  onChange={(e) => setCenterMonogramText(e.target.value)}
                  placeholder={isFa ? 'حرف یا نماد مرکز (مثلاً V، M، VIP)...' : 'Monogram (e.g. V, VIP)...'}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2 text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
                />
              </div>
            )}
          </div>

          {/* 2. Text & Font Customization with Upload from Phone (Core Request) */}
          <div className="space-y-4 bg-gradient-to-br from-slate-950/90 to-slate-900/90 border border-amber-500/30 rounded-2xl p-4 shadow-xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="hasCaptionCheck"
                  checked={hasCaptionText}
                  onChange={(e) => setHasCaptionText(e.target.checked)}
                  className="w-4 h-4 rounded text-cyan-500 bg-slate-900 border-slate-700 cursor-pointer"
                />
                <label htmlFor="hasCaptionCheck" className="text-xs font-bold text-amber-300 cursor-pointer flex items-center gap-1.5 select-none">
                  <Type className="w-4 h-4 text-amber-400" />
                  {isFa ? '۲. نوشتن متن روی نشان با فونت دلخواه (یا فونت گوشی):' : '2. Add Custom Text & Custom Fonts:'}
                </label>
              </div>

              {/* Hidden File Input for Custom Font Upload */}
              <input
                ref={fontFileInputRef}
                type="file"
                accept=".ttf,.otf,.woff,.woff2,font/ttf,font/otf,font/woff,font/woff2"
                onChange={handleFontFileUpload}
                className="hidden"
                id="modal-font-upload-input"
              />

              <button
                type="button"
                onClick={() => fontFileInputRef.current?.click()}
                disabled={isUploadingFont}
                className="px-3 py-1.5 bg-gradient-to-r from-amber-500/20 to-cyan-500/20 hover:from-amber-500/30 hover:to-cyan-500/30 text-amber-300 border border-amber-500/50 rounded-xl text-xs font-bold flex items-center gap-1.5 transition active:scale-95 shadow-sm"
              >
                <Upload className="w-3.5 h-3.5 text-amber-400" />
                <span>{isFa ? '📱 آپلود فونت از گوشی' : 'Upload Font from Phone'}</span>
              </button>
            </div>

            {fontUploadMessage && (
              <div className="text-[11px] text-emerald-300 bg-emerald-950/60 border border-emerald-500/40 rounded-xl p-2.5 flex items-center gap-2 animate-in fade-in">
                <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{fontUploadMessage}</span>
              </div>
            )}

            {hasCaptionText && (
              <div className="space-y-3 pt-1">
                {/* Text input */}
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">
                    {isFa ? 'متن / عنوان نشان (نام کانال، یوزرنیم، تایید هویت...):' : 'Sticker Caption / Channel Name:'}
                  </label>
                  <input
                    type="text"
                    value={captionText}
                    onChange={(e) => setCaptionText(e.target.value)}
                    placeholder={isFa ? 'مثلاً @MyChannel یا تایید شده یا VIP...' : 'Type text here...'}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-slate-100 focus:outline-none focus:border-amber-500 font-sans"
                  />
                </div>

                {/* Font Selector Grid */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-slate-300">
                    <span className="font-semibold">{isFa ? 'انتخاب فونت (شامل فونت‌های آپلود شده):' : 'Select Font Family:'}</span>
                    <span className="text-[10px] text-amber-400/90 font-mono">
                      {customFonts.length > 0 ? (isFa ? `${customFonts.length} فونت اختصاصی ذخیره شده` : `${customFonts.length} custom fonts`) : ''}
                    </span>
                  </div>

                  {/* Uploaded custom fonts section if any */}
                  {customFonts.length > 0 && (
                    <div className="space-y-1 bg-slate-950/70 p-2.5 rounded-xl border border-amber-500/40">
                      <span className="text-[10px] text-amber-300 font-bold block mb-1">
                        {isFa ? '🏷️ فونت‌های آپلود شده توسط شما از گوشی:' : '🏷️ Your Uploaded Phone Fonts:'}
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {customFonts.map((font) => {
                          const isSelected = selectedFontFamily.includes(font.name);
                          return (
                            <div
                              key={font.id}
                              onClick={() => setSelectedFontFamily(`'${font.name}', sans-serif`)}
                              className={`p-2 rounded-lg border text-xs flex items-center justify-between cursor-pointer transition ${
                                isSelected
                                  ? 'bg-amber-500/20 border-amber-500 text-amber-200 font-bold shadow'
                                  : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800'
                              }`}
                            >
                              <span style={{ fontFamily: font.name }} className="truncate">
                                {font.name}
                              </span>
                              <button
                                onClick={(ev) => handleDeleteFont(font.id, font.name, ev)}
                                className="text-slate-500 hover:text-red-400 p-0.5 transition"
                                title={isFa ? 'حذف این فونت' : 'Delete Font'}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Standard Built-in Fonts */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 pt-1">
                    {PRESET_FONTS.map((font) => {
                      const isSelected = selectedFontFamily === font.fontFamily;
                      return (
                        <button
                          key={font.id}
                          type="button"
                          onClick={() => setSelectedFontFamily(font.fontFamily)}
                          className={`p-2 rounded-lg border text-xs text-start transition flex flex-col gap-0.5 ${
                            isSelected
                              ? 'bg-cyan-500/20 border-cyan-500 text-cyan-200 font-bold shadow'
                              : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800'
                          }`}
                        >
                          <span className="font-bold text-[11px] truncate text-slate-100">
                            {isFa ? font.labelFa : font.labelEn}
                          </span>
                          <span 
                            style={{ fontFamily: font.fontFamily }} 
                            className="text-[11px] text-slate-400 truncate"
                          >
                            {font.previewText || 'استیکر تلگرام'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Font Size & Text Colors */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                  <div>
                    <div className="flex justify-between items-center text-[11px] text-slate-400 mb-1">
                      <span>{isFa ? 'اندازه فونت متن:' : 'Font Size:'}</span>
                      <span className="font-mono text-amber-400">{captionFontSize}px</span>
                    </div>
                    <input
                      type="range"
                      min="20"
                      max="72"
                      value={captionFontSize}
                      onChange={(e) => setCaptionFontSize(Number(e.target.value))}
                      className="w-full h-1.5 bg-slate-800 rounded-lg cursor-pointer accent-amber-500"
                    />
                  </div>

                  <div>
                    <span className="text-[11px] text-slate-400 block mb-1">
                      {isFa ? 'رنگ متن (Fill):' : 'Text Color:'}
                    </span>
                    <div className="flex items-center gap-1.5" dir="ltr">
                      <input
                        type="color"
                        value={captionFontColor}
                        onChange={(e) => setCaptionFontColor(e.target.value)}
                        className="w-8 h-8 rounded-lg border border-slate-700 bg-transparent cursor-pointer shrink-0"
                      />
                      <input
                        type="text"
                        value={captionFontColor}
                        onChange={(e) => setCaptionFontColor(e.target.value)}
                        className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs font-mono text-slate-200 uppercase"
                      />
                    </div>
                  </div>

                  <div>
                    <span className="text-[11px] text-slate-400 block mb-1">
                      {isFa ? 'خط دور متن (Outline):' : 'Text Outline:'}
                    </span>
                    <div className="flex items-center gap-1.5" dir="ltr">
                      <input
                        type="color"
                        value={captionStrokeColor}
                        onChange={(e) => setCaptionStrokeColor(e.target.value)}
                        className="w-8 h-8 rounded-lg border border-slate-700 bg-transparent cursor-pointer shrink-0"
                      />
                      <input
                        type="range"
                        min="0"
                        max="8"
                        value={captionStrokeWidth}
                        onChange={(e) => setCaptionStrokeWidth(Number(e.target.value))}
                        className="flex-1 h-1.5 bg-slate-800 rounded-lg cursor-pointer accent-amber-500"
                      />
                    </div>
                  </div>
                </div>

              </div>
            )}
          </div>

          {/* 3. Animation Style Selector */}
          <div className="space-y-2 bg-slate-950/40 border border-slate-800/80 rounded-xl p-3.5">
            <label className="text-xs font-semibold text-slate-300 block">
              {isFa ? '۳. سبک انیمیشن و حرکت استیکر تلگرام:' : '3. Animation Motion Style:'}
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {[
                { id: 'bounce-pop', labelFa: 'پرش و باز شدن (Pop)', labelEn: 'Bounce Pop', icon: '⚡' },
                { id: 'pulse', labelFa: 'تپش نوری (Pulse)', labelEn: 'Pulse Heartbeat', icon: '💓' },
                { id: 'float-breathe', labelFa: 'شناور در فضا', labelEn: 'Smooth Float', icon: '🌊' },
                { id: 'sparkle-spin', labelFa: 'چرخش درخشان', labelEn: 'Sparkle Spin', icon: '✨' },
                { id: 'static', labelFa: 'ثابت بدون حرکت', labelEn: 'Static', icon: '🛑' },
              ].map((a) => (
                <button
                  key={a.id}
                  onClick={() => setAnimationStyle(a.id as any)}
                  className={`p-2.5 rounded-xl border text-xs font-medium flex flex-col items-center gap-1 transition ${
                    animationStyle === a.id
                      ? 'bg-cyan-500/20 border-cyan-500/80 text-cyan-200 shadow-md font-bold'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:bg-slate-800'
                  }`}
                >
                  <span className="text-lg">{a.icon}</span>
                  <span className="text-[10px] text-center">{isFa ? a.labelFa : a.labelEn}</span>
                </button>
              ))}
            </div>
          </div>

        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-5 py-4 border-t border-slate-800 bg-slate-950/80">
          <div className="text-xs text-slate-400 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
            <span>{isFa ? 'لایه‌های وکتور کاملاً باز و قابل ویرایش در بوم استیکر' : 'Editable vector layers with Telegram TGS standard'}</span>
          </div>

          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
            <button
              onClick={onClose}
              className="px-3 py-2 text-xs font-medium text-slate-400 hover:text-white rounded-xl transition hover:bg-slate-800"
            >
              {isFa ? 'انصراف' : 'Cancel'}
            </button>

            <button
              id="btn-direct-download-badge"
              onClick={handleDirectDownloadTGS}
              className="px-3.5 py-2 text-xs font-bold text-cyan-300 bg-cyan-950/80 hover:bg-cyan-900 border border-cyan-500/60 rounded-xl transition flex items-center gap-1.5 active:scale-95 shadow-md"
              title={isFa ? 'دانلود مستقیم فایل TGS بدون نیاز به باز کردن بوم' : 'Download .tgs directly'}
            >
              <Download className="w-3.5 h-3.5 text-cyan-400" />
              <span>{isFa ? 'دانلود مستقیم TGS' : 'Download TGS'}</span>
            </button>

            <button
              id="btn-apply-custom-badge"
              onClick={handleGenerateAndApply}
              className="px-4 py-2 text-xs font-bold text-slate-950 bg-gradient-to-r from-cyan-400 via-blue-400 to-amber-300 hover:from-cyan-300 hover:to-amber-200 rounded-xl transition shadow-lg shadow-cyan-950/50 flex items-center gap-1.5 active:scale-95"
            >
              <Check className="w-4 h-4" />
              {isFa ? 'بارگذاری در بوم' : 'Load into Canvas'}
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
