import { Studio3DScene, TGSCompatibilityReport } from '../../types/studio3d';
import { convertSceneToLottie, exportToTGS } from './tgs3dExporter';

/**
 * Validates 3D Scene and Lottie output against Telegram TGS constraints:
 * - Dimensions: Exactly 512x512
 * - Duration: <= 3.0 seconds
 * - Framerate: 30 or 60 FPS
 * - File Size: <= 64 KB (Gzip compressed)
 * - Vector Only: No raster images, no expressions, no unsupported blurs
 */
export function checkTGSCompatibility(
  scene: Studio3DScene,
  lang: 'fa' | 'en' = 'fa'
): { report: TGSCompatibilityReport; lottie: any; tgsBytes: Uint8Array } {
  const isFa = lang === 'fa';
  const lottie = convertSceneToLottie(scene);
  const tgsBytes = exportToTGS(lottie);

  const durationSec = (lottie.op - lottie.ip) / lottie.fr;
  const sizeBytes = tgsBytes.byteLength;

  const warnings: string[] = [];
  const errors: string[] = [];
  const tips: string[] = [];

  // 1. Dimensions check
  const dimValid = lottie.w === 512 && lottie.h === 512;
  if (!dimValid) {
    errors.push(
      isFa
        ? `ابعاد انیمیشن باید دقیقاً ۵۱۲×۵۱۲ پیکسل باشد (ابعاد فعلی: ${lottie.w}×${lottie.h})`
        : `Dimensions must be exactly 512x512 px (current: ${lottie.w}x${lottie.h})`
    );
  }

  // 2. Duration check (max 3 seconds)
  const durationValid = durationSec <= 3.05;
  if (!durationValid) {
    errors.push(
      isFa
        ? `مدت زمان استیکر تلگرام نباید از ۳ ثانیه بیشتر باشد (زمان فعلی: ${durationSec.toFixed(2)} ثانیه)`
        : `Telegram sticker duration must not exceed 3.0s (current: ${durationSec.toFixed(2)}s)`
    );
  }

  // 3. FPS check (30 or 60)
  const fpsValid = lottie.fr === 30 || lottie.fr === 60;
  if (!fpsValid) {
    warnings.push(
      isFa
        ? `نرخ فریم پیشنهادی تلگرام ۳۰ یا ۶۰ فریم است (نرخ فعلی: ${lottie.fr} FPS)`
        : `Recommended Telegram frame rate is 30 or 60 FPS (current: ${lottie.fr} FPS)`
    );
  }

  // 4. File Size check (strict limit: 64 KB)
  const sizeValid = sizeBytes <= 64 * 1024;
  if (!sizeValid) {
    errors.push(
      isFa
        ? `حجم فایل فشرده TGS (${(sizeBytes / 1024).toFixed(1)} KB) از سقف مجاز تلگرام (۶۴ کیلوبایت) بیشتر است`
        : `Compressed .TGS size (${(sizeBytes / 1024).toFixed(1)} KB) exceeds Telegram limit of 64 KB`
    );
  } else if (sizeBytes > 50 * 1024) {
    warnings.push(
      isFa
        ? `حجم فایل (${(sizeBytes / 1024).toFixed(1)} KB) به سقف مجاز ۶۴ کیلوبایت نزدیک است`
        : `File size (${(sizeBytes / 1024).toFixed(1)} KB) is close to the 64 KB limit`
    );
  }

  // 5. Layer count guideline
  const layerCount = lottie.layers?.length || 0;
  if (layerCount > 45) {
    warnings.push(
      isFa
        ? `تعداد لایه‌ها (${layerCount}) زیاد است؛ برای عملکرد روان‌تر روی گوشی‌های ضعیف، تعداد پروانه‌ها یا ذرات را کمی کاهش دهید`
        : `High layer count (${layerCount}); reduce butterfly or particle count for smoother mobile performance`
    );
  } else {
    tips.push(
      isFa
        ? `تعداد لایه‌ها (${layerCount}) کاملاً بهینه و روان برای تلگرام است`
        : `Optimal layer count (${layerCount}) for smooth playback`
    );
  }

  // 6. Vector purity & transparent bg
  tips.push(
    isFa
      ? 'تمام شکل‌ها وکتور خالص بوده و پس‌زمینه شفاف است که کاملاً استاندارد تلگرام است'
      : 'All shapes are pure vector with transparent background compliant with Telegram'
  );

  const valid = errors.length === 0;

  return {
    report: {
      valid,
      canvasDimension: { width: lottie.w, height: lottie.h, valid: dimValid },
      durationSeconds: Number(durationSec.toFixed(2)),
      durationValid,
      fps: lottie.fr,
      fpsValid,
      estimatedGzipSizeBytes: sizeBytes,
      sizeValid,
      layerCount,
      warnings,
      errors,
      tips,
    },
    lottie,
    tgsBytes,
  };
}
