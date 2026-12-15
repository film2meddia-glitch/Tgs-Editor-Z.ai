/**
 * Lottie and Telegram Animated Sticker (.tgs) Type Definitions
 */

export interface LottieColor {
  k: number[] | { i: any; o: any; s: number[]; e: number[]; t: number }[];
  a?: number;
}

export interface LottieTransform {
  a?: { k: number[] | any[]; a?: number; [key: string]: any }; // Anchor point [x, y, z]
  p: { k: number[] | any[]; a?: number; s?: boolean; [key: string]: any }; // Position [x, y, z] or separate
  px?: { k: number | any[]; a?: number; [key: string]: any }; // Separate X
  py?: { k: number | any[]; a?: number; [key: string]: any }; // Separate Y
  pz?: { k: number | any[]; a?: number; [key: string]: any }; // Separate Z
  s: { k: number[] | any[]; a?: number; [key: string]: any }; // Scale [x, y, z] in %
  r?: { k: number | any[]; a?: number; [key: string]: any }; // Rotation (degrees)
  rx?: { k: number | any[]; a?: number; [key: string]: any };
  ry?: { k: number | any[]; a?: number; [key: string]: any };
  rz?: { k: number | any[]; a?: number; [key: string]: any };
  o?: { k: number | any[]; a?: number; [key: string]: any }; // Opacity (0-100)
  sk?: { k: number; a?: number; [key: string]: any }; // Skew
  sa?: { k: number; a?: number; [key: string]: any }; // Skew axis
  [key: string]: any;
}

export interface LottieShapeItem {
  ty: string; // 'rc' (rect), 'el' (ellipse), 'sr' (star/poly), 'sh' (shape path), 'fl' (fill), 'st' (stroke), 'tr' (transform), 'gr' (group), 'tm' (trim)
  nm?: string;
  mn?: string;
  hd?: boolean; // hidden
  [key: string]: any;
}

export interface LottieLayer {
  ddd?: number; // 3D
  ind: number; // Index
  ty: number; // Layer type: 0 = Precomp, 1 = Solid, 2 = Image, 3 = Null, 4 = Shape, 5 = Text
  nm: string; // Name
  sr?: number; // Time stretch
  ks: LottieTransform; // Keyframed transforms
  ao?: number;
  ip: number; // In-point frame
  op: number; // Out-point frame
  st?: number; // Start time
  bm?: number; // Blend mode
  shapes?: LottieShapeItem[]; // Shape items if ty === 4
  t?: {
    d?: {
      k?: Array<{
        s?: {
          s?: number; // font size
          f?: string; // font family
          t?: string; // text string
          ca?: number;
          j?: number; // justification (0: left, 1: right, 2: center)
          tr?: number; // tracking
          lh?: number; // line height
          ls?: number;
          fc?: number[]; // fill color [r, g, b]
          sc?: number[]; // stroke color [r, g, b]
          sw?: number; // stroke width
          of?: boolean;
          [key: string]: any;
        };
        t?: number;
        [key: string]: any;
      }>;
      [key: string]: any;
    };
    p?: any;
    m?: any;
    a?: any[];
    [key: string]: any;
  }; // Text document if ty === 5
  cl?: string; // HTML class
  ln?: string; // Layer XML ID
  locked?: boolean; // Locked state to prevent movement/selection
  hasMask?: boolean;
  masksProperties?: any[];
  ef?: any[]; // Effects
  w?: number;
  h?: number;
  sc?: string; // Solid color
  refId?: string; // Precomp asset ID
  parent?: number;
  tt?: number; // Track Matte Type (1: Alpha, 2: Alpha Inverted, 3: Luma, 4: Luma Inverted)
  td?: number; // Track Matte Target (1: Has matte)
  mb?: boolean; // Motion blur
  [key: string]: any;
}

export interface LottieAnimation {
  v: string; // Lottie version e.g. "5.7.4"
  fr: number; // Frame rate (30 or 60)
  ip: number; // In-point (usually 0)
  op: number; // Out-point (usually 60-180)
  w: number; // Width (512 for Telegram)
  h: number; // Height (512 for Telegram)
  nm?: string; // Animation name
  ddd?: number;
  assets?: any[];
  fonts?: {
    list: Array<{
      fName: string;
      fFamily: string;
      fStyle: string;
      ascent?: number;
      [key: string]: any;
    }>;
  };
  layers: LottieLayer[];
  markers?: any[];
  tgsMetadata?: {
    author?: string;
    packName?: string;
    emoji?: string;
  };
}

export interface TelegramValidationResult {
  isValid: boolean;
  width: number;
  height: number;
  fps: number;
  totalFrames: number;
  durationSeconds: number;
  uncompressedSizeKb: number;
  compressedSizeKb: number;
  errors: string[];
  warnings: string[];
  tips: string[];
}

export type AnimationPreset = 
  | 'bounce'
  | 'pulse'
  | 'wiggle'
  | 'spin'
  | 'float'
  | 'shake'
  | 'heartbeat'
  | 'popIn'
  | 'swing';

export type EasingType = 'linear' | 'easeOut' | 'easeInOut' | 'elastic' | 'bounce';

export interface BoxTravelEffectOptions {
  startPos: { x: number; y: number }; // مکان اول / مبدأ (جعبه)
  endPos: { x: number; y: number }; // مکان دوم / مقصد
  boxStyle: 'gift-box' | 'mystery-box' | 'portal' | 'minimal-pop';
  includeBoxLayer: boolean; // آیا وکتور جعبه بازشونده در مبدأ اضافه شود
  boxColor?: string; // رنگ بدنه جعبه
  ribbonColor?: string; // رنگ روبان جعبه
  arcHeight?: number; // ارتفاع قوس پرواز (پیکسل)
  flightDuration?: number; // مدت پرواز (فریم)
  startFrame?: number; // فریم شروع باز شدن جعبه
  spinDegrees?: number; // میزان چرخش حین پرواز
  reboundBounce?: boolean; // ریباند فنری هنگام فرود در مکان دوم
  fadeBoxAfterPop?: boolean; // آیا جعبه پس از خروج لایه به آرامی محو شود
}

export type LayerParticleEffectType = 
  | 'autumn-leaves'     // ریختن برگ‌های خزانی / پاییزی
  | 'lightning-sparks'   // جرقه‌های شبیه صاعقه / رعد و برق
  | 'glowing-particles'  // ذرات نورانی و شب‌تاب
  | 'magic-stars'        // ستاره‌های درخشان و چشمک‌زن
  | 'rain-drops'         // قطرات باران
  | 'winter-snow'        // دانه‌های برف
  | 'floating-hearts';   // قلب‌های شناور

export interface LayerParticleEffectOptions {
  effectType: LayerParticleEffectType;
  density: number;             // تعداد ذرات (مثلاً ۶ تا ۳۰)
  particleSize: number;        // مقیاس اندازه ذرات (مثلاً ۶ تا ۲۸ پیکسل)
  speed: number;               // ضریب سرعت (۰.۵ تا ۲.۵)
  palette: string[];           // آرایه رنگ‌های ذرات
  boxPadding?: number;         // حاشیه دور کادر لایه (مثلاً -۱۰ تا +۵۰)
  clipToBounds?: boolean;      // آیا ذرات درون محدوده کادر لایه بریده شوند (Mask/Clip)
  insertionMode?: 'companion-layer' | 'embed-in-shapes'; // لایه مستقل یا ادغام در شکل‌ها
  windDirection?: 'down' | 'up' | 'jitter' | 'radial'; // جهت حرکت
  glowEffect?: boolean;        // جلوه هاله درخشش دور ذرات
}

export interface StickerTemplate {
  id: string;
  titleFa: string;
  titleEn: string;
  category: 'telegram' | 'emoji' | 'reaction' | 'badge' | 'dynamic' | 'flags';
  descriptionFa: string;
  descriptionEn: string;
  thumbnailEmoji: string;
  data: LottieAnimation;
}
