/**
 * Font Manager: Handles built-in web fonts and custom font file uploads (.ttf, .otf, .woff, .woff2)
 * dynamically registering them with the FontFace Web API and @font-face style sheets for SVG/Lottie rendering.
 */

export interface CustomFontItem {
  id: string;
  name: string;
  fileName: string;
  dataUrl: string;
  format: 'truetype' | 'opentype' | 'woff' | 'woff2';
  isCustom: boolean;
  category?: 'persian' | 'english' | 'display' | 'uploaded';
}

export interface PresetFontItem {
  id: string;
  name: string;
  labelFa: string;
  labelEn: string;
  fontFamily: string;
  category: 'persian' | 'english' | 'display';
  previewText?: string;
  googleFontUrl?: string;
}

export const PRESET_FONTS: PresetFontItem[] = [
  // Persian / Arabic Fonts
  {
    id: 'vazirmatn',
    name: 'Vazirmatn',
    labelFa: 'وزیرمتن (استاندارد تلگرام فارسی)',
    labelEn: 'Vazirmatn (Modern Persian)',
    fontFamily: "'Vazirmatn', Arial, sans-serif",
    category: 'persian',
    previewText: 'سلام دنیا - Hello',
    googleFontUrl: 'https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;700;900&display=swap',
  },
  {
    id: 'lalezar',
    name: 'Lalezar',
    labelFa: 'لاله‌زار (تیتر و متن جذاب و پرانرژی)',
    labelEn: 'Lalezar (Bold Display)',
    fontFamily: "'Lalezar', cursive, sans-serif",
    category: 'persian',
    previewText: 'تیتر استیکر تلگرام',
    googleFontUrl: 'https://fonts.googleapis.com/css2?family=Lalezar&display=swap',
  },
  {
    id: 'sahel',
    name: 'Sahel',
    labelFa: 'ساحل (خوانا و شیک)',
    labelEn: 'Sahel (Clean Persian)',
    fontFamily: "'Sahel', 'Vazirmatn', sans-serif",
    category: 'persian',
    previewText: 'کانال رسمی تایید شده',
  },
  {
    id: 'shabnam',
    name: 'Shabnam',
    labelFa: 'شبنم (گرد و مدرن)',
    labelEn: 'Shabnam (Round Sans)',
    fontFamily: "'Shabnam', 'Vazirmatn', sans-serif",
    category: 'persian',
    previewText: 'نشان تایید هویت',
  },
  {
    id: 'b-titr',
    name: 'B Titr',
    labelFa: 'تیتر بولد حماسی (Titr)',
    labelEn: 'B Titr (Heavy Bold)',
    fontFamily: "'B Titr', 'Titr', 'Impact', sans-serif",
    category: 'persian',
    previewText: 'کوروش بزرگ',
  },
  {
    id: 'b-koodak',
    name: 'B Koodak',
    labelFa: 'کودک شاد (Koodak)',
    labelEn: 'B Koodak (Playful)',
    fontFamily: "'B Koodak', cursive, sans-serif",
    category: 'persian',
    previewText: 'استیکر متحرک من',
  },
  // English / Display Fonts
  {
    id: 'impact',
    name: 'Impact',
    labelFa: 'ایمپکت میم (Impact Bold)',
    labelEn: 'Impact (Heavy Meme)',
    fontFamily: "Impact, 'Arial Black', sans-serif",
    category: 'english',
    previewText: 'VERIFIED 100%',
  },
  {
    id: 'arial',
    name: 'Arial',
    labelFa: 'آریال استاندارد (Arial)',
    labelEn: 'Arial Standard',
    fontFamily: "Arial, 'Helvetica Neue', sans-serif",
    category: 'english',
    previewText: 'Official Telegram Badge',
  },
  {
    id: 'trebuchet',
    name: 'Trebuchet MS',
    labelFa: 'تربوشت (Trebuchet MS)',
    labelEn: 'Trebuchet MS',
    fontFamily: "'Trebuchet MS', sans-serif",
    category: 'english',
    previewText: 'VIP Member',
  },
  {
    id: 'georgia',
    name: 'Georgia',
    labelFa: 'جورجیا کلاسیک (Georgia)',
    labelEn: 'Georgia Serif',
    fontFamily: "Georgia, serif",
    category: 'english',
    previewText: 'Premium Gold',
  },
  {
    id: 'comic-sans',
    name: 'Comic Sans',
    labelFa: 'فانتزی کمیک (Comic Sans)',
    labelEn: 'Comic Sans MS',
    fontFamily: "'Comic Sans MS', cursive",
    category: 'display',
    previewText: 'Awesome Sticker!',
  },
  {
    id: 'courier',
    name: 'Courier New',
    labelFa: 'ماشین‌تحریر (Courier Code)',
    labelEn: 'Courier New (Mono)',
    fontFamily: "'Courier New', monospace",
    category: 'display',
    previewText: '@my_channel',
  },
];

const LOCAL_STORAGE_KEY = 'tgs_custom_user_fonts_v1';
const STYLE_TAG_ID = 'tgs-custom-uploaded-fonts-style';

/**
 * Ensures Google Web Fonts used in presets are loaded
 */
export function initializePresetWebFonts(): void {
  if (typeof document === 'undefined') return;
  
  const linkId = 'tgs-preset-google-fonts';
  if (!document.getElementById(linkId)) {
    const link = document.createElement('link');
    link.id = linkId;
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=Lalezar&family=Vazirmatn:wght@400;600;800;900&display=swap';
    document.head.appendChild(link);
  }
}

/**
 * Loads and registers all stored custom fonts into document.fonts and CSS stylesheet
 */
export function getSavedCustomFonts(): CustomFontItem[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed;
  } catch (err) {
    console.error('Failed to load custom fonts from storage:', err);
  }
  return [];
}

/**
 * Sync custom font stylesheet into DOM head
 */
export function syncCustomFontsStylesheet(fonts: CustomFontItem[]): void {
  if (typeof document === 'undefined') return;

  let styleTag = document.getElementById(STYLE_TAG_ID) as HTMLStyleElement | null;
  if (!styleTag) {
    styleTag = document.createElement('style');
    styleTag.id = STYLE_TAG_ID;
    document.head.appendChild(styleTag);
  }

  let cssRules = '';
  for (const font of fonts) {
    cssRules += `
      @font-face {
        font-family: '${font.name}';
        src: url(${font.dataUrl}) format('${font.format}');
        font-weight: normal;
        font-style: normal;
        font-display: swap;
      }
    `;
  }
  styleTag.textContent = cssRules;
}

/**
 * Registers an uploaded font file (.ttf, .otf, .woff, .woff2)
 */
export async function registerCustomFontFile(file: File): Promise<CustomFontItem> {
  const extension = file.name.split('.').pop()?.toLowerCase() || '';
  let format: CustomFontItem['format'] = 'truetype';
  
  if (extension === 'otf') format = 'opentype';
  else if (extension === 'woff') format = 'woff';
  else if (extension === 'woff2') format = 'woff2';
  else format = 'truetype';

  // Generate clean font family name from file name
  const rawName = file.name.replace(/\.[^/.]+$/, '').trim();
  // Clean special characters for safe CSS font-family name
  const safeName = rawName.replace(/[^a-zA-Z0-9_\u0600-\u06FF\s-]/g, '').trim() || 'CustomUploadedFont';

  // Read as arrayBuffer for FontFace API and DataURL for CSS
  const arrayBuffer = await file.arrayBuffer();
  
  // Register with browser FontFace API
  try {
    const fontFace = new FontFace(safeName, arrayBuffer);
    await fontFace.load();
    document.fonts.add(fontFace);
  } catch (e) {
    console.warn('FontFace API load notice:', e);
  }

  // Convert to DataURL for CSS and storage
  const base64 = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

  const fontItem: CustomFontItem = {
    id: `custom-font-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
    name: safeName,
    fileName: file.name,
    dataUrl: base64,
    format,
    isCustom: true,
    category: 'uploaded',
  };

  // Save to LocalStorage
  const existing = getSavedCustomFonts();
  const updated = [fontItem, ...existing.filter((f) => f.name !== fontItem.name)];
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(updated));
  } catch (err) {
    console.warn('Local storage font save notice:', err);
  }

  // Sync stylesheet
  syncCustomFontsStylesheet(updated);

  return fontItem;
}

/**
 * Removes a custom uploaded font
 */
export function removeCustomFont(fontId: string): CustomFontItem[] {
  const existing = getSavedCustomFonts();
  const updated = existing.filter((f) => f.id !== fontId);
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(updated));
  } catch (err) {
    console.warn('Local storage remove notice:', err);
  }
  syncCustomFontsStylesheet(updated);
  return updated;
}
