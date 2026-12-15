import React, { useState, useRef } from 'react';
import { 
  Palette, 
  X, 
  Check, 
  RefreshCw, 
  Sparkles, 
  Image as ImageIcon, 
  Upload, 
  Pipette, 
  Flag, 
  SunMedium, 
  Moon, 
  Layers, 
  Plus, 
  Trash2, 
  Sliders, 
  ArrowUpDown,
  Zap
} from 'lucide-react';
import { LottieAnimation } from '../types/tgs';
import { 
  extractColorsFromLottie, 
  replaceColorsInLottie, 
  ExtractedColor,
  applyMultiColorPaletteToLottie,
  generateShadingRamp,
  createMultiColorRamp,
  adjustColorBrightness,
  getColorLuminance
} from '../utils/tgsConverter';
import { extractPaletteFromImage, PRESET_GALLERY_IMAGES } from '../utils/imagePaletteExtractor';

interface ColorPaletteRecolorProps {
  lang: 'fa' | 'en';
  lottieData: LottieAnimation;
  onApplyRecolor: (updated: LottieAnimation) => void;
  onClose: () => void;
}

interface FlagTheme {
  id: string;
  nameFa: string;
  nameEn: string;
  emoji: string;
  colors: string[];
}

interface ColorTheme {
  id: string;
  nameFa: string;
  nameEn: string;
  emoji?: string;
  category: 'metallic' | 'gradient' | 'modern' | 'vintage';
  colors: string[];
}

const PRESET_METALLIC_THEMES: ColorTheme[] = [
  {
    id: 'royal-gold-24k',
    nameFa: 'طلایی سلطنتی ۲۴ عیار (Gold 24K)',
    nameEn: 'Royal 24K Gold',
    emoji: '🥇',
    category: 'metallic',
    colors: ['#5C3A00', '#9E6B00', '#D4AF37', '#FACC15', '#FFFBEB']
  },
  {
    id: 'silver-chrome',
    nameFa: 'نقره‌ای آینه‌ای و کروم (Silver)',
    nameEn: 'Mirror Silver Chrome',
    emoji: '🥈',
    category: 'metallic',
    colors: ['#1E293B', '#475569', '#94A3B8', '#E2E8F0', '#FFFFFF']
  },
  {
    id: 'bronze-medal',
    nameFa: 'برنزی و مسی درخشان (Bronze)',
    nameEn: 'Antique Bronze & Copper',
    emoji: '🥉',
    category: 'metallic',
    colors: ['#431407', '#7C2D12', '#B45309', '#D97706', '#FDE68A']
  },
  {
    id: 'rose-gold-luxury',
    nameFa: 'رزگلد لوکس و مخملی (Rose Gold)',
    nameEn: 'Luxury Rose Gold',
    emoji: '🌸',
    category: 'metallic',
    colors: ['#4C0519', '#9F1239', '#E11D48', '#F472B6', '#FFE4E6']
  },
  {
    id: 'platinum-titanium',
    nameFa: 'پلاتینیوم و تیتانیوم یخی (Platinum)',
    nameEn: 'Platinum & Ice Titanium',
    emoji: '⚙️',
    category: 'metallic',
    colors: ['#0F172A', '#334155', '#64748B', '#CBD5E1', '#F8FAFC']
  },
  {
    id: 'diamond-crystal',
    nameFa: 'الماسی و کریستال درخشان (Diamond)',
    nameEn: 'Brilliant Diamond Crystal',
    emoji: '💎',
    category: 'metallic',
    colors: ['#0369A1', '#0284C7', '#38BDF8', '#BAE6FD', '#FFFFFF']
  },
  {
    id: 'gold-silver-imperial',
    nameFa: 'ترکیب طلا و نقره سلطنتی (Gold & Silver)',
    nameEn: 'Imperial Gold & Silver Duo',
    emoji: '👑',
    category: 'metallic',
    colors: ['#784B00', '#FACC15', '#FFFFFF', '#94A3B8', '#334155']
  },
  {
    id: 'champagne-gold',
    nameFa: 'طلایی شامپاینی روشن (Champagne)',
    nameEn: 'Soft Champagne Gold',
    emoji: '🥂',
    category: 'metallic',
    colors: ['#713F12', '#CA8A04', '#EAB308', '#FEF08A', '#FFFBEB']
  },
  {
    id: 'ruby-crimson-gem',
    nameFa: 'یاقوت سرخ سلطنتی (Royal Ruby)',
    nameEn: 'Royal Ruby Gemstone',
    emoji: '♦️',
    category: 'metallic',
    colors: ['#450A0A', '#991B1B', '#DC2626', '#F87171', '#FECACA']
  },
  {
    id: 'emerald-crown',
    nameFa: 'زمرد سلطنتی و طلا (Emerald & Gold)',
    nameEn: 'Royal Emerald & Gold',
    emoji: '🟢',
    category: 'metallic',
    colors: ['#022C22', '#047857', '#10B981', '#D4AF37', '#FEF08A']
  },
  {
    id: 'sapphire-royal',
    nameFa: 'یاقوت کبود درخشان (Sapphire)',
    nameEn: 'Royal Blue Sapphire',
    emoji: '🔷',
    category: 'metallic',
    colors: ['#172554', '#1D4ED8', '#3B82F6', '#93C5FD', '#EFF6FF']
  },
  {
    id: 'holographic-pearl',
    nameFa: 'مرواریدی و هولوگرافیک (Holographic)',
    nameEn: 'Iridescent Pearl',
    emoji: '🐚',
    category: 'metallic',
    colors: ['#6366F1', '#EC4899', '#F59E0B', '#10B981', '#06B6D4']
  }
];

const PRESET_FLAGS: FlagTheme[] = [
  {
    id: 'iran',
    nameFa: 'پرچم سه رنگ ایران',
    nameEn: 'Iran Flag',
    emoji: '🇮🇷',
    colors: ['#239F40', '#FFFFFF', '#DA0000']
  },
  {
    id: 'afghanistan',
    nameFa: 'پرچم افغانستان',
    nameEn: 'Afghanistan Flag',
    emoji: '🇦🇫',
    colors: ['#000000', '#D32011', '#007A3D']
  },
  {
    id: 'germany',
    nameFa: 'آلمان',
    nameEn: 'Germany Flag',
    emoji: '🇩🇪',
    colors: ['#000000', '#DD0000', '#FFCE00']
  },
  {
    id: 'france',
    nameFa: 'فرانسه',
    nameEn: 'France Flag',
    emoji: '🇫🇷',
    colors: ['#0055A4', '#FFFFFF', '#EF4135']
  },
  {
    id: 'italy',
    nameFa: 'ایتالیا',
    nameEn: 'Italy Flag',
    emoji: '🇮🇹',
    colors: ['#009246', '#F1F2F1', '#CE2B37']
  },
  {
    id: 'argentina',
    nameFa: 'آرژانتین',
    nameEn: 'Argentina Flag',
    emoji: '🇦🇷',
    colors: ['#74ACDF', '#FFFFFF', '#F6B40E']
  },
  {
    id: 'brazil',
    nameFa: 'برزیل',
    nameEn: 'Brazil Flag',
    emoji: '🇧🇷',
    colors: ['#009B3A', '#FEDF00', '#002776']
  },
  {
    id: 'spain',
    nameFa: 'اسپانیا',
    nameEn: 'Spain Flag',
    emoji: '🇪🇸',
    colors: ['#AA151B', '#F1BF00', '#AA151B']
  },
  {
    id: 'turkey',
    nameFa: 'ترکیه',
    nameEn: 'Turkey Flag',
    emoji: '🇹🇷',
    colors: ['#E30A17', '#FFFFFF']
  },
  {
    id: 'usa',
    nameFa: 'آمریکا',
    nameEn: 'USA Flag',
    emoji: '🇺🇸',
    colors: ['#002868', '#FFFFFF', '#BF0A30']
  },
  {
    id: 'palestine',
    nameFa: 'فلسطین',
    nameEn: 'Palestine Flag',
    emoji: '🇵🇸',
    colors: ['#000000', '#FFFFFF', '#007A3D', '#E4312B']
  },
  {
    id: 'saudi',
    nameFa: 'عربستان',
    nameEn: 'Saudi Arabia Flag',
    emoji: '🇸🇦',
    colors: ['#006C35', '#FFFFFF']
  },
  {
    id: 'rainbow',
    nameFa: 'رنگین‌کمان شاد',
    nameEn: 'Rainbow Pride',
    emoji: '🌈',
    colors: ['#FF0018', '#FFA52C', '#FFFF41', '#008018', '#0000F9', '#86007D']
  }
];

const PRESET_THEMES: ColorTheme[] = [
  {
    id: 'telegram',
    nameFa: 'آبی کلاسیک تلگرام',
    nameEn: 'Telegram Classic Blue',
    category: 'modern',
    colors: ['#24A1DE', '#17212B', '#FFFFFF', '#64B5F6']
  },
  {
    id: 'sunset',
    nameFa: 'غروب سایه‌روشن گرم',
    nameEn: 'Warm Sunset Horizon',
    category: 'gradient',
    colors: ['#2B0938', '#5F134B', '#9E2A2B', '#D9534F', '#FF8C00', '#FFE066']
  },
  {
    id: 'cyberpunk',
    nameFa: 'نئون سایبرپانک',
    nameEn: 'Neon Cyberpunk',
    category: 'modern',
    colors: ['#080114', '#2A0845', '#7928CA', '#FF007F', '#00F0FF']
  },
  {
    id: 'emerald',
    nameFa: 'زمرد و جنگل طبیعی',
    nameEn: 'Forest Emerald Shading',
    category: 'gradient',
    colors: ['#031D12', '#0A4027', '#137547', '#2ECC71', '#A3E4D7']
  },
  {
    id: 'gold',
    nameFa: 'طلایی و سلطنتی',
    nameEn: 'Royal Imperial Gold',
    category: 'vintage',
    colors: ['#1C1204', '#422800', '#9E6B00', '#D4AF37', '#FDE68A']
  },
  {
    id: 'ocean',
    nameFa: 'اقیانوس عمیق',
    nameEn: 'Deep Ocean Blue',
    category: 'gradient',
    colors: ['#03045E', '#023E8A', '#0077B6', '#0096C7', '#00B4D8', '#90E0EF']
  },
  {
    id: 'monochrome',
    nameFa: 'سایه و تاریکی مونوکروم',
    nameEn: 'Monochrome Depth',
    category: 'modern',
    colors: ['#090A0F', '#1E222D', '#475569', '#94A3B8', '#F8FAFC']
  },
  {
    id: 'sakura',
    nameFa: 'شکوفه گیلاس صورتی',
    nameEn: 'Cherry Blossom Pastel',
    category: 'gradient',
    colors: ['#4A1525', '#8A2846', '#C75276', '#E88BA7', '#FCEADE']
  }
];

export const ColorPaletteRecolor: React.FC<ColorPaletteRecolorProps> = ({
  lang,
  lottieData,
  onApplyRecolor,
  onClose,
}) => {
  const isFa = lang === 'fa';
  const extracted = extractColorsFromLottie(lottieData);

  const [activeTab, setActiveTab] = useState<'presets' | 'shading' | 'custom' | 'image' | 'manual'>('presets');
  const [distributionMode, setDistributionMode] = useState<'luminance' | 'flag-y' | 'sequential' | 'gradient-ramp'>('luminance');

  // Manual replacement state
  const [replacements, setReplacements] = useState<Record<string, string>>({});

  // Shading Generator State
  const [baseShadeColor, setBaseShadeColor] = useState<string>(() => {
    return extracted[0]?.hex || '#24A1DE';
  });
  const [shadingStyle, setShadingStyle] = useState<'realistic' | 'hard-shadow' | 'metallic' | 'neon' | 'warm-ambient'>('realistic');
  const [shadingSteps, setShadingSteps] = useState<number>(5);

  // Custom Multi-Color Builder State
  const [customColors, setCustomColors] = useState<string[]>([
    '#239F40',
    '#FFFFFF',
    '#DA0000'
  ]);

  // Image Extraction State
  const [isExtractingImage, setIsExtractingImage] = useState<boolean>(false);
  const [imagePalette, setImagePalette] = useState<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Quick single color change
  const handleColorChange = (oldHex: string, newHex: string) => {
    setReplacements((prev) => ({
      ...prev,
      [oldHex]: newHex,
    }));
  };

  // Apply manual replacements
  const handleApplyManual = () => {
    if (Object.keys(replacements).length === 0) {
      onClose();
      return;
    }
    const updated = replaceColorsInLottie(lottieData, replacements);
    onApplyRecolor(updated);
    onClose();
  };

  // Apply Multi-Color Set (Flags, Presets, Ramps, etc.)
  const handleApplyColorSet = (colors: string[], mode = distributionMode) => {
    const updated = applyMultiColorPaletteToLottie(lottieData, colors, mode);
    onApplyRecolor(updated);
    onClose();
  };

  // Apply Shading Ramp
  const handleApplyShading = () => {
    const ramp = generateShadingRamp(baseShadeColor, shadingStyle, shadingSteps);
    const updated = applyMultiColorPaletteToLottie(lottieData, ramp, 'luminance');
    onApplyRecolor(updated);
    onClose();
  };

  // Image upload
  const handleImageFile = async (file: File) => {
    const reader = new FileReader();
    reader.onload = async (e) => {
      const dataUrl = e.target?.result as string;
      if (dataUrl) {
        setIsExtractingImage(true);
        try {
          const extractedColors = await extractPaletteFromImage(dataUrl, 6);
          const hexList = extractedColors.map((c) => c.hex);
          setImagePalette(hexList);
        } catch (err) {
          console.error(err);
        } finally {
          setIsExtractingImage(false);
        }
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSampleImage = async (url: string) => {
    setIsExtractingImage(true);
    try {
      const extractedColors = await extractPaletteFromImage(url, 6);
      const hexList = extractedColors.map((c) => c.hex);
      setImagePalette(hexList);
    } catch (err) {
      console.error(err);
    } finally {
      setIsExtractingImage(false);
    }
  };

  // Custom Color Helpers
  const addCustomColor = () => {
    if (customColors.length >= 8) return;
    setCustomColors([...customColors, '#F59E0B']);
  };

  const removeCustomColor = (index: number) => {
    if (customColors.length <= 2) return;
    setCustomColors(customColors.filter((_, i) => i !== index));
  };

  const updateCustomColor = (index: number, newHex: string) => {
    const next = [...customColors];
    next[index] = newHex.toUpperCase();
    setCustomColors(next);
  };

  // Current live preview of generated shading ramp
  const liveShadingRamp = generateShadingRamp(baseShadeColor, shadingStyle, shadingSteps);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-4">
      <div className="bg-slate-900 border border-slate-700/80 rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] animate-in fade-in zoom-in-95 duration-150">
        
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800 bg-slate-950/60">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-purple-600 to-cyan-500 text-white flex items-center justify-center shadow-md shadow-purple-500/20">
              <Palette className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-slate-100 text-sm sm:text-base flex items-center gap-2">
                <span>{isFa ? 'استودیو رنگ، پرچم‌ها و سایه‌روشن' : 'Color, Flag & 3D Shading Studio'}</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 font-mono border border-cyan-500/30">
                  {extracted.length} {isFa ? 'رنگ در استیکر' : 'colors'}
                </span>
              </h2>
              <p className="text-xs text-slate-400">
                {isFa ? 'تغییر رنگ‌ها با الگوهای پرچم، گرادیانت‌های چندرنگ و سایه‌های سه‌بعدی' : 'Recolor with flag stripes, multi-color ramps & realistic 3D shading'}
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

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1 px-4 py-2 bg-slate-950/40 border-b border-slate-800 overflow-x-auto select-none">
          <button
            onClick={() => setActiveTab('presets')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
              activeTab === 'presets'
                ? 'bg-purple-600 text-white shadow-md shadow-purple-900/30'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
            }`}
          >
            <Flag className="w-3.5 h-3.5" />
            <span>{isFa ? 'پرچم‌ها و تم‌ها' : 'Flags & Presets'}</span>
          </button>

          <button
            onClick={() => setActiveTab('shading')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
              activeTab === 'shading'
                ? 'bg-cyan-600 text-white shadow-md shadow-cyan-900/30'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
            }`}
          >
            <SunMedium className="w-3.5 h-3.5" />
            <span>{isFa ? 'تولید سایه و حجم سه‌بعدی' : '3D Shading & Shadows'}</span>
          </button>

          <button
            onClick={() => setActiveTab('custom')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
              activeTab === 'custom'
                ? 'bg-emerald-600 text-white shadow-md shadow-emerald-900/30'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>{isFa ? 'چندرنگ و گرادیانت دلخواه' : 'Custom Multi-Color'}</span>
          </button>

          <button
            onClick={() => setActiveTab('image')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
              activeTab === 'image'
                ? 'bg-amber-600 text-white shadow-md shadow-amber-900/30'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
            }`}
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span>{isFa ? 'استخراج از عکس' : 'From Image'}</span>
          </button>

          <button
            onClick={() => setActiveTab('manual')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
              activeTab === 'manual'
                ? 'bg-slate-700 text-white shadow-md'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
            }`}
          >
            <ArrowUpDown className="w-3.5 h-3.5" />
            <span>{isFa ? 'تعویض دستی رنگ‌ها' : 'Manual Mapping'}</span>
          </button>
        </div>

        {/* Global Distribution Mode Bar (for Presets and Custom) */}
        {(activeTab === 'presets' || activeTab === 'custom' || activeTab === 'image') && (
          <div className="bg-slate-950/70 px-4 py-2 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-slate-400 font-medium flex items-center gap-1">
              <Zap className="w-3.5 h-3.5 text-cyan-400" />
              <span>{isFa ? 'روش توزیع چندرنگ:' : 'Distribution Method:'}</span>
            </span>

            <div className="flex items-center gap-1 bg-slate-900 p-0.5 rounded-lg border border-slate-800">
              <button
                type="button"
                onClick={() => setDistributionMode('luminance')}
                className={`px-2 py-1 rounded text-[11px] font-medium transition cursor-pointer ${
                  distributionMode === 'luminance'
                    ? 'bg-cyan-600 text-white font-bold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
                title={isFa ? 'تطبیق رنگ‌های تیره به سایه و رنگ‌های روشن به نور' : 'Dark colors map to shadows, bright to highlights'}
              >
                {isFa ? '🌗 بر اساس سایه‌روشن' : '🌗 Luminance Shading'}
              </button>

              <button
                type="button"
                onClick={() => setDistributionMode('flag-y')}
                className={`px-2 py-1 rounded text-[11px] font-medium transition cursor-pointer ${
                  distributionMode === 'flag-y'
                    ? 'bg-cyan-600 text-white font-bold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
                title={isFa ? 'نوارهای رنگی پرچم از بالا به پایین بوم' : 'Top-to-bottom vertical flag stripes'}
              >
                {isFa ? '🇮🇷 نوارهای پرچم (Y)' : '🇮🇷 Flag Stripes (Y)'}
              </button>

              <button
                type="button"
                onClick={() => setDistributionMode('gradient-ramp')}
                className={`px-2 py-1 rounded text-[11px] font-medium transition cursor-pointer ${
                  distributionMode === 'gradient-ramp'
                    ? 'bg-cyan-600 text-white font-bold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
                title={isFa ? 'گرادیانت پیوسته و تدریجی بین تمام لایه‌ها' : 'Smooth blended gradient'}
              >
                {isFa ? '🌈 گرادیانت تدریجی' : '🌈 Smooth Ramp'}
              </button>

              <button
                type="button"
                onClick={() => setDistributionMode('sequential')}
                className={`px-2 py-1 rounded text-[11px] font-medium transition cursor-pointer ${
                  distributionMode === 'sequential'
                    ? 'bg-cyan-600 text-white font-bold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
                title={isFa ? 'تخصیص نوبتی به لایه‌ها' : 'Sequential round-robin'}
              >
                {isFa ? '🔢 ترتیبی لایه‌ها' : '🔢 Sequential'}
              </button>
            </div>
          </div>
        )}

        {/* Modal Body */}
        <div className="p-5 flex-1 overflow-y-auto space-y-5">
          
          {/* TAB 1: FLAGS & PRESETS */}
          {activeTab === 'presets' && (
            <div className="space-y-5 animate-in fade-in duration-150">
              
              {/* Gold, Silver, Bronze & Luxury Metallic Multi-Color Gradients */}
              <div className="space-y-2.5 bg-gradient-to-br from-amber-950/35 via-slate-950/90 to-slate-900/90 p-3.5 rounded-2xl border border-amber-500/40 shadow-lg">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                    <span>🥇</span>
                    <span>{isFa ? 'رنگ‌های گرادیانتی و چندرنگی طلایی، نقره‌ای، رزگلد و متالیک:' : 'Gold, Silver, Rose Gold & Metallic Multi-Color Gradients:'}</span>
                  </span>
                  <span className="text-[11px] text-amber-200/80">
                    {isFa ? 'اعمال فوری با یک کلیک' : '1-Click Apply'}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                  {PRESET_METALLIC_THEMES.map((metal) => (
                    <button
                      key={metal.id}
                      onClick={() => handleApplyColorSet(metal.colors)}
                      className="flex flex-col gap-2 p-2.5 rounded-xl bg-slate-950/90 hover:bg-slate-800 border border-amber-500/30 hover:border-amber-400 transition text-start group cursor-pointer shadow-xs active:scale-98"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-base">{metal.emoji}</span>
                        <div className="flex items-center -space-x-1" dir="ltr">
                          {metal.colors.map((c, i) => (
                            <div
                              key={i}
                              className="w-3.5 h-3.5 rounded-full border border-black/50 shadow-xs ring-1 ring-white/20"
                              style={{ backgroundColor: c }}
                            />
                          ))}
                        </div>
                      </div>
                      <div
                        className="h-2.5 w-full rounded-full border border-white/25 shadow-inner"
                        style={{
                          background: `linear-gradient(90deg, ${metal.colors.join(', ')})`,
                        }}
                      />
                      <span className="text-xs font-bold text-slate-100 group-hover:text-amber-300 truncate">
                        {isFa ? metal.nameFa : metal.nameEn}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* National & Symbolic Flags */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                    <Flag className="w-4 h-4 text-rose-400" />
                    <span>{isFa ? 'پرچم‌های ملی و بین‌المللی:' : 'National & Symbolic Flags:'}</span>
                  </span>
                  <span className="text-[11px] text-slate-400">
                    {isFa ? 'برای اعمال مستقیم روی کل استیکر کلیک کنید' : 'Click to apply flag palette'}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                  {PRESET_FLAGS.map((flag) => (
                    <button
                      key={flag.id}
                      onClick={() => handleApplyColorSet(flag.colors)}
                      className="flex flex-col gap-2 p-2.5 rounded-xl bg-slate-950/80 hover:bg-slate-800 border border-slate-800 hover:border-cyan-500/60 transition text-start group cursor-pointer shadow-xs active:scale-98"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-base">{flag.emoji}</span>
                        <div className="flex items-center -space-x-1" dir="ltr">
                          {flag.colors.map((c, i) => (
                            <div
                              key={i}
                              className="w-4 h-4 rounded-full border border-black/50 shadow-xs ring-1 ring-slate-800"
                              style={{ backgroundColor: c }}
                            />
                          ))}
                        </div>
                      </div>
                      <span className="text-xs font-semibold text-slate-200 group-hover:text-cyan-300 truncate">
                        {isFa ? flag.nameFa : flag.nameEn}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Themed Gradient & Shading Presets */}
              <div className="space-y-2.5 pt-2 border-t border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-amber-400" />
                    <span>{isFa ? 'تم‌های گرادیانت و سایه‌روشن آماده:' : 'Curated Shading & Gradient Themes:'}</span>
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                  {PRESET_THEMES.map((theme) => (
                    <button
                      key={theme.id}
                      onClick={() => handleApplyColorSet(theme.colors)}
                      className="flex flex-col gap-2 p-2.5 rounded-xl bg-slate-950/80 hover:bg-slate-800 border border-slate-800 hover:border-purple-500/60 transition text-start group cursor-pointer shadow-xs active:scale-98"
                    >
                      <div className="flex items-center gap-1 h-4 rounded-md overflow-hidden border border-black/40 shadow-inner">
                        {theme.colors.map((c, i) => (
                          <div
                            key={i}
                            className="flex-1 h-full"
                            style={{ backgroundColor: c }}
                            title={c}
                          />
                        ))}
                      </div>
                      <span className="text-xs font-semibold text-slate-200 group-hover:text-purple-300 truncate">
                        {isFa ? theme.nameFa : theme.nameEn}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

            </div>
          )}

          {/* TAB 2: 3D SHADING & SHADOW GENERATOR */}
          {activeTab === 'shading' && (
            <div className="space-y-5 animate-in fade-in duration-150">
              
              <div className="bg-gradient-to-br from-cyan-950/40 via-slate-950/80 to-blue-950/30 p-4 rounded-2xl border border-cyan-500/40 space-y-4 shadow-lg">
                <div>
                  <h3 className="text-sm font-bold text-cyan-200 flex items-center gap-2">
                    <SunMedium className="w-4 h-4 text-amber-400" />
                    <span>{isFa ? 'تولید خودکار سایه، نور و حجم سه‌بعدی' : 'Auto 3D Lighting, Shadow & Depth Generator'}</span>
                  </h3>
                  <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                    {isFa 
                      ? 'با انتخاب یک رنگ پایه، سیستم به طور هوشمند پالت ۵ سطحی نور و سایه (هایلایت، نیم‌سایه، رنگ اصلی، سایه تاریک و سایه عمیق) ایجاد کرده و بر اساس برجستگی لایه‌ها روی استیکر اعمال می‌کند.'
                      : 'Pick a base color to generate realistic multi-level highlights, midtones, deep core shadows and ambient reflections.'}
                  </p>
                </div>

                {/* Base Color Picker */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                  <div className="space-y-1.5 bg-slate-900/80 p-3 rounded-xl border border-slate-800">
                    <label className="text-xs font-semibold text-slate-300 block">
                      {isFa ? 'رنگ پایه اصلی (Base Color):' : 'Base Color:'}
                    </label>
                    <div className="flex items-center gap-2.5" dir="ltr">
                      <input
                        type="color"
                        value={baseShadeColor}
                        onChange={(e) => setBaseShadeColor(e.target.value.toUpperCase())}
                        className="w-9 h-9 rounded-lg border-0 cursor-pointer bg-transparent"
                      />
                      <input
                        type="text"
                        value={baseShadeColor}
                        onChange={(e) => setBaseShadeColor(e.target.value.toUpperCase())}
                        className="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-200 flex-1 uppercase"
                      />
                    </div>
                  </div>

                  {/* Shading Style */}
                  <div className="space-y-1.5 bg-slate-900/80 p-3 rounded-xl border border-slate-800">
                    <label className="text-xs font-semibold text-slate-300 block">
                      {isFa ? 'سبک نور و سایه (Lighting Style):' : 'Shading Style:'}
                    </label>
                    <select
                      value={shadingStyle}
                      onChange={(e) => setShadingStyle(e.target.value as any)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:border-cyan-400"
                    >
                      <option value="realistic">{isFa ? '☀️ حجم‌دهی طبیعی و سایه ملایم (Realistic)' : 'Realistic Soft Shadow'}</option>
                      <option value="hard-shadow">{isFa ? '🌑 سایه تیره و کنتراست بالا (Hard Noir)' : 'Hard High-Contrast Shadow'}</option>
                      <option value="metallic">{isFa ? '✨ بازتاب متالیک و درخشش نقره‌ای (Metallic)' : 'Metallic Chrome Sheen'}</option>
                      <option value="neon">{isFa ? '⚡ درخشش نئون در سایه شب (Neon Glow)' : 'Neon Glow on Dark'}</option>
                      <option value="warm-ambient">{isFa ? '🔥 سایه گرم و طلایی غروب (Warm Ambient)' : 'Warm Ambient Shadow'}</option>
                    </select>
                  </div>
                </div>

                {/* Steps slider */}
                <div className="space-y-1.5 bg-slate-900/80 p-3 rounded-xl border border-slate-800">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300 font-semibold">{isFa ? 'تعداد سطوح سایه‌روشن (Shading Steps):' : 'Shading Steps:'}</span>
                    <span className="font-mono text-cyan-400 font-bold">{shadingSteps} {isFa ? 'سطح' : 'levels'}</span>
                  </div>
                  <div dir="ltr">
                    <input
                      type="range"
                      min="3"
                      max="7"
                      value={shadingSteps}
                      onChange={(e) => setShadingSteps(Number(e.target.value))}
                      className="w-full h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                    />
                  </div>
                </div>

                {/* Generated Ramp Preview */}
                <div className="space-y-2 pt-2 border-t border-slate-800">
                  <span className="text-xs font-semibold text-slate-400">
                    {isFa ? 'پیش‌نمایش پالت سایه و نور تولید شده:' : 'Generated Lighting & Shadow Ramp:'}
                  </span>
                  
                  <div className="flex items-center gap-1.5 h-10 rounded-xl overflow-hidden border border-slate-700 shadow-md">
                    {liveShadingRamp.map((hex, i) => (
                      <div
                        key={i}
                        className="flex-1 h-full flex items-center justify-center text-[10px] font-mono font-bold text-white drop-shadow-md select-none transition-all hover:scale-105"
                        style={{ backgroundColor: hex }}
                        title={hex}
                      >
                        {hex}
                      </div>
                    ))}
                  </div>

                  <div className="flex justify-between text-[10px] text-slate-400 px-1 font-medium">
                    <span>{isFa ? '☀️ هایلایت و نور' : 'Highlight'}</span>
                    <span>{isFa ? '🎨 رنگ اصلی' : 'Midtone'}</span>
                    <span>{isFa ? '🌑 سایه عمیق' : 'Deep Shadow'}</span>
                  </div>
                </div>

                {/* Action Button */}
                <button
                  type="button"
                  onClick={handleApplyShading}
                  className="w-full py-2.5 px-4 bg-gradient-to-r from-cyan-500 via-teal-500 to-blue-500 hover:from-cyan-400 hover:to-blue-400 text-slate-950 font-black text-xs rounded-xl flex items-center justify-center gap-2 shadow-lg shadow-cyan-500/25 transition active:scale-98 cursor-pointer"
                >
                  <SunMedium className="w-4 h-4 text-slate-950" />
                  <span>{isFa ? '✨ اعمال حجم و سایه‌روشن روی استیکر' : 'Apply 3D Shading to Sticker'}</span>
                </button>

              </div>

            </div>
          )}

          {/* TAB 3: CUSTOM MULTI-COLOR & FLAG BUILDER */}
          {activeTab === 'custom' && (
            <div className="space-y-4 animate-in fade-in duration-150">
              
              <div className="bg-slate-950/70 p-4 rounded-2xl border border-slate-800 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-slate-200 flex items-center gap-2">
                      <Sliders className="w-4 h-4 text-emerald-400" />
                      <span>{isFa ? 'سازنده پالت چندرنگ و پرچم دلخواه' : 'Custom Multi-Color & Flag Builder'}</span>
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {isFa ? 'از ۲ تا ۸ رنگ دلخواه را اضافه کنید تا مانند پرچم یا گرادیانت پیوسته روی استیکر اعمال شوند' : 'Add 2 to 8 colors to build your custom flag or gradient sequence'}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      onClick={() => setCustomColors(['#784B00', '#D4AF37', '#FFF8B5', '#E5A93C', '#5C3A00'])}
                      className="px-2 py-1 bg-amber-950/80 hover:bg-amber-900 text-amber-200 border border-amber-500/60 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1"
                    >
                      <span>🥇</span>
                      <span>{isFa ? 'طلایی ۲۴ عیار' : '24K Gold'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setCustomColors(['#334155', '#94A3B8', '#FFFFFF', '#CBD5E1', '#475569'])}
                      className="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-400/60 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1"
                    >
                      <span>🥈</span>
                      <span>{isFa ? 'نقره‌ای کروم' : 'Silver Chrome'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setCustomColors(['#881337', '#F43F5E', '#FFE4E6', '#FB7185', '#9F1239'])}
                      className="px-2 py-1 bg-rose-950/70 hover:bg-rose-900 text-rose-200 border border-rose-500/60 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1"
                    >
                      <span>🌸</span>
                      <span>{isFa ? 'رزگلد' : 'Rose Gold'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setCustomColors(['#451A03', '#B45309', '#FDE68A', '#D97706', '#78350F'])}
                      className="px-2 py-1 bg-orange-950/70 hover:bg-orange-900 text-orange-200 border border-orange-500/60 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1"
                    >
                      <span>🥉</span>
                      <span>{isFa ? 'برنزی' : 'Bronze'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setCustomColors(['#E30A17', '#FFFFFF'])}
                      className="px-2 py-1 bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 rounded-lg text-xs font-bold transition cursor-pointer"
                    >
                      {isFa ? '۲ رنگ' : '2 Colors'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setCustomColors(['#239F40', '#FFFFFF', '#DA0000'])}
                      className="px-2 py-1 bg-indigo-900/60 hover:bg-indigo-800 text-indigo-200 border border-indigo-500/60 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1"
                    >
                      <span>🇮🇷</span>
                      <span>{isFa ? '۳ رنگ (پرچمی)' : '3 Colors (Flag)'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setCustomColors(['#4285F4', '#EA4335', '#FBBC05', '#34A853'])}
                      className="px-2 py-1 bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 rounded-lg text-xs font-bold transition cursor-pointer"
                    >
                      {isFa ? '۴ رنگ' : '4 Colors'}
                    </button>

                    <button
                      type="button"
                      onClick={addCustomColor}
                      disabled={customColors.length >= 8}
                      className="flex items-center gap-1 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold px-3 py-1 rounded-lg shadow-xs transition cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{isFa ? 'افزودن رنگ (+)' : 'Add (+)'}</span>
                    </button>
                  </div>
                </div>

                {/* Color Swatch Editor List */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {customColors.map((hex, index) => (
                    <div
                      key={index}
                      className="flex items-center justify-between bg-slate-900 border border-slate-800 p-2 rounded-xl"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono text-slate-400 w-5">#{index + 1}</span>
                        <input
                          type="color"
                          value={hex}
                          onChange={(e) => updateCustomColor(index, e.target.value)}
                          className="w-7 h-7 rounded border-0 cursor-pointer bg-transparent"
                        />
                        <input
                          type="text"
                          value={hex}
                          onChange={(e) => updateCustomColor(index, e.target.value)}
                          className="w-24 bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs font-mono text-slate-200 uppercase"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() => removeCustomColor(index)}
                        disabled={customColors.length <= 2}
                        className="text-slate-500 hover:text-red-400 disabled:opacity-30 p-1 transition cursor-pointer"
                        title={isFa ? 'حذف رنگ' : 'Delete'}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                {/* Combined Live Band Preview */}
                <div className="space-y-1.5 pt-2 border-t border-slate-800">
                  <span className="text-xs text-slate-400 font-medium">
                    {isFa ? 'پیش‌نمایش ترکیب رنگ‌ها:' : 'Color Combination Preview:'}
                  </span>
                  <div className="flex items-center h-8 rounded-xl overflow-hidden border border-slate-700 shadow-md">
                    {customColors.map((c, i) => (
                      <div
                        key={i}
                        className="flex-1 h-full"
                        style={{ backgroundColor: c }}
                        title={c}
                      />
                    ))}
                  </div>
                </div>

                {/* Apply Button */}
                <button
                  type="button"
                  onClick={() => handleApplyColorSet(customColors)}
                  className="w-full py-2.5 px-4 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-slate-950 font-black text-xs rounded-xl flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/25 transition active:scale-98 cursor-pointer"
                >
                  <Check className="w-4 h-4 text-slate-950" />
                  <span>{isFa ? 'اعمال پالت چندرنگ روی استیکر' : 'Apply Multi-Color Palette'}</span>
                </button>
              </div>

            </div>
          )}

          {/* TAB 4: EXTRACT FROM IMAGE */}
          {activeTab === 'image' && (
            <div className="space-y-4 animate-in fade-in duration-150">
              
              <div className="bg-slate-950/70 p-4 rounded-2xl border border-cyan-500/30 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-cyan-300 flex items-center gap-1.5">
                    <ImageIcon className="w-4 h-4 text-cyan-400" />
                    <span>{isFa ? 'استخراج پالت رنگ از عکس یا گالری نمونه:' : 'Extract Palette from Image:'}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="text-xs text-cyan-300 hover:text-white flex items-center gap-1 bg-slate-900 border border-cyan-700/60 hover:border-cyan-400 px-3 py-1.5 rounded-xl transition cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>{isFa ? 'آپلود عکس از دستگاه 📁' : 'Upload Device Image 📁'}</span>
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files?.[0]) handleImageFile(e.target.files[0]);
                    }}
                  />
                </div>

                {/* Gallery Samples */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                  {PRESET_GALLERY_IMAGES.map((sample) => (
                    <button
                      key={sample.id}
                      type="button"
                      onClick={() => handleSampleImage(sample.thumbnailUrl)}
                      disabled={isExtractingImage}
                      className="group relative rounded-xl overflow-hidden border border-slate-700 hover:border-cyan-400 aspect-video transition transform hover:scale-102 active:scale-98 cursor-pointer shadow-sm"
                      title={isFa ? sample.titleFa : sample.titleEn}
                    >
                      <img
                        src={sample.thumbnailUrl}
                        alt={sample.titleEn}
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                      <div className="absolute inset-0 bg-slate-950/40 group-hover:bg-slate-950/10 transition flex items-end p-1.5">
                        <span className="text-[10px] text-white font-bold truncate drop-shadow-md">
                          {isFa ? sample.titleFa : sample.titleEn}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>

                {/* Extracted Colors */}
                {imagePalette.length > 0 && (
                  <div className="space-y-2 pt-3 border-t border-slate-800">
                    <span className="text-xs text-slate-300 font-semibold">
                      {isFa ? 'پالت استخراج شده از تصویر:' : 'Extracted Image Palette:'}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {imagePalette.map((c, i) => (
                        <div
                          key={`img-pal-${i}`}
                          className="flex-1 h-9 rounded-lg border border-slate-600 shadow-sm flex items-center justify-center text-[10px] font-mono font-bold text-white drop-shadow"
                          style={{ backgroundColor: c }}
                          title={c}
                        >
                          {c}
                        </div>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleApplyColorSet(imagePalette)}
                      className="w-full mt-2 py-2 px-3 bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      <Check className="w-4 h-4" />
                      <span>{isFa ? 'اعمال این پالت روی استیکر' : 'Apply Extracted Palette'}</span>
                    </button>
                  </div>
                )}
              </div>

            </div>
          )}

          {/* TAB 5: MANUAL 1-TO-1 COLOR TABLE */}
          {activeTab === 'manual' && (
            <div className="space-y-3 animate-in fade-in duration-150">
              <div className="flex justify-between items-center text-xs">
                <span className="font-semibold text-slate-300">
                  {isFa ? 'رنگ‌های شناسایی شده در انیمیشن:' : 'Colors Found in Sticker:'}
                </span>
                <span className="text-slate-500 font-mono text-[11px]">
                  {extracted.length} {isFa ? 'رنگ' : 'colors'}
                </span>
              </div>

              {extracted.length === 0 ? (
                <div className="text-center py-8 text-xs text-slate-500">
                  {isFa ? 'هیچ رنگ مشخصی در این استیکر یافت نشد.' : 'No distinct colors detected.'}
                </div>
              ) : (
                <div className="flex flex-col gap-2 bg-slate-950/60 p-3 rounded-xl border border-slate-800">
                  {extracted.map((col) => {
                    const currentReplacement = replacements[col.hex] || col.hex;
                    return (
                      <div
                        key={col.hex}
                        className="flex items-center justify-between gap-3 p-2 rounded-lg hover:bg-slate-900 transition"
                      >
                        {/* Left: Original color badge & info */}
                        <div className="flex items-center gap-2.5">
                          <div
                            className="w-7 h-7 rounded-lg border border-slate-700 shadow-sm"
                            style={{ backgroundColor: col.hex }}
                          />
                          <div>
                            <div className="font-mono text-xs font-bold text-slate-200 uppercase">
                              {col.hex}
                            </div>
                            <div className="text-[10px] text-slate-400 truncate max-w-[160px]">
                              {col.layers.join(', ')}
                            </div>
                          </div>
                        </div>

                        {/* Right: Color Picker to replace */}
                        <div className="flex items-center gap-2" dir="ltr">
                          <span className="text-[10px] text-slate-500">
                            {isFa ? 'تبدیل به:' : 'To:'}
                          </span>
                          <input
                            type="color"
                            value={currentReplacement}
                            onChange={(e) => handleColorChange(col.hex, e.target.value.toUpperCase())}
                            className="w-7 h-7 rounded border-0 cursor-pointer bg-transparent"
                          />
                          <input
                            type="text"
                            value={currentReplacement}
                            onChange={(e) => handleColorChange(col.hex, e.target.value.toUpperCase())}
                            className="w-20 bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 text-xs font-mono text-slate-200 uppercase"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between px-5 py-3 border-t border-slate-800 bg-slate-950/60">
          <div className="text-[11px] text-slate-400">
            {isFa ? 'سازگار کامل با استاندارد TGS تلگرام' : 'Fully compatible with Telegram TGS'}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-1.5 text-xs text-slate-400 hover:text-white rounded-lg transition cursor-pointer"
            >
              {isFa ? 'انصراف' : 'Cancel'}
            </button>
            {activeTab === 'manual' && (
              <button
                onClick={handleApplyManual}
                className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-bold text-white bg-purple-600 hover:bg-purple-500 rounded-lg shadow-md shadow-purple-900/40 transition cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>{isFa ? 'اعمال تغییرات دستی' : 'Apply Manual Changes'}</span>
              </button>
            )}
          </div>
        </div>

      </div>
    </div>
  );
};
