/**
 * Utility for extracting dominant color palettes and sampling pixels from images
 */

export interface ExtractedPaletteColor {
  hex: string;
  rgb: [number, number, number];
  hsl: [number, number, number];
  percentage: number;
  labelFa: string;
  labelEn: string;
  isLight: boolean;
}

export interface PresetGalleryImage {
  id: string;
  titleFa: string;
  titleEn: string;
  categoryFa: string;
  categoryEn: string;
  thumbnailUrl: string;
  palette: string[];
}

export const PRESET_GALLERY_IMAGES: PresetGalleryImage[] = [
  {
    id: 'telegram-vibes',
    titleFa: 'آبی وکتور تلگرام',
    titleEn: 'Telegram Vector Blue',
    categoryFa: 'تلگرام',
    categoryEn: 'Telegram',
    thumbnailUrl: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200" viewBox="0 0 300 200"><defs><linearGradient id="g1" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="%2324A1DE"/><stop offset="50%" stop-color="%230088CC"/><stop offset="100%" stop-color="%2317212B"/></linearGradient></defs><rect width="300" height="200" fill="url(%23g1)"/><circle cx="150" cy="100" r="45" fill="%2354C7EC" opacity="0.8"/><circle cx="210" cy="60" r="25" fill="%23FFFFFF" opacity="0.9"/><path d="M120 110 L180 80 L140 130 Z" fill="%23FFFFFF"/></svg>',
    palette: ['#24A1DE', '#0088CC', '#54C7EC', '#17212B', '#FFFFFF', '#0F172A']
  },
  {
    id: 'cyberpunk-neon',
    titleFa: 'نئون سایبرپانک',
    titleEn: 'Cyberpunk Neon',
    categoryFa: 'فانتزی',
    categoryEn: 'Fantasy',
    thumbnailUrl: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200" viewBox="0 0 300 200"><defs><linearGradient id="g2" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="%23FF007F"/><stop offset="50%" stop-color="%237928CA"/><stop offset="100%" stop-color="%2300F0FF"/></linearGradient></defs><rect width="300" height="200" fill="url(%23g2)"/><polygon points="150,30 220,160 80,160" fill="%23FFE600" opacity="0.85"/><circle cx="150" cy="115" r="30" fill="%2300F0FF"/></svg>',
    palette: ['#FF007F', '#00F0FF', '#7928CA', '#FFE600', '#FF0055', '#12002B']
  },
  {
    id: 'sunset-horizon',
    titleFa: 'غروب طلایی آفتاب',
    titleEn: 'Golden Sunset Horizon',
    categoryFa: 'طبیعت',
    categoryEn: 'Nature',
    thumbnailUrl: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200" viewBox="0 0 300 200"><defs><linearGradient id="g3" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="%23FF416C"/><stop offset="40%" stop-color="%23FF7B00"/><stop offset="80%" stop-color="%23FFB75E"/><stop offset="100%" stop-color="%233E1F47"/></linearGradient></defs><rect width="300" height="200" fill="url(%23g3)"/><circle cx="150" cy="110" r="50" fill="%23FFF275"/><path d="M0 160 Q75 140 150 160 T300 160 L300 200 L0 200 Z" fill="%232D112C"/></svg>',
    palette: ['#FF416C', '#FF7B00', '#FFB75E', '#FFF275', '#3E1F47', '#FF3366']
  },
  {
    id: 'emerald-luxury',
    titleFa: 'زمرد و طلای سلطنتی',
    titleEn: 'Emerald & Royal Gold',
    categoryFa: 'لوکس',
    categoryEn: 'Luxury',
    thumbnailUrl: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200" viewBox="0 0 300 200"><defs><linearGradient id="g4" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="%23064E3B"/><stop offset="60%" stop-color="%23059669"/><stop offset="100%" stop-color="%23D97706"/></linearGradient></defs><rect width="300" height="200" fill="url(%23g4)"/><polygon points="150,40 185,120 270,120 200,165 225,245 150,200 75,245 100,165 30,120 115,120" transform="scale(0.6) translate(100, 20)" fill="%23FBBF24"/><circle cx="150" cy="100" r="30" fill="%2334D399" opacity="0.7"/></svg>',
    palette: ['#064E3B', '#10B981', '#34D399', '#D97706', '#FBBF24', '#022C22']
  },
  {
    id: 'flame-ember',
    titleFa: 'آتش و گدازه داغ',
    titleEn: 'Flame & Hot Lava',
    categoryFa: 'حرارت',
    categoryEn: 'Energy',
    thumbnailUrl: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200" viewBox="0 0 300 200"><defs><linearGradient id="g5" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="%23EF4444"/><stop offset="50%" stop-color="%23F97316"/><stop offset="100%" stop-color="%237F1D1D"/></linearGradient></defs><rect width="300" height="200" fill="url(%23g5)"/><circle cx="150" cy="120" r="55" fill="%23FEF08A"/><circle cx="150" cy="110" r="35" fill="%23FFFFFF" opacity="0.9"/></svg>',
    palette: ['#EF4444', '#F97316', '#FBBF24', '#FEF08A', '#7F1D1D', '#991B1B']
  },
  {
    id: 'pastel-dreams',
    titleFa: 'رویای پاستلی فانتزی',
    titleEn: 'Pastel Dream Pop',
    categoryFa: 'فانتزی',
    categoryEn: 'Pastel',
    thumbnailUrl: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200" viewBox="0 0 300 200"><defs><linearGradient id="g6" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="%23FBCFE8"/><stop offset="50%" stop-color="%23DDD6FE"/><stop offset="100%" stop-color="%23BAE6FD"/></linearGradient></defs><rect width="300" height="200" fill="url(%23g6)"/><circle cx="100" cy="80" r="40" fill="%23F472B6" opacity="0.8"/><circle cx="200" cy="120" r="45" fill="%23818CF8" opacity="0.8"/><circle cx="150" cy="100" r="30" fill="%2338BDF8" opacity="0.85"/></svg>',
    palette: ['#F472B6', '#818CF8', '#38BDF8', '#FBCFE8', '#DDD6FE', '#BAE6FD']
  },
  {
    id: 'dark-amoled',
    titleFa: 'دارک امولد و تیتانیوم',
    titleEn: 'AMOLED Dark & Titanium',
    categoryFa: 'تیره',
    categoryEn: 'Dark',
    thumbnailUrl: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200" viewBox="0 0 300 200"><defs><linearGradient id="g7" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="%230F172A"/><stop offset="50%" stop-color="%231E293B"/><stop offset="100%" stop-color="%23020617"/></linearGradient></defs><rect width="300" height="200" fill="url(%23g7)"/><circle cx="150" cy="100" r="50" stroke="%2338BDF8" stroke-width="6" fill="none"/><circle cx="150" cy="100" r="30" fill="%230284C7"/></svg>',
    palette: ['#020617', '#0F172A', '#1E293B', '#38BDF8', '#0284C7', '#94A3B8']
  },
  {
    id: 'persian-turquoise',
    titleFa: 'فیروزه و لاجورد ایرانی',
    titleEn: 'Persian Turquoise & Lapis',
    categoryFa: 'هنری',
    categoryEn: 'Traditional',
    thumbnailUrl: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200" viewBox="0 0 300 200"><defs><linearGradient id="g8" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="%230D9488"/><stop offset="50%" stop-color="%230284C7"/><stop offset="100%" stop-color="%231E1B4B"/></linearGradient></defs><rect width="300" height="200" fill="url(%23g8)"/><circle cx="150" cy="100" r="45" fill="%232DD4BF"/><polygon points="150,70 170,100 150,130 130,100" fill="%23FEF08A"/></svg>',
    palette: ['#0D9488', '#2DD4BF', '#0284C7', '#1E1B4B', '#FEF08A', '#5EEAD4']
  }
];

function rgbToHexStr(r: number, g: number, b: number): string {
  const toHex = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0, s = 0, l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break;
      case g: h = (b - r) / d + 2; break;
      case b: h = (r - g) / d + 4; break;
    }
    h /= 6;
  }
  return [Math.round(h * 360), Math.round(s * 100), Math.round(l * 100)];
}

/**
 * Extracts dominant colors from an HTMLImageElement or ImageBitmap using canvas quantization
 */
export async function extractPaletteFromImage(
  imageSource: HTMLImageElement | ImageBitmap | string,
  maxColors = 12
): Promise<ExtractedPaletteColor[]> {
  return new Promise((resolve, reject) => {
    let img: HTMLImageElement;

    const processImage = (loadedImg: HTMLImageElement) => {
      try {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          resolve([]);
          return;
        }

        // Downscale to max 120x120 for super fast performance while preserving dominant tones
        const width = 120;
        const height = Math.max(1, Math.round((loadedImg.naturalHeight || loadedImg.height || 120) * (width / (loadedImg.naturalWidth || loadedImg.width || 120))));
        canvas.width = width;
        canvas.height = height;

        ctx.drawImage(loadedImg, 0, 0, width, height);
        const imageData = ctx.getImageData(0, 0, width, height);
        const data = imageData.data;
        const totalPixels = width * height;

        // Bucket color counts by reducing 8-bit to 5-bit (quantization)
        const colorBuckets = new Map<string, { r: number; g: number; b: number; count: number }>();

        for (let i = 0; i < data.length; i += 4) {
          const a = data[i + 3];
          if (a < 64) continue; // Skip mostly transparent pixels

          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];

          // Quantize down to step of 16 for robust clustering
          const qr = Math.floor(r / 16) * 16;
          const qg = Math.floor(g / 16) * 16;
          const qb = Math.floor(b / 16) * 16;
          const key = `${qr},${qg},${qb}`;

          const existing = colorBuckets.get(key);
          if (existing) {
            existing.r += r;
            existing.g += g;
            existing.b += b;
            existing.count++;
          } else {
            colorBuckets.set(key, { r, g, b, count: 1 });
          }
        }

        // Convert buckets to list and sort by pixel count
        const sorted = Array.from(colorBuckets.values())
          .map((bucket) => {
            const avgR = Math.round(bucket.r / bucket.count);
            const avgG = Math.round(bucket.g / bucket.count);
            const avgB = Math.round(bucket.b / bucket.count);
            const hex = rgbToHexStr(avgR, avgG, avgB);
            const hsl = rgbToHsl(avgR, avgG, avgB);
            const pct = Math.round((bucket.count / totalPixels) * 100);
            return {
              hex,
              rgb: [avgR, avgG, avgB] as [number, number, number],
              hsl,
              percentage: pct,
              count: bucket.count
            };
          })
          .sort((a, b) => b.count - a.count);

        // Filter out colors that are too close in Euclidean color space
        const uniqueColors: ExtractedPaletteColor[] = [];
        for (const item of sorted) {
          const isTooClose = uniqueColors.some((existing) => {
            const dr = item.rgb[0] - existing.rgb[0];
            const dg = item.rgb[1] - existing.rgb[1];
            const db = item.rgb[2] - existing.rgb[2];
            const dist = Math.sqrt(dr * dr + dg * dg + db * db);
            return dist < 32; // Distance threshold
          });

          if (!isTooClose) {
            const isLight = item.hsl[2] > 60;
            let labelFa = 'اصلی';
            let labelEn = 'Primary';

            if (item.hsl[1] > 70 && item.hsl[2] > 35 && item.hsl[2] < 75) {
              labelFa = 'درخشان / زنده';
              labelEn = 'Vibrant';
            } else if (item.hsl[2] > 78) {
              labelFa = 'روشن / هایلایت';
              labelEn = 'Highlight';
            } else if (item.hsl[2] < 22) {
              labelFa = 'تیره / سایه';
              labelEn = 'Deep Shadow';
            } else if (item.hsl[1] < 15) {
              labelFa = 'خنثی';
              labelEn = 'Muted';
            }

            uniqueColors.push({
              hex: item.hex,
              rgb: item.rgb,
              hsl: item.hsl,
              percentage: item.percentage,
              labelFa,
              labelEn,
              isLight
            });

            if (uniqueColors.length >= maxColors) break;
          }
        }

        resolve(uniqueColors);
      } catch (err) {
        reject(err);
      }
    };

    if (typeof imageSource === 'string') {
      img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => processImage(img);
      img.onerror = () => reject(new Error('بارگذاری تصویر با خطا مواجه شد'));
      img.src = imageSource;
    } else if (imageSource instanceof HTMLImageElement) {
      if (imageSource.complete && imageSource.naturalWidth > 0) {
        processImage(imageSource);
      } else {
        imageSource.onload = () => processImage(imageSource);
      }
    }
  });
}
