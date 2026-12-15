import React, { useState, useRef, useEffect } from 'react';
import { 
  Layers, 
  Plus, 
  Trash2, 
  Copy, 
  ChevronUp, 
  ChevronDown, 
  Sliders, 
  Palette, 
  Sparkles, 
  Circle, 
  Square, 
  Star, 
  Heart, 
  MessageSquare,
  Zap,
  RefreshCw,
  Move,
  X,
  Type,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Smile,
  Check,
  BadgeCheck,
  Upload,
  FolderOpen,
  ArrowLeftRight,
  Shield,
  Crown,
  Boxes,
  Scissors,
  PackageOpen,
  PackagePlus,
  Pipette,
  Image as ImageIcon,
  Lock,
  Unlock,
  Eye,
  EyeOff,
  Maximize2,
  ZoomIn,
  Flag,
  ArrowUpDown,
  Download,
  Eraser,
  Box,
  Link2,
  Unlink2,
  RotateCcw,
  Crosshair,
  Compass,
  Clock,
  PenTool
} from 'lucide-react';
import { LottieAnimation, LottieLayer, AnimationPreset, BoxTravelEffectOptions, LayerParticleEffectOptions } from '../types/tgs';
import { 
  rgbToHex, 
  hexToRgb, 
  compressImageForSticker, 
  getLayerTransformValues,
  updateLayerTransformSafely,
  centerLayerInCanvas,
  centerAnchorPointInLayer,
  flipLayerHorizontal,
  flipLayerVertical,
  resetLayerTransforms,
  getVectorImageTextureInfo,
  removeVectorImageTexture,
  generateShadingRamp,
  adjustColorBrightness,
  LayerGradientOptions,
  applyGradientToLayer,
  convertLayerFillToSolid,
  RemoveBackgroundOptions,
  removeBackgroundFromLottie,
  extractLayerColorDetails,
  LayerColorInfo,
  updateLayerColorUniversal,
  getLayerSplittableInfo,
  findLayerInLottie
} from '../utils/tgsConverter';
import { downloadSingleLayer } from '../utils/layerExportUtils';
import { LayerThumbnail } from './LayerThumbnail';
import { VectorBgRemoverModal } from './VectorBgRemoverModal';
import { VectorShapesInspector } from './VectorShapesInspector';
import { BoxTravelEffectModal } from './BoxTravelEffectModal';
import { LayerParticleEffectModal } from './LayerParticleEffectModal';
import { 
  PRESET_FONTS, 
  getSavedCustomFonts, 
  registerCustomFontFile, 
  removeCustomFont, 
  CustomFontItem, 
  initializePresetWebFonts 
} from '../utils/fontManager';

interface LayerPanelProps {
  lang: 'fa' | 'en';
  lottieData: LottieAnimation;
  selectedLayerIndex: number | null;
  onSelectLayer: (index: number | null) => void;
  lockedLayerIndices?: number[];
  onToggleLayerLock?: (layerInd: number) => void;
  onToggleAllLocks?: (lockAll: boolean) => void;
  onAddShapeLayer: (type: 'circle' | 'rect' | 'star' | 'heart' | 'chatBubble' | 'telegramBadge' | 'shield' | 'crown' | 'flame' | 'checkmark' | 'sparkle') => void;
  onAddTextLayer: (customText?: string) => void;
  onAddSvgLayer?: (svgContent: string, fileName: string) => void;
  onAddImageLayer?: (dataUrl: string, width: number, height: number, fileName: string) => void;
  onFillVectorWithImage?: (
    layerIndex: number,
    dataUrl: string,
    width: number,
    height: number,
    imageName: string,
    textureScale: number,
    textureOffsetX: number,
    textureOffsetY: number,
    preserveAnimation: boolean
  ) => void;
  onRemoveVectorTexture?: (layerIndex: number) => void;
  onReplaceLayerWithImage?: (
    layerIndex: number,
    dataUrl: string,
    width: number,
    height: number,
    imageName: string,
    preserveAnimation: boolean
  ) => void;
  onOpenBadgeCustomizer?: () => void;
  onOpenTgsMixer?: () => void;
  onOpenReplaceLayer?: (layerIndex: number) => void;
  onOpenImageColorPicker?: (layerIndex: number) => void;
  onRemoveBackground?: (options: RemoveBackgroundOptions) => void;
  onDeleteLayer: (layerIndex: number) => void;
  onDuplicateLayer: (layerIndex: number) => void;
  onDuplicateWithShadow?: (layerIndex: number) => void;
  onMoveLayer: (layerIndex: number, direction: 'up' | 'down') => void;
  onToggleLayerVisibility: (layerIndex: number) => void;
  onUpdateLayerName: (layerIndex: number, name: string) => void;
  onUpdateLayerTransform: (
    layerIndex: number,
    updates: Parameters<typeof updateLayerTransformSafely>[1]
  ) => void;
  onUpdateLayerColor: (
    layerIndex: number,
    fillHex?: string,
    strokeHex?: string,
    strokeWidth?: number,
    options?: { recolorAllElementsInLayer?: boolean; targetColorHex?: string; replaceWithHex?: string }
  ) => void;
  onApplyLayerGradient?: (
    layerIndex: number,
    options: LayerGradientOptions
  ) => void;
  onUpdateLayerText: (
    layerIndex: number,
    updates: {
      text?: string;
      fontSize?: number;
      fontColorHex?: string;
      strokeColorHex?: string;
      strokeWidth?: number;
      fontFamily?: string;
      align?: number;
      letterSpacing?: number;
    }
  ) => void;
  onApplyPresetToLayer: (layerIndex: number, preset: AnimationPreset) => void;
  onApplyBoxTravelEffect?: (layerIndex: number, options: BoxTravelEffectOptions) => void;
  onApplyLayerParticleEffect?: (layerIndex: number, options: LayerParticleEffectOptions) => void;
  onUnpackPrecomps?: () => void;
  onSplitShapeLayer?: (layerIndex: number) => void;
  onUpdateLayerShapes?: (layerIndex: number, newShapes: any[]) => void;
  onPromoteShapeToLayer?: (layerIndex: number, shapePath: number[]) => void;
  onOpenLayerExportModal?: () => void;
  onOpenDeepExtractModal?: () => void;
  onDeepExtractAllLayers?: () => void;
  onOpenSplitModal?: (initialInds?: number[]) => void;
  onUnlinkLayerParent?: (layerInd: number) => void;
  onOpenRepackModal?: (initialInds?: number[], replacedInd?: number | null) => void;
  onQuickRepackExtracted?: () => void;
  hasExtractedLayers?: boolean;
  extractedLayerCount?: number;
  replacedLayerIndex?: number | null;
  onFixScatteredSticker?: () => void;
  onClose?: () => void;
}

export interface FlagGradientPreset {
  id: string;
  flag: string;
  count: 2 | 3 | 4 | number;
  category: 'metallic' | '2color' | '3color' | '4color' | 'multi';
  nameFa: string;
  nameEn: string;
  colors: string[];
  direction: 'vertical' | 'horizontal' | 'diagonal' | 'radial';
  style: 'stripes' | 'smooth' | 'radial';
}

export const FLAG_GRADIENT_PRESETS: FlagGradientPreset[] = [
  // METALLIC, GOLD, SILVER, BRONZE, ROSE GOLD & LUXURY GRADIENTS (طلایی، نقره‌ای، برنزی، رزگلد و جواهرات)
  {
    id: 'royal-gold-24k',
    flag: '🥇',
    count: 5,
    category: 'metallic',
    nameFa: 'طلایی سلطنتی ۲۴ عیار (براق و برجسته)',
    nameEn: 'Royal 24K Gold (Metallic Sheen)',
    colors: ['#784B00', '#D4AF37', '#FFF8B5', '#E5A93C', '#5C3A00'],
    direction: 'diagonal',
    style: 'smooth',
  },
  {
    id: 'mirror-gold-chrome',
    flag: '🪙',
    count: 4,
    category: 'metallic',
    nameFa: 'طلایی آینه‌ای درخشان (Mirror Gold)',
    nameEn: 'Mirror Gold Chrome',
    colors: ['#9A6700', '#FACC15', '#FFFFFF', '#CA8A04'],
    direction: 'vertical',
    style: 'smooth',
  },
  {
    id: 'silver-mirror-chrome',
    flag: '🥈',
    count: 5,
    category: 'metallic',
    nameFa: 'نقره‌ای کروم آینه‌ای (Silver Chrome)',
    nameEn: 'Silver Mirror Chrome',
    colors: ['#475569', '#CBD5E1', '#FFFFFF', '#94A3B8', '#334155'],
    direction: 'diagonal',
    style: 'smooth',
  },
  {
    id: 'sterling-silver-bright',
    flag: '💿',
    count: 3,
    category: 'metallic',
    nameFa: 'نقره‌ای استرلینگ روشن (Sterling Silver)',
    nameEn: 'Bright Sterling Silver',
    colors: ['#64748B', '#F8FAFC', '#94A3B8'],
    direction: 'vertical',
    style: 'smooth',
  },
  {
    id: 'platinum-titanium',
    flag: '🛡️',
    count: 4,
    category: 'metallic',
    nameFa: 'پلاتینیوم و تیتانیوم یخی (Platinum)',
    nameEn: 'Platinum & Icy Titanium',
    colors: ['#1E293B', '#94A3B8', '#FFFFFF', '#475569'],
    direction: 'diagonal',
    style: 'smooth',
  },
  {
    id: 'rose-gold-luxury',
    flag: '🌸',
    count: 4,
    category: 'metallic',
    nameFa: 'رزگلد لوکس و صورتی متالیک (Rose Gold)',
    nameEn: 'Luxury Rose Gold',
    colors: ['#7F3943', '#E6A4B4', '#FFF1F2', '#B76E79'],
    direction: 'diagonal',
    style: 'smooth',
  },
  {
    id: 'antique-bronze-copper',
    flag: '🥉',
    count: 4,
    category: 'metallic',
    nameFa: 'برنز و مس باستانی (Bronze & Copper)',
    nameEn: 'Antique Bronze & Copper',
    colors: ['#4A2511', '#CD7F32', '#FDE68A', '#7C2D12'],
    direction: 'diagonal',
    style: 'smooth',
  },
  {
    id: 'champagne-gold',
    flag: '🥂',
    count: 3,
    category: 'metallic',
    nameFa: 'طلایی شامپاینی ملایم (Champagne Gold)',
    nameEn: 'Soft Champagne Gold',
    colors: ['#926C35', '#F3E5AB', '#C5A059'],
    direction: 'vertical',
    style: 'smooth',
  },
  {
    id: 'imperial-gold-onyx',
    flag: '👑',
    count: 3,
    category: 'metallic',
    nameFa: 'طلایی و مشکی امپراتوری (Gold & Onyx)',
    nameEn: 'Imperial Gold & Black Onyx',
    colors: ['#090A0F', '#D4AF37', '#FEF08A'],
    direction: 'diagonal',
    style: 'smooth',
  },
  {
    id: 'diamond-crystal',
    flag: '💎',
    count: 4,
    category: 'metallic',
    nameFa: 'الماسی و کریستال درخشان (Diamond)',
    nameEn: 'Sparkling Diamond Crystal',
    colors: ['#0284C7', '#BAE6FD', '#FFFFFF', '#38BDF8'],
    direction: 'diagonal',
    style: 'smooth',
  },
  {
    id: 'emerald-gold-royal',
    flag: '💚',
    count: 3,
    category: 'metallic',
    nameFa: 'زمرد سلطنتی و طلا (Emerald & Gold)',
    nameEn: 'Royal Emerald & Gold',
    colors: ['#064E3B', '#10B981', '#FACC15'],
    direction: 'diagonal',
    style: 'smooth',
  },
  {
    id: 'ruby-crimson-metallic',
    flag: '❤️',
    count: 4,
    category: 'metallic',
    nameFa: 'یاقوت سرخ متالیک (Metallic Ruby)',
    nameEn: 'Metallic Ruby Crimson',
    colors: ['#450A0A', '#EF4444', '#FECACA', '#7F1D1D'],
    direction: 'diagonal',
    style: 'smooth',
  },
  {
    id: 'sapphire-silver-royal',
    flag: '💙',
    count: 4,
    category: 'metallic',
    nameFa: 'یاقوت کبود و نقره‌ای (Sapphire & Silver)',
    nameEn: 'Royal Sapphire & Silver',
    colors: ['#172554', '#2563EB', '#E2E8F0', '#1E3A8A'],
    direction: 'diagonal',
    style: 'smooth',
  },
  {
    id: 'gunmetal-dark-silver',
    flag: '⚔️',
    count: 4,
    category: 'metallic',
    nameFa: 'فولاد تیره و نقره دودی (Gunmetal Steel)',
    nameEn: 'Dark Gunmetal & Steel',
    colors: ['#090D16', '#334155', '#CBD5E1', '#0F172A'],
    direction: 'diagonal',
    style: 'smooth',
  },
  {
    id: 'pearl-holographic-opal',
    flag: '🐚',
    count: 5,
    category: 'metallic',
    nameFa: 'صدفی و هولوگرافیک هفت‌رنگ (Holographic)',
    nameEn: 'Pearl & Holographic Opal',
    colors: ['#FBCFE8', '#E9D5FF', '#FFFFFF', '#BAE6FD', '#A7F3D0'],
    direction: 'diagonal',
    style: 'smooth',
  },
  {
    id: 'polished-copper',
    flag: '🔥',
    count: 3,
    category: 'metallic',
    nameFa: 'مس صیقلی درخشان (Polished Copper)',
    nameEn: 'Polished Copper Sheen',
    colors: ['#5C2410', '#F97316', '#FFEDD5'],
    direction: 'diagonal',
    style: 'smooth',
  },

  // 3-COLOR FLAGS (پرچم‌های ۳ رنگ محبوب)
  {
    id: 'iran',
    flag: '🇮🇷',
    count: 3,
    category: '3color',
    nameFa: 'پرچم ۳ رنگ ایران (سبز، سفید، قرمز)',
    nameEn: 'Iran Flag (Green, White, Red)',
    colors: ['#239F40', '#FFFFFF', '#DA0000'],
    direction: 'vertical',
    style: 'stripes',
  },
  {
    id: 'afghanistan',
    flag: '🇦🇫',
    count: 3,
    category: '3color',
    nameFa: 'پرچم ۳ رنگ افغانستان (سیاه، سرخ، سبز)',
    nameEn: 'Afghanistan Flag (Black, Red, Green)',
    colors: ['#000000', '#D32011', '#007A3D'],
    direction: 'horizontal',
    style: 'stripes',
  },
  {
    id: 'germany',
    flag: '🇩🇪',
    count: 3,
    category: '3color',
    nameFa: 'پرچم ۳ رنگ آلمان (سیاه، سرخ، طلایی)',
    nameEn: 'Germany Flag (Black, Red, Gold)',
    colors: ['#000000', '#DD0000', '#FFCE00'],
    direction: 'vertical',
    style: 'stripes',
  },
  {
    id: 'france',
    flag: '🇫🇷',
    count: 3,
    category: '3color',
    nameFa: 'پرچم ۳ رنگ فرانسه (آبی، سفید، سرخ)',
    nameEn: 'France Flag (Blue, White, Red)',
    colors: ['#002654', '#FFFFFF', '#ED2939'],
    direction: 'horizontal',
    style: 'stripes',
  },
  {
    id: 'italy',
    flag: '🇮🇹',
    count: 3,
    category: '3color',
    nameFa: 'پرچم ۳ رنگ ایتالیا (سبز، سفید، سرخ)',
    nameEn: 'Italy Flag (Green, White, Red)',
    colors: ['#009246', '#FFFFFF', '#CE2B37'],
    direction: 'horizontal',
    style: 'stripes',
  },
  {
    id: 'argentina',
    flag: '🇦🇷',
    count: 3,
    category: '3color',
    nameFa: 'پرچم ۳ رنگ آرژانتین (آبی، سفید، آبی)',
    nameEn: 'Argentina Flag (Sky Blue, White, Sky Blue)',
    colors: ['#74ACDF', '#FFFFFF', '#74ACDF'],
    direction: 'vertical',
    style: 'stripes',
  },
  {
    id: 'brazil',
    flag: '🇧🇷',
    count: 3,
    category: '3color',
    nameFa: 'پرچم ۳ رنگ برزیل (سبز، زرد، آبی)',
    nameEn: 'Brazil Flag (Green, Yellow, Blue)',
    colors: ['#009739', '#FEDD00', '#012169'],
    direction: 'vertical',
    style: 'stripes',
  },
  {
    id: 'spain',
    flag: '🇪🇸',
    count: 3,
    category: '3color',
    nameFa: 'پرچم ۳ رنگ اسپانیا (سرخ، زرد، سرخ)',
    nameEn: 'Spain Flag (Red, Yellow, Red)',
    colors: ['#AA151B', '#F1BF00', '#AA151B'],
    direction: 'vertical',
    style: 'stripes',
  },
  {
    id: 'sunset-3',
    flag: '🌅',
    count: 3,
    category: '3color',
    nameFa: '۳ رنگ غروب آفتاب (بنفش، سرخ، نارنجی)',
    nameEn: 'Sunset 3-Color (Purple, Red, Orange)',
    colors: ['#4A00E0', '#8E2DE2', '#FF8008'],
    direction: 'vertical',
    style: 'smooth',
  },
  {
    id: 'cyber-3',
    flag: '⚡',
    count: 3,
    category: '3color',
    nameFa: '۳ رنگ سایبر نئون (فیروزه‌ای، آبی، بنفش)',
    nameEn: 'Cyber 3-Color (Cyan, Blue, Purple)',
    colors: ['#00F2FE', '#4FACFE', '#7F00FF'],
    direction: 'vertical',
    style: 'smooth',
  },
  {
    id: 'gold-3',
    flag: '✨',
    count: 3,
    category: '3color',
    nameFa: '۳ رنگ طلایی متالیک (قهوه‌ای، طلایی، کرم)',
    nameEn: 'Gold 3-Color (Bronze, Gold, Cream)',
    colors: ['#5C3D00', '#E5A93C', '#FFF3B0'],
    direction: 'vertical',
    style: 'smooth',
  },

  // 2-COLOR FLAGS & COMBOS (ترکیب‌های ۲ رنگ)
  {
    id: 'turkey',
    flag: '🇹🇷',
    count: 2,
    category: '2color',
    nameFa: 'پرچم ۲ رنگ ترکیه (سرخ و سفید)',
    nameEn: 'Turkey 2-Color (Red & White)',
    colors: ['#E30A17', '#FFFFFF'],
    direction: 'vertical',
    style: 'stripes',
  },
  {
    id: 'black-white',
    flag: '🏴',
    count: 2,
    category: '2color',
    nameFa: '۲ رنگ سیاه و سفید کلاسیک',
    nameEn: 'Classic Black & White',
    colors: ['#000000', '#FFFFFF'],
    direction: 'vertical',
    style: 'stripes',
  },
  {
    id: 'gold-dark',
    flag: '👑',
    count: 2,
    category: '2color',
    nameFa: '۲ رنگ طلایی لوکس و مشکی',
    nameEn: 'Luxury Gold & Black',
    colors: ['#D4AF37', '#111827'],
    direction: 'vertical',
    style: 'stripes',
  },
  {
    id: 'cyan-navy',
    flag: '💎',
    count: 2,
    category: '2color',
    nameFa: '۲ رنگ فیروزه‌ای و سرمه‌ای',
    nameEn: 'Cyan & Deep Navy',
    colors: ['#00F2FE', '#002244'],
    direction: 'vertical',
    style: 'stripes',
  },
  {
    id: 'sky-white',
    flag: '💙',
    count: 2,
    category: '2color',
    nameFa: '۲ رنگ آبی آسمانی و سفید',
    nameEn: 'Sky Blue & Pure White',
    colors: ['#0088CC', '#FFFFFF'],
    direction: 'vertical',
    style: 'stripes',
  },
  {
    id: 'neon-duo',
    flag: '💜',
    count: 2,
    category: '2color',
    nameFa: '۲ رنگ بنفش و صورتی نئون',
    nameEn: 'Neon Purple & Pink',
    colors: ['#7928CA', '#FF0080'],
    direction: 'vertical',
    style: 'smooth',
  },

  // 4-COLOR PALETTES (ترکیب‌های ۴ رنگ)
  {
    id: 'google-4',
    flag: '🌐',
    count: 4,
    category: '4color',
    nameFa: 'پالت ۴ رنگ گوگل (آبی، سرخ، زرد، سبز)',
    nameEn: 'Google 4-Colors (Blue, Red, Yellow, Green)',
    colors: ['#4285F4', '#EA4335', '#FBBC05', '#34A853'],
    direction: 'vertical',
    style: 'stripes',
  },
  {
    id: 'cmyk-4',
    flag: '🎨',
    count: 4,
    category: '4color',
    nameFa: 'پالت ۴ رنگ CMYK چاپ (سایان، مجنتا، زرد، سیاه)',
    nameEn: 'CMYK 4-Color Print (Cyan, Magenta, Yellow, Black)',
    colors: ['#00E5FF', '#FF007F', '#FFEA00', '#111827'],
    direction: 'vertical',
    style: 'stripes',
  },
  {
    id: 'sunset-4',
    flag: '🌇',
    count: 4,
    category: '4color',
    nameFa: '۴ رنگ غروب افق (سرمه‌ای، بنفش، صورتی، زرد)',
    nameEn: 'Sunset Horizon 4-Color',
    colors: ['#1A102F', '#7B2CBF', '#FF007F', '#FFAA00'],
    direction: 'vertical',
    style: 'stripes',
  },
  {
    id: 'aurora-4',
    flag: '🌌',
    count: 4,
    category: '4color',
    nameFa: '۴ رنگ شفق قطبی (سرمه‌ای، فیروزه‌ای، سبز زمردی، لیمویی)',
    nameEn: 'Aurora 4-Color (Navy, Cyan, Emerald, Lime)',
    colors: ['#0B132B', '#00B4D8', '#10B981', '#A3E635'],
    direction: 'vertical',
    style: 'smooth',
  },
  {
    id: 'fire-ice-4',
    flag: '🔥',
    count: 4,
    category: '4color',
    nameFa: '۴ رنگ آتش و یخ (آبی یخی، نیلی، پرتقالی، سرخ)',
    nameEn: 'Fire & Ice 4-Color',
    colors: ['#99F6E4', '#0284C7', '#F97316', '#DC2626'],
    direction: 'vertical',
    style: 'stripes',
  },
  {
    id: 'rainbow-6',
    flag: '🌈',
    count: 6,
    category: 'multi',
    nameFa: 'رنگین‌کمان ۶ رنگ',
    nameEn: 'Rainbow (6 Colors)',
    colors: ['#FF0000', '#FF7F00', '#FFFF00', '#00FF00', '#0000FF', '#8B00FF'],
    direction: 'vertical',
    style: 'smooth',
  },
];

export function getCssGradientString(
  colors: string[],
  style: 'stripes' | 'smooth' | 'radial',
  direction: 'vertical' | 'horizontal' | 'diagonal' | 'radial'
): string {
  const dirMap = {
    vertical: 'to bottom',
    horizontal: 'to right',
    diagonal: '135deg',
    radial: 'circle',
  };
  const safeColors = colors && colors.length > 0 ? colors : ['#239F40', '#FFFFFF', '#DA0000'];
  const N = safeColors.length;

  if (style === 'radial' || direction === 'radial') {
    if (style === 'stripes' && N > 1) {
      const stops = safeColors.map((c, i) => `${c} ${(i / N) * 100}%, ${c} ${((i + 1) / N) * 100}%`).join(', ');
      return `radial-gradient(circle, ${stops})`;
    }
    return `radial-gradient(circle, ${safeColors.join(', ')})`;
  }

  if (style === 'stripes' && N > 1) {
    const stops = safeColors.map((c, i) => `${c} ${(i / N) * 100}%, ${c} ${((i + 1) / N) * 100}%`).join(', ');
    return `linear-gradient(${dirMap[direction] || 'to bottom'}, ${stops})`;
  }

  return `linear-gradient(${dirMap[direction] || 'to bottom'}, ${safeColors.join(', ')})`;
}

const QUICK_EMOJIS = ['🔥', '❤️', '😂', '👍', '🎉', '✨', '⚡', '💥', '🚀', '⭐', '💯', '👑', '✅', '🔷', '🛡️'];

const COLOR_SWATCHES = [
  '#D4AF37', // Metallic Gold
  '#FFD700', // Bright Gold
  '#C0C0C0', // Silver
  '#E2E8F0', // Platinum Silver
  '#E6A4B4', // Rose Gold
  '#CD7F32', // Bronze
  '#24A1DE', // Telegram Blue
  '#0088CC', // Telegram Deep
  '#F59E0B', // Amber / Gold
  '#EF4444', // Crimson Red
  '#10B981', // Mint Green
  '#8B5CF6', // Purple
  '#EC4899', // Pink
  '#F97316', // Orange
  '#0F172A', // Midnight Black
  '#FFFFFF', // White
  '#000000', // Black
  '#64748B', // Slate
];

const FONT_OPTIONS = [
  { id: 'Vazirmatn, Arial, sans-serif', labelFa: 'وزیرمتن (فارسی/انگلیسی)', labelEn: 'Vazirmatn' },
  { id: 'Arial, sans-serif', labelFa: 'آریال (Arial)', labelEn: 'Arial' },
  { id: 'Impact, sans-serif', labelFa: 'ایمپکت - بولد میم (Impact)', labelEn: 'Impact (Meme)' },
  { id: 'Trebuchet MS, sans-serif', labelFa: 'تربوشت (Trebuchet)', labelEn: 'Trebuchet MS' },
  { id: 'Georgia, serif', labelFa: 'جورجیا (Georgia)', labelEn: 'Georgia' },
  { id: 'Comic Sans MS, cursive', labelFa: 'فانتزی (Comic Sans)', labelEn: 'Comic Sans MS' },
  { id: 'Courier New, monospace', labelFa: 'ماشین‌تحریر (Courier)', labelEn: 'Courier New' },
  { id: 'system-ui, sans-serif', labelFa: 'سیستم تلگرام (System)', labelEn: 'Telegram System' },
];

export const LayerPanel: React.FC<LayerPanelProps> = ({
  lang,
  lottieData,
  selectedLayerIndex,
  onSelectLayer,
  lockedLayerIndices = [],
  onToggleLayerLock,
  onToggleAllLocks,
  onAddShapeLayer,
  onAddTextLayer,
  onAddSvgLayer,
  onAddImageLayer,
  onFillVectorWithImage,
  onRemoveVectorTexture,
  onReplaceLayerWithImage,
  onOpenBadgeCustomizer,
  onOpenTgsMixer,
  onOpenReplaceLayer,
  onOpenImageColorPicker,
  onRemoveBackground,
  onDeleteLayer,
  onDuplicateLayer,
  onDuplicateWithShadow,
  onMoveLayer,
  onToggleLayerVisibility,
  onUpdateLayerName,
  onUpdateLayerTransform,
  onUpdateLayerColor,
  onApplyLayerGradient,
  onUpdateLayerText,
  onApplyPresetToLayer,
  onApplyBoxTravelEffect,
  onApplyLayerParticleEffect,
  onUnpackPrecomps,
  onSplitShapeLayer,
  onUpdateLayerShapes,
  onPromoteShapeToLayer,
  onOpenLayerExportModal,
  onOpenDeepExtractModal,
  onDeepExtractAllLayers,
  onOpenSplitModal,
  onUnlinkLayerParent,
  onOpenRepackModal,
  onQuickRepackExtracted,
  hasExtractedLayers,
  extractedLayerCount,
  replacedLayerIndex,
  onFixScatteredSticker,
  onClose,
}) => {
  const isFa = lang === 'fa';
  const hasPrecomps = lottieData.layers.some((l) => {
    if (l.ty !== 0) return false;
    const refId = l.refId != null ? l.refId : (l as any).ref_id;
    if (refId == null || !Array.isArray(lottieData.assets)) return false;
    const asset = lottieData.assets.find((a: any) => String(a.id) === String(refId));
    return Boolean(asset && Array.isArray(asset.layers) && asset.layers.length > 0);
  });
  const [activeTab, setActiveTab] = useState<'layers' | 'shapes' | 'text' | 'transform' | 'style' | 'presets'>('layers');
  const [showAddMenu, setShowAddMenu] = useState<boolean>(false);
  const [selectedMultiInds, setSelectedMultiInds] = useState<number[]>([]);
  const [isBgRemoverOpen, setIsBgRemoverOpen] = useState<boolean>(false);
  const [isBoxTravelModalOpen, setIsBoxTravelModalOpen] = useState<boolean>(false);
  const [isParticleModalOpen, setIsParticleModalOpen] = useState<boolean>(false);
  const fontFileInputRef = useRef<HTMLInputElement>(null);
  const svgFileInputRef = useRef<HTMLInputElement>(null);
  const imageFileInputRef = useRef<HTMLInputElement>(null);
  const layerPhotoInputRef = useRef<HTMLInputElement>(null);

  const handleQuickRemoveBg = (targetColor: 'black' | 'white' | 'fullscreen-rect') => {
    if (onRemoveBackground && selectedLayerIndex != null) {
      onRemoveBackground({
        targetColor,
        scope: 'selected',
        layerIndex: selectedLayerIndex,
        mode: 'delete-shape',
        tolerance: 18,
      });
    }
  };

  // Custom Font Management
  const [customFonts, setCustomFonts] = useState<CustomFontItem[]>([]);
  const [isUploadingFont, setIsUploadingFont] = useState<boolean>(false);
  const [fontStatusMessage, setFontStatusMessage] = useState<string | null>(null);
  // Full layer preview presentation mode ('contained' fits shape, 'canvas' shows canvas 512x512 positioning)
  const [previewViewMode, setPreviewViewMode] = useState<'contained' | 'canvas'>('contained');

  // Layer Multi-Color & Flag Fill state
  const [layerGradColors, setLayerGradColors] = useState<string[]>(['#784B00', '#D4AF37', '#FFF8B5', '#E5A93C', '#5C3A00']);
  const [layerGradStyle, setLayerGradStyle] = useState<'stripes' | 'smooth' | 'radial'>('smooth');
  const [layerGradDirection, setLayerGradDirection] = useState<'vertical' | 'horizontal' | 'diagonal' | 'radial'>('diagonal');
  const [presetCountFilter, setPresetCountFilter] = useState<'all' | 'metallic' | '3' | '2' | '4'>('all');

  // Selective single color replacement within layer
  const [selectedLayerColorToReplace, setSelectedLayerColorToReplace] = useState<string | null>(null);
  const [layerColorReplacementHex, setLayerColorReplacementHex] = useState<string>('#0088CC');
  const [expandedPrecompIndices, setExpandedPrecompIndices] = useState<number[]>([]);

  useEffect(() => {
    initializePresetWebFonts();
    setCustomFonts(getSavedCustomFonts());
  }, []);

  const handleFontUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploadingFont(true);
    setFontStatusMessage(null);
    try {
      const newFont = await registerCustomFontFile(file);
      const updated = getSavedCustomFonts();
      setCustomFonts(updated);
      setFontStatusMessage(isFa ? `فونت "${newFont.name}" با موفقیت ثبت و اعمال شد!` : `Font "${newFont.name}" uploaded successfully!`);
      if (selectedLayer && (selectedLayer.ty === 5 || selectedLayer.t)) {
        onUpdateLayerText(selectedLayer.ind, { fontFamily: `'${newFont.name}', sans-serif` });
      }
    } catch (err: any) {
      setFontStatusMessage(isFa ? `خطا در بارگذاری فونت: ${err.message || 'فایل نامعتبر است'}` : `Font error: ${err.message}`);
    } finally {
      setIsUploadingFont(false);
      if (fontFileInputRef.current) {
        fontFileInputRef.current.value = '';
      }
    }
  };

  const handleSvgFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      const content = evt.target?.result as string;
      if (content && onAddSvgLayer) {
        onAddSvgLayer(content, file.name);
      }
    };
    reader.readAsText(file);
    if (svgFileInputRef.current) {
      svgFileInputRef.current.value = '';
    }
    setShowAddMenu(false);
  };

  const handleImageFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const comp = await compressImageForSticker(file, 512, 0.94);
      if (onAddImageLayer) {
        onAddImageLayer(comp.dataUrl, comp.width, comp.height, file.name);
      }
    } catch {
      const reader = new FileReader();
      reader.onload = (evt) => {
        const dataUrl = evt.target?.result as string;
        const img = new Image();
        img.onload = () => {
          if (onAddImageLayer) {
            onAddImageLayer(dataUrl, img.naturalWidth || 512, img.naturalHeight || 512, file.name);
          }
        };
        img.src = dataUrl;
      };
      reader.readAsDataURL(file);
    }
    if (imageFileInputRef.current) {
      imageFileInputRef.current.value = '';
    }
    setShowAddMenu(false);
  };

  const handleDirectLayerPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || selectedLayerIndex === null) return;
    try {
      const comp = await compressImageForSticker(file, 512, 0.94);
      if (onFillVectorWithImage) {
        onFillVectorWithImage(
          selectedLayerIndex,
          comp.dataUrl,
          comp.width,
          comp.height,
          file.name,
          1.0,
          0,
          0,
          true
        );
      } else if (onReplaceLayerWithImage) {
        onReplaceLayerWithImage(
          selectedLayerIndex,
          comp.dataUrl,
          comp.width,
          comp.height,
          file.name,
          true
        );
      }
    } catch {
      const reader = new FileReader();
      reader.onload = (evt) => {
        const dataUrl = evt.target?.result as string;
        if (dataUrl) {
          const img = new Image();
          img.onload = () => {
            if (onFillVectorWithImage) {
              onFillVectorWithImage(
                selectedLayerIndex,
                dataUrl,
                img.naturalWidth || 512,
                img.naturalHeight || 512,
                file.name,
                1.0,
                0,
                0,
                true
              );
            } else if (onReplaceLayerWithImage) {
              onReplaceLayerWithImage(
                selectedLayerIndex,
                dataUrl,
                img.naturalWidth || 512,
                img.naturalHeight || 512,
                file.name,
                true
              );
            }
          };
          img.src = dataUrl;
        }
      };
      reader.readAsDataURL(file);
    }
    if (layerPhotoInputRef.current) {
      layerPhotoInputRef.current.value = '';
    }
  };

  const handleDeleteCustomFont = (fontId: string, fontName: string, ev: React.MouseEvent) => {
    ev.stopPropagation();
    const updated = removeCustomFont(fontId);
    setCustomFonts(updated);
  };

  const selectedLayerFound = selectedLayerIndex != null ? findLayerInLottie(lottieData, selectedLayerIndex) : null;
  const selectedLayer = selectedLayerFound?.layer;
  const selectedParentPrecompLayer = selectedLayerFound?.parentAsset
    ? lottieData.layers.find(
        (l) => l.ty === 0 && String(l.refId ?? (l as any).ref_id ?? '') === String(selectedLayerFound.parentAsset.id)
      )
    : undefined;
  const isTextLayer = selectedLayer?.ty === 5 || Boolean(selectedLayer?.t);

  const [isScaleLinked, setIsScaleLinked] = useState<boolean>(true);

  // Extract current transform values from selected layer
  const getTransformValues = (layer?: LottieLayer) => {
    if (!layer || !layer.ks) {
      return { 
        posX: 256, 
        posY: 256, 
        posZ: 0,
        scaleX: 100, 
        scaleY: 100, 
        scaleZ: 100,
        rot: 0, 
        rotX: 0,
        rotY: 0,
        rotZ: 0,
        opac: 100,
        anchorX: 256,
        anchorY: 256,
        anchorZ: 0,
        is3D: false,
        blendMode: 0,
        trackMatte: 0,
        parent: undefined as number | undefined,
        inPoint: 0,
        outPoint: lottieData.op || 60,
        startTime: 0,
        timeStretch: 100,
        motionBlur: false,
        autoOrient: false,
      };
    }
    const t = getLayerTransformValues(layer);
    return {
      posX: t.posX,
      posY: t.posY,
      posZ: t.posZ,
      scaleX: t.scaleX,
      scaleY: t.scaleY,
      scaleZ: t.scaleZ,
      rot: t.rotation,
      rotX: t.rotationX,
      rotY: t.rotationY,
      rotZ: t.rotationZ,
      opac: t.opacity,
      anchorX: t.anchorX,
      anchorY: t.anchorY,
      anchorZ: t.anchorZ,
      is3D: t.is3D,
      blendMode: t.blendMode,
      trackMatte: t.trackMatte,
      parent: t.parent,
      inPoint: t.inPoint,
      outPoint: t.outPoint,
      startTime: t.startTime,
      timeStretch: t.timeStretch,
      motionBlur: t.motionBlur,
      autoOrient: t.autoOrient,
    };
  };

  // Extract fill & stroke color & details from layer using universal recursive analyzer
  const getStyleValues = (layer?: LottieLayer): LayerColorInfo => {
    return extractLayerColorDetails(lottieData, layer);
  };

  // Extract text values for text layers
  const getTextValues = (layer?: LottieLayer) => {
    if (!layer || !layer.t || !layer.t.d || !layer.t.d.k || !layer.t.d.k[0]?.s) {
      return {
        text: 'متن استیکر',
        fontSize: 44,
        fontColorHex: '#FFFFFF',
        strokeColorHex: '#000000',
        strokeWidth: 3,
        fontFamily: 'Vazirmatn, Arial, sans-serif',
        align: 2, // center
        letterSpacing: 0,
      };
    }

    const doc = layer.t.d.k[0].s;
    const fontColorHex = (doc.fc && Array.isArray(doc.fc) && doc.fc.length >= 3) 
      ? rgbToHex(doc.fc[0], doc.fc[1], doc.fc[2]) 
      : '#FFFFFF';
    const strokeColorHex = (doc.sc && Array.isArray(doc.sc) && doc.sc.length >= 3) 
      ? rgbToHex(doc.sc[0], doc.sc[1], doc.sc[2]) 
      : '#000000';

    return {
      text: doc.t || '',
      fontSize: doc.s || 44,
      fontColorHex,
      strokeColorHex,
      strokeWidth: doc.sw !== undefined ? doc.sw : 0,
      fontFamily: doc.f || 'Vazirmatn, Arial, sans-serif',
      align: doc.j !== undefined ? doc.j : 2,
      letterSpacing: doc.tr || 0,
    };
  };

  const transformVals = getTransformValues(selectedLayer);
  const styleVals = getStyleValues(selectedLayer);
  const textVals = getTextValues(selectedLayer);

  return (
    <>
      {/* Mobile backdrop */}
      {onClose && (
        <div 
          onClick={onClose} 
          className="lg:hidden fixed inset-0 bg-slate-950/75 backdrop-blur-xs z-40 animate-in fade-in duration-150" 
        />
      )}

      <aside 
        id="layers-panel" 
        className="fixed lg:static inset-y-0 end-0 z-50 lg:z-20 w-[90vw] max-w-[360px] lg:w-84 bg-slate-900 border-s border-slate-800 flex flex-col h-full select-none shrink-0 shadow-2xl lg:shadow-none animate-in slide-in-from-right lg:animate-none duration-150"
      >
      {/* Panel Top Tabs */}
      <div className="flex items-center border-b border-slate-800 bg-slate-950/80 p-1 gap-1 overflow-x-auto">
        <button
          id="tab-btn-layers"
          onClick={() => setActiveTab('layers')}
          className={`flex-1 py-1.5 px-2 text-xs font-semibold rounded-lg transition flex items-center justify-center gap-1 shrink-0 ${
            activeTab === 'layers' ? 'bg-slate-800 text-cyan-400 shadow' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>{isFa ? 'لایه‌ها' : 'Layers'}</span>
        </button>

        {selectedLayer && selectedLayer.ty === 4 && (
          <button
            id="tab-btn-vector-shapes"
            onClick={() => setActiveTab('shapes')}
            className={`flex-1 py-1.5 px-2 text-xs font-semibold rounded-lg transition flex items-center justify-center gap-1 shrink-0 ${
              activeTab === 'shapes' ? 'bg-cyan-950 text-cyan-300 border border-cyan-500/60 shadow' : 'text-cyan-400 hover:text-cyan-200'
            }`}
          >
            <PenTool className="w-3.5 h-3.5 text-cyan-400" />
            <span>{isFa ? 'لایه‌های این وکتور' : 'Vector Shapes'}</span>
          </button>
        )}

        {isTextLayer && (
          <button
            id="tab-btn-text"
            onClick={() => setActiveTab('text')}
            className={`flex-1 py-1.5 px-2 text-xs font-semibold rounded-lg transition flex items-center justify-center gap-1 shrink-0 ${
              activeTab === 'text' ? 'bg-cyan-950 text-cyan-300 border border-cyan-700/60 shadow' : 'text-cyan-400 hover:text-cyan-200'
            }`}
          >
            <Type className="w-3.5 h-3.5 text-cyan-400" />
            <span>{isFa ? 'ویرایش متن' : 'Text'}</span>
          </button>
        )}

        <button
          id="tab-btn-transform"
          onClick={() => setActiveTab('transform')}
          disabled={!selectedLayer}
          className={`flex-1 py-1.5 px-2 text-xs font-semibold rounded-lg transition flex items-center justify-center gap-1 shrink-0 ${
            activeTab === 'transform' ? 'bg-slate-800 text-cyan-400 shadow' : 'text-slate-400 hover:text-slate-200 disabled:opacity-30'
          }`}
        >
          <Sliders className="w-3.5 h-3.5" />
          <span>{isFa ? 'موقعیت' : 'Coord'}</span>
        </button>

        <button
          id="tab-btn-style"
          onClick={() => setActiveTab('style')}
          disabled={!selectedLayer}
          className={`flex-1 py-1.5 px-2 text-xs font-semibold rounded-lg transition flex items-center justify-center gap-1 shrink-0 ${
            activeTab === 'style' ? 'bg-slate-800 text-cyan-400 shadow' : 'text-slate-400 hover:text-slate-200 disabled:opacity-30'
          }`}
        >
          <Palette className="w-3.5 h-3.5" />
          <span>{isFa ? 'رنگ' : 'Style'}</span>
        </button>

        <button
          id="tab-btn-presets"
          onClick={() => setActiveTab('presets')}
          disabled={!selectedLayer}
          className={`flex-1 py-1.5 px-2 text-xs font-semibold rounded-lg transition flex items-center justify-center gap-1 shrink-0 ${
            activeTab === 'presets' ? 'bg-slate-800 text-cyan-400 shadow' : 'text-slate-400 hover:text-slate-200 disabled:opacity-30'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>{isFa ? 'افکت' : 'Motion'}</span>
        </button>

        {onClose && (
          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-white rounded-lg transition shrink-0"
            title={isFa ? 'بستن پنل' : 'Close Panel'}
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Main Tab Contents */}
      <div className="flex-1 overflow-y-auto p-3">
        
        {/* Hidden SVG File Input */}
        <input
          ref={svgFileInputRef}
          type="file"
          accept=".svg,image/svg+xml"
          onChange={handleSvgFileUpload}
          className="hidden"
        />

        {/* Hidden Image File Input */}
        <input
          ref={imageFileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/jpg,image/webp"
          onChange={handleImageFileUpload}
          className="hidden"
        />

        {/* TAB 1: LAYERS LIST & QUICK MANAGEMENT */}
        {activeTab === 'layers' && (
          <div className="flex flex-col gap-3">
            
            {/* Quick Action Bar: Add Text + Add Shape / SVG */}
            <div className="grid grid-cols-2 gap-2">
              <button
                id="btn-add-text-layer-quick"
                onClick={() => onAddTextLayer()}
                className="flex items-center justify-center gap-1.5 py-2 px-3 bg-gradient-to-r from-blue-600/30 to-cyan-600/30 hover:from-blue-600/40 hover:to-cyan-600/40 text-cyan-200 border border-cyan-500/40 rounded-xl font-medium text-xs transition shadow-sm active:scale-98"
              >
                <Type className="w-4 h-4 text-cyan-400 shrink-0" />
                <span>{isFa ? 'افزودن متن' : 'Add Text'}</span>
              </button>

              <div className="relative">
                <button
                  id="btn-add-shape-dropdown"
                  onClick={() => setShowAddMenu(!showAddMenu)}
                  className="w-full flex items-center justify-center gap-1.5 py-2 px-3 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-xl font-medium text-xs transition active:scale-98"
                >
                  <Plus className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>{isFa ? 'افزودن لایه / شکل' : 'Add Shape / SVG'}</span>
                </button>

                {showAddMenu && (
                  <div className="absolute top-full mt-1 end-0 w-64 bg-slate-950 border border-slate-700 rounded-xl shadow-2xl p-1.5 z-30 grid grid-cols-1 gap-1 animate-in fade-in zoom-in-95 duration-100 max-h-96 overflow-y-auto">
                    {onAddSvgLayer && (
                      <button
                        id="btn-upload-svg-as-layer"
                        onClick={() => {
                          svgFileInputRef.current?.click();
                        }}
                        className="flex items-center gap-2 p-2 text-xs text-emerald-200 bg-emerald-950/60 hover:bg-emerald-900/80 border border-emerald-500/40 rounded-lg transition text-start font-bold"
                      >
                        <Upload className="w-4 h-4 text-emerald-400 shrink-0" />
                        <span>{isFa ? '📁 آپلود فایل وکتور SVG' : '📁 Upload Vector SVG'}</span>
                      </button>
                    )}
                    {onAddImageLayer && (
                      <button
                        id="btn-upload-image-as-layer"
                        onClick={() => {
                          imageFileInputRef.current?.click();
                        }}
                        className="flex items-center gap-2 p-2 text-xs text-cyan-200 bg-cyan-950/60 hover:bg-cyan-900/80 border border-cyan-500/40 rounded-lg transition text-start font-bold"
                      >
                        <Upload className="w-4 h-4 text-cyan-400 shrink-0" />
                        <span>{isFa ? '🖼️ آپلود عکس (PNG / JPG / WebP)' : '🖼️ Upload Image (PNG / JPG)'}</span>
                      </button>
                    )}
                    {onOpenBadgeCustomizer && (
                      <button
                        id="btn-open-badge-studio-from-panel"
                        onClick={() => { onOpenBadgeCustomizer(); setShowAddMenu(false); }}
                        className="flex items-center gap-2 p-2 text-xs text-amber-200 bg-gradient-to-r from-amber-950/60 to-cyan-950/60 hover:from-amber-900/80 hover:to-cyan-900/80 border border-amber-500/40 rounded-lg transition text-start font-bold"
                      >
                        <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
                        <span>{isFa ? '✨ استودیو نشان تیک اختصاصی' : '✨ Custom Badge Studio'}</span>
                      </button>
                    )}
                    {onOpenTgsMixer && (
                      <button
                        id="btn-open-tgs-mixer-from-panel"
                        onClick={() => { onOpenTgsMixer(); setShowAddMenu(false); }}
                        className="flex items-center gap-2 p-2 text-xs text-emerald-200 bg-gradient-to-r from-emerald-950/70 to-teal-950/70 hover:from-emerald-900/90 hover:to-teal-900/90 border border-emerald-500/50 rounded-lg transition text-start font-bold shadow-sm"
                      >
                        <Layers className="w-4 h-4 text-emerald-400 shrink-0" />
                        <span>{isFa ? '🔀 ترکیب ۲ یا ۳ استیکر TGS (میکسر)' : '🔀 Mix 2 or 3 TGS Stickers'}</span>
                      </button>
                    )}
                    <button
                      id="btn-shape-telegram-badge"
                      onClick={() => { onAddShapeLayer('telegramBadge'); setShowAddMenu(false); }}
                      className="flex items-center gap-2 p-2 text-xs text-cyan-200 bg-cyan-950/40 hover:bg-cyan-900/60 border border-cyan-800/40 rounded-lg transition text-start font-medium"
                    >
                      <BadgeCheck className="w-4 h-4 text-cyan-400 shrink-0" />
                      <span>{isFa ? 'تیک آبی تلگرام (Verified)' : 'Telegram Blue Tick'}</span>
                    </button>
                    <button
                      onClick={() => { onAddShapeLayer('circle'); setShowAddMenu(false); }}
                      className="flex items-center gap-2 p-2 text-xs text-slate-200 hover:bg-slate-800 rounded-lg transition text-start"
                    >
                      <Circle className="w-4 h-4 text-amber-400 shrink-0" />
                      <span>{isFa ? 'دایره وکتور' : 'Circle'}</span>
                    </button>
                    <button
                      onClick={() => { onAddShapeLayer('rect'); setShowAddMenu(false); }}
                      className="flex items-center gap-2 p-2 text-xs text-slate-200 hover:bg-slate-800 rounded-lg transition text-start"
                    >
                      <Square className="w-4 h-4 text-blue-400 shrink-0" />
                      <span>{isFa ? 'مستطیل گوشه‌گرد' : 'Rounded Rectangle'}</span>
                    </button>
                    <button
                      onClick={() => { onAddShapeLayer('star'); setShowAddMenu(false); }}
                      className="flex items-center gap-2 p-2 text-xs text-slate-200 hover:bg-slate-800 rounded-lg transition text-start"
                    >
                      <Star className="w-4 h-4 text-yellow-400 shrink-0" />
                      <span>{isFa ? 'ستاره ۵ پر' : 'Star'}</span>
                    </button>
                    <button
                      onClick={() => { onAddShapeLayer('heart'); setShowAddMenu(false); }}
                      className="flex items-center gap-2 p-2 text-xs text-slate-200 hover:bg-slate-800 rounded-lg transition text-start"
                    >
                      <Heart className="w-4 h-4 text-red-400 shrink-0" />
                      <span>{isFa ? 'قلب ولنتاین' : 'Heart'}</span>
                    </button>
                    <button
                      onClick={() => { onAddShapeLayer('chatBubble'); setShowAddMenu(false); }}
                      className="flex items-center gap-2 p-2 text-xs text-slate-200 hover:bg-slate-800 rounded-lg transition text-start"
                    >
                      <MessageSquare className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>{isFa ? 'حباب گفتگو تلگرام' : 'Chat Bubble'}</span>
                    </button>
                    <button
                      onClick={() => { onAddShapeLayer('shield'); setShowAddMenu(false); }}
                      className="flex items-center gap-2 p-2 text-xs text-slate-200 hover:bg-slate-800 rounded-lg transition text-start"
                    >
                      <Shield className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>{isFa ? 'سپر امنیتی' : 'Shield'}</span>
                    </button>
                    <button
                      onClick={() => { onAddShapeLayer('crown'); setShowAddMenu(false); }}
                      className="flex items-center gap-2 p-2 text-xs text-slate-200 hover:bg-slate-800 rounded-lg transition text-start"
                    >
                      <Crown className="w-4 h-4 text-amber-400 shrink-0" />
                      <span>{isFa ? 'تاج پادشاهی' : 'Royal Crown'}</span>
                    </button>
                    <button
                      onClick={() => { onAddShapeLayer('flame'); setShowAddMenu(false); }}
                      className="flex items-center gap-2 p-2 text-xs text-slate-200 hover:bg-slate-800 rounded-lg transition text-start"
                    >
                      <Zap className="w-4 h-4 text-red-400 shrink-0" />
                      <span>{isFa ? 'شعله آتش' : 'Flame'}</span>
                    </button>
                    <button
                      onClick={() => { onAddShapeLayer('sparkle'); setShowAddMenu(false); }}
                      className="flex items-center gap-2 p-2 text-xs text-slate-200 hover:bg-slate-800 rounded-lg transition text-start"
                    >
                      <Sparkles className="w-4 h-4 text-cyan-400 shrink-0" />
                      <span>{isFa ? 'درخشش و ستاره ۴ پر' : 'Sparkle'}</span>
                    </button>
                    <button
                      onClick={() => { onAddShapeLayer('checkmark'); setShowAddMenu(false); }}
                      className="flex items-center gap-2 p-2 text-xs text-slate-200 hover:bg-slate-800 rounded-lg transition text-start"
                    >
                      <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>{isFa ? 'تیک تایید' : 'Checkmark'}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Vector Background Remover Bar */}
            <button
              id="btn-open-vector-bg-remover"
              type="button"
              onClick={() => setIsBgRemoverOpen(true)}
              className="w-full flex items-center justify-center gap-2 py-2 px-3 bg-gradient-to-r from-emerald-950/70 via-cyan-950/80 to-blue-950/70 hover:from-emerald-900/80 hover:to-blue-900/80 text-emerald-300 border border-emerald-500/40 hover:border-emerald-400 rounded-xl font-bold text-xs transition shadow-sm active:scale-98"
              title={isFa ? 'حذف پس‌زمینه مشکی، سفید یا رنگی و کادرهای تمام‌صفحه وکتور' : 'Strip black, white or custom background shapes'}
            >
              <Eraser className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{isFa ? '✂️ حذف پس‌زمینه وکتور (مشکی/سفید/رنگی)' : '✂️ Vector Background Remover (Black/White)'}</span>
            </button>

            {/* Layer Exporter & Deep Extractor Action Bar */}
            <div className="grid grid-cols-2 gap-2">
              <button
                id="btn-open-layer-export-modal"
                type="button"
                onClick={onOpenLayerExportModal}
                className="flex items-center justify-center gap-1.5 py-2 px-2.5 bg-gradient-to-r from-cyan-950/90 to-blue-950/90 hover:from-cyan-900 hover:to-blue-900 text-cyan-300 border border-cyan-500/50 hover:border-cyan-400 rounded-xl font-bold text-xs transition shadow-sm active:scale-98 cursor-pointer"
                title={isFa ? 'دانلود لایه‌ها به صورت وکتور SVG، تصویر PNG یا پکیج کامل ZIP' : 'Download layers as SVG, PNG or full ZIP'}
              >
                <Download className="w-4 h-4 text-cyan-400 shrink-0" />
                <span>{isFa ? '📥 دانلود لایه‌ها (ZIP/SVG)' : 'Export Layers (ZIP)'}</span>
              </button>

              <button
                id="btn-open-deep-extract-modal"
                type="button"
                onClick={onDeepExtractAllLayers || onOpenDeepExtractModal || onOpenLayerExportModal}
                className="flex items-center justify-center gap-1.5 py-2 px-2.5 bg-gradient-to-r from-amber-950/90 to-orange-950/90 hover:from-amber-900 hover:to-orange-900 text-amber-300 border border-amber-500/50 hover:border-amber-400 rounded-xl font-bold text-xs transition shadow-sm active:scale-98 cursor-pointer"
                title={isFa ? 'استخراج تمام لایه‌ها و تفکیک پری‌کامپوزیت‌ها در استیکر بدون هیچ‌گونه پراکندگی و تغییر شکل' : 'Extract all layers and unpack precomps without any scatter or shape distortion'}
              >
                <PackageOpen className="w-4 h-4 text-amber-400 shrink-0" />
                <span>{isFa ? '📦 استخراج تمام لایه‌ها' : 'Extract All Layers'}</span>
              </button>
            </div>

            {/* Split and Separate Layers Action Button */}
            <button
              id="btn-open-layer-split-modal"
              type="button"
              onClick={() => {
                const targetInds = selectedMultiInds.length > 0 
                  ? selectedMultiInds 
                  : (selectedLayerIndex != null ? [selectedLayerIndex] : []);
                onOpenSplitModal?.(targetInds);
              }}
              className="w-full flex items-center justify-center gap-2 py-2 px-3 bg-gradient-to-r from-purple-950/90 via-indigo-950/90 to-violet-950/90 hover:from-purple-900 hover:to-indigo-900 text-purple-200 border border-purple-500/50 hover:border-purple-400 rounded-xl font-bold text-xs transition shadow-sm active:scale-98 cursor-pointer"
              title={isFa ? 'تفکیک چند لایه و المان‌های استیکر به لایه‌های مجزا و مستقل' : 'Split and separate multiple layers and components'}
            >
              <Scissors className="w-4 h-4 text-purple-400 shrink-0" />
              <span>{isFa ? '✂️ تفکیک چند لایه به هم (جدا کردن اجزا)' : '✂️ Split & Separate Multiple Layers'}</span>
              {selectedMultiInds.length > 0 && (
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-full bg-purple-800 text-purple-200">
                  {selectedMultiInds.length}
                </span>
              )}
            </button>

            {/* Re-Pack and Bundle Layers Action Button */}
            <button
              id="btn-open-layer-repack-modal"
              type="button"
              onClick={() => {
                const targetInds = selectedMultiInds.length > 0
                  ? selectedMultiInds
                  : undefined;
                onOpenRepackModal?.(targetInds, replacedLayerIndex);
              }}
              className="w-full flex items-center justify-center gap-2 py-2 px-3 bg-gradient-to-r from-emerald-950/90 via-teal-950/90 to-slate-950/90 hover:from-emerald-900 hover:to-teal-900 text-emerald-200 border border-emerald-500/50 hover:border-emerald-400 rounded-xl font-bold text-xs transition shadow-sm active:scale-98 cursor-pointer"
              title={isFa ? 'جمع‌آوری و بسته‌بندی مجدد لایه‌ها درون یک پری‌کامپوزیت مرتب به همراه لایه جایگزین' : 'Re-pack extracted layers and replacement layer back into clean precomp'}
            >
              <PackagePlus className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{isFa ? '📦 جمع‌آوری و بسته‌بندی مجدد لایه‌ها (با لایه جایگزین)' : '📦 Re-Pack & Bundle Layers'}</span>
              {selectedMultiInds.length > 0 ? (
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-full bg-emerald-800 text-emerald-200">
                  {selectedMultiInds.length}
                </span>
              ) : hasExtractedLayers && extractedLayerCount ? (
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-full bg-emerald-800/80 text-emerald-300">
                  {extractedLayerCount}
                </span>
              ) : null}
            </button>

            {/* QUICK REPACK PROMPT BANNER WHEN EXTRACTED LAYERS EXIST */}
            {hasExtractedLayers && (
              <div className="bg-gradient-to-r from-emerald-950/90 via-teal-950/90 to-slate-950/90 border border-emerald-500/60 p-2.5 rounded-xl flex items-center justify-between gap-2 shadow-md animate-fade-in">
                <div className="flex items-center gap-2 min-w-0">
                  <PackagePlus className="w-4 h-4 text-emerald-400 shrink-0 animate-bounce" />
                  <div className="flex flex-col min-w-0">
                    <span className="text-xs text-emerald-200 font-bold truncate">
                      {isFa
                        ? `بازگشت لایه‌های استخراج‌شده به حالت قبل (${extractedLayerCount || ''} لایه)`
                        : `Extracted layers ready to return (${extractedLayerCount || ''})`}
                    </span>
                    <span className="text-[10px] text-emerald-300/80 font-medium truncate">
                      {isFa ? 'فقط لایه‌های استخراج‌شده جمع می‌شوند؛ سایر لایه‌ها دست‌نخورده می‌مانند' : 'Only extracted layers packed; others stay untouched'}
                    </span>
                    {replacedLayerIndex != null && (
                      <span className="text-[10px] text-amber-300 font-medium truncate flex items-center gap-1">
                        <Sparkles className="w-3 h-3 text-amber-400 shrink-0" />
                        <span>{isFa ? 'لایه جایگزین هم داخل بسته قرار می‌گیرد' : 'Replacement layer included'}</span>
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    id="btn-quick-repack-now"
                    type="button"
                    onClick={onQuickRepackExtracted || (() => onOpenRepackModal?.(undefined, replacedLayerIndex))}
                    className="px-2.5 py-1.5 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black rounded-lg text-xs transition active:scale-95 shadow cursor-pointer flex items-center gap-1"
                    title={isFa ? 'بازگرداندن فقط لایه‌های استخراج‌شده به حالت قبل (بدون دستکاری سایر لایه‌ها)' : 'Return only extracted layers back to previous state'}
                  >
                    <span>{isFa ? '🔁 جمع‌آوری سریع' : 'Re-Pack Now'}</span>
                  </button>
                </div>
              </div>
            )}

            {/* ONE-CLICK ANTI-SCATTER & GEOMETRY REPAIR BUTTON */}
            {onFixScatteredSticker && (
              <button
                id="btn-fix-scattered-sticker"
                type="button"
                onClick={onFixScatteredSticker}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-3 bg-gradient-to-r from-purple-950/90 via-indigo-950/90 to-violet-950/90 hover:from-purple-900 hover:to-indigo-900 text-purple-200 border border-purple-500/50 hover:border-purple-400 rounded-xl font-bold text-xs transition shadow-sm active:scale-98 cursor-pointer"
                title={isFa ? 'مرمت فوری و جمع‌آوری تمام قطعات، اجزای چهره و اشکال پراکنده شده' : 'Instantly fix and re-align scattered sticker geometry'}
              >
                <Sparkles className="w-4 h-4 text-purple-400 shrink-0 animate-pulse" />
                <span>{isFa ? '🪄 مرمت و جمع‌آوری قطعات پراکنده (ضدپراکندگی)' : '🪄 Fix Scattered Sticker Geometry'}</span>
              </button>
            )}

            {/* PRECOMPOSITIONS DETECTED BANNER */}
            {hasPrecomps && (
              <div className="bg-gradient-to-r from-emerald-950/80 to-teal-950/80 border border-emerald-500/50 p-2.5 rounded-xl flex items-center justify-between gap-2 shadow-md">
                <div className="flex items-center gap-2 min-w-0">
                  <PackageOpen className="w-4 h-4 text-emerald-400 shrink-0" />
                  <div className="text-xs text-emerald-100 font-medium truncate">
                    {isFa ? 'لایه‌های پری‌کامپوزیت شناسایی شد' : 'Precomp layers detected'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onDeepExtractAllLayers || onOpenDeepExtractModal || onOpenLayerExportModal}
                  className="px-2.5 py-1 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-lg text-xs transition active:scale-95 shrink-0 shadow cursor-pointer"
                  title={isFa ? 'استخراج تمام لایه‌های درون پری‌کامپوزیت بدون تغییر شکل یا پراکندگی' : 'Extract all layers safely without scatter'}
                >
                  {isFa ? 'استخراج تمام لایه‌ها (ضدپراکندگی)' : 'Extract All (Anti-Scatter)'}
                </button>
              </div>
            )}

            {/* FULL LAYER VISUAL PREVIEW CARD AT TOP OF LAYER PANEL */}
            {selectedLayer && (
              <div className="bg-slate-950/90 rounded-2xl border border-cyan-500/50 p-3 shadow-xl flex flex-col gap-3 relative overflow-hidden backdrop-blur-md">
                {/* Header with Title and Mode Switcher */}
                <div className="flex items-center justify-between gap-2 border-b border-slate-800/80 pb-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="p-1 rounded-lg bg-cyan-950/80 border border-cyan-500/50 text-cyan-400">
                      <ZoomIn className="w-3.5 h-3.5" />
                    </div>
                    <div className="flex flex-col min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-black text-slate-100 truncate">
                          {isFa ? 'پیش‌نمایش کامل لایه انتخاب شده' : 'Selected Layer Full Preview'}
                        </span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-cyan-950 text-cyan-300 font-mono border border-cyan-800/50 font-bold shrink-0">
                          #{selectedLayer.ind}
                        </span>
                      </div>
                      <span className="text-[10px] text-slate-400 font-mono truncate">
                        {selectedLayer.nm || `Layer ${selectedLayer.ind}`}
                      </span>
                    </div>
                  </div>

                  {/* Mode Selector: Fit shape vs full Canvas view */}
                  <div className="flex items-center gap-1 bg-slate-900/90 p-0.5 rounded-lg border border-slate-800 shrink-0">
                    <button
                      type="button"
                      onClick={() => setPreviewViewMode('contained')}
                      className={`px-2 py-0.5 text-[10px] font-bold rounded-md transition ${
                        previewViewMode === 'contained'
                          ? 'bg-cyan-500 text-slate-950 shadow-xs'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                      title={isFa ? 'نمایش بزرگ و زوم شده روی خود شکل/محتوا' : 'Zoom to shape content'}
                    >
                      {isFa ? 'بزرگنمایی شکل' : 'Fit Shape'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewViewMode('canvas')}
                      className={`px-2 py-0.5 text-[10px] font-bold rounded-md transition ${
                        previewViewMode === 'canvas'
                          ? 'bg-cyan-500 text-slate-950 shadow-xs'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                      title={isFa ? 'نمایش در موقعیت کامل بوم ۵۱۲×۵۱۲ استیکر' : 'Show full 512x512 canvas placement'}
                    >
                      {isFa ? 'کل بوم ۵۱۲' : 'Canvas 512'}
                    </button>
                  </div>
                </div>

                {/* Parent Precomposition Breadcrumb when editing a nested sub-layer */}
                {selectedLayerFound?.parentAsset && (
                  <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-amber-950/60 border border-amber-500/40 text-[11px]">
                    <div className="flex items-center gap-1.5 min-w-0 text-amber-200">
                      <PackageOpen className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      <span className="truncate font-semibold">
                        {isFa
                          ? `زیرلایه داخل: ${selectedParentPrecompLayer?.nm || selectedLayerFound.parentAsset.id}`
                          : `Inside Precomp: ${selectedParentPrecompLayer?.nm || selectedLayerFound.parentAsset.id}`}
                      </span>
                    </div>
                    {selectedParentPrecompLayer && (
                      <button
                        type="button"
                        onClick={() => onSelectLayer(selectedParentPrecompLayer.ind)}
                        className="px-2 py-0.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-400/40 font-bold text-[10px] shrink-0 transition cursor-pointer"
                      >
                        {isFa ? 'بازگشت به والد' : 'Parent'}
                      </button>
                    )}
                  </div>
                )}

                {/* Big Full Layer Visual Preview Display */}
                <div className="w-full flex items-center justify-center p-2 rounded-xl bg-slate-900/80 border border-slate-800/90 relative overflow-hidden group">
                  <div className="w-44 h-44 sm:w-48 sm:h-48 relative flex items-center justify-center rounded-xl overflow-hidden shadow-inner border border-slate-700/60 bg-slate-950">
                    <LayerThumbnail 
                      layer={selectedLayer} 
                      animation={lottieData} 
                      size="100%" 
                      showBadge={false} 
                      viewMode={previewViewMode}
                      className="w-full h-full rounded-none border-0"
                    />

                    {/* Canvas Coordinates / Info Overlay */}
                    <div className="absolute bottom-1.5 inset-x-1.5 flex items-center justify-between pointer-events-none z-30">
                      <span className="text-[9px] bg-slate-950/90 text-cyan-300 font-mono px-1.5 py-0.5 rounded border border-cyan-800/60 shadow backdrop-blur-xs">
                        {selectedLayer.ty === 5
                          ? (isFa ? 'متن' : 'Text')
                          : selectedLayer.ty === 4
                          ? (isFa ? 'شکل برداری' : 'Vector Shape')
                          : selectedLayer.ty === 3
                          ? (isFa ? 'کنترلر انیمیشن (Null)' : 'Null Controller')
                          : selectedLayer.ty === 2
                          ? (isFa ? 'عکس' : 'Image')
                          : selectedLayer.ty === 0
                          ? (isFa ? 'پری‌کامپوزیت' : 'Precomp')
                          : (isFa ? 'لایه' : 'Layer')}
                      </span>
                      {styleVals.fillHex && (
                        <span 
                          className="text-[9px] font-mono px-1.5 py-0.5 rounded border border-white/20 shadow flex items-center gap-1 bg-slate-950/90 text-slate-200"
                        >
                          <span className="w-2 h-2 rounded-full inline-block border border-white/40" style={{ backgroundColor: styleVals.fillHex }} />
                          {styleVals.fillHex.toUpperCase()}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Quick Recolor & Tool Controls */}
                <div className="flex flex-col gap-2 pt-1 border-t border-slate-800/80">
                  <div className="flex items-center gap-2">
                    <div className="relative w-8 h-8 rounded-lg overflow-hidden border border-slate-700 shrink-0 shadow-inner">
                      <input
                        type="color"
                        value={styleVals.fillHex}
                        onChange={(e) => {
                          if (isTextLayer) {
                            onUpdateLayerText(selectedLayer.ind, { fontColorHex: e.target.value });
                          } else {
                            onUpdateLayerColor(selectedLayer.ind, e.target.value);
                          }
                        }}
                        className="absolute -top-2 -left-2 w-12 h-12 cursor-pointer bg-transparent border-0"
                        title={isFa ? 'انتخاب رنگ دلخواه' : 'Pick custom color'}
                      />
                    </div>
                    <input
                      type="text"
                      dir="ltr"
                      value={styleVals.fillHex}
                      onChange={(e) => {
                        if (isTextLayer) {
                          onUpdateLayerText(selectedLayer.ind, { fontColorHex: e.target.value });
                        } else {
                          onUpdateLayerColor(selectedLayer.ind, e.target.value);
                        }
                      }}
                      className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs font-mono text-slate-200 w-24 uppercase text-center"
                    />
                    <button
                      onClick={() => setActiveTab('style')}
                      className="flex-1 py-1 px-2 bg-slate-900 hover:bg-slate-800 text-cyan-300 border border-cyan-800/40 rounded-lg text-xs font-medium transition text-center"
                    >
                      {isFa ? 'استایل کامل 🎨' : 'Full Style 🎨'}
                    </button>
                  </div>

                  {/* Pick Color from Image / Gallery Button */}
                  {onOpenImageColorPicker && (
                    <button
                      type="button"
                      onClick={() => onOpenImageColorPicker(selectedLayer.ind)}
                      className="w-full py-1.5 px-2 bg-gradient-to-r from-cyan-950/70 via-blue-950/70 to-indigo-950/70 hover:from-cyan-900/80 hover:to-indigo-900/80 text-cyan-300 border border-cyan-500/40 hover:border-cyan-400 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition active:scale-98 shadow-xs"
                      title={isFa ? 'انتخاب عکس از گالری یا سیستم و استخراج رنگ لایه با قطره‌چکان' : 'Pick image from gallery or upload and pick colors with eyedropper'}
                    >
                      <Pipette className="w-3.5 h-3.5 text-cyan-400" />
                      <ImageIcon className="w-3.5 h-3.5 text-blue-400" />
                      <span>{isFa ? 'انتخاب رنگ از گالری / عکس 🖼️' : 'Pick Color from Image / Gallery 🖼️'}</span>
                    </button>
                  )}

                  {/* 10 Quick Swatches */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {COLOR_SWATCHES.slice(0, 10).map((hex) => (
                      <button
                        key={`quick-swatch-${hex}`}
                        onClick={() => {
                          if (isTextLayer) {
                            onUpdateLayerText(selectedLayer.ind, { fontColorHex: hex });
                          } else {
                            onUpdateLayerColor(selectedLayer.ind, hex);
                          }
                        }}
                        style={{ backgroundColor: hex }}
                        className={`w-6 h-6 rounded-lg border transition transform hover:scale-110 active:scale-95 shadow-xs ${
                          styleVals.fillHex.toUpperCase() === hex.toUpperCase() 
                            ? 'border-cyan-400 ring-2 ring-cyan-500/50 scale-105' 
                            : 'border-slate-700 hover:border-white/60'
                        }`}
                        title={hex}
                      />
                    ))}
                  </div>

                  {/* Quick Vector Background Removal Buttons for Selected Layer */}
                  <div className="pt-2 border-t border-slate-800/80 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] text-slate-300 font-semibold flex items-center gap-1">
                        <Eraser className="w-3.5 h-3.5 text-cyan-400" />
                        <span>{isFa ? 'حذف پس‌زمینه لایه:' : 'Remove Layer BG:'}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setIsBgRemoverOpen(true)}
                        className="text-[10px] text-cyan-300 hover:text-cyan-100 font-bold bg-cyan-950/60 border border-cyan-800/80 px-2 py-0.5 rounded-lg transition hover:border-cyan-500"
                      >
                        {isFa ? 'ابزار پیشرفته ⚙️' : 'Advanced ⚙️'}
                      </button>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleQuickRemoveBg('black')}
                        className="flex items-center justify-center gap-1 py-1 px-1.5 bg-black/80 hover:bg-black text-slate-200 border border-slate-700 hover:border-cyan-400 rounded-lg text-[10px] font-bold transition active:scale-95 shadow-xs"
                        title={isFa ? 'حذف تمام شکل‌ها و پس‌زمینه‌های مشکی این لایه' : 'Remove black shapes from this layer'}
                      >
                        <span className="w-2 h-2 rounded-full bg-black border border-slate-500 inline-block shrink-0" />
                        <span>{isFa ? 'حذف مشکی' : 'Kill Black'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleQuickRemoveBg('white')}
                        className="flex items-center justify-center gap-1 py-1 px-1.5 bg-slate-100 hover:bg-white text-slate-900 border border-slate-300 hover:border-cyan-400 rounded-lg text-[10px] font-bold transition active:scale-95 shadow-xs"
                        title={isFa ? 'حذف تمام شکل‌ها و پس‌زمینه‌های سفید این لایه' : 'Remove white shapes from this layer'}
                      >
                        <span className="w-2 h-2 rounded-full bg-white border border-slate-300 inline-block shrink-0" />
                        <span>{isFa ? 'حذف سفید' : 'Kill White'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleQuickRemoveBg('fullscreen-rect')}
                        className="flex items-center justify-center gap-1 py-1 px-1.5 bg-slate-900 hover:bg-slate-800 text-cyan-300 border border-slate-700 hover:border-cyan-400 rounded-lg text-[10px] font-bold transition active:scale-95 shadow-xs"
                        title={isFa ? 'حذف کادر و مستطیل تمام‌صفحه ۵۱۲ بوم' : 'Remove 512x512 Canvas Box'}
                      >
                        <Square className="w-2.5 h-2.5 text-cyan-400 shrink-0" />
                        <span>{isFa ? 'حذف کادر' : 'Kill Box'}</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Vector Shapes Button for this selected layer */}
                {selectedLayer.ty === 4 && (
                  <button
                    id="btn-inspect-vector-shapes-from-card"
                    type="button"
                    onClick={() => setActiveTab('shapes')}
                    className="w-full py-2 px-3 bg-gradient-to-r from-cyan-950 via-teal-950 to-blue-950 hover:from-cyan-900 hover:to-blue-900 text-cyan-300 border border-cyan-500/50 hover:border-cyan-400 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition active:scale-98 shadow-md"
                  >
                    <PenTool className="w-4 h-4 text-cyan-400 shrink-0" />
                    <span>{isFa ? '✨ لایه‌ها و اشکال داخل این وکتور' : '✨ Vector Shapes Inside Layer'}</span>
                  </button>
                )}

                {/* Split shape groups or unpack precomp into separate layers button */}
                {(() => {
                  const splitInfo = getLayerSplittableInfo(selectedLayer, lottieData);
                  if (selectedLayer.ty === 0 && splitInfo.isPrecomp && splitInfo.isSplittable && splitInfo.sublayerCount > 0 && onUnpackPrecomps) {
                    return (
                      <button
                        type="button"
                        onClick={onUnpackPrecomps}
                        className="w-full py-1.5 px-2.5 bg-gradient-to-r from-amber-950/80 to-orange-950/80 hover:from-amber-900 hover:to-orange-900 text-amber-200 border border-amber-500/50 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition active:scale-95 shadow-sm cursor-pointer"
                      >
                        <PackageOpen className="w-3.5 h-3.5 text-amber-400" />
                        <span>{isFa ? `تفکیک دستی لایه‌های این بسته (${splitInfo.sublayerCount} لایه)` : `Manually Unpack Precomp (${splitInfo.sublayerCount} layers)`}</span>
                      </button>
                    );
                  }
                  if (selectedLayer.ty !== 4 || !Array.isArray(selectedLayer.shapes) || !onSplitShapeLayer) return null;
                  if (!splitInfo.isCompoundShape || splitInfo.shapeCount <= 1) return null;
                  const partsCount = splitInfo.shapeCount;
                  return (
                    <button
                      type="button"
                      onClick={() => onSplitShapeLayer(selectedLayer.ind)}
                      className="w-full py-1.5 px-2.5 bg-gradient-to-r from-indigo-950/80 to-purple-950/80 hover:from-indigo-900 hover:to-purple-900 text-indigo-200 border border-indigo-500/50 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition active:scale-95 shadow-sm"
                    >
                      <Scissors className="w-3.5 h-3.5 text-indigo-400" />
                      <span>{isFa ? `تفکیک تمام ${partsCount} بخش و شکل به لایه‌های مستقل` : `Split all ${partsCount} shapes to independent layers`}</span>
                    </button>
                  );
                })()}

                {/* Quick Action Buttons for Selected Layer */}
                <div className="grid grid-cols-4 gap-1.5 pt-1 border-t border-slate-800/80">
                  {onToggleLayerLock && (
                    <button
                      onClick={() => onToggleLayerLock(selectedLayer.ind)}
                      className={`flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg text-xs font-semibold transition active:scale-95 border ${
                        lockedLayerIndices.includes(selectedLayer.ind) || selectedLayer.locked
                          ? 'bg-amber-950/70 text-amber-300 border-amber-500/60 shadow-sm'
                          : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700'
                      }`}
                      title={isFa ? ((lockedLayerIndices.includes(selectedLayer.ind) || selectedLayer.locked) ? 'باز کردن قفل لایه' : 'قفل کردن لایه برای عدم جابجایی با دست یا ماوس') : 'Toggle Lock'}
                    >
                      {(lockedLayerIndices.includes(selectedLayer.ind) || selectedLayer.locked) ? (
                        <Lock className="w-3.5 h-3.5 text-amber-400" />
                      ) : (
                        <Unlock className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {(lockedLayerIndices.includes(selectedLayer.ind) || selectedLayer.locked)
                          ? (isFa ? 'قفل' : 'Locked')
                          : (isFa ? 'قفل' : 'Lock')}
                      </span>
                    </button>
                  )}
                  {onOpenReplaceLayer && (
                    <button
                      onClick={() => onOpenReplaceLayer(selectedLayer.ind)}
                      className="flex items-center justify-center gap-1 py-1.5 px-2 bg-amber-950/40 hover:bg-amber-900/60 text-amber-300 border border-amber-600/40 rounded-lg text-xs font-medium transition active:scale-95"
                      title={isFa ? 'جایگزینی محتوای لایه' : 'Replace Layer'}
                    >
                      <ArrowLeftRight className="w-3.5 h-3.5" />
                      <span>{isFa ? 'جایگزینی' : 'Replace'}</span>
                    </button>
                  )}
                  <button
                    onClick={() => onDuplicateLayer(selectedLayer.ind)}
                    className="flex items-center justify-center gap-1 py-1.5 px-2 bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 rounded-lg text-xs font-medium transition active:scale-95"
                    title={isFa ? 'تکثیر لایه' : 'Duplicate Layer'}
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>{isFa ? 'تکثیر' : 'Duplicate'}</span>
                  </button>
                  <button
                    onClick={() => onDeleteLayer(selectedLayer.ind)}
                    className="flex items-center justify-center gap-1 py-1.5 px-2 bg-red-950/40 hover:bg-red-900/60 text-red-300 border border-red-800/40 rounded-lg text-xs font-medium transition active:scale-95"
                    title={isFa ? 'حذف لایه' : 'Delete Layer'}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{isFa ? 'حذف' : 'Delete'}</span>
                  </button>
                </div>

                {/* Direct Download Buttons for Selected Layer */}
                <div className="pt-2 border-t border-slate-800/80 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-300 font-bold flex items-center gap-1">
                      <Download className="w-3.5 h-3.5 text-cyan-400" />
                      <span>{isFa ? 'دانلود این لایه:' : 'Download this layer:'}</span>
                    </span>
                    {onOpenLayerExportModal && (
                      <button
                        type="button"
                        onClick={onOpenLayerExportModal}
                        className="text-[10px] text-cyan-300 hover:text-cyan-100 font-semibold underline cursor-pointer"
                      >
                        {isFa ? 'سایر فرمت‌ها و ZIP' : 'More / ZIP'}
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={() => downloadSingleLayer(selectedLayer, lottieData, 'svg')}
                      className="py-1 px-1.5 bg-cyan-950/60 hover:bg-cyan-900/80 text-cyan-200 border border-cyan-500/40 hover:border-cyan-400 rounded-lg text-[10px] font-bold transition flex items-center justify-center gap-1 active:scale-95 shadow-xs cursor-pointer"
                      title={isFa ? 'دانلود مستقیم فایل وکتور SVG' : 'Download SVG Vector'}
                    >
                      <Download className="w-3 h-3 text-cyan-400" />
                      <span>.SVG وکتور</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadSingleLayer(selectedLayer, lottieData, 'png')}
                      className="py-1 px-1.5 bg-blue-950/60 hover:bg-blue-900/80 text-blue-200 border border-blue-500/40 hover:border-blue-400 rounded-lg text-[10px] font-bold transition flex items-center justify-center gap-1 active:scale-95 shadow-xs cursor-pointer"
                      title={isFa ? 'دانلود تصویر شفاف PNG' : 'Download PNG'}
                    >
                      <ImageIcon className="w-3 h-3 text-blue-400" />
                      <span>.PNG شفاف</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadSingleLayer(selectedLayer, lottieData, 'tgs')}
                      className="py-1 px-1.5 bg-amber-950/60 hover:bg-amber-900/80 text-amber-200 border border-amber-500/40 hover:border-amber-400 rounded-lg text-[10px] font-bold transition flex items-center justify-center gap-1 active:scale-95 shadow-xs cursor-pointer"
                      title={isFa ? 'دانلود به عنوان استیکر متحرک مستقل TGS' : 'Download TGS'}
                    >
                      <Zap className="w-3 h-3 text-amber-400" />
                      <span>.TGS تلگرام</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Layer List Items */}
            <div className="flex flex-col gap-1.5">
              <div className="text-[11px] font-semibold text-slate-400 flex justify-between items-center px-1">
                <span>{isFa ? 'لایه‌های استیکر (پیش‌نمایش بصری)' : 'Sticker Layers (Visual Preview)'}</span>
                <div className="flex items-center gap-2">
                  {onToggleAllLocks && lottieData.layers.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        const allLocked = lottieData.layers.every(l => lockedLayerIndices.includes(l.ind) || l.locked);
                        onToggleAllLocks(!allLocked);
                      }}
                      className="text-[10px] text-slate-400 hover:text-amber-300 flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-900/90 border border-slate-800 transition active:scale-95"
                      title={isFa ? 'قفل / باز کردن قفل تمام لایه‌ها' : 'Lock/Unlock All Layers'}
                    >
                      <Lock className="w-3 h-3 text-amber-400" />
                      <span>{isFa ? 'قفل همه' : 'Lock All'}</span>
                    </button>
                  )}
                  <span className="font-mono text-cyan-400">{lottieData.layers.length}</span>
                </div>
              </div>

              {/* Multi-Selection Batch Actions Bar */}
              {selectedMultiInds.length > 0 && (
                <div className="p-2.5 bg-gradient-to-r from-purple-950/90 via-indigo-950/90 to-slate-950/90 border border-purple-500/50 rounded-xl shadow-lg flex items-center justify-between gap-2 my-1 animate-fade-in">
                  <div className="flex items-center gap-2 min-w-0">
                    <Scissors className="w-4 h-4 text-purple-400 shrink-0" />
                    <span className="text-xs font-bold text-purple-200 truncate">
                      {isFa ? `${selectedMultiInds.length} لایه انتخاب شد` : `${selectedMultiInds.length} layers selected`}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenRepackModal?.(selectedMultiInds, replacedLayerIndex)}
                      className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-lg text-xs flex items-center gap-1 transition shadow-sm active:scale-95 cursor-pointer"
                      title={isFa ? 'جمع‌آوری و بسته‌بندی این لایه‌ها درون یک پری‌کامپوزیت مرتب' : 'Bundle selected layers into a precomp'}
                    >
                      <PackagePlus className="w-3.5 h-3.5" />
                      <span>{isFa ? 'بسته‌بندی در یک لایه' : 'Pack to 1 Layer'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenSplitModal?.(selectedMultiInds)}
                      className="px-2.5 py-1 bg-purple-600 hover:bg-purple-500 text-white font-bold rounded-lg text-xs flex items-center gap-1 transition shadow-sm active:scale-95 cursor-pointer"
                    >
                      <Scissors className="w-3.5 h-3.5" />
                      <span>{isFa ? 'تفکیک لایه‌ها' : 'Split Layers'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedMultiInds([])}
                      className="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] rounded-lg transition cursor-pointer"
                    >
                      {isFa ? 'لغو' : 'Cancel'}
                    </button>
                  </div>
                </div>
              )}

              {lottieData.layers.length === 0 ? (
                <div className="text-center py-8 text-slate-500 text-xs bg-slate-950/40 rounded-xl border border-slate-800 p-4">
                  {isFa ? 'هیچ لایه‌ای وجود ندارد. دکمه افزودن متن یا شکل را بزنید!' : 'No layers. Click Add Text or Shape above!'}
                </div>
              ) : (
                lottieData.layers.map((layer, idx) => {
                  const isSelected = layer.ind === selectedLayerIndex;
                  const isLayerText = layer.ty === 5 || Boolean(layer.t);
                  const textPreview = layer.t?.d?.k?.[0]?.s?.t;
                  const isBadge = layer.nm?.includes('Verified') || layer.nm?.includes('تیک آبی');
                  const isLocked = lockedLayerIndices.includes(layer.ind) || Boolean(layer.locked);
                  const isPrecomp = layer.ty === 0;
                  const refId = layer.refId != null ? layer.refId : (layer as any).ref_id;
                  const precompAsset = isPrecomp && refId != null && Array.isArray(lottieData.assets)
                    ? lottieData.assets.find((a: any) => String(a.id) === String(refId))
                    : null;
                  const subLayersCount = precompAsset && Array.isArray(precompAsset.layers) ? precompAsset.layers.length : 0;
                  const containsSelectedSublayer = Boolean(
                    precompAsset &&
                    Array.isArray(precompAsset.layers) &&
                    precompAsset.layers.some((s: any) => s?.ind === selectedLayerIndex)
                  );
                  const isPrecompExpanded = expandedPrecompIndices.includes(layer.ind) || containsSelectedSublayer;

                  return (
                    <div key={`layer-container-${idx}-${layer.ind ?? 'n'}`} className="flex flex-col">
                      <div
                        key={`layer-row-${idx}-${layer.ind ?? 'n'}`}
                        onClick={() => onSelectLayer(layer.ind)}
                        className={`flex items-center justify-between p-2.5 rounded-xl border transition cursor-pointer gap-2.5 ${
                          isSelected
                            ? 'bg-cyan-950/85 border-cyan-400 shadow-lg shadow-cyan-950/50 text-white ring-1 ring-cyan-500/50'
                            : 'bg-slate-950/70 hover:bg-slate-800/80 border-slate-800/90 text-slate-300'
                        }`}
                      >
                        {/* Left: Layer visual preview thumbnail & details */}
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          {/* Multi-select toggle checkbox */}
                          <input
                            type="checkbox"
                            checked={selectedMultiInds.includes(layer.ind)}
                            onChange={(e) => {
                              e.stopPropagation();
                              setSelectedMultiInds((prev) =>
                                prev.includes(layer.ind) ? prev.filter((i) => i !== layer.ind) : [...prev, layer.ind]
                              );
                            }}
                            onClick={(e) => e.stopPropagation()}
                            className="accent-purple-500 w-3.5 h-3.5 rounded cursor-pointer shrink-0"
                            title={isFa ? 'انتخاب برای تفکیک چند لایه' : 'Select for batch separation'}
                          />

                          {/* High-fidelity Layer Thumbnail */}
                          <div 
                            className="shrink-0 transition-transform hover:scale-105 relative"
                            title={isFa ? `پیش‌نمایش کامل لایه ${layer.nm || layer.ind}` : `Full preview of ${layer.nm || layer.ind}`}
                          >
                            <LayerThumbnail 
                              layer={layer} 
                              animation={lottieData} 
                              size={48} 
                              showBadge={true} 
                            />
                            {isLocked && (
                              <div className="absolute -top-1 -right-1 bg-amber-500 text-slate-950 p-0.5 rounded-full shadow-sm" title={isFa ? 'لایه قفل است' : 'Locked'}>
                                <Lock className="w-2.5 h-2.5" />
                              </div>
                            )}
                          </div>
                          
                          <div className="flex flex-col min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                value={layer.nm || `Layer ${layer.ind}`}
                                onChange={(e) => onUpdateLayerName(layer.ind, e.target.value)}
                                onClick={(e) => e.stopPropagation()}
                                className="bg-transparent text-xs font-bold focus:outline-none focus:border-b focus:border-cyan-400 truncate text-slate-100"
                              />
                              {isLocked && (
                                <span className="text-[9px] bg-amber-500/20 text-amber-300 border border-amber-500/40 px-1 rounded font-mono shrink-0">
                                  {isFa ? 'قفل' : 'LOCKED'}
                                </span>
                              )}
                            </div>
                            {isLayerText && textPreview ? (
                              <span className="text-[10px] text-cyan-300 font-sans truncate" title={textPreview}>
                                "{textPreview}"
                              </span>
                            ) : (
                              <div className="flex items-center gap-1 text-[10px] text-slate-400 truncate font-mono">
                                <span>#{layer.ind}</span>
                                <span>•</span>
                                <span>
                                  {isBadge 
                                    ? (isFa ? 'نشان تایید تلگرام' : 'Telegram Badge') 
                                    : layer.ty === 4 
                                    ? (isFa ? 'وکتور و شکل' : 'Shape Vector') 
                                    : layer.ty === 2 
                                    ? (isFa ? 'تصویر' : 'Image') 
                                    : layer.ty === 5 
                                    ? (isFa ? 'متن' : 'Text') 
                                    : layer.ty === 3
                                    ? (isFa ? 'کنترلر حرکت (Null)' : 'Null Controller')
                                    : isPrecomp 
                                    ? (isFa ? `پیش‌ترکیب (${subLayersCount} لایه)` : `Precomp (${subLayersCount} layers)`) 
                                    : 'Layer'}
                                </span>
                                {replacedLayerIndex === layer.ind && (
                                  <span className="px-1.5 py-0.5 rounded text-[9px] font-black bg-amber-500/25 text-amber-300 border border-amber-500/40 flex items-center gap-0.5">
                                    <Sparkles className="w-2.5 h-2.5" />
                                    <span>{isFa ? 'لایه جایگزین' : 'Replaced'}</span>
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Right: Actions */}
                        <div className="flex items-center gap-1 shrink-0">
                          {/* Precomposition Expand/Inspect Button */}
                          {isPrecomp && subLayersCount > 0 && (
                            <button
                              id={`btn-expand-precomp-${layer.ind}`}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setExpandedPrecompIndices((prev) =>
                                  prev.includes(layer.ind) ? prev.filter((i) => i !== layer.ind) : [...prev, layer.ind]
                                );
                              }}
                              className="flex items-center gap-1 px-2 py-1 text-[10px] font-bold text-amber-300 hover:text-white bg-amber-950/80 hover:bg-amber-900 border border-amber-500/50 hover:border-amber-400 rounded-lg transition active:scale-95 shadow-xs shrink-0 cursor-pointer"
                              title={isFa ? 'مشاهده و مدیریت لایه‌های داخلی این پری‌کامپوزیت بدون جابجایی' : 'Inspect internal sublayers'}
                            >
                              <PackageOpen className="w-3 h-3 text-amber-400" />
                              <span>{isFa ? 'لایه‌های داخلی' : 'Sublayers'}</span>
                              {isPrecompExpanded ? (
                                <ChevronUp className="w-3 h-3 text-amber-400" />
                              ) : (
                                <ChevronDown className="w-3 h-3 text-amber-400" />
                              )}
                            </button>
                          )}

                          {/* Direct Vector Shapes Inspector button for this specific layer */}
                          {layer.ty === 4 && (
                            <button
                              id={`btn-vector-shapes-layer-${layer.ind}`}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onSelectLayer(layer.ind);
                                setActiveTab('shapes');
                              }}
                              className="flex items-center gap-1 px-2 py-1 text-[10px] font-bold text-cyan-300 hover:text-white bg-cyan-950/80 hover:bg-cyan-900 border border-cyan-500/50 hover:border-cyan-400 rounded-lg transition active:scale-95 shadow-xs shrink-0"
                              title={isFa ? 'مشاهده و تغییر لایه‌ها و اشکال داخل این وکتور' : 'Inspect and edit shapes inside this vector'}
                            >
                              <PenTool className="w-3 h-3 text-cyan-400" />
                              <span>{isFa ? 'لایه‌های این وکتور' : 'Vector Shapes'}</span>
                            </button>
                          )}

                        {/* Lock / Unlock Toggle Button */}
                        {onToggleLayerLock && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleLayerLock(layer.ind);
                            }}
                            className={`p-1.5 rounded-lg border transition active:scale-95 ${
                              isLocked
                                ? 'bg-amber-950/80 text-amber-300 border-amber-500/50 shadow-sm'
                                : 'text-slate-500 hover:text-slate-200 bg-slate-900/60 hover:bg-slate-800 border-slate-800'
                            }`}
                            title={isFa ? (isLocked ? 'لایه قفل است (برای باز کردن کلیک کنید)' : 'قفل کردن لایه برای جلوگیری از جابجایی ناخواسته با دست یا ماوس') : 'Toggle Lock'}
                          >
                            {isLocked ? <Lock className="w-3.5 h-3.5 text-amber-400" /> : <Unlock className="w-3.5 h-3.5" />}
                          </button>
                        )}

                        {/* Visibility Toggle Button */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleLayerVisibility(layer.ind);
                          }}
                          className={`p-1.5 rounded-lg border transition active:scale-95 ${
                            layer.hd 
                              ? 'bg-amber-950/40 text-amber-400 border-amber-600/30' 
                              : 'text-slate-500 hover:text-slate-200 bg-slate-900/60 hover:bg-slate-800 border-slate-800'
                          }`}
                          title={isFa ? (layer.hd ? 'نمایش لایه (مخفی است)' : 'مخفی کردن لایه') : 'Toggle Visibility'}
                        >
                          {layer.hd ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>

                        {/* Direct Vector Background Remover for this specific layer */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectLayer(layer.ind);
                            setIsBgRemoverOpen(true);
                          }}
                          className="p-1.5 text-emerald-400 hover:text-white bg-slate-900/90 hover:bg-emerald-950 border border-emerald-800/40 rounded-lg transition active:scale-95 shadow-xs"
                          title={isFa ? 'حذف پس‌زمینه مشکی، سفید یا رنگی این لایه' : 'Remove background shapes from this layer'}
                        >
                          <Eraser className="w-3.5 h-3.5" />
                        </button>

                        {/* Direct Image Color Picker button for this specific layer */}
                        {onOpenImageColorPicker && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectLayer(layer.ind);
                              onOpenImageColorPicker(layer.ind);
                            }}
                            className="p-1.5 text-cyan-400 hover:text-white bg-slate-900/90 hover:bg-cyan-900 border border-cyan-800/40 rounded-lg transition active:scale-95 shadow-xs"
                            title={isFa ? 'انتخاب رنگ این لایه از روی عکس یا گالری' : 'Pick color for this layer from image or gallery'}
                          >
                            <Pipette className="w-3.5 h-3.5" />
                          </button>
                        )}

                        {/* Replace Layer Button */}
                        {onOpenReplaceLayer && (
                          <button
                            id={`btn-replace-layer-${layer.ind}`}
                            onClick={(e) => { 
                              e.stopPropagation(); 
                              onSelectLayer(layer.ind);
                              onOpenReplaceLayer(layer.ind); 
                            }}
                            className="flex items-center gap-1 px-2 py-1 text-[11px] font-bold text-amber-300 hover:text-amber-100 bg-amber-950/60 hover:bg-amber-900/80 border border-amber-600/40 rounded-lg transition active:scale-95 shadow-xs"
                            title={isFa ? 'جایگزینی محتوای این لایه با شکل، متن یا SVG جدید' : 'Replace this layer content with SVG, Shape, or Text'}
                          >
                            <ArrowLeftRight className="w-3 h-3 text-amber-400" />
                            <span className="hidden sm:inline">{isFa ? 'جایگزینی' : 'Replace'}</span>
                          </button>
                        )}

                        {/* Quick Layer Split Button */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenSplitModal?.([layer.ind]);
                          }}
                          className="p-1.5 text-purple-300 hover:text-white bg-purple-950/70 hover:bg-purple-900 border border-purple-800/50 rounded-lg transition active:scale-95 shadow-xs"
                          title={isFa ? 'تفکیک این لایه و اجزای داخلی آن به لایه‌های مستقل' : 'Split this layer into independent layers'}
                        >
                          <Scissors className="w-3.5 h-3.5 text-purple-400" />
                        </button>

                        {isLayerText ? (
                          <button
                            onClick={(e) => { 
                              e.stopPropagation(); 
                              onSelectLayer(layer.ind); 
                              setActiveTab('text'); 
                            }}
                            className="p-1 text-cyan-400 hover:text-white bg-cyan-950/80 hover:bg-cyan-900 rounded-md transition text-[10px] px-1.5"
                            title={isFa ? 'ویرایش متن' : 'Edit Text'}
                          >
                            {isFa ? 'متن' : 'Text'}
                          </button>
                        ) : (
                          <button
                            onClick={(e) => { 
                              e.stopPropagation(); 
                              onSelectLayer(layer.ind); 
                              setActiveTab('style'); 
                            }}
                            className="p-1 text-cyan-400 hover:text-white bg-cyan-950/80 hover:bg-cyan-900 rounded-md transition text-[10px] px-1.5"
                            title={isFa ? 'تغییر رنگ و استایل' : 'Edit Color & Style'}
                          >
                            {isFa ? 'رنگ' : 'Color'}
                          </button>
                        )}

                        <button
                          onClick={(e) => { e.stopPropagation(); onMoveLayer(layer.ind, 'up'); }}
                          className="p-1 hover:text-cyan-400 transition text-slate-500"
                          title={isFa ? 'انتقال به بالا' : 'Move Up'}
                        >
                          <ChevronUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={(e) => { e.stopPropagation(); onMoveLayer(layer.ind, 'down'); }}
                          className="p-1 hover:text-cyan-400 transition text-slate-500"
                          title={isFa ? 'انتقال به پایین' : 'Move Down'}
                        >
                          <ChevronDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            downloadSingleLayer(layer, lottieData, 'svg');
                          }}
                          className="p-1 text-slate-400 hover:text-cyan-300 bg-slate-900/80 hover:bg-cyan-950/80 rounded-md border border-slate-800 hover:border-cyan-500/50 transition cursor-pointer"
                          title={isFa ? 'دانلود مستقیم فایل وکتور SVG این لایه' : 'Download Layer SVG'}
                        >
                          <Download className="w-3.5 h-3.5 text-cyan-400" />
                        </button>
                        <button
                          onClick={(e) => { e.stopPropagation(); onDuplicateLayer(layer.ind); }}
                          className="p-1 hover:text-cyan-400 transition text-slate-500"
                          title={isFa ? 'تکرار لایه' : 'Duplicate'}
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={(e) => { e.stopPropagation(); onDeleteLayer(layer.ind); }}
                          className="p-1 hover:text-red-400 transition text-slate-500"
                          title={isFa ? 'حذف لایه' : 'Delete'}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                      
                    {/* Sub-layers for Precomposition */}
                      {isPrecomp && isPrecompExpanded && precompAsset && Array.isArray(precompAsset.layers) && (
                        <div className="mr-3 ml-2 mt-1 mb-2 p-2.5 rounded-xl bg-slate-950/85 border border-amber-500/35 flex flex-col gap-1.5 shadow-inner">
                          <div className="text-[10px] font-bold text-amber-300 flex items-center justify-between pb-1 border-b border-slate-800">
                            <span>{isFa ? `مدیریت مجزای لایه‌های داخلی (${precompAsset.layers.length} لایه):` : `Manage Internal Sublayers (${precompAsset.layers.length}):`}</span>
                            <span className="text-[9px] text-slate-400 font-mono">Asset: {layer.refId}</span>
                          </div>
                          {precompAsset.layers.map((sub: any, subIdx: number) => {
                            const isSubHidden = sub.hd === true || sub.hd === 1;
                            const isSubText = sub.ty === 5 || Boolean(sub.t);
                            const isSubSelected = sub.ind != null && selectedLayerIndex === sub.ind;
                            const isSubLocked = sub.ind != null && (lockedLayerIndices.includes(sub.ind) || Boolean(sub.locked));
                            const subColorDetails = extractLayerColorDetails(lottieData, sub);
                            const subColorHex = subColorDetails.isStrokeOnly ? subColorDetails.strokeHex : subColorDetails.fillHex;
                            const hasSubColor = subColorDetails.hasFill || subColorDetails.hasStroke || subColorDetails.isText || subColorDetails.isSolid;
                            const canTargetSub = typeof sub.ind === 'number';

                            return (
                              <div
                                key={`sub-${sub.ind ?? subIdx}-${subIdx}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (canTargetSub) onSelectLayer(sub.ind);
                                }}
                                className={`flex flex-col gap-1.5 p-2 rounded-xl text-xs border transition cursor-pointer ${
                                  isSubSelected
                                    ? 'bg-cyan-950/85 border-cyan-400 text-white ring-1 ring-cyan-500/50 shadow-md'
                                    : isSubHidden
                                    ? 'bg-slate-900/40 border-slate-800/80 text-slate-500 hover:bg-slate-900/70'
                                    : 'bg-slate-900/80 border-slate-800 text-slate-200 hover:bg-slate-800/80 hover:border-slate-700'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-1.5 min-w-0 flex-1">
                                    {hasSubColor && (
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          if (!canTargetSub) return;
                                          onSelectLayer(sub.ind);
                                          setActiveTab(isSubText ? 'text' : 'style');
                                        }}
                                        className="w-3.5 h-3.5 rounded-full border border-white/40 shrink-0 shadow-xs hover:scale-110 transition cursor-pointer"
                                        style={{ backgroundColor: subColorHex }}
                                        title={isFa ? `تغییر رنگ زیرلایه (${subColorHex})` : `Edit sublayer color (${subColorHex})`}
                                      />
                                    )}
                                    <span className="text-[9px] font-mono text-amber-400/90 shrink-0">#{sub.ind ?? subIdx}</span>
                                    {canTargetSub ? (
                                      <input
                                        type="text"
                                        value={sub.nm || (isFa ? `زیرلایه ${sub.ind ?? subIdx}` : `Sublayer ${sub.ind ?? subIdx}`)}
                                        onChange={(e) => onUpdateLayerName(sub.ind, e.target.value)}
                                        onClick={(e) => e.stopPropagation()}
                                        className="bg-transparent text-[11px] font-semibold text-slate-100 focus:outline-none focus:border-b focus:border-cyan-400 truncate min-w-0 flex-1"
                                      />
                                    ) : (
                                      <span className="truncate text-[11px] font-semibold text-slate-200">
                                        {sub.nm || (isFa ? `زیرلایه ${subIdx}` : `Sublayer ${subIdx}`)}
                                      </span>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-1 shrink-0">
                                    {isSubHidden && (
                                      <span className="text-[9px] px-1 py-0.5 rounded bg-amber-950/80 text-amber-400 border border-amber-800/50">
                                        {isFa ? 'مخفی' : 'Hidden'}
                                      </span>
                                    )}
                                    <span className="text-[9px] text-slate-400 font-mono px-1 py-0.5 rounded bg-slate-950/70 border border-slate-800">
                                      {sub.ty === 4
                                        ? (isFa ? 'وکتور' : 'Shape')
                                        : sub.ty === 2
                                        ? (isFa ? 'عکس' : 'Img')
                                        : isSubText
                                        ? (isFa ? 'متن' : 'Text')
                                        : sub.ty === 0
                                        ? (isFa ? 'پری‌کامپ' : 'Precomp')
                                        : sub.ty === 3
                                        ? 'Null'
                                        : 'Layer'}
                                    </span>
                                  </div>
                                </div>

                                {/* Sublayer Individual Management Controls */}
                                {canTargetSub && (
                                  <div className="flex items-center justify-between gap-1 pt-1 border-t border-slate-800/70 flex-wrap" onClick={(e) => e.stopPropagation()}>
                                    <div className="flex items-center gap-1 flex-wrap">
                                      {sub.ty === 4 && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            onSelectLayer(sub.ind);
                                            setActiveTab('shapes');
                                          }}
                                          className="flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-cyan-950/80 hover:bg-cyan-900 text-cyan-300 border border-cyan-500/40 text-[10px] font-bold transition cursor-pointer"
                                          title={isFa ? 'مدیریت اشکال و زیرلایه‌های داخل این وکتور' : 'Inspect vector shapes inside'}
                                        >
                                          <PenTool className="w-2.5 h-2.5" />
                                          <span>{isFa ? 'اجزا' : 'Shapes'}</span>
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          onSelectLayer(sub.ind);
                                          setActiveTab(isSubText ? 'text' : 'style');
                                        }}
                                        className="flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-slate-950 hover:bg-slate-800 text-cyan-300 border border-slate-700 text-[10px] font-bold transition cursor-pointer"
                                        title={isFa ? (isSubText ? 'ویرایش متن و رنگ' : 'تغییر رنگ و استایل این زیرلایه') : 'Edit Color & Style'}
                                      >
                                        <Palette className="w-2.5 h-2.5" />
                                        <span>{isFa ? (isSubText ? 'متن' : 'رنگ') : (isSubText ? 'Text' : 'Color')}</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          onSelectLayer(sub.ind);
                                          setActiveTab('transform');
                                        }}
                                        className="p-1 rounded-md bg-slate-950 hover:bg-slate-800 text-slate-300 border border-slate-700 transition cursor-pointer"
                                        title={isFa ? 'موقعیت، مقیاس و چرخش زیرلایه' : 'Transform'}
                                      >
                                        <Sliders className="w-2.5 h-2.5" />
                                      </button>
                                      {onOpenImageColorPicker && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            onSelectLayer(sub.ind);
                                            onOpenImageColorPicker(sub.ind);
                                          }}
                                          className="p-1 rounded-md bg-slate-950 hover:bg-cyan-900 text-cyan-400 border border-slate-700 transition cursor-pointer"
                                          title={isFa ? 'برداشت رنگ از عکس برای این زیرلایه' : 'Pick color from image'}
                                        >
                                          <Pipette className="w-2.5 h-2.5" />
                                        </button>
                                      )}
                                      {onOpenReplaceLayer && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            onSelectLayer(sub.ind);
                                            onOpenReplaceLayer(sub.ind);
                                          }}
                                          className="p-1 rounded-md bg-amber-950/60 hover:bg-amber-900 text-amber-300 border border-amber-600/40 transition cursor-pointer"
                                          title={isFa ? 'جایگزینی این زیرلایه' : 'Replace Sublayer'}
                                        >
                                          <ArrowLeftRight className="w-2.5 h-2.5" />
                                        </button>
                                      )}
                                    </div>

                                    <div className="flex items-center gap-0.5">
                                      {onToggleLayerLock && (
                                        <button
                                          type="button"
                                          onClick={() => onToggleLayerLock(sub.ind)}
                                          className={`p-1 rounded-md border transition cursor-pointer ${
                                            isSubLocked
                                              ? 'bg-amber-950/70 text-amber-300 border-amber-500/50'
                                              : 'text-slate-400 hover:text-slate-100 bg-slate-950 border-slate-800'
                                          }`}
                                          title={isFa ? (isSubLocked ? 'باز کردن قفل' : 'قفل کردن') : 'Toggle Lock'}
                                        >
                                          {isSubLocked ? <Lock className="w-2.5 h-2.5" /> : <Unlock className="w-2.5 h-2.5" />}
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        onClick={() => onToggleLayerVisibility(sub.ind)}
                                        className={`p-1 rounded-md border transition cursor-pointer ${
                                          isSubHidden
                                            ? 'bg-amber-950/60 text-amber-400 border-amber-700/50 hover:bg-amber-900'
                                            : 'text-slate-400 hover:text-slate-100 bg-slate-950 border-slate-800'
                                        }`}
                                        title={isFa ? (isSubHidden ? 'آشکارسازی این لایه داخلی' : 'مخفی کردن این لایه داخلی') : 'Toggle Visibility'}
                                      >
                                        {isSubHidden ? <EyeOff className="w-2.5 h-2.5 text-amber-400" /> : <Eye className="w-2.5 h-2.5" />}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => onMoveLayer(sub.ind, 'up')}
                                        className="p-1 rounded-md text-slate-400 hover:text-cyan-300 bg-slate-950 border border-slate-800 transition cursor-pointer"
                                        title={isFa ? 'انتقال به بالا' : 'Move Up'}
                                      >
                                        <ChevronUp className="w-2.5 h-2.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => onMoveLayer(sub.ind, 'down')}
                                        className="p-1 rounded-md text-slate-400 hover:text-cyan-300 bg-slate-950 border border-slate-800 transition cursor-pointer"
                                        title={isFa ? 'انتقال به پایین' : 'Move Down'}
                                      >
                                        <ChevronDown className="w-2.5 h-2.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => onDuplicateLayer(sub.ind)}
                                        className="p-1 rounded-md text-slate-400 hover:text-cyan-300 bg-slate-950 border border-slate-800 transition cursor-pointer"
                                        title={isFa ? 'تکرار زیرلایه' : 'Duplicate'}
                                      >
                                        <Copy className="w-2.5 h-2.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => onDeleteLayer(sub.ind)}
                                        className="p-1 rounded-md text-slate-400 hover:text-rose-400 bg-slate-950 border border-slate-800 transition cursor-pointer"
                                        title={isFa ? 'حذف زیرلایه' : 'Delete'}
                                      >
                                        <Trash2 className="w-2.5 h-2.5" />
                                      </button>
                                    </div>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

          </div>
        )}

        {/* TAB: VECTOR SHAPES INSPECTOR (INSIDE THE SELECTED VECTOR LAYER) */}
        {activeTab === 'shapes' && selectedLayer && selectedLayer.ty === 4 && (
          <div className="flex flex-col gap-3 animate-in fade-in duration-150">
            <VectorShapesInspector
              layer={selectedLayer}
              lottieData={lottieData}
              lang={lang}
              onUpdateLayerShapes={onUpdateLayerShapes || ((layerInd, shapes) => {})}
              onPromoteShapeToLayer={onPromoteShapeToLayer}
              onSplitShapeLayer={onSplitShapeLayer}
            />
          </div>
        )}

        {/* TAB 2: TEXT EDITOR (WHEN TEXT LAYER IS ACTIVE) */}
        {activeTab === 'text' && selectedLayer && (
          <div className="flex flex-col gap-3.5 animate-in fade-in duration-150">
            <div className="flex items-center justify-between">
              <div className="text-xs font-bold text-cyan-400 uppercase tracking-wider flex items-center gap-1.5">
                <Type className="w-4 h-4" />
                <span>{isFa ? 'ویرایشگر متن استیکر' : 'Text & Typography'}</span>
              </div>
              <span className="text-[10px] text-slate-400 font-mono">Layer {selectedLayer.ind}</span>
            </div>

            {/* Text Input Content */}
            <div className="space-y-2 bg-slate-950/70 p-3 rounded-xl border border-cyan-800/40 shadow-inner">
              <label className="text-xs text-slate-200 font-semibold block">
                {isFa ? 'متن / کلمات / ایموجی:' : 'Text Content:'}
              </label>
              <textarea
                value={textVals.text}
                onChange={(e) => onUpdateLayerText(selectedLayer.ind, { text: e.target.value })}
                placeholder={isFa ? 'متن خود را اینجا بنویسید...' : 'Type your sticker text...'}
                rows={2}
                className="w-full bg-slate-900 border border-slate-700 focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400 rounded-lg p-2.5 text-sm text-slate-100 resize-none font-sans"
              />

              {/* Quick Emojis */}
              <div>
                <span className="text-[10px] text-slate-400 block mb-1">
                  {isFa ? 'ایموجی‌های سریع:' : 'Quick Emojis:'}
                </span>
                <div className="flex flex-wrap gap-1">
                  {QUICK_EMOJIS.map((emoji) => (
                    <button
                      key={emoji}
                      onClick={() => onUpdateLayerText(selectedLayer.ind, { text: textVals.text + ' ' + emoji })}
                      className="p-1 bg-slate-800 hover:bg-slate-700 rounded text-sm transition"
                      title={emoji}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Font Family Selection with Phone Upload Support */}
            <div className="space-y-2 bg-slate-950/60 p-2.5 rounded-xl border border-slate-800">
              <div className="flex items-center justify-between">
                <label className="text-xs text-slate-300 font-medium block">
                  {isFa ? 'قلم و فونت (Font):' : 'Font Family:'}
                </label>

                {/* Upload Font File Button */}
                <input
                  ref={fontFileInputRef}
                  type="file"
                  accept=".ttf,.otf,.woff,.woff2,font/ttf,font/otf,font/woff,font/woff2"
                  onChange={handleFontUpload}
                  className="hidden"
                  id="layerpanel-font-upload-input"
                />
                <button
                  type="button"
                  onClick={() => fontFileInputRef.current?.click()}
                  disabled={isUploadingFont}
                  className="px-2 py-1 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 rounded-lg text-[10px] font-bold flex items-center gap-1 transition active:scale-95 shadow-sm"
                  title={isFa ? 'آپلود فایل فونت TTF / OTF از گوشی' : 'Upload TTF/OTF Font from device'}
                >
                  <Upload className="w-3 h-3 text-amber-400" />
                  <span>{isFa ? '📱 آپلود فونت از گوشی' : 'Upload Font'}</span>
                </button>
              </div>

              {fontStatusMessage && (
                <div className="text-[10px] text-emerald-300 bg-emerald-950/60 border border-emerald-500/40 rounded-lg p-1.5 flex items-center gap-1.5 animate-in fade-in">
                  <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span className="truncate">{fontStatusMessage}</span>
                </div>
              )}

              {/* Uploaded User Fonts List if any */}
              {customFonts.length > 0 && (
                <div className="space-y-1 bg-slate-900/90 p-2 rounded-lg border border-amber-500/30">
                  <span className="text-[10px] text-amber-300 font-bold block">
                    {isFa ? '🏷️ فونت‌های اختصاصی شما (از گوشی):' : '🏷️ Your Uploaded Fonts:'}
                  </span>
                  <div className="flex flex-col gap-1 max-h-28 overflow-y-auto">
                    {customFonts.map((cf) => {
                      const isSelected = textVals.fontFamily?.includes(cf.name);
                      return (
                        <div
                          key={cf.id}
                          onClick={() => onUpdateLayerText(selectedLayer.ind, { fontFamily: `'${cf.name}', sans-serif` })}
                          className={`px-2 py-1 rounded text-xs flex items-center justify-between cursor-pointer transition ${
                            isSelected
                              ? 'bg-amber-500/25 text-amber-200 border border-amber-500/50 font-bold'
                              : 'bg-slate-950/60 text-slate-300 hover:bg-slate-800'
                          }`}
                        >
                          <span style={{ fontFamily: cf.name }} className="truncate">
                            {cf.name}
                          </span>
                          <button
                            type="button"
                            onClick={(ev) => handleDeleteCustomFont(cf.id, cf.name, ev)}
                            className="text-slate-500 hover:text-red-400 p-0.5"
                            title={isFa ? 'حذف این فونت' : 'Delete Font'}
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Standard Fonts Dropdown */}
              <select
                value={textVals.fontFamily}
                onChange={(e) => onUpdateLayerText(selectedLayer.ind, { fontFamily: e.target.value })}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:border-cyan-400"
              >
                <optgroup label={isFa ? 'فونت‌های پرطرفدار فارسی و انگلیسی' : 'Standard Fonts'}>
                  {PRESET_FONTS.map((f) => (
                    <option key={f.id} value={f.fontFamily}>
                      {isFa ? f.labelFa : f.labelEn}
                    </option>
                  ))}
                </optgroup>
                {customFonts.length > 0 && (
                  <optgroup label={isFa ? 'فونت‌های آپلود شده از گوشی' : 'Uploaded Device Fonts'}>
                    {customFonts.map((cf) => (
                      <option key={cf.id} value={`'${cf.name}', sans-serif`}>
                        ★ {cf.name}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            </div>

            {/* Font Size & Alignment */}
            <div className="space-y-2 bg-slate-950/60 p-2.5 rounded-xl border border-slate-800">
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-300 font-medium">{isFa ? 'اندازه فونت (Size)' : 'Font Size'}</span>
                <span className="font-mono text-cyan-400 text-[11px]" dir="ltr">{textVals.fontSize}px</span>
              </div>
              <div dir="ltr">
                <input
                  type="range"
                  min="16"
                  max="120"
                  value={textVals.fontSize}
                  onChange={(e) => onUpdateLayerText(selectedLayer.ind, { fontSize: Number(e.target.value) })}
                  className="w-full h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                />
              </div>

              {/* Alignment Buttons */}
              <div className="pt-2 border-t border-slate-800 flex items-center justify-between">
                <span className="text-xs text-slate-300">{isFa ? 'ترازبندی:' : 'Alignment:'}</span>
                <div className="flex gap-1 bg-slate-900 p-0.5 rounded-lg border border-slate-700" dir="ltr">
                  <button
                    onClick={() => onUpdateLayerText(selectedLayer.ind, { align: 0 })}
                    className={`p-1.5 rounded transition ${textVals.align === 0 ? 'bg-cyan-600 text-white' : 'text-slate-400 hover:text-white'}`}
                    title="Left"
                  >
                    <AlignLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => onUpdateLayerText(selectedLayer.ind, { align: 2 })}
                    className={`p-1.5 rounded transition ${textVals.align === 2 ? 'bg-cyan-600 text-white' : 'text-slate-400 hover:text-white'}`}
                    title="Center"
                  >
                    <AlignCenter className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => onUpdateLayerText(selectedLayer.ind, { align: 1 })}
                    className={`p-1.5 rounded transition ${textVals.align === 1 ? 'bg-cyan-600 text-white' : 'text-slate-400 hover:text-white'}`}
                    title="Right"
                  >
                    <AlignRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Text Color (Fill) */}
            <div className="space-y-2 bg-slate-950/60 p-2.5 rounded-xl border border-slate-800">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-300 font-medium">{isFa ? 'رنگ متن (Fill Color)' : 'Text Fill Color'}</span>
                {onOpenImageColorPicker && (
                  <button
                    type="button"
                    onClick={() => onOpenImageColorPicker(selectedLayer.ind)}
                    className="text-[10px] text-cyan-400 hover:text-cyan-200 flex items-center gap-1 font-medium hover:underline"
                    title={isFa ? 'انتخاب رنگ از گالری تصاویر' : 'Pick color from photo gallery'}
                  >
                    <Pipette className="w-3 h-3" />
                    <span>{isFa ? 'رنگ از عکس 🖼️' : 'From Image 🖼️'}</span>
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2.5" dir="ltr">
                <input
                  type="color"
                  value={textVals.fontColorHex}
                  onChange={(e) => onUpdateLayerText(selectedLayer.ind, { fontColorHex: e.target.value })}
                  className="w-8 h-8 rounded-lg border-0 cursor-pointer bg-transparent"
                />
                <input
                  type="text"
                  value={textVals.fontColorHex}
                  onChange={(e) => onUpdateLayerText(selectedLayer.ind, { fontColorHex: e.target.value })}
                  className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs font-mono text-slate-200 flex-1 uppercase"
                />
              </div>

              {/* Quick Swatches for Text */}
              <div className="flex gap-1 flex-wrap pt-1">
                {COLOR_SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    onClick={() => onUpdateLayerText(selectedLayer.ind, { fontColorHex: hex })}
                    style={{ backgroundColor: hex }}
                    className={`w-5 h-5 rounded-md border transition ${textVals.fontColorHex.toUpperCase() === hex.toUpperCase() ? 'border-cyan-400 scale-110 shadow' : 'border-slate-700'}`}
                  />
                ))}
              </div>
            </div>

            {/* Text Stroke / Outline Color & Width */}
            <div className="space-y-2.5 bg-slate-950/60 p-2.5 rounded-xl border border-slate-800">
              <div className="flex justify-between items-center">
                <span className="text-xs text-slate-300 font-medium">{isFa ? 'خط دور متن (Outline)' : 'Text Outline'}</span>
                <span className="text-[11px] font-mono text-cyan-400" dir="ltr">{textVals.strokeWidth}px</span>
              </div>
              <div className="flex items-center gap-2.5" dir="ltr">
                <input
                  type="color"
                  value={textVals.strokeColorHex}
                  onChange={(e) => onUpdateLayerText(selectedLayer.ind, { strokeColorHex: e.target.value })}
                  className="w-8 h-8 rounded-lg border-0 cursor-pointer bg-transparent"
                />
                <input
                  type="text"
                  value={textVals.strokeColorHex}
                  onChange={(e) => onUpdateLayerText(selectedLayer.ind, { strokeColorHex: e.target.value })}
                  className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs font-mono text-slate-200 flex-1 uppercase"
                />
              </div>

              <div dir="ltr">
                <input
                  type="range"
                  min="0"
                  max="16"
                  value={textVals.strokeWidth}
                  onChange={(e) => onUpdateLayerText(selectedLayer.ind, { strokeWidth: Number(e.target.value) })}
                  className="w-full h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                />
              </div>
            </div>

          </div>
        )}

        {/* TAB 3: TRANSFORM INSPECTOR (AFTER EFFECTS PARITY) */}
        {activeTab === 'transform' && selectedLayer && (
          <div className="flex flex-col gap-3 animate-in fade-in duration-150 pb-6">
            <div className="flex items-center justify-between">
              <div className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5 text-cyan-400" />
                <span>{isFa ? 'ترنسفرم افتر افکت (Transform)' : 'AE Transform (512x512)'}</span>
              </div>
              
              {/* 3D Layer Toggle */}
              <button
                type="button"
                onClick={() => onUpdateLayerTransform(selectedLayer.ind, { is3D: !transformVals.is3D })}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition border ${
                  transformVals.is3D 
                    ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/50 shadow-sm shadow-cyan-500/20' 
                    : 'bg-slate-800/80 text-slate-400 border-slate-700 hover:text-slate-200'
                }`}
                title={isFa ? 'فعال/غیرفعال‌سازی حالت سه‌بعدی لایه (3D Layer)' : 'Toggle 3D Layer mode'}
              >
                <Box className={`w-3.5 h-3.5 ${transformVals.is3D ? 'text-cyan-400 animate-pulse' : 'text-slate-400'}`} />
                <span>{isFa ? (transformVals.is3D ? 'لایه ۳ بعدی (3D)' : 'لایه ۲ بعدی (2D)') : (transformVals.is3D ? '3D Active' : '2D Mode')}</span>
              </button>
            </div>

            {/* Quick Actions Toolbar */}
            <div className="grid grid-cols-4 gap-1.5 bg-slate-950/70 p-1.5 rounded-xl border border-slate-800">
              <button
                type="button"
                onClick={() => {
                  const updatedLayer = centerLayerInCanvas(selectedLayer);
                  const newT = getLayerTransformValues(updatedLayer);
                  onUpdateLayerTransform(selectedLayer.ind, newT);
                }}
                className="flex flex-col items-center justify-center p-1.5 rounded-lg bg-slate-900 hover:bg-cyan-950/40 text-slate-300 hover:text-cyan-300 border border-slate-800 transition text-[10px] font-medium"
                title={isFa ? 'وسط‌چین در کادر ۵۱۲×۵۱۲' : 'Center in 512x512 Canvas'}
              >
                <Crosshair className="w-3.5 h-3.5 mb-0.5 text-cyan-400" />
                <span>{isFa ? 'وسط کادر' : 'Center'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const updatedLayer = centerAnchorPointInLayer(selectedLayer);
                  const newT = getLayerTransformValues(updatedLayer);
                  onUpdateLayerTransform(selectedLayer.ind, newT);
                }}
                className="flex flex-col items-center justify-center p-1.5 rounded-lg bg-slate-900 hover:bg-cyan-950/40 text-slate-300 hover:text-cyan-300 border border-slate-800 transition text-[10px] font-medium"
                title={isFa ? 'تنظیم انکرپوینت به مرکز شکل (Ctrl+Alt+Home)' : 'Center Anchor Point in Layer'}
              >
                <Compass className="w-3.5 h-3.5 mb-0.5 text-cyan-400" />
                <span>{isFa ? 'انکر مرکز' : 'Anchor'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const updatedLayer = flipLayerHorizontal(selectedLayer);
                  const newT = getLayerTransformValues(updatedLayer);
                  onUpdateLayerTransform(selectedLayer.ind, newT);
                }}
                className="flex flex-col items-center justify-center p-1.5 rounded-lg bg-slate-900 hover:bg-cyan-950/40 text-slate-300 hover:text-cyan-300 border border-slate-800 transition text-[10px] font-medium"
                title={isFa ? 'قرینه افقی' : 'Flip Horizontal'}
              >
                <ArrowLeftRight className="w-3.5 h-3.5 mb-0.5 text-cyan-400" />
                <span>{isFa ? 'قرینه افقی' : 'Flip H'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const updatedLayer = resetLayerTransforms(selectedLayer);
                  const newT = getLayerTransformValues(updatedLayer);
                  onUpdateLayerTransform(selectedLayer.ind, newT);
                }}
                className="flex flex-col items-center justify-center p-1.5 rounded-lg bg-slate-900 hover:bg-rose-950/40 text-slate-300 hover:text-rose-300 border border-slate-800 transition text-[10px] font-medium"
                title={isFa ? 'بازنشانی ترنسفرم‌ها به حالت پیش‌فرض' : 'Reset Transforms to Default'}
              >
                <RotateCcw className="w-3.5 h-3.5 mb-0.5 text-rose-400" />
                <span>{isFa ? 'ریست' : 'Reset'}</span>
              </button>
            </div>

            {/* Position X, Y, (Z) */}
            <div className="space-y-2 bg-slate-950/60 p-2.5 rounded-xl border border-slate-800">
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-300 font-semibold">{isFa ? 'موقعیت (Position)' : 'Position'}</span>
                <span className="font-mono text-cyan-400 text-[11px]" dir="ltr">
                  {transformVals.posX}, {transformVals.posY}{transformVals.is3D ? `, ${transformVals.posZ}` : ''}
                </span>
              </div>
              <div className={`grid ${transformVals.is3D ? 'grid-cols-3' : 'grid-cols-2'} gap-2`} dir="ltr">
                <div>
                  <label className="text-[10px] text-slate-400 block mb-0.5">X (0-512)</label>
                  <input
                    type="number"
                    value={transformVals.posX}
                    onChange={(e) => onUpdateLayerTransform(selectedLayer.ind, { posX: Number(e.target.value) })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs font-mono text-slate-200 focus:border-cyan-500 focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 block mb-0.5">Y (0-512)</label>
                  <input
                    type="number"
                    value={transformVals.posY}
                    onChange={(e) => onUpdateLayerTransform(selectedLayer.ind, { posY: Number(e.target.value) })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs font-mono text-slate-200 focus:border-cyan-500 focus:outline-hidden"
                  />
                </div>
                {transformVals.is3D && (
                  <div>
                    <label className="text-[10px] text-cyan-400 block mb-0.5">Z (عمق)</label>
                    <input
                      type="number"
                      value={transformVals.posZ}
                      onChange={(e) => onUpdateLayerTransform(selectedLayer.ind, { posZ: Number(e.target.value) })}
                      className="w-full bg-slate-900 border border-cyan-800/60 rounded-lg px-2 py-1 text-xs font-mono text-cyan-300 focus:border-cyan-500 focus:outline-hidden"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Anchor Point X, Y, (Z) */}
            <div className="space-y-2 bg-slate-950/60 p-2.5 rounded-xl border border-slate-800">
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-300 font-semibold">{isFa ? 'نقطه اتکا (Anchor Point)' : 'Anchor Point'}</span>
                <span className="font-mono text-cyan-400 text-[11px]" dir="ltr">
                  {transformVals.anchorX}, {transformVals.anchorY}{transformVals.is3D ? `, ${transformVals.anchorZ}` : ''}
                </span>
              </div>
              <div className={`grid ${transformVals.is3D ? 'grid-cols-3' : 'grid-cols-2'} gap-2`} dir="ltr">
                <div>
                  <label className="text-[10px] text-slate-400 block mb-0.5">Anchor X</label>
                  <input
                    type="number"
                    value={transformVals.anchorX}
                    onChange={(e) => onUpdateLayerTransform(selectedLayer.ind, { anchorX: Number(e.target.value) })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs font-mono text-slate-200 focus:border-cyan-500 focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 block mb-0.5">Anchor Y</label>
                  <input
                    type="number"
                    value={transformVals.anchorY}
                    onChange={(e) => onUpdateLayerTransform(selectedLayer.ind, { anchorY: Number(e.target.value) })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs font-mono text-slate-200 focus:border-cyan-500 focus:outline-hidden"
                  />
                </div>
                {transformVals.is3D && (
                  <div>
                    <label className="text-[10px] text-cyan-400 block mb-0.5">Anchor Z</label>
                    <input
                      type="number"
                      value={transformVals.anchorZ}
                      onChange={(e) => onUpdateLayerTransform(selectedLayer.ind, { anchorZ: Number(e.target.value) })}
                      className="w-full bg-slate-900 border border-cyan-800/60 rounded-lg px-2 py-1 text-xs font-mono text-cyan-300 focus:border-cyan-500 focus:outline-hidden"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Scale X & Y (with Uniform Lock & Presets) */}
            <div className="space-y-2.5 bg-slate-950/60 p-2.5 rounded-xl border border-slate-800">
              <div className="flex justify-between items-center text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="text-slate-300 font-semibold">{isFa ? 'مقیاس و اندازه (Scale %)' : 'Scale (%)'}</span>
                  <button
                    type="button"
                    onClick={() => setIsScaleLinked(!isScaleLinked)}
                    className={`p-1 rounded transition ${isScaleLinked ? 'text-cyan-400 bg-cyan-950/60 ring-1 ring-cyan-500/40' : 'text-slate-500 hover:text-slate-300'}`}
                    title={isFa ? (isScaleLinked ? 'قفل تناسب ابعاد فعال است' : 'ابعاد مستقل هستند') : (isScaleLinked ? 'Constrain proportions' : 'Free proportions')}
                  >
                    {isScaleLinked ? <Link2 className="w-3.5 h-3.5" /> : <Unlink2 className="w-3.5 h-3.5" />}
                  </button>
                </div>
                <span className="font-mono text-cyan-400 text-[11px]" dir="ltr">{transformVals.scaleX}%, {transformVals.scaleY}%</span>
              </div>

              {/* Animated Scale Notice & Flatten Button */}
              {selectedLayer.ks?.s?.a === 1 && (
                <div className="flex items-center justify-between gap-2 p-1.5 bg-indigo-950/40 border border-indigo-500/30 rounded-lg text-[10px]">
                  <span className="text-indigo-300 truncate">
                    {isFa ? '✨ مقیاس دارای انیمیشن است' : '✨ Animated scale keyframes'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateLayerTransform(selectedLayer.ind, {
                        staticScale: true,
                        scaleX: transformVals.scaleX,
                        scaleY: isScaleLinked ? transformVals.scaleX : transformVals.scaleY,
                      });
                    }}
                    className="px-1.5 py-0.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded font-medium transition active:scale-95 shrink-0"
                    title={isFa ? 'تبدیل انیمیشن مقیاس به اندازه ثابت برای ویرایش آسان‌تر' : 'Flatten to static scale'}
                  >
                    {isFa ? 'تبدیل به اندازه ثابت' : 'Make Static'}
                  </button>
                </div>
              )}

              {/* Locked Layer Notice */}
              {(lockedLayerIndices.includes(selectedLayer.ind) || selectedLayer.locked) && (
                <div className="flex items-center justify-between gap-2 p-1.5 bg-amber-950/40 border border-amber-500/30 rounded-lg text-[10px]">
                  <span className="text-amber-300">
                    {isFa ? '🔒 این لایه قفل است' : '🔒 Layer is locked'}
                  </span>
                  {onToggleLayerLock && (
                    <button
                      type="button"
                      onClick={() => onToggleLayerLock(selectedLayer.ind)}
                      className="px-1.5 py-0.5 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded font-bold transition active:scale-95 shrink-0"
                    >
                      {isFa ? 'باز کردن قفل' : 'Unlock'}
                    </button>
                  )}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2" dir="ltr">
                <div>
                  <label className="text-[10px] text-slate-400 block mb-0.5">Scale X (%)</label>
                  <input
                    type="number"
                    min="1"
                    max="1000"
                    value={transformVals.scaleX}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (isScaleLinked) {
                        onUpdateLayerTransform(selectedLayer.ind, { scaleX: val, scaleY: val });
                      } else {
                        onUpdateLayerTransform(selectedLayer.ind, { scaleX: val });
                      }
                    }}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs font-mono text-slate-200 focus:border-cyan-500 focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 block mb-0.5">Scale Y (%)</label>
                  <input
                    type="number"
                    min="1"
                    max="1000"
                    value={transformVals.scaleY}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (isScaleLinked) {
                        onUpdateLayerTransform(selectedLayer.ind, { scaleX: val, scaleY: val });
                      } else {
                        onUpdateLayerTransform(selectedLayer.ind, { scaleY: val });
                      }
                    }}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs font-mono text-slate-200 focus:border-cyan-500 focus:outline-hidden"
                  />
                </div>
              </div>

              {/* Scale Slider */}
              <div dir="ltr" className="pt-1">
                <input
                  type="range"
                  min="5"
                  max="400"
                  value={Math.min(400, Math.max(5, transformVals.scaleX))}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    if (isScaleLinked) {
                      onUpdateLayerTransform(selectedLayer.ind, { scaleX: val, scaleY: val });
                    } else {
                      onUpdateLayerTransform(selectedLayer.ind, { scaleX: val });
                    }
                  }}
                  className="w-full h-1.5 bg-slate-800 rounded-lg cursor-pointer accent-cyan-500"
                />
              </div>

              {/* Quick Presets */}
              <div className="flex items-center justify-between gap-1 pt-0.5" dir="ltr">
                {[50, 75, 100, 125, 150, 200].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      if (isScaleLinked) {
                        onUpdateLayerTransform(selectedLayer.ind, { scaleX: preset, scaleY: preset });
                      } else {
                        onUpdateLayerTransform(selectedLayer.ind, { scaleX: preset });
                      }
                    }}
                    className={`flex-1 py-0.5 text-[10px] font-mono rounded border transition active:scale-95 ${
                      transformVals.scaleX === preset
                        ? 'bg-cyan-950 text-cyan-300 border-cyan-500/60'
                        : 'bg-slate-900/80 hover:bg-slate-800 text-slate-400 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    {preset}%
                  </button>
                ))}
              </div>
            </div>

            {/* Rotation Controls (2D & 3D) */}
            <div className="space-y-2 bg-slate-950/60 p-2.5 rounded-xl border border-slate-800">
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-300 font-semibold">{isFa ? 'زاویه چرخش (Rotation)' : 'Rotation'}</span>
                <span className="font-mono text-cyan-400 text-[11px]" dir="ltr">
                  {transformVals.rot}°{transformVals.is3D ? ` (X:${transformVals.rotX}°, Y:${transformVals.rotY}°)` : ''}
                </span>
              </div>
              
              <div>
                <label className="text-[10px] text-slate-400 block mb-0.5">{isFa ? 'چرخش صفحه (Z-Rotation)' : 'Z Rotation (2D)'}</label>
                <div className="flex items-center gap-2" dir="ltr">
                  <input
                    type="range"
                    min="-180"
                    max="180"
                    value={transformVals.rot}
                    onChange={(e) => onUpdateLayerTransform(selectedLayer.ind, { rotation: Number(e.target.value), rotationZ: Number(e.target.value) })}
                    className="w-full h-1.5 bg-slate-800 rounded-lg cursor-pointer accent-cyan-500"
                  />
                  <input
                    type="number"
                    value={transformVals.rot}
                    onChange={(e) => onUpdateLayerTransform(selectedLayer.ind, { rotation: Number(e.target.value), rotationZ: Number(e.target.value) })}
                    className="w-16 bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs font-mono text-slate-200 text-center"
                  />
                </div>
              </div>

              {transformVals.is3D && (
                <div className="pt-2 border-t border-slate-800 space-y-2">
                  <div>
                    <label className="text-[10px] text-cyan-400 block mb-0.5">{isFa ? 'چرخش افقی ۳ بعدی (X-Rotation Pitch)' : 'X Rotation 3D (Pitch)'}</label>
                    <div className="flex items-center gap-2" dir="ltr">
                      <input
                        type="range"
                        min="-180"
                        max="180"
                        value={transformVals.rotX}
                        onChange={(e) => onUpdateLayerTransform(selectedLayer.ind, { rotationX: Number(e.target.value) })}
                        className="w-full h-1.5 bg-slate-800 rounded-lg cursor-pointer accent-cyan-500"
                      />
                      <input
                        type="number"
                        value={transformVals.rotX}
                        onChange={(e) => onUpdateLayerTransform(selectedLayer.ind, { rotationX: Number(e.target.value) })}
                        className="w-16 bg-slate-900 border border-cyan-800/60 rounded-lg px-2 py-1 text-xs font-mono text-cyan-300 text-center"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[10px] text-cyan-400 block mb-0.5">{isFa ? 'چرخش عمودی ۳ بعدی (Y-Rotation Yaw)' : 'Y Rotation 3D (Yaw)'}</label>
                    <div className="flex items-center gap-2" dir="ltr">
                      <input
                        type="range"
                        min="-180"
                        max="180"
                        value={transformVals.rotY}
                        onChange={(e) => onUpdateLayerTransform(selectedLayer.ind, { rotationY: Number(e.target.value) })}
                        className="w-full h-1.5 bg-slate-800 rounded-lg cursor-pointer accent-cyan-500"
                      />
                      <input
                        type="number"
                        value={transformVals.rotY}
                        onChange={(e) => onUpdateLayerTransform(selectedLayer.ind, { rotationY: Number(e.target.value) })}
                        className="w-16 bg-slate-900 border border-cyan-800/60 rounded-lg px-2 py-1 text-xs font-mono text-cyan-300 text-center"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Opacity */}
            <div className="space-y-2 bg-slate-950/60 p-2.5 rounded-xl border border-slate-800">
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-300 font-semibold">{isFa ? 'شفافیت (Opacity)' : 'Opacity'}</span>
                <span className="font-mono text-cyan-400 text-[11px]" dir="ltr">{transformVals.opac}%</span>
              </div>
              <div className="flex items-center gap-2" dir="ltr">
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={transformVals.opac}
                  onChange={(e) => onUpdateLayerTransform(selectedLayer.ind, { opacity: Number(e.target.value) })}
                  className="w-full h-1.5 bg-slate-800 rounded-lg cursor-pointer accent-cyan-500"
                />
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={transformVals.opac}
                  onChange={(e) => onUpdateLayerTransform(selectedLayer.ind, { opacity: Number(e.target.value) })}
                  className="w-16 bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs font-mono text-slate-200 text-center"
                />
              </div>
            </div>

            {/* After Effects Blending Mode */}
            <div className="space-y-2 bg-slate-950/60 p-2.5 rounded-xl border border-slate-800">
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-300 font-semibold">{isFa ? 'حالت آمیختگی (Blend Mode)' : 'Blend Mode'}</span>
                <span className="text-[11px] text-slate-400 font-mono">bm: {transformVals.blendMode}</span>
              </div>
              <select
                value={transformVals.blendMode}
                onChange={(e) => onUpdateLayerTransform(selectedLayer.ind, { blendMode: Number(e.target.value) })}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:border-cyan-500 focus:outline-hidden"
              >
                <option value={0}>{isFa ? 'عادی (Normal)' : 'Normal'}</option>
                <option value={1}>{isFa ? 'ضرب (Multiply)' : 'Multiply'}</option>
                <option value={2}>{isFa ? 'اسکرین (Screen)' : 'Screen'}</option>
                <option value={3}>{isFa ? 'همپوشانی (Overlay)' : 'Overlay'}</option>
                <option value={4}>{isFa ? 'تیره‌تر (Darken)' : 'Darken'}</option>
                <option value={5}>{isFa ? 'روشن‌تر (Lighten)' : 'Lighten'}</option>
                <option value={6}>{isFa ? 'داج رنگی (Color Dodge)' : 'Color Dodge'}</option>
                <option value={7}>{isFa ? 'برن رنگی (Color Burn)' : 'Color Burn'}</option>
                <option value={8}>{isFa ? 'نور سخت (Hard Light)' : 'Hard Light'}</option>
                <option value={9}>{isFa ? 'نور نرم (Soft Light)' : 'Soft Light'}</option>
                <option value={10}>{isFa ? 'تفاضل (Difference)' : 'Difference'}</option>
                <option value={11}>{isFa ? 'طرد (Exclusion)' : 'Exclusion'}</option>
                <option value={12}>{isFa ? 'فام (Hue)' : 'Hue'}</option>
                <option value={13}>{isFa ? 'اشباع (Saturation)' : 'Saturation'}</option>
                <option value={14}>{isFa ? 'رنگ (Color)' : 'Color'}</option>
                <option value={15}>{isFa ? 'درخشندگی (Luminosity)' : 'Luminosity'}</option>
                <option value={16}>{isFa ? 'افزایشی (Add)' : 'Add'}</option>
                <option value={17}>{isFa ? 'میکس سخت (Hard Mix)' : 'Hard Mix'}</option>
              </select>
            </div>

            {/* Parent & Link Layer */}
            <div className="space-y-2 bg-slate-950/60 p-2.5 rounded-xl border border-slate-800">
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-300 font-semibold">{isFa ? 'لایه والد (Parent & Link)' : 'Parent & Link'}</span>
                <span className="text-[11px] text-slate-400 font-mono">{transformVals.parent !== undefined ? `#${transformVals.parent}` : (isFa ? 'ندارد' : 'None')}</span>
              </div>
              <select
                value={transformVals.parent !== undefined ? transformVals.parent : ''}
                onChange={(e) => {
                  const val = e.target.value === '' ? null : Number(e.target.value);
                  onUpdateLayerTransform(selectedLayer.ind, { parent: val });
                }}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:border-cyan-500 focus:outline-hidden"
              >
                <option value="">{isFa ? 'بدون لایه والد (None)' : 'None (Independent)'}</option>
                {(selectedLayerFound?.parentAsset?.layers || lottieData.layers)
                  .filter((l: any) => l.ind !== selectedLayer.ind)
                  .map((l: any) => (
                    <option key={l.ind} value={l.ind}>
                      #{l.ind} - {l.nm}
                    </option>
                  ))}
              </select>
            </div>

            {/* Track Matte */}
            <div className="space-y-2 bg-slate-950/60 p-2.5 rounded-xl border border-slate-800">
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-300 font-semibold">{isFa ? 'مت لایه (Track Matte)' : 'Track Matte'}</span>
                <span className="text-[11px] text-slate-400 font-mono">tt: {transformVals.trackMatte}</span>
              </div>
              <select
                value={transformVals.trackMatte}
                onChange={(e) => onUpdateLayerTransform(selectedLayer.ind, { trackMatte: Number(e.target.value) })}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:border-cyan-500 focus:outline-hidden"
              >
                <option value={0}>{isFa ? 'بدون مت (No Track Matte)' : 'No Track Matte'}</option>
                <option value={1}>{isFa ? 'مت آلفا (Alpha Matte)' : 'Alpha Matte'}</option>
                <option value={2}>{isFa ? 'مت آلفا معکوس (Alpha Inverted Matte)' : 'Alpha Inverted Matte'}</option>
                <option value={3}>{isFa ? 'مت لوما (Luma Matte)' : 'Luma Matte'}</option>
                <option value={4}>{isFa ? 'مت لوما معکوس (Luma Inverted Matte)' : 'Luma Inverted Matte'}</option>
              </select>
            </div>

            {/* Timing (In/Out/Stretch) */}
            <div className="space-y-2 bg-slate-950/60 p-2.5 rounded-xl border border-slate-800">
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-300 font-semibold">{isFa ? 'زمان‌بندی فریم‌ها (Timing)' : 'Layer Timing'}</span>
                <span className="font-mono text-cyan-400 text-[11px]" dir="ltr">{transformVals.inPoint}f ➔ {transformVals.outPoint}f</span>
              </div>
              <div className="grid grid-cols-2 gap-2" dir="ltr">
                <div>
                  <label className="text-[10px] text-slate-400 block mb-0.5">{isFa ? 'فریم شروع (In)' : 'In Point (f)'}</label>
                  <input
                    type="number"
                    value={transformVals.inPoint}
                    onChange={(e) => onUpdateLayerTransform(selectedLayer.ind, { inPoint: Number(e.target.value) })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs font-mono text-slate-200"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 block mb-0.5">{isFa ? 'فریم پایان (Out)' : 'Out Point (f)'}</label>
                  <input
                    type="number"
                    value={transformVals.outPoint}
                    onChange={(e) => onUpdateLayerTransform(selectedLayer.ind, { outPoint: Number(e.target.value) })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs font-mono text-slate-200"
                  />
                </div>
              </div>
            </div>

          </div>
        )}

        {/* TAB 4: STYLE & COLORS */}
        {activeTab === 'style' && selectedLayer && (
          <div className="flex flex-col gap-3.5 animate-in fade-in duration-150">
            <div className="flex items-center justify-between">
              <div className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <Palette className="w-4 h-4 text-cyan-400" />
                <span>{isFa ? 'رنگ و خط دور لایه' : 'Fill & Stroke Styles'}</span>
              </div>
              {(selectedLayer.nm?.includes('تیک') || selectedLayer.nm?.includes('Badge')) && (
                <span className="text-[10px] bg-cyan-500/20 text-cyan-300 px-2 py-0.5 rounded-full border border-cyan-500/30 font-medium">
                  {isFa ? 'نشان تیک تلگرام' : 'Telegram Badge'}
                </span>
              )}
            </div>

            {/* Layer Type & Recolor Guarantee Info Banner */}
            <div className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-200 flex items-center gap-1.5">
                  {styleVals.isPrecomp && <span className="text-amber-400">📦 {isFa ? 'لایه پری‌کامپوزیت (چند لایه ترکیبی)' : 'Precomp Composite Layer'}</span>}
                  {styleVals.isStrokeOnly && <span className="text-cyan-400">✏️ {isFa ? 'لایه خطی / استروک (بدون توپر)' : 'Stroke-Only Vector Layer'}</span>}
                  {styleVals.isSolid && <span className="text-yellow-400">🟨 {isFa ? 'لایه سالید (Solid Color)' : 'Solid Layer'}</span>}
                  {styleVals.isText && <span className="text-purple-400">🔤 {isFa ? 'لایه متن برداری' : 'Vector Text Layer'}</span>}
                  {styleVals.isImage && <span className="text-emerald-400">🖼️ {isFa ? 'لایه تصویر بیت‌مپ' : 'Bitmap Image Layer'}</span>}
                  {!styleVals.isPrecomp && !styleVals.isStrokeOnly && !styleVals.isSolid && !styleVals.isText && !styleVals.isImage && (
                    <span className="text-blue-400">🔷 {isFa ? 'لایه وکتور برداری (Shape)' : 'Vector Shape Layer'}</span>
                  )}
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 font-mono">
                  {isFa ? 'رنگ‌پذیری ۱۰۰٪' : '100% Recolor'}
                </span>
              </div>
              <p className="text-[10.5px] text-slate-400 leading-relaxed">
                {styleVals.isPrecomp 
                  ? (isFa ? 'این لایه حاوی چند شکل درون خود است. تغییر رنگ به صورت خودکار روی تمامی عناصر و لایه‌های درون پری‌کامپوزیت اعمال می‌شود.' : 'This precomposition contains multiple inner layers. Changing color updates all sub-elements automatically.')
                  : styleVals.isStrokeOnly
                  ? (isFa ? 'این لایه فقط دارای خط دور (Stroke) است. تغییر رنگ اصلی مستقیماً رنگ خطوط را تغییر می‌دهد.' : 'This layer has outline strokes only. Color changes apply directly to its stroke lines.')
                  : styleVals.isImage
                  ? (isFa ? 'برای تغییر رنگ بی‌نهایت این تصویر، آن را با یک کلیک به وکتور SVG تبدیل کنید.' : 'Convert this bitmap to an SVG vector to freely recolor all paths.')
                  : (isFa ? 'رنگ‌های این لایه به صورت بلادرنگ و بدون تغییر انیمیشن قابل تغییر هستند.' : 'Layer colors can be updated freely in real-time with smooth animation preservation.')}
              </p>

              {/* Action for Precomp */}
              {styleVals.isPrecomp && onUnpackPrecomps && (
                <button
                  type="button"
                  onClick={onUnpackPrecomps}
                  className="w-full mt-1 py-1.5 px-2 bg-amber-950/40 hover:bg-amber-900/60 border border-amber-800/40 text-amber-300 rounded-lg text-[10.5px] font-bold flex items-center justify-center gap-1 transition cursor-pointer"
                >
                  <PackageOpen className="w-3.5 h-3.5" />
                  <span>{isFa ? '⚡ باز کردن و تفکیک لایه‌های پری‌کامپوزیت (Unpack)' : '⚡ Unpack Precomp to Separate Layers'}</span>
                </button>
              )}

              {/* Action for Image */}
              {styleVals.isImage && onOpenImageColorPicker && (
                <button
                  type="button"
                  onClick={() => onOpenImageColorPicker(selectedLayer.ind)}
                  className="w-full mt-1 py-1.5 px-2 bg-gradient-to-r from-emerald-600 to-cyan-600 hover:from-emerald-500 hover:to-cyan-500 text-white rounded-lg text-[10.5px] font-bold flex items-center justify-center gap-1 transition cursor-pointer shadow-sm"
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>{isFa ? '✨ تبدیل تصویر به وکتور SVG جهت تغییر رنگ نامحدود' : '✨ Vectorize to SVG for Unlimited Color Editing'}</span>
                </button>
              )}
            </div>

            {/* Detected Colors In This Layer (Detailed Palette Breakdown) */}
            {styleVals.uniqueColors && styleVals.uniqueColors.length > 0 && (
              <div className="space-y-2 bg-slate-950/70 p-3 rounded-xl border border-indigo-950/60 shadow-inner">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-indigo-300 font-bold flex items-center gap-1.5">
                    <Palette className="w-3.5 h-3.5 text-indigo-400" />
                    <span>{isFa ? `🎨 رنگ‌های شناسایی شده در این لایه (${styleVals.uniqueColors.length}):` : `🎨 Colors in Layer (${styleVals.uniqueColors.length}):`}</span>
                  </span>
                  <span className="text-[10px] text-slate-500">
                    {isFa ? 'کلیک جهت تعویض مجزا' : 'Click to replace'}
                  </span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {styleVals.uniqueColors.map((colItem, cIdx) => (
                    <button
                      key={`layer-unique-col-${cIdx}-${colItem.hex}`}
                      type="button"
                      onClick={() => {
                        setSelectedLayerColorToReplace(selectedLayerColorToReplace === colItem.hex ? null : colItem.hex);
                        setLayerColorReplacementHex(colItem.hex);
                      }}
                      className={`flex items-center gap-1.5 px-2 py-1 rounded-lg border text-[10px] font-mono transition cursor-pointer ${selectedLayerColorToReplace === colItem.hex ? 'bg-indigo-600 text-white border-indigo-400 ring-2 ring-indigo-400/50 scale-105' : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-slate-500'}`}
                      title={isFa ? `انتخاب رنگ ${colItem.hex} (${colItem.role === 'stroke' ? 'خط دور' : colItem.role === 'gradient' ? 'گرادیانت' : colItem.role === 'text' ? 'متن' : 'توپر'}) برای تعویض اختصاصی` : `Select ${colItem.hex} (${colItem.role}) to replace`}
                    >
                      <span 
                        className="w-3.5 h-3.5 rounded-full border border-white/30 shadow-xs shrink-0" 
                        style={{ backgroundColor: colItem.hex }} 
                      />
                      <span className="uppercase font-semibold">{colItem.hex}</span>
                      <span className="text-[9px] px-1 py-0.2 rounded bg-slate-800 text-slate-400 border border-slate-700 font-sans">
                        {isFa 
                          ? (colItem.role === 'stroke' ? 'خط' : colItem.role === 'gradient' ? 'گراد' : colItem.role === 'text' ? 'متن' : colItem.role === 'solid' ? 'سالید' : 'توپر')
                          : colItem.role}
                      </span>
                    </button>
                  ))}
                </div>

                {/* Inline Target Color Replacer */}
                {selectedLayerColorToReplace && (
                  <div className="mt-2 p-2.5 rounded-lg bg-slate-900/90 border border-indigo-500/40 space-y-2 animate-in fade-in duration-100">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] text-indigo-200 font-bold flex items-center gap-1">
                        <span>{isFa ? 'تعویض اختصاصی رنگ' : 'Replace Color'}</span>
                        <span className="font-mono text-amber-300 uppercase px-1 bg-amber-950/60 rounded">{selectedLayerColorToReplace}</span>
                        <span>{isFa ? 'با:' : 'with:'}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setSelectedLayerColorToReplace(null)}
                        className="text-slate-400 hover:text-slate-200 p-0.5 rounded cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center gap-2" dir="ltr">
                      <input
                        type="color"
                        value={layerColorReplacementHex}
                        onChange={(e) => setLayerColorReplacementHex(e.target.value)}
                        className="w-8 h-8 rounded-md border-0 cursor-pointer bg-transparent"
                      />
                      <input
                        type="text"
                        value={layerColorReplacementHex}
                        onChange={(e) => setLayerColorReplacementHex(e.target.value)}
                        className="bg-slate-950 border border-slate-700 rounded-md px-2 py-1 text-xs font-mono text-slate-200 flex-1 uppercase"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateLayerColor(
                            selectedLayer.ind,
                            undefined,
                            undefined,
                            undefined,
                            { targetColorHex: selectedLayerColorToReplace, replaceWithHex: layerColorReplacementHex }
                          );
                          setSelectedLayerColorToReplace(null);
                        }}
                        className="py-1 px-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-md text-xs font-bold transition cursor-pointer shadow-xs active:scale-95"
                      >
                        {isFa ? 'اعمال تعویض' : 'Apply'}
                      </button>
                    </div>

                    {/* Quick Swatches for replacement */}
                    <div className="flex gap-1 flex-wrap pt-0.5">
                      {['#239F40', '#FFFFFF', '#DA0000', '#FFCE00', '#0088CC', '#EC4899', '#8B5CF6', '#10B981', '#000000'].map((hex) => (
                        <button
                          key={`replace-swatch-${hex}`}
                          type="button"
                          onClick={() => {
                            setLayerColorReplacementHex(hex);
                            onUpdateLayerColor(
                              selectedLayer.ind,
                              undefined,
                              undefined,
                              undefined,
                              { targetColorHex: selectedLayerColorToReplace, replaceWithHex: hex }
                            );
                            setSelectedLayerColorToReplace(null);
                          }}
                          style={{ backgroundColor: hex }}
                          className="w-5 h-5 rounded-md border border-slate-700 hover:border-white transition cursor-pointer hover:scale-110"
                          title={hex}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Quick helper to add text over shape/badge */}
            {!isTextLayer && (
              <button
                type="button"
                onClick={() => onAddTextLayer(isFa ? 'تایید شده (Verified)' : 'VERIFIED')}
                className="w-full py-2 px-3 bg-gradient-to-r from-amber-500/20 via-cyan-500/20 to-blue-500/20 hover:from-amber-500/30 hover:to-blue-500/30 border border-amber-500/40 rounded-xl text-xs font-bold text-amber-200 flex items-center justify-center gap-1.5 transition shadow-sm active:scale-98 cursor-pointer"
              >
                <Type className="w-3.5 h-3.5 text-amber-400" />
                <span>{isFa ? '✍️ نوشتن متن روی این نشان' : '✍️ Add Text On Badge'}</span>
              </button>
            )}

            {/* Full Recolor Layer Uniformly (Fill + Stroke simultaneously) */}
            <div className="p-2.5 rounded-xl bg-gradient-to-r from-cyan-950/60 via-slate-900 to-indigo-950/60 border border-cyan-500/30 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-cyan-400 shrink-0" />
                <span className="text-[11px] font-bold text-slate-200">
                  {isFa ? 'رنگ‌آمیزی یکدست کل لایه (توپر + خطوط):' : 'Uniform Full Layer Recolor:'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  onUpdateLayerColor(
                    selectedLayer.ind,
                    styleVals.fillHex,
                    styleVals.fillHex,
                    undefined,
                    { recolorAllElementsInLayer: true }
                  );
                }}
                className="py-1 px-2.5 bg-cyan-600 hover:bg-cyan-500 text-white rounded-lg text-[10.5px] font-bold transition shadow-xs cursor-pointer active:scale-95"
                title={isFa ? 'اعمال رنگ فعلی به تمامی بخش‌ها و خطوط درون این لایه' : 'Apply current color uniformly across all elements'}
              >
                {isFa ? 'رنگ‌آمیزی یکدست 🎯' : 'Recolor All 🎯'}
              </button>
            </div>

            {/* Primary Fill Color */}
            <div className="space-y-2 bg-slate-950/60 p-3 rounded-xl border border-slate-800">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-300 font-semibold block">
                  {isFa 
                    ? ((selectedLayer.nm?.includes('تیک') || selectedLayer.nm?.includes('Badge')) ? 'رنگ بدنه نشان (Badge Color):' : 'رنگ اصلی لایه (Fill Color):') 
                    : 'Primary Fill Color:'}
                </span>
                {onOpenImageColorPicker && (
                  <button
                    type="button"
                    onClick={() => onOpenImageColorPicker(selectedLayer.ind)}
                    className="text-[11px] text-cyan-300 hover:text-cyan-100 flex items-center gap-1 font-bold bg-cyan-950/60 border border-cyan-800/80 px-2 py-0.5 rounded-lg transition hover:border-cyan-500"
                    title={isFa ? 'انتخاب رنگ از روی عکس با قطره‌چکان (بدون تغییر ساختار لایه)' : 'Pick color from photo (keep layer intact)'}
                  >
                    <Pipette className="w-3 h-3 text-cyan-400" />
                    <span>{isFa ? 'برداشت رنگ از عکس 🧪' : 'Pick from Image 🧪'}</span>
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2.5" dir="ltr">
                <input
                  type="color"
                  value={styleVals.fillHex}
                  onChange={(e) => {
                    if (isTextLayer) {
                      onUpdateLayerText(selectedLayer.ind, { fontColorHex: e.target.value });
                    } else {
                      onUpdateLayerColor(selectedLayer.ind, e.target.value);
                    }
                  }}
                  className="w-9 h-9 rounded-lg border-0 cursor-pointer bg-transparent"
                />
                <input
                  type="text"
                  value={styleVals.fillHex}
                  onChange={(e) => {
                    if (isTextLayer) {
                      onUpdateLayerText(selectedLayer.ind, { fontColorHex: e.target.value });
                    } else {
                      onUpdateLayerColor(selectedLayer.ind, e.target.value);
                    }
                  }}
                  className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-200 flex-1 uppercase"
                />
              </div>

              {/* Swatches */}
              <div className="flex gap-1.5 flex-wrap pt-1">
                {COLOR_SWATCHES.map((hex) => (
                  <button
                    key={`fill-swatch-${hex}`}
                    onClick={() => {
                      if (isTextLayer) {
                        onUpdateLayerText(selectedLayer.ind, { fontColorHex: hex });
                      } else {
                        onUpdateLayerColor(selectedLayer.ind, hex);
                      }
                    }}
                    style={{ backgroundColor: hex }}
                    className={`w-6 h-6 rounded-lg border transition ${styleVals.fillHex.toUpperCase() === hex.toUpperCase() ? 'border-cyan-400 ring-2 ring-cyan-500/50 scale-110 shadow' : 'border-slate-700 hover:border-slate-500'}`}
                    title={hex}
                  />
                ))}
              </div>

              {/* Shading & 5-Step Lighting Ramp */}
              <div className="pt-2 border-t border-slate-800/80 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-slate-300 font-semibold flex items-center gap-1">
                    <span>{isFa ? '🌗 طیف سایه‌روشن و حجم:' : '🌗 Shading & Depth Ramp:'}</span>
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        const lighter = adjustColorBrightness(styleVals.fillHex, 20);
                        if (isTextLayer) {
                          onUpdateLayerText(selectedLayer.ind, { fontColorHex: lighter });
                        } else {
                          onUpdateLayerColor(selectedLayer.ind, lighter);
                        }
                      }}
                      className="text-[10px] px-1.5 py-0.5 bg-slate-900 hover:bg-slate-800 text-amber-300 border border-slate-700 rounded transition"
                      title={isFa ? 'روشن‌تر کردن رنگ (+۲۰٪)' : 'Lighten (+20%)'}
                    >
                      ☀️ +20%
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const darker = adjustColorBrightness(styleVals.fillHex, -20);
                        if (isTextLayer) {
                          onUpdateLayerText(selectedLayer.ind, { fontColorHex: darker });
                        } else {
                          onUpdateLayerColor(selectedLayer.ind, darker);
                        }
                      }}
                      className="text-[10px] px-1.5 py-0.5 bg-slate-900 hover:bg-slate-800 text-cyan-300 border border-slate-700 rounded transition"
                      title={isFa ? 'تیره‌تر کردن رنگ (-۲۰٪)' : 'Darken (-20%)'}
                    >
                      🌑 -20%
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-1 h-7 rounded-lg overflow-hidden border border-slate-700">
                  {generateShadingRamp(styleVals.fillHex, 'realistic', 5).map((shadeHex, sIdx) => (
                    <button
                      key={`shade-${sIdx}`}
                      type="button"
                      onClick={() => {
                        if (isTextLayer) {
                          onUpdateLayerText(selectedLayer.ind, { fontColorHex: shadeHex });
                        } else {
                          onUpdateLayerColor(selectedLayer.ind, shadeHex);
                        }
                      }}
                      style={{ backgroundColor: shadeHex }}
                      className="flex-1 h-full hover:scale-105 transition cursor-pointer flex items-center justify-center text-[9px] font-mono text-white/90 drop-shadow select-none"
                      title={`${shadeHex} (${sIdx === 0 ? 'Highlight' : sIdx === 4 ? 'Deep Shadow' : 'Midtone'})`}
                    />
                  ))}
                </div>
              </div>

              {/* National, Metallic & Flag Color Swatches */}
              <div className="pt-2 border-t border-slate-800/80 space-y-1.5">
                <span className="text-[11px] text-slate-300 font-semibold block">
                  {isFa ? '🥇 رنگ‌های طلایی، نقره‌ای، متالیک و پرچمی:' : '🥇 Gold, Silver, Metallic & Flag Colors:'}
                </span>
                <div className="grid grid-cols-6 gap-1">
                  {[
                    { name: 'طلایی سلطنتی (Gold)', hex: '#D4AF37' },
                    { name: 'طلایی درخشان (24K)', hex: '#FFD700' },
                    { name: 'نقره‌ای استرلینگ (Silver)', hex: '#C0C0C0' },
                    { name: 'پلاتینیوم روشن (Platinum)', hex: '#E2E8F0' },
                    { name: 'رزگلد لوکس (Rose Gold)', hex: '#E6A4B4' },
                    { name: 'برنز متالیک (Bronze)', hex: '#CD7F32' },
                    { name: 'مس درخشان (Copper)', hex: '#B87333' },
                    { name: 'فولادی تیره (Gunmetal)', hex: '#334155' },
                    { name: 'ایران (سبز)', hex: '#239F40' },
                    { name: 'ایران (سفید)', hex: '#FFFFFF' },
                    { name: 'ایران (قرمز)', hex: '#DA0000' },
                    { name: 'آلمان (طلایی)', hex: '#FFCE00' },
                    { name: 'فرانسه (آبی)', hex: '#0055A4' },
                    { name: 'آرژانتین (آسمانی)', hex: '#74ACDF' },
                    { name: 'برزیل (سبز)', hex: '#009B3A' },
                    { name: 'صورتی نئون', hex: '#EC4899' },
                    { name: 'بنفش سایبر', hex: '#8B5CF6' },
                    { name: 'مشکی کربن', hex: '#090A0F' }
                  ].map((flagCol, fcIdx) => (
                    <button
                      key={`flag-swatch-${fcIdx}`}
                      type="button"
                      onClick={() => {
                        if (isTextLayer) {
                          onUpdateLayerText(selectedLayer.ind, { fontColorHex: flagCol.hex });
                        } else {
                          onUpdateLayerColor(selectedLayer.ind, flagCol.hex);
                        }
                      }}
                      style={{ backgroundColor: flagCol.hex }}
                      className="h-6 rounded-md border border-slate-700 hover:border-white transition shadow-xs cursor-pointer hover:scale-105"
                      title={flagCol.name}
                    />
                  ))}
                </div>
              </div>

              {/* Drop Shadow Layer Generator */}
              {onDuplicateWithShadow && (
                <div className="pt-2 border-t border-slate-800/80">
                  <button
                    type="button"
                    onClick={() => onDuplicateWithShadow(selectedLayer.ind)}
                    className="w-full py-1.5 px-2 bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 hover:border-slate-500 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer active:scale-98"
                  >
                    <span>🌘</span>
                    <span>{isFa ? 'ایجاد لایه سایه زیرین (Drop Shadow)' : 'Create Drop Shadow Layer'}</span>
                  </button>
                </div>
              )}
            </div>

            {/* Multi-Color, Metallic (Gold/Silver) & Flag Stripes / Gradient for Layer */}
            <div className="space-y-3.5 bg-gradient-to-b from-slate-900/95 via-slate-950/95 to-slate-950/95 p-3.5 rounded-xl border border-amber-500/40 shadow-lg">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span className="text-base">🥇</span>
                  <span className="text-xs text-amber-200 font-bold block">
                    {isFa ? 'گرادیانت‌های طلایی، نقره‌ای، متالیک و چندرنگ:' : 'Gold, Silver, Metallic & Multi-Color Gradients:'}
                  </span>
                </div>
                {styleVals.isGradient && (
                  <span className="text-[10px] bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded-md border border-emerald-500/40 font-bold animate-pulse">
                    {isFa ? 'گرادیانت فعال' : 'Gradient Active'}
                  </span>
                )}
              </div>

              <p className="text-[11px] text-slate-300 leading-relaxed">
                {isFa 
                  ? 'رنگ این لایه را با یک کلیک به طلایی ۲۴ عیار، نقره‌ای کروم، رزگلد، برنزی، الماسی یا نوارهای ۲، ۳ و ۴ رنگ پرچمی تبدیل کنید.' 
                  : 'Apply 24K Gold, Silver Chrome, Rose Gold, Bronze, Diamond, or 2, 3, and 4-color flag stripes to this layer.'}
              </p>

              {/* Quick 1-Click Metallic & Luxury Bar (Gold, Silver, Rose Gold, Bronze, Platinum, Diamond) */}
              <div className="space-y-1.5 bg-slate-950/90 p-2.5 rounded-xl border border-amber-500/30">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-amber-300 flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                    <span>{isFa ? '✨ انتخاب سریع طلایی، نقره‌ای و متالیک:' : '✨ Quick Gold, Silver & Metallic:'}</span>
                  </span>
                  <span className="text-[9.5px] text-amber-200/70">{isFa ? 'اعمال آنی با کلیک' : '1-Click Apply'}</span>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {FLAG_GRADIENT_PRESETS.filter((p) => p.category === 'metallic').slice(0, 9).map((metalPreset) => {
                    const cssBg = getCssGradientString(metalPreset.colors, metalPreset.style, metalPreset.direction);
                    return (
                      <button
                        key={`quick-metal-${metalPreset.id}`}
                        type="button"
                        onClick={() => {
                          setLayerGradColors(metalPreset.colors);
                          setLayerGradStyle(metalPreset.style);
                          setLayerGradDirection(metalPreset.direction);
                          if (onApplyLayerGradient) {
                            onApplyLayerGradient(selectedLayer.ind, {
                              colors: metalPreset.colors,
                              style: metalPreset.style,
                              direction: metalPreset.direction,
                              reverse: false,
                            });
                          }
                        }}
                        className="flex flex-col gap-1 p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700/80 hover:border-amber-400/70 transition cursor-pointer active:scale-95 text-start group"
                        title={isFa ? metalPreset.nameFa : metalPreset.nameEn}
                      >
                        <div
                          className="h-4 w-full rounded-md border border-white/30 shadow-inner"
                          style={{ background: cssBg }}
                        />
                        <div className="flex items-center gap-1 min-w-0">
                          <span className="text-xs shrink-0">{metalPreset.flag}</span>
                          <span className="text-[10px] font-bold text-slate-200 group-hover:text-amber-300 truncate">
                            {isFa ? metalPreset.nameFa.split('(')[0].trim() : metalPreset.nameEn.split('(')[0].trim()}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Filter Tabs: Metallic, 2, 3, 4, All */}
              <div className="space-y-1.5">
                <span className="text-[11px] text-slate-400 font-semibold block">
                  {isFa ? '🎯 دسته‌بندی گرادیانت‌ها و چندرنگی‌ها:' : '🎯 Gradient & Multi-Color Categories:'}
                </span>
                <div className="grid grid-cols-5 gap-1 p-1 bg-slate-950 rounded-xl border border-indigo-900/60 shadow-inner">
                  {/* Metallic (Gold / Silver) */}
                  <button
                    type="button"
                    onClick={() => {
                      setLayerGradColors(['#784B00', '#D4AF37', '#FFF8B5', '#E5A93C', '#5C3A00']);
                      setLayerGradStyle('smooth');
                      setLayerGradDirection('diagonal');
                      setPresetCountFilter('metallic');
                    }}
                    className={`py-1.5 px-1 rounded-lg text-[10.5px] font-bold transition flex flex-col items-center gap-1 cursor-pointer ${presetCountFilter === 'metallic' ? 'bg-amber-600 text-slate-950 shadow-md ring-1 ring-amber-300' : 'bg-slate-900/80 text-amber-300 hover:text-amber-200 hover:bg-slate-800'}`}
                  >
                    <div
                      className="h-2.5 w-7 rounded-xs border border-white/40 shadow-xs"
                      style={{ background: 'linear-gradient(135deg, #784B00, #FFD700, #FFFFFF, #94A3B8)' }}
                    />
                    <span>{isFa ? 'طلایی/نقره‌ای' : 'Metallic'}</span>
                  </button>

                  {/* 2 Colors */}
                  <button 
                    type="button"
                    onClick={() => {
                      setLayerGradColors(['#E30A17', '#FFFFFF']);
                      setLayerGradStyle('stripes');
                      setPresetCountFilter('2');
                    }}
                    className={`py-1.5 px-1 rounded-lg text-[10.5px] font-bold transition flex flex-col items-center gap-1 cursor-pointer ${presetCountFilter === '2' ? 'bg-indigo-600 text-white shadow-md ring-1 ring-indigo-400' : 'bg-slate-900/80 text-slate-400 hover:text-slate-200 hover:bg-slate-800'}`}
                  >
                    <div className="flex items-center h-2.5 w-6 rounded-xs overflow-hidden border border-white/40 shadow-xs">
                      <div className="w-1/2 h-full bg-red-600" />
                      <div className="w-1/2 h-full bg-white" />
                    </div>
                    <span>{isFa ? '۲ رنگ' : '2 Colors'}</span>
                  </button>

                  {/* 3 Colors (Flag like Iran) */}
                  <button 
                    type="button"
                    onClick={() => {
                      setLayerGradColors(['#239F40', '#FFFFFF', '#DA0000']);
                      setLayerGradStyle('stripes');
                      setPresetCountFilter('3');
                    }}
                    className={`py-1.5 px-1 rounded-lg text-[10.5px] font-bold transition flex flex-col items-center gap-1 cursor-pointer ${presetCountFilter === '3' ? 'bg-indigo-600 text-white shadow-md ring-2 ring-emerald-400' : 'bg-slate-900/80 text-slate-400 hover:text-slate-200 hover:bg-slate-800'}`}
                  >
                    <div className="flex items-center h-2.5 w-7 rounded-xs overflow-hidden border border-white/40 shadow-xs">
                      <div className="w-1/3 h-full bg-emerald-600" />
                      <div className="w-1/3 h-full bg-white" />
                      <div className="w-1/3 h-full bg-red-600" />
                    </div>
                    <span className="flex items-center gap-0.5">
                      <span>🇮🇷</span>
                      <span>{isFa ? '۳ رنگ' : '3 Colors'}</span>
                    </span>
                  </button>

                  {/* 4 Colors */}
                  <button 
                    type="button"
                    onClick={() => {
                      setLayerGradColors(['#4285F4', '#EA4335', '#FBBC05', '#34A853']);
                      setLayerGradStyle('stripes');
                      setPresetCountFilter('4');
                    }}
                    className={`py-1.5 px-1 rounded-lg text-[10.5px] font-bold transition flex flex-col items-center gap-1 cursor-pointer ${presetCountFilter === '4' ? 'bg-indigo-600 text-white shadow-md ring-1 ring-indigo-400' : 'bg-slate-900/80 text-slate-400 hover:text-slate-200 hover:bg-slate-800'}`}
                  >
                    <div className="flex items-center h-2.5 w-7 rounded-xs overflow-hidden border border-white/40 shadow-xs">
                      <div className="w-1/4 h-full bg-blue-500" />
                      <div className="w-1/4 h-full bg-red-500" />
                      <div className="w-1/4 h-full bg-yellow-400" />
                      <div className="w-1/4 h-full bg-green-500" />
                    </div>
                    <span>{isFa ? '۴ رنگ' : '4 Colors'}</span>
                  </button>

                  {/* All Presets */}
                  <button 
                    type="button"
                    onClick={() => setPresetCountFilter('all')}
                    className={`py-1.5 px-1 rounded-lg text-[10.5px] font-bold transition flex flex-col items-center gap-1 cursor-pointer ${presetCountFilter === 'all' ? 'bg-indigo-600 text-white shadow-md ring-1 ring-indigo-400' : 'bg-slate-900/80 text-slate-400 hover:text-slate-200 hover:bg-slate-800'}`}
                  >
                    <span className="text-xs">🌈</span>
                    <span>{isFa ? 'همه' : 'All'}</span>
                  </button>
                </div>
              </div>

              {/* Ready Flag & Palette Presets */}
              <div className="space-y-1.5">
                <span className="text-[11px] text-slate-400 font-semibold flex items-center justify-between">
                  <span>
                    {presetCountFilter === 'metallic'
                      ? (isFa ? '🥇 گرادیانت‌های طلایی، نقره‌ای، برنزی و جواهرات:' : '🥇 Gold, Silver, Bronze & Luxury Gradients:')
                      : presetCountFilter === '3' 
                      ? (isFa ? '⚡ الگوهای ۳ رنگ و پرچمی آماده:' : '⚡ Ready 3-Color Flag Presets:')
                      : presetCountFilter === '2'
                      ? (isFa ? '⚡ الگوهای ۲ رنگ آماده:' : '⚡ Ready 2-Color Presets:')
                      : presetCountFilter === '4'
                      ? (isFa ? '⚡ الگوهای ۴ رنگ آماده:' : '⚡ Ready 4-Color Presets:')
                      : (isFa ? '⚡ تمام الگوهای طلایی، نقره‌ای، پرچمی و چندرنگ:' : '⚡ All Metallic, Flag & Multi-Color Presets:')}
                  </span>
                  <span className="text-[10px] text-indigo-300/80">{isFa ? 'کلیک = اعمال فوری' : 'Click to apply'}</span>
                </span>

                <div className="grid grid-cols-2 gap-1.5 max-h-56 overflow-y-auto pr-1">
                  {FLAG_GRADIENT_PRESETS
                    .filter((p) => {
                      if (presetCountFilter === 'all') return true;
                      if (presetCountFilter === 'metallic') return p.category === 'metallic';
                      if (presetCountFilter === '3') return p.count === 3 || p.category === '3color';
                      return p.count.toString() === presetCountFilter;
                    })
                    .map((preset) => {
                      const presetCss = getCssGradientString(preset.colors, preset.style, preset.direction);
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => {
                            setLayerGradColors(preset.colors);
                            setLayerGradStyle(preset.style);
                            setLayerGradDirection(preset.direction);
                            if (onApplyLayerGradient) {
                              onApplyLayerGradient(selectedLayer.ind, {
                                colors: preset.colors,
                                style: preset.style,
                                direction: preset.direction,
                                reverse: false,
                              });
                            }
                          }}
                          className="group flex items-center gap-2 p-1.5 bg-slate-950/90 hover:bg-indigo-950/60 border border-slate-800 hover:border-indigo-500/60 rounded-lg text-left transition cursor-pointer text-xs active:scale-98"
                        >
                          <span className="text-base">{preset.flag}</span>
                          <div className="flex-1 min-w-0">
                            <span className="text-[11px] font-semibold text-slate-200 block truncate group-hover:text-indigo-200">
                              {isFa ? preset.nameFa : preset.nameEn}
                            </span>
                            <div 
                              className="h-2.5 rounded-full mt-1 border border-white/20 shadow-inner"
                              style={{ background: presetCss }}
                            />
                          </div>
                        </button>
                      );
                    })}
                </div>
              </div>

              {/* Custom Multi-Color Palette Editor */}
              <div className="pt-2.5 border-t border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-slate-300 font-bold flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                    <span>{isFa ? 'تنظیم دقیق رنگ‌ها و جهت پرچم:' : 'Custom Colors & Direction:'}</span>
                  </span>
                  <span className="text-[10px] text-indigo-300 font-mono bg-indigo-950/80 px-2 py-0.5 rounded-md border border-indigo-800/60" dir="ltr">
                    {layerGradColors.length} {isFa ? 'رنگ انتخاب شده' : 'colors'}
                  </span>
                </div>

                {/* Live Preview Strip */}
                <div 
                  className="h-10 w-full rounded-xl border-2 border-indigo-500/40 shadow-inner flex items-center justify-center transition-all overflow-hidden"
                  style={{ background: getCssGradientString(layerGradColors, layerGradStyle, layerGradDirection) }}
                >
                  <span className="text-[11px] font-bold text-white px-2.5 py-0.5 bg-black/60 backdrop-blur-xs rounded-md shadow-md drop-shadow">
                    {layerGradStyle === 'stripes' 
                      ? (isFa ? `نوارهای مشخص ${layerGradColors.length} رنگ (پرچمی)` : `${layerGradColors.length}-Color Flag Stripes`) 
                      : (layerGradStyle === 'radial' ? (isFa ? 'گرادیانت شعاعی' : 'Radial Gradient') : (isFa ? 'گرادیانت نرم محوشونده' : 'Smooth Gradient'))}
                  </span>
                </div>

                {/* Color Chips List with Pickers */}
                <div className="flex items-center gap-1.5 flex-wrap">
                  {layerGradColors.map((hex, cIdx) => (
                    <div 
                      key={`grad-col-${cIdx}`} 
                      className="flex items-center gap-1.5 bg-slate-950 p-1.5 rounded-lg border border-slate-800 hover:border-indigo-500/60 transition shadow-xs"
                    >
                      <span className="text-[10px] text-slate-500 font-mono">#{cIdx + 1}</span>
                      <input
                        type="color"
                        value={hex}
                        onChange={(e) => {
                          const updated = [...layerGradColors];
                          updated[cIdx] = e.target.value;
                          setLayerGradColors(updated);
                        }}
                        className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent"
                        title={isFa ? `تغییر رنگ نوار #${cIdx + 1}` : `Change color #${cIdx + 1}`}
                      />
                      <input
                        type="text"
                        value={hex}
                        onChange={(e) => {
                          const updated = [...layerGradColors];
                          updated[cIdx] = e.target.value;
                          setLayerGradColors(updated);
                        }}
                        className="w-16 bg-transparent text-[10px] font-mono text-slate-200 uppercase focus:outline-hidden"
                        dir="ltr"
                      />
                      {layerGradColors.length > 2 && (
                        <button
                          type="button"
                          onClick={() => {
                            const updated = layerGradColors.filter((_, i) => i !== cIdx);
                            setLayerGradColors(updated);
                          }}
                          className="text-slate-500 hover:text-red-400 p-0.5 rounded transition cursor-pointer"
                          title={isFa ? 'حذف این رنگ' : 'Remove this color'}
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  ))}

                  {/* Add Color Button */}
                  {layerGradColors.length < 8 && (
                    <button
                      type="button"
                      onClick={() => {
                        const newColors = [...layerGradColors, '#FFCE00'];
                        setLayerGradColors(newColors);
                      }}
                      className="px-2.5 py-1.5 bg-slate-950 hover:bg-slate-900 text-indigo-300 border border-dashed border-indigo-600/60 hover:border-indigo-400 rounded-lg text-[10px] font-bold flex items-center gap-1 transition cursor-pointer"
                      title={isFa ? 'افزودن یک رنگ دیگر' : 'Add another color'}
                    >
                      <Plus className="w-3 h-3" />
                      <span>{isFa ? 'افزودن رنگ (+)' : 'Add Color (+)'}</span>
                    </button>
                  )}
                </div>

                {/* Style Options (Stripes vs Smooth vs Radial) */}
                <div className="space-y-1">
                  <span className="text-[10px] text-slate-400 font-semibold block">
                    {isFa ? 'نوع و رفتار ترکیب رنگ‌ها:' : 'Blending Style:'}
                  </span>
                  <div className="grid grid-cols-3 gap-1">
                    <button
                      type="button"
                      onClick={() => setLayerGradStyle('stripes')}
                      className={`py-1.5 px-1.5 rounded-lg text-[11px] font-bold border transition flex items-center justify-center gap-1 cursor-pointer ${layerGradStyle === 'stripes' ? 'bg-indigo-600 text-white border-indigo-400 shadow-sm' : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'}`}
                    >
                      <span>🏁</span>
                      <span>{isFa ? 'نوارهای پرچم' : 'Flag Stripes'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setLayerGradStyle('smooth')}
                      className={`py-1.5 px-1.5 rounded-lg text-[11px] font-bold border transition flex items-center justify-center gap-1 cursor-pointer ${layerGradStyle === 'smooth' ? 'bg-indigo-600 text-white border-indigo-400 shadow-sm' : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'}`}
                    >
                      <span>🌈</span>
                      <span>{isFa ? 'گرادیانت نرم' : 'Smooth'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setLayerGradStyle('radial')}
                      className={`py-1.5 px-1.5 rounded-lg text-[11px] font-bold border transition flex items-center justify-center gap-1 cursor-pointer ${layerGradStyle === 'radial' ? 'bg-indigo-600 text-white border-indigo-400 shadow-sm' : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'}`}
                    >
                      <span>💫</span>
                      <span>{isFa ? 'شعاعی' : 'Radial'}</span>
                    </button>
                  </div>
                </div>

                {/* Direction Options */}
                <div className="space-y-1">
                  <span className="text-[10px] text-slate-400 font-semibold block">
                    {isFa ? 'جهت قرارگیری نوارها / گرادیانت:' : 'Gradient Direction:'}
                  </span>
                  <div className="grid grid-cols-4 gap-1">
                    <button
                      type="button"
                      onClick={() => setLayerGradDirection('vertical')}
                      className={`py-1 px-1 rounded-lg text-[10px] font-bold border transition flex items-center justify-center gap-1 cursor-pointer ${layerGradDirection === 'vertical' ? 'bg-indigo-600 text-white border-indigo-400 shadow-xs' : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'}`}
                    >
                      <span>⬇️</span>
                      <span>{isFa ? 'عمودی' : 'Vertical'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setLayerGradDirection('horizontal')}
                      className={`py-1 px-1 rounded-lg text-[10px] font-bold border transition flex items-center justify-center gap-1 cursor-pointer ${layerGradDirection === 'horizontal' ? 'bg-indigo-600 text-white border-indigo-400 shadow-xs' : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'}`}
                    >
                      <span>➡️</span>
                      <span>{isFa ? 'افقی' : 'Horiz'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setLayerGradDirection('diagonal')}
                      className={`py-1 px-1 rounded-lg text-[10px] font-bold border transition flex items-center justify-center gap-1 cursor-pointer ${layerGradDirection === 'diagonal' ? 'bg-indigo-600 text-white border-indigo-400 shadow-xs' : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'}`}
                    >
                      <span>↗️</span>
                      <span>{isFa ? 'مورب' : 'Diag'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const reversed = [...layerGradColors].reverse();
                        setLayerGradColors(reversed);
                      }}
                      className="py-1 px-1 rounded-lg text-[10px] font-bold border bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200 hover:border-slate-700 transition flex items-center justify-center gap-1 cursor-pointer"
                      title={isFa ? 'معکوس کردن ترتیب رنگ‌ها' : 'Reverse Color Order'}
                    >
                      <ArrowLeftRight className="w-2.5 h-2.5" />
                      <span>{isFa ? 'معکوس' : 'Rev'}</span>
                    </button>
                  </div>
                </div>

                {/* Apply and Revert Buttons */}
                <div className="flex flex-col gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      if (onApplyLayerGradient) {
                        onApplyLayerGradient(selectedLayer.ind, {
                          colors: layerGradColors,
                          style: layerGradStyle,
                          direction: layerGradDirection,
                          reverse: false,
                        });
                      }
                    }}
                    className="w-full py-2.5 px-3 bg-gradient-to-r from-emerald-500 via-indigo-600 to-rose-600 hover:from-emerald-400 hover:via-indigo-500 hover:to-rose-500 text-white rounded-xl text-xs font-black flex items-center justify-center gap-2 transition shadow-lg shadow-indigo-500/25 active:scale-98 cursor-pointer"
                  >
                    <span>🇮🇷</span>
                    <span>
                      {isFa 
                        ? `اعمال ${layerGradColors.length} رنگ روی لایه (${layerGradStyle === 'stripes' ? 'نوارهای پرچم' : 'گرادیانت'})` 
                        : `Apply ${layerGradColors.length}-Color Flag to Layer`}
                    </span>
                  </button>

                  {styleVals.isGradient && (
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateLayerColor(selectedLayer.ind, styleVals.fillHex || '#0088cc');
                      }}
                      className="w-full py-1.5 px-2 bg-slate-950 hover:bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800 rounded-lg text-[11px] font-semibold transition cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      <span>🔄</span>
                      <span>{isFa ? 'بازگشت به تک‌رنگ یکدست (حذف گرادیانت)' : 'Revert to Solid Color'}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Vector Image Texture & Photo Color Feature */}
            {(() => {
              const textureInfo = selectedLayer ? getVectorImageTextureInfo(lottieData, selectedLayer.ind) : { hasTexture: false };
              return (
                <div className="space-y-2.5 bg-gradient-to-br from-cyan-950/40 via-slate-950/70 to-blue-950/30 p-3.5 rounded-xl border border-cyan-500/40 shadow-inner">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-cyan-200 font-bold flex items-center gap-1.5">
                      <Pipette className="w-4 h-4 text-emerald-400" />
                      <span>{isFa ? '🧪 رنگ‌آمیزی با عکس / بافت وکتور:' : '🧪 Color from Image / Texture:'}</span>
                    </span>
                    {textureInfo.hasTexture && (
                      <span className="text-[10px] bg-cyan-500/20 text-cyan-300 px-2 py-0.5 rounded-md border border-cyan-500/40 font-bold">
                        {isFa ? 'بافت فعال است' : 'Texture Active'}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    {isFa 
                      ? 'رنگ را از روی هر عکسی با قطره‌چکان بردارید (لایه کاملاً دست‌نخورده می‌ماند) یا عکس را به وکتور SVG تبدیل کنید.' 
                      : 'Sample color from image onto layer without modifying geometry, or vectorize photo.'}
                  </p>

                  <input
                    ref={layerPhotoInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleDirectLayerPhotoUpload}
                    className="hidden"
                  />

                  <div className="flex flex-col gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        if (onOpenImageColorPicker) {
                          onOpenImageColorPicker(selectedLayer.ind);
                        } else {
                          layerPhotoInputRef.current?.click();
                        }
                      }}
                      className="w-full py-2.5 px-3 bg-gradient-to-r from-emerald-400 via-teal-400 to-cyan-400 hover:from-emerald-300 hover:to-cyan-300 text-slate-950 rounded-xl text-xs font-black flex items-center justify-center gap-2 transition active:scale-98 shadow-md shadow-emerald-500/20"
                    >
                      <Pipette className="w-4 h-4 text-slate-950" />
                      <span>{isFa ? '🧪 انتخاب رنگ لایه از روی عکس (بدون تغییر لایه)' : '🧪 Pick Layer Color from Photo'}</span>
                    </button>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          if (onOpenImageColorPicker) {
                            onOpenImageColorPicker(selectedLayer.ind);
                          } else {
                            layerPhotoInputRef.current?.click();
                          }
                        }}
                        className="flex-1 py-1.5 px-2.5 bg-slate-900 hover:bg-slate-800 text-cyan-300 border border-slate-700 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition active:scale-98"
                      >
                        <Zap className="w-3.5 h-3.5 text-cyan-400" />
                        <span>{isFa ? '✨ تبدیل به وکتور SVG' : '✨ Vectorize to SVG'}</span>
                      </button>

                      {textureInfo.hasTexture && onRemoveVectorTexture && (
                        <button
                          type="button"
                          onClick={() => onRemoveVectorTexture(selectedLayer.ind)}
                          className="py-1.5 px-2.5 bg-red-950/50 hover:bg-red-900/60 text-red-300 border border-red-800/50 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 transition active:scale-98"
                          title={isFa ? 'حذف بافت عکس و بازگشت به رنگ یکدست' : 'Remove Texture'}
                        >
                          <X className="w-3.5 h-3.5 text-red-400" />
                          <span>{isFa ? 'حذف بافت' : 'Remove'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Stroke Outline & Width */}
            <div className="space-y-2.5 bg-slate-950/60 p-3 rounded-xl border border-slate-800">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-300 font-semibold block">
                  {isFa 
                    ? ((selectedLayer.nm?.includes('تیک') || selectedLayer.nm?.includes('Badge')) ? 'رنگ علامت نماد/تیک (Symbol / Outline):' : 'خط دور (Stroke Outline):') 
                    : 'Stroke / Outline Color:'}
                </span>
                {onOpenImageColorPicker && (
                  <button
                    type="button"
                    onClick={() => onOpenImageColorPicker(selectedLayer.ind)}
                    className="text-[10px] text-cyan-400 hover:text-cyan-200 flex items-center gap-1 font-semibold hover:underline"
                    title={isFa ? 'انتخاب رنگ از روی عکس یا گالری' : 'Pick color from photo gallery'}
                  >
                    <Pipette className="w-3 h-3" />
                    <span>{isFa ? 'رنگ از گالری 🖼️' : 'From Image 🖼️'}</span>
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2.5" dir="ltr">
                <input
                  type="color"
                  value={styleVals.strokeHex}
                  onChange={(e) => {
                    if (isTextLayer) {
                      onUpdateLayerText(selectedLayer.ind, { strokeColorHex: e.target.value, strokeWidth: styleVals.strokeWidth || 3 });
                    } else {
                      onUpdateLayerColor(selectedLayer.ind, undefined, e.target.value, styleVals.strokeWidth || 4);
                    }
                  }}
                  className="w-9 h-9 rounded-lg border-0 cursor-pointer bg-transparent"
                />
                <input
                  type="text"
                  value={styleVals.strokeHex}
                  onChange={(e) => {
                    if (isTextLayer) {
                      onUpdateLayerText(selectedLayer.ind, { strokeColorHex: e.target.value, strokeWidth: styleVals.strokeWidth || 3 });
                    } else {
                      onUpdateLayerColor(selectedLayer.ind, undefined, e.target.value, styleVals.strokeWidth || 4);
                    }
                  }}
                  className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-200 flex-1 uppercase"
                />
              </div>

              {/* Stroke Swatches */}
              <div className="flex gap-1.5 flex-wrap pt-1">
                {COLOR_SWATCHES.map((hex) => (
                  <button
                    key={`stroke-swatch-${hex}`}
                    onClick={() => {
                      if (isTextLayer) {
                        onUpdateLayerText(selectedLayer.ind, { strokeColorHex: hex, strokeWidth: styleVals.strokeWidth || 3 });
                      } else {
                        onUpdateLayerColor(selectedLayer.ind, undefined, hex, styleVals.strokeWidth || 4);
                      }
                    }}
                    style={{ backgroundColor: hex }}
                    className={`w-6 h-6 rounded-lg border transition ${styleVals.strokeHex.toUpperCase() === hex.toUpperCase() ? 'border-cyan-400 ring-2 ring-cyan-500/50 scale-110 shadow' : 'border-slate-700 hover:border-slate-500'}`}
                    title={hex}
                  />
                ))}
              </div>

              {/* Stroke Width Slider */}
              <div className="pt-1">
                <div className="flex justify-between text-xs text-slate-400 mb-1">
                  <span>{isFa ? 'ضخامت خط دور:' : 'Stroke Width:'}</span>
                  <span className="font-mono text-cyan-400" dir="ltr">{styleVals.strokeWidth}px</span>
                </div>
                <div dir="ltr">
                  <input
                    type="range"
                    min="0"
                    max="32"
                    value={styleVals.strokeWidth}
                    onChange={(e) => {
                      if (isTextLayer) {
                        onUpdateLayerText(selectedLayer.ind, { strokeWidth: Number(e.target.value) });
                      } else {
                        onUpdateLayerColor(selectedLayer.ind, undefined, styleVals.strokeHex, Number(e.target.value));
                      }
                    }}
                    className="w-full h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                  />
                </div>
              </div>
            </div>

            {/* Quick Actions in Style Tab */}
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => onDuplicateLayer(selectedLayer.ind)}
                className="flex-1 py-2 px-3 bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 transition active:scale-95"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{isFa ? 'تکثیر لایه' : 'Duplicate'}</span>
              </button>
              <button
                type="button"
                onClick={() => onDeleteLayer(selectedLayer.ind)}
                className="flex-1 py-2 px-3 bg-red-950/40 hover:bg-red-900/60 text-red-300 border border-red-800/40 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 transition active:scale-95"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isFa ? 'حذف این لایه' : 'Delete Layer'}</span>
              </button>
            </div>

          </div>
        )}

        {/* TAB 5: MOTION PRESETS */}
        {activeTab === 'presets' && selectedLayer && (
          <div className="flex flex-col gap-3 animate-in fade-in duration-150">
            <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">
              {isFa ? 'افکت‌های آماده و حرکتی تلگرام' : 'Telegram Motion & Path Effects'}
            </div>

            {/* FEATURED: IN-FRAME PARTICLE & ATMOSPHERIC EFFECTS (برگ‌های خزانی، صاعقه، ذرات نورانی...) */}
            <div className="p-3 bg-gradient-to-br from-amber-950/50 via-yellow-950/30 to-slate-900 rounded-xl border border-amber-500/60 shadow-md shadow-amber-950/30 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-amber-500 via-orange-500 to-rose-600 flex items-center justify-center text-white shadow-md shadow-amber-500/25 text-base">
                    🍂
                  </div>
                  <div>
                    <div className="text-xs font-black text-amber-200 flex items-center gap-1.5">
                      <span>{isFa ? 'ذرات و اتمسفر داخل کادر لایه' : 'In-Frame Particles & Sparks'}</span>
                      <span className="text-[9px] bg-amber-500/25 text-amber-300 border border-amber-500/40 px-1.5 py-0.5 rounded-full font-mono font-bold">
                        NEW ✨
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-300">
                      {isFa ? 'ریختن برگ پاییزی، صاعقه، ذرات نورانی، ستاره...' : 'Autumn leaves, lightning, glowing orbs...'}
                    </div>
                  </div>
                </div>
              </div>

              <p className="text-[11px] text-slate-300 leading-relaxed">
                {isFa 
                  ? 'افزودن انواع افکت‌های ذرات پویا دقیقاً در محدوده کادر لایه؛ شامل ریختن برگ‌های خزانی، جرقه‌های صاعقه، ذرات نورانی، ستاره و قلب با تنظیم رنگ و کادر.' 
                  : 'Add dynamic particle effects strictly inside layer frame: falling autumn leaves, lightning sparks, glowing orbs, stars with live canvas simulation.'}
              </p>

              <button
                type="button"
                id="btn-open-particle-modal"
                onClick={() => setIsParticleModalOpen(true)}
                className="w-full py-2.5 px-3 bg-gradient-to-r from-amber-500 via-orange-500 to-rose-600 hover:from-amber-400 hover:via-orange-400 hover:to-rose-500 text-white rounded-xl text-xs font-black flex items-center justify-center gap-2 transition shadow-md shadow-amber-500/25 active:scale-98 cursor-pointer"
              >
                <span>🍂⚡✨</span>
                <span>{isFa ? 'تنظیم و اعمال ذرات داخل کادر لایه' : 'Configure In-Frame Particle Effects'}</span>
                <span>➔</span>
              </button>
            </div>

            {/* FEATURED: BOX POP-OUT & TRAVEL PATH EFFECT (خروج از جعبه و پرواز به مقصد) */}
            <div className="p-3 bg-gradient-to-br from-amber-950/40 via-rose-950/30 to-indigo-950/40 rounded-xl border border-amber-500/50 shadow-md shadow-amber-950/20 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-amber-500 to-rose-600 flex items-center justify-center text-white shadow-md shadow-rose-500/25 text-base">
                    🎁
                  </div>
                  <div>
                    <div className="text-xs font-black text-amber-200 flex items-center gap-1.5">
                      <span>{isFa ? 'افکت خروج از جعبه و پرواز به مقصد' : 'Box Pop-Out & Travel Path'}</span>
                      <span className="text-[9px] bg-rose-500/25 text-rose-300 border border-rose-500/40 px-1.5 py-0.5 rounded-full font-mono font-bold">
                        NEW ✨
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-300">
                      {isFa ? 'انتخاب مکان اول (مبدأ / جعبه) و مکان دوم (فرود)' : 'Select Origin (Box) & Destination Path'}
                    </div>
                  </div>
                </div>
              </div>

              <p className="text-[11px] text-slate-300 leading-relaxed">
                {isFa 
                  ? 'جعبه کادو در مکان اول با پرش باز می‌شود و لایه به صورت فنری از آن بیرون پریده و با قوسی زیبا به سمت مکان دوم پرواز می‌کند.' 
                  : 'A gift box opens at Point 1, the layer pops out with spring physics, arcing along a trajectory to Point 2.'}
              </p>

              <button
                type="button"
                id="btn-open-box-travel-modal"
                onClick={() => setIsBoxTravelModalOpen(true)}
                className="w-full py-2.5 px-3 bg-gradient-to-r from-amber-500 via-rose-600 to-indigo-600 hover:from-amber-400 hover:via-rose-500 hover:to-indigo-500 text-white rounded-xl text-xs font-black flex items-center justify-center gap-2 transition shadow-md shadow-rose-500/25 active:scale-98 cursor-pointer"
              >
                <span>🎁</span>
                <span>{isFa ? 'تنظیم مکان‌ها و ساخت انیمیشن جعبه بازشونده' : 'Configure Points & Apply Box Effect'}</span>
                <span>➔</span>
              </button>
            </div>

            <p className="text-xs text-slate-400 pt-1">
              {isFa ? 'سایر انیمیشن‌های لوپ استاندارد تلگرام:' : 'Other standard motion loops:'}
            </p>

            <div className="grid grid-cols-2 gap-2">
              <button
                id="preset-box-pop"
                onClick={() => setIsBoxTravelModalOpen(true)}
                className="flex items-center gap-2 p-2 bg-gradient-to-br from-amber-950/30 to-slate-950 hover:bg-slate-800 border border-amber-500/40 hover:border-amber-400 rounded-xl text-xs text-slate-200 transition text-start col-span-2 shadow-xs"
              >
                <div className="text-lg shrink-0">🎁</div>
                <div>
                  <div className="font-bold text-amber-300">{isFa ? 'خروج از جعبه به مقصد (مسیر سفارشی)' : 'Box Pop-out & Travel'}</div>
                  <div className="text-[10px] text-slate-400">{isFa ? 'تعیین مکان اول و مکان دوم روی بوم' : 'Pick Origin & Target positions'}</div>
                </div>
              </button>

              <button
                id="preset-bounce"
                onClick={() => onApplyPresetToLayer(selectedLayer.ind, 'bounce')}
                className="flex items-center gap-2 p-2 bg-slate-950 hover:bg-slate-800 border border-slate-800 hover:border-cyan-500 rounded-xl text-xs text-slate-200 transition text-start"
              >
                <Zap className="w-4 h-4 text-amber-400 shrink-0" />
                <div>
                  <div className="font-semibold">{isFa ? 'پرش فنری' : 'Bounce'}</div>
                  <div className="text-[10px] text-slate-400">Squash & Stretch</div>
                </div>
              </button>

              <button
                id="preset-pulse"
                onClick={() => onApplyPresetToLayer(selectedLayer.ind, 'pulse')}
                className="flex items-center gap-2 p-2 bg-slate-950 hover:bg-slate-800 border border-slate-800 hover:border-cyan-500 rounded-xl text-xs text-slate-200 transition text-start"
              >
                <Heart className="w-4 h-4 text-red-400 shrink-0" />
                <div>
                  <div className="font-semibold">{isFa ? 'پالس قلب' : 'Pulse'}</div>
                  <div className="text-[10px] text-slate-400">Heartbeat</div>
                </div>
              </button>

              <button
                id="preset-spin"
                onClick={() => onApplyPresetToLayer(selectedLayer.ind, 'spin')}
                className="flex items-center gap-2 p-2 bg-slate-950 hover:bg-slate-800 border border-slate-800 hover:border-cyan-500 rounded-xl text-xs text-slate-200 transition text-start"
              >
                <RefreshCw className="w-4 h-4 text-cyan-400 shrink-0" />
                <div>
                  <div className="font-semibold">{isFa ? 'چرخش ۳۶۰°' : 'Spin 360'}</div>
                  <div className="text-[10px] text-slate-400">Continuous loop</div>
                </div>
              </button>

              <button
                id="preset-wiggle"
                onClick={() => onApplyPresetToLayer(selectedLayer.ind, 'wiggle')}
                className="flex items-center gap-2 p-2 bg-slate-950 hover:bg-slate-800 border border-slate-800 hover:border-cyan-500 rounded-xl text-xs text-slate-200 transition text-start"
              >
                <Sparkles className="w-4 h-4 text-purple-400 shrink-0" />
                <div>
                  <div className="font-semibold">{isFa ? 'تکان و لرزش' : 'Wiggle'}</div>
                  <div className="text-[10px] text-slate-400">Playful tilt</div>
                </div>
              </button>

              <button
                id="preset-float"
                onClick={() => onApplyPresetToLayer(selectedLayer.ind, 'float')}
                className="flex items-center gap-2 p-2 bg-slate-950 hover:bg-slate-800 border border-slate-800 hover:border-cyan-500 rounded-xl text-xs text-slate-200 transition text-start"
              >
                <Move className="w-4 h-4 text-blue-400 shrink-0" />
                <div>
                  <div className="font-semibold">{isFa ? 'شناوری نرم' : 'Float'}</div>
                  <div className="text-[10px] text-slate-400">Gentle hover</div>
                </div>
              </button>

              <button
                id="preset-shake"
                onClick={() => onApplyPresetToLayer(selectedLayer.ind, 'shake')}
                className="flex items-center gap-2 p-2 bg-slate-950 hover:bg-slate-800 border border-slate-800 hover:border-cyan-500 rounded-xl text-xs text-slate-200 transition text-start"
              >
                <Sliders className="w-4 h-4 text-emerald-400 shrink-0" />
                <div>
                  <div className="font-semibold">{isFa ? 'لرزش افقی' : 'Shake'}</div>
                  <div className="text-[10px] text-slate-400">Horizontal jitter</div>
                </div>
              </button>
            </div>

          </div>
        )}

      </div>
    </aside>

    {/* Vector Background Remover Modal */}
    <VectorBgRemoverModal
      isOpen={isBgRemoverOpen}
      onClose={() => setIsBgRemoverOpen(false)}
      lang={lang}
      lottieData={lottieData}
      selectedLayerIndex={selectedLayerIndex}
      onApplyRemoveBackground={(options) => {
        onRemoveBackground?.(options);
        setIsBgRemoverOpen(false);
      }}
    />

    {/* Box Pop-Out & Travel Path Effect Modal */}
    <BoxTravelEffectModal
      isOpen={isBoxTravelModalOpen}
      onClose={() => setIsBoxTravelModalOpen(false)}
      lang={lang}
      lottieData={lottieData}
      selectedLayerIndex={selectedLayerIndex}
      onApplyEffect={(layerInd, options) => {
        onApplyBoxTravelEffect?.(layerInd, options);
      }}
    />

    {/* In-Frame Layer Particle & Atmosphere Effect Modal */}
    <LayerParticleEffectModal
      isOpen={isParticleModalOpen}
      onClose={() => setIsParticleModalOpen(false)}
      lang={lang}
      lottieData={lottieData}
      selectedLayerIndex={selectedLayerIndex}
      onApplyEffect={(layerInd, options) => {
        onApplyLayerParticleEffect?.(layerInd, options);
      }}
    />
    </>
  );
};
