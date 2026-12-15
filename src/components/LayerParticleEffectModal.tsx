import React, { useState, useEffect, useRef } from 'react';
import { 
  X, 
  Sparkles, 
  Play, 
  Pause, 
  RotateCcw, 
  Sliders, 
  Layers, 
  Maximize2, 
  Palette as PaletteIcon,
  Zap,
  Check
} from 'lucide-react';
import { 
  LottieAnimation, 
  LottieLayer, 
  LayerParticleEffectOptions, 
  LayerParticleEffectType 
} from '../types/tgs';
import { 
  getLayerVisualBounds, 
  DEFAULT_PARTICLE_PALETTES, 
  LayerBoundingBox 
} from '../utils/layerParticleEffects';

interface LayerParticleEffectModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: 'fa' | 'en';
  lottieData: LottieAnimation;
  selectedLayerIndex: number | null;
  onApplyEffect: (layerInd: number, options: LayerParticleEffectOptions) => void;
}

interface EffectCardInfo {
  id: LayerParticleEffectType;
  icon: string;
  titleFa: string;
  titleEn: string;
  descFa: string;
  descEn: string;
  badgeFa?: string;
  badgeEn?: string;
  badgeColor?: string;
}

const EFFECT_PRESETS: EffectCardInfo[] = [
  {
    id: 'autumn-leaves',
    icon: '🍂',
    titleFa: 'ریختن برگ‌های خزانی / پاییزی',
    titleEn: 'Falling Autumn Leaves',
    descFa: 'ریختن ارگانیک برگ‌های پاییزی با تاب خوردن افقی، چرخش و ملق ۳بعدی',
    descEn: 'Organic fluttering autumn leaves drifting down with 3D tumble & sway',
    badgeFa: 'درخواستی 🍁',
    badgeEn: 'Popular 🍁',
    badgeColor: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  },
  {
    id: 'lightning-sparks',
    icon: '⚡',
    titleFa: 'جرقه‌های صاعقه و تخلیه ولتاژ',
    titleEn: 'Lightning Sparks & Bolts',
    descFa: 'خطوط پرانرژی صاعقه، جرقه‌های ناگهانی پلاسما و فلش‌های نئونی سریع',
    descEn: 'High-voltage electric arcs, crackling plasma discharge and neon flashes',
    badgeFa: 'پرانرژی ⚡',
    badgeEn: 'Electric ⚡',
    badgeColor: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40',
  },
  {
    id: 'glowing-particles',
    icon: '✨',
    titleFa: 'ذرات نورانی و هاله شب‌تاب',
    titleEn: 'Glowing Orbs & Fireflies',
    descFa: 'گوی‌های درخشان نئونی با پالس تنفس آرام و حرکت ملایم شناور',
    descEn: 'Luminous breathing orbs and floating fireflies with soft radial auras',
    badgeFa: 'جادویی 🌟',
    badgeEn: 'Magic 🌟',
    badgeColor: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/40',
  },
  {
    id: 'magic-stars',
    icon: '⭐',
    titleFa: 'ستاره‌ها و جرقه‌های درخشان',
    titleEn: 'Magic Stars & Sparkles',
    descFa: 'ستاره‌های الماس ۴ پر با چرخش، درخشش و چشمک‌زدن متناوب',
    descEn: 'Twinkling 4-point diamond sparkle stars with spinning bursts',
    badgeFa: 'درخشش ⭐',
    badgeEn: 'Twinkle ⭐',
    badgeColor: 'bg-purple-500/20 text-purple-300 border-purple-500/40',
  },
  {
    id: 'floating-hearts',
    icon: '💖',
    titleFa: 'قلب‌های شناور عاشقانه',
    titleEn: 'Floating Love Hearts',
    descFa: 'قلب‌های رنگارنگ که با تپش و تاب ملایم به سمت بالا شناور می‌شوند',
    descEn: 'Pulsing hearts floating gracefully upwards with romantic drift',
    badgeFa: 'استیکری 💕',
    badgeEn: 'Cute 💕',
    badgeColor: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
  },
  {
    id: 'rain-drops',
    icon: '🌧️',
    titleFa: 'باران و قطرات شبنم',
    titleEn: 'Raindrops & Atmosphere',
    descFa: 'خطوط سریع باران با زاویه مورب و ناپدید شدن در لبه کادر',
    descEn: 'Angled swift rain streaks and water droplets across layer boundary',
  },
  {
    id: 'winter-snow',
    icon: '❄️',
    titleFa: 'دانه‌های برف زمستانی',
    titleEn: 'Winter Falling Snowflakes',
    descFa: 'دانه‌های برف سپید و نرم که با آرامش در کادر لایه می‌بارند',
    descEn: 'Soft crystalline winter snow drifting gently inside the frame',
  },
];

export const LayerParticleEffectModal: React.FC<LayerParticleEffectModalProps> = ({
  isOpen,
  onClose,
  lang,
  lottieData,
  selectedLayerIndex,
  onApplyEffect,
}) => {
  const isFa = lang === 'fa';
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animFrameId = useRef<number | null>(null);

  // Selected layer & bounds
  const selectedLayer = selectedLayerIndex != null
    ? lottieData.layers.find((l) => l.ind === selectedLayerIndex) || null
    : null;

  const [bounds, setBounds] = useState<LayerBoundingBox>({
    minX: 150,
    minY: 150,
    maxX: 362,
    maxY: 362,
    width: 212,
    height: 212,
    centerX: 256,
    centerY: 256,
  });

  // Effect State
  const [effectType, setEffectType] = useState<LayerParticleEffectType>('autumn-leaves');
  const [density, setDensity] = useState<number>(14);
  const [particleSize, setParticleSize] = useState<number>(14);
  const [speed, setSpeed] = useState<number>(1.0);
  const [boxPadding, setBoxPadding] = useState<number>(0);
  const [palette, setPalette] = useState<string[]>(DEFAULT_PARTICLE_PALETTES['autumn-leaves']);
  const [clipToBounds, setClipToBounds] = useState<boolean>(true);
  const [insertionMode, setInsertionMode] = useState<'companion-layer' | 'embed-in-shapes'>('companion-layer');
  const [isPlaying, setIsPlaying] = useState<boolean>(true);

  // Initialize bounds when layer changes
  useEffect(() => {
    if (selectedLayer && isOpen) {
      const b = getLayerVisualBounds(selectedLayer, lottieData);
      setBounds(b);
    }
  }, [selectedLayer, lottieData, isOpen]);

  // Update palette when effect type changes
  useEffect(() => {
    setPalette(DEFAULT_PARTICLE_PALETTES[effectType] || []);
    if (effectType === 'autumn-leaves') {
      setDensity(14);
      setParticleSize(16);
    } else if (effectType === 'lightning-sparks') {
      setDensity(10);
      setParticleSize(20);
    } else if (effectType === 'glowing-particles') {
      setDensity(16);
      setParticleSize(12);
    } else if (effectType === 'magic-stars') {
      setDensity(14);
      setParticleSize(14);
    } else if (effectType === 'floating-hearts') {
      setDensity(12);
      setParticleSize(15);
    } else if (effectType === 'rain-drops') {
      setDensity(22);
      setParticleSize(14);
    } else if (effectType === 'winter-snow') {
      setDensity(20);
      setParticleSize(8);
    }
  }, [effectType]);

  // Interactive HTML5 Canvas Simulation for real-time live preview!
  useEffect(() => {
    if (!isOpen) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let time = 0;
    const width = 512;
    const height = 512;

    // Generate local simulation particles
    const simParticles: Array<{
      x: number;
      y: number;
      size: number;
      color: string;
      phase: number;
      speed: number;
      sway: number;
      rot: number;
      subType: number;
    }> = [];

    const effectiveMinX = bounds.minX - boxPadding;
    const effectiveMaxX = bounds.maxX + boxPadding;
    const effectiveMinY = bounds.minY - boxPadding;
    const effectiveMaxY = bounds.maxY + boxPadding;
    const boxW = Math.max(20, effectiveMaxX - effectiveMinX);
    const boxH = Math.max(20, effectiveMaxY - effectiveMinY);

    for (let i = 0; i < density; i++) {
      const s = particleSize * (0.75 + Math.random() * 0.5);
      const safeMinX = effectiveMinX + s + 4;
      const safeMaxX = effectiveMaxX - s - 4;
      const safeMinY = effectiveMinY + s + 4;
      const safeMaxY = effectiveMaxY - s - 4;
      const sx = safeMinX < safeMaxX ? safeMinX + Math.random() * (safeMaxX - safeMinX) : (effectiveMinX + effectiveMaxX) / 2;
      const sy = safeMinY < safeMaxY ? safeMinY + Math.random() * (safeMaxY - safeMinY) : (effectiveMinY + effectiveMaxY) / 2;

      simParticles.push({
        x: sx,
        y: sy,
        size: s,
        color: palette[i % palette.length] || '#F59E0B',
        phase: Math.random() * Math.PI * 2,
        speed: (0.7 + Math.random() * 0.6) * speed,
        sway: Math.min(16, Math.max(3, boxW * 0.1)),
        rot: Math.random() * Math.PI * 2,
        subType: Math.floor(Math.random() * 3),
      });
    }

    const render = () => {
      ctx.clearRect(0, 0, width, height);

      // 1. Draw Canvas background grid
      ctx.fillStyle = '#0B1120';
      ctx.fillRect(0, 0, width, height);

      // Subtle grid dots
      ctx.fillStyle = 'rgba(148, 163, 184, 0.12)';
      for (let gx = 16; gx < width; gx += 32) {
        for (let gy = 16; gy < height; gy += 32) {
          ctx.beginPath();
          ctx.arc(gx, gy, 1, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 2. Draw Layer Visual Bounding Box (کادر لایه)
      ctx.save();
      if (clipToBounds) {
        ctx.beginPath();
        ctx.rect(effectiveMinX, effectiveMinY, boxW, boxH);
        ctx.clip();
      }

      // Layer box fill
      ctx.fillStyle = 'rgba(30, 41, 59, 0.45)';
      ctx.fillRect(effectiveMinX, effectiveMinY, boxW, boxH);

      // Central placeholder or layer icon
      ctx.fillStyle = 'rgba(148, 163, 184, 0.2)';
      ctx.beginPath();
      ctx.arc(bounds.centerX, bounds.centerY, Math.min(boxW, boxH) * 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(241, 245, 249, 0.65)';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(selectedLayer?.nm || (isFa ? 'کادر لایه انتخاب شده' : 'Target Layer Frame'), bounds.centerX, bounds.centerY);

      // 3. Render Simulated Animated Particles strictly inside the frame
      simParticles.forEach((p) => {
        let px = p.x;
        let py = p.y;
        const s = p.size;

        if (effectType === 'autumn-leaves') {
          // Downward motion strictly within box bounds with horizontal sway & 3D roll
          const prog = (time * 0.8 * p.speed + p.phase) % 1;
          const travelH = Math.max(10, boxH - s * 2);
          py = effectiveMinY + s + prog * travelH;
          const maxSway = Math.min(p.sway, boxW * 0.12);
          px = Math.max(effectiveMinX + s, Math.min(effectiveMaxX - s, p.x + Math.sin(time * 2.5 * p.speed + p.phase) * maxSway));
          const flip = Math.cos(time * 3 * p.speed + p.phase);

          // Fade in at top and fade out before bottom
          let op = 1;
          if (prog < 0.15) op = prog / 0.15;
          else if (prog > 0.85) op = (1 - prog) / 0.15;

          ctx.save();
          ctx.globalAlpha = Math.max(0, Math.min(1, op));
          ctx.translate(px, py);
          ctx.rotate(p.rot + Math.sin(time * 1.5 + p.phase) * 0.6);
          ctx.scale(flip, 1);

          // Leaf shape
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.moveTo(0, -s);
          ctx.bezierCurveTo(s * 0.8, -s * 0.4, s * 0.8, s * 0.6, 0, s);
          ctx.bezierCurveTo(-s * 0.8, s * 0.6, -s * 0.8, -s * 0.4, 0, -s);
          ctx.fill();

          // Vein
          ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(0, -s * 0.8);
          ctx.lineTo(0, s * 0.8);
          ctx.stroke();

          ctx.restore();
        } else if (effectType === 'lightning-sparks') {
          // Electric bolts with high speed crackle & sudden flash bursts
          const flash = Math.sin(time * 18 * p.speed + p.phase * 5) > 0.45;
          if (flash) {
            const clampedX = Math.max(effectiveMinX + s, Math.min(effectiveMaxX - s, px));
            const clampedY = Math.max(effectiveMinY + s, Math.min(effectiveMaxY - s, py));
            ctx.save();
            ctx.translate(clampedX, clampedY);

            // Zigzag bolt
            ctx.strokeStyle = p.color;
            ctx.lineWidth = 3.5;
            ctx.shadowColor = p.color;
            ctx.shadowBlur = 10;
            ctx.beginPath();
            ctx.moveTo(0, -s * 0.8);
            ctx.lineTo((Math.random() - 0.5) * s * 0.6, -s * 0.2);
            ctx.lineTo((Math.random() - 0.5) * s * 0.6, s * 0.2);
            ctx.lineTo((Math.random() - 0.5) * s * 0.5, s * 0.8);
            ctx.stroke();

            // Core white bolt
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = 1.4;
            ctx.stroke();

            ctx.restore();
          }
        } else if (effectType === 'glowing-particles') {
          // Floating Lissajous orbital motion strictly contained inside bounds
          const maxDrift = Math.min(12, Math.min(boxW, boxH) * 0.1);
          px = Math.max(effectiveMinX + s * 1.5, Math.min(effectiveMaxX - s * 1.5, p.x + Math.sin(time * 1.8 * p.speed + p.phase) * maxDrift));
          py = Math.max(effectiveMinY + s * 1.5, Math.min(effectiveMaxY - s * 1.5, p.y + Math.cos(time * 1.5 * p.speed + p.phase) * maxDrift));
          const pulse = 1 + 0.3 * Math.sin(time * 3 + p.phase);

          ctx.save();
          ctx.translate(px, py);

          // Outer aura glow
          const grad = ctx.createRadialGradient(0, 0, 1, 0, 0, s * 1.8 * pulse);
          grad.addColorStop(0, p.color);
          grad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(0, 0, s * 1.8 * pulse, 0, Math.PI * 2);
          ctx.fill();

          // Core bright orb
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(0, 0, s * 0.45 * pulse, 0, Math.PI * 2);
          ctx.fill();

          ctx.restore();
        } else if (effectType === 'magic-stars') {
          // 4-point sparkle star twinkle
          const clampedX = Math.max(effectiveMinX + s, Math.min(effectiveMaxX - s, px));
          const clampedY = Math.max(effectiveMinY + s, Math.min(effectiveMaxY - s, py));
          const twinkle = Math.max(0, Math.sin(time * 3 * p.speed + p.phase));
          if (twinkle > 0.05) {
            ctx.save();
            ctx.translate(clampedX, clampedY);
            ctx.rotate(time * 2 + p.phase);
            ctx.scale(twinkle, twinkle);

            ctx.fillStyle = p.color;
            ctx.shadowColor = p.color;
            ctx.shadowBlur = 8;
            ctx.beginPath();
            ctx.moveTo(0, -s);
            ctx.lineTo(s * 0.25, -s * 0.25);
            ctx.lineTo(s, 0);
            ctx.lineTo(s * 0.25, s * 0.25);
            ctx.lineTo(0, s);
            ctx.lineTo(-s * 0.25, s * 0.25);
            ctx.lineTo(-s, 0);
            ctx.lineTo(-s * 0.25, -s * 0.25);
            ctx.closePath();
            ctx.fill();

            ctx.restore();
          }
        } else if (effectType === 'floating-hearts') {
          // Upward rising floating hearts strictly bounded
          const prog = (time * 0.7 * p.speed + p.phase) % 1;
          const travelH = Math.max(10, boxH - s * 2);
          py = effectiveMaxY - s - prog * travelH;
          const maxSway = Math.min(p.sway, boxW * 0.1);
          px = Math.max(effectiveMinX + s, Math.min(effectiveMaxX - s, p.x + Math.sin(time * 2.2 * p.speed + p.phase) * maxSway));
          const throb = 1 + 0.15 * Math.sin(time * 4 + p.phase);

          let op = 1;
          if (prog < 0.15) op = prog / 0.15;
          else if (prog > 0.85) op = (1 - prog) / 0.15;

          ctx.save();
          ctx.globalAlpha = Math.max(0, Math.min(1, op));
          ctx.translate(px, py);
          ctx.scale(throb, throb);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.moveTo(0, -s * 0.3);
          ctx.bezierCurveTo(s * 0.6, -s * 0.9, s * 0.9, 0, 0, s);
          ctx.bezierCurveTo(-s * 0.9, 0, -s * 0.6, -s * 0.9, 0, -s * 0.3);
          ctx.fill();
          ctx.restore();
        } else if (effectType === 'rain-drops') {
          // Fast rain streaks strictly bounded
          const prog = (time * 2.8 * p.speed + p.phase) % 1;
          const travelH = Math.max(10, boxH - 15);
          py = effectiveMinY + 4 + prog * travelH;
          px = Math.max(effectiveMinX + 5, Math.min(effectiveMaxX - 5, p.x - prog * 6));

          let op = 1;
          if (prog < 0.1) op = prog / 0.1;
          else if (prog > 0.9) op = (1 - prog) / 0.1;

          ctx.save();
          ctx.globalAlpha = Math.max(0, Math.min(1, op));
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px - 2, py + s * 1.2);
          ctx.stroke();
          ctx.restore();
        } else if (effectType === 'winter-snow') {
          // Snowflakes strictly bounded
          const prog = (time * 0.6 * p.speed + p.phase) % 1;
          const travelH = Math.max(10, boxH - s * 2);
          py = effectiveMinY + s + prog * travelH;
          const maxSway = Math.min(p.sway, boxW * 0.08);
          px = Math.max(effectiveMinX + s, Math.min(effectiveMaxX - s, p.x + Math.sin(time * 2 * p.speed + p.phase) * maxSway));

          let op = 1;
          if (prog < 0.15) op = prog / 0.15;
          else if (prog > 0.85) op = (1 - prog) / 0.15;

          ctx.save();
          ctx.globalAlpha = Math.max(0, Math.min(1, op));
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(px, py, s * 0.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      });

      ctx.restore();

      // 4. Draw Glowing Bounding Box Frame Overlay (خط‌چین کادر لایه)
      ctx.save();
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(effectiveMinX, effectiveMinY, boxW, boxH);

      // Corner handles
      const handleSize = 8;
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(effectiveMinX - handleSize / 2, effectiveMinY - handleSize / 2, handleSize, handleSize);
      ctx.fillRect(effectiveMaxX - handleSize / 2, effectiveMinY - handleSize / 2, handleSize, handleSize);
      ctx.fillRect(effectiveMinX - handleSize / 2, effectiveMaxY - handleSize / 2, handleSize, handleSize);
      ctx.fillRect(effectiveMaxX - handleSize / 2, effectiveMaxY - handleSize / 2, handleSize, handleSize);

      // Coordinates Tag
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      const tagText = `${Math.round(boxW)} × ${Math.round(boxH)} px`;
      ctx.font = 'bold 10px monospace';
      const textWidth = ctx.measureText(tagText).width;
      ctx.fillRect(effectiveMinX + 4, effectiveMinY + 4, textWidth + 10, 18);
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 1;
      ctx.strokeRect(effectiveMinX + 4, effectiveMinY + 4, textWidth + 10, 18);
      ctx.fillStyle = '#7DD3FC';
      ctx.fillText(tagText, effectiveMinX + 9, effectiveMinY + 16);

      ctx.restore();

      if (isPlaying) {
        time += 0.025;
      }
      animFrameId.current = requestAnimationFrame(render);
    };

    render();

    return () => {
      if (animFrameId.current) {
        cancelAnimationFrame(animFrameId.current);
      }
    };
  }, [isOpen, bounds, boxPadding, effectType, density, particleSize, speed, palette, clipToBounds, isPlaying, selectedLayer, isFa]);

  if (!isOpen) return null;

  const handleApply = () => {
    if (selectedLayerIndex == null) return;
    onApplyEffect(selectedLayerIndex, {
      effectType,
      density,
      particleSize,
      speed,
      palette,
      boxPadding,
      clipToBounds,
      insertionMode,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
      <div 
        className="relative w-full max-w-4xl bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
        dir={isFa ? 'rtl' : 'ltr'}
      >
        {/* MODAL HEADER */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 bg-gradient-to-r from-amber-950/40 via-slate-900 to-indigo-950/40">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500 to-rose-600 flex items-center justify-center text-white shadow-lg shadow-amber-500/25 text-xl">
              🍂
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-100 flex items-center gap-2">
                <span>{isFa ? 'افکت‌های ذرات و اتمسفر داخل کادر لایه' : 'In-Frame Particles & Atmosphere'}</span>
                <span className="text-[10px] bg-amber-500/20 text-amber-300 border border-amber-500/40 px-2 py-0.5 rounded-full font-mono">
                  {isFa ? 'برگ پاییزی، صاعقه، ذرات نورانی' : 'Autumn, Lightning, Orbs'}
                </span>
              </h2>
              <p className="text-xs text-slate-400">
                {isFa 
                  ? `محدوده کادر لایه: «${selectedLayer?.nm || 'لایه انتخاب شده'}» (${bounds.width}×${bounds.height}px)` 
                  : `Target Layer Frame: "${selectedLayer?.nm || 'Selected Layer'}" (${bounds.width}×${bounds.height}px)`}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* MODAL BODY */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
          
          {/* LEFT: INTERACTIVE LIVE CANVAS PREVIEW (lg:col-span-5) */}
          <div className="lg:col-span-5 flex flex-col gap-3">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-300">
              <span className="flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                <span>{isFa ? 'پیش‌نمایش زنده در کادر لایه' : 'Live In-Frame Preview'}</span>
              </span>
              <button
                type="button"
                onClick={() => setIsPlaying(!isPlaying)}
                className="flex items-center gap-1 px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-[11px] transition cursor-pointer"
              >
                {isPlaying ? <Pause className="w-3 h-3 text-amber-400" /> : <Play className="w-3 h-3 text-emerald-400" />}
                <span>{isPlaying ? (isFa ? 'توقف' : 'Pause') : (isFa ? 'پخش' : 'Play')}</span>
              </button>
            </div>

            {/* Canvas Container */}
            <div className="relative aspect-square w-full bg-slate-950 rounded-xl border border-slate-800 overflow-hidden shadow-inner flex items-center justify-center">
              <canvas
                ref={canvasRef}
                width={512}
                height={512}
                className="w-full h-full object-contain"
              />

              {/* Quick Frame Info Overlay at bottom */}
              <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between px-2.5 py-1.5 bg-slate-900/85 backdrop-blur-sm border border-slate-800 rounded-lg text-[10px] text-slate-300">
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping" />
                  <span>{isFa ? 'محدوده کادر لایه (خط‌چین آبی)' : 'Layer Bounds (Cyan)'}</span>
                </span>
                <span className="font-mono text-cyan-300">
                  {Math.round(bounds.width + boxPadding * 2)} × {Math.round(bounds.height + boxPadding * 2)} px
                </span>
              </div>
            </div>

            {/* Insertion Mode & Clipping Selector */}
            <div className="p-3 bg-slate-800/60 rounded-xl border border-slate-800 space-y-2.5 text-xs">
              <div className="font-bold text-slate-300 flex items-center justify-between">
                <span>{isFa ? 'شیوه درج در انیمیشن:' : 'Insertion Mode:'}</span>
                <span className="text-[10px] text-emerald-400 font-normal">
                  {insertionMode === 'companion-layer' 
                    ? (isFa ? 'لایه اختصاصی (پیشنهادی)' : 'Companion Layer (Recommended)') 
                    : (isFa ? 'ادغام در شکل‌های لایه' : 'Direct Embed in Shapes')}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setInsertionMode('companion-layer')}
                  className={`p-2 rounded-lg text-start flex flex-col gap-0.5 border transition cursor-pointer ${
                    insertionMode === 'companion-layer'
                      ? 'bg-amber-950/40 border-amber-500/60 text-amber-200'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <span className="font-bold">{isFa ? 'لایه اختصاصی مستقل' : 'Companion Layer'}</span>
                  <span className="text-[10px] text-slate-400">{isFa ? 'ایمن، قابل تغییر و حذف' : 'Safe, easily toggled'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setInsertionMode('embed-in-shapes')}
                  className={`p-2 rounded-lg text-start flex flex-col gap-0.5 border transition cursor-pointer ${
                    insertionMode === 'embed-in-shapes'
                      ? 'bg-amber-950/40 border-amber-500/60 text-amber-200'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <span className="font-bold">{isFa ? 'ادغام در شکل‌های لایه' : 'Embed in Shapes'}</span>
                  <span className="text-[10px] text-slate-400">{isFa ? 'داخل گروه وکتور فعلی' : 'Direct shape injection'}</span>
                </button>
              </div>

              {/* Strict In-Frame Containment (Clip/Mask to Bounds) */}
              <div className="p-2.5 bg-gradient-to-r from-cyan-950/40 to-slate-900/60 border border-cyan-500/40 rounded-xl space-y-1.5">
                <label className="flex items-center justify-between cursor-pointer select-none text-slate-200 hover:text-white">
                  <span className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-md bg-cyan-500/20 text-cyan-300 flex items-center justify-center text-xs">
                      🔒
                    </span>
                    <span className="text-xs font-bold text-cyan-200">
                      {isFa ? 'محدودسازی ذرات فقط داخل کادر همین لایه' : 'Confine particles strictly inside layer'}
                    </span>
                  </span>
                  <input
                    type="checkbox"
                    checked={clipToBounds}
                    onChange={(e) => setClipToBounds(e.target.checked)}
                    className="rounded border-slate-700 bg-slate-900 text-cyan-500 focus:ring-cyan-500 w-4 h-4 cursor-pointer"
                  />
                </label>
                <p className="text-[10px] text-slate-400 leading-relaxed ps-7">
                  {isFa
                    ? 'ذرات کاملاً درون کادر همین لایه حبس شده و با ماسک برداری اختصاصی هرگز از لایه بیرون نمی‌زنند.'
                    : 'Particles are locked inside layer bounds with vector masking; no particles leak outside.'}
                </p>
              </div>
            </div>
          </div>

          {/* RIGHT: EFFECT SELECTION & ADVANCED CONTROLS (lg:col-span-7) */}
          <div className="lg:col-span-7 flex flex-col gap-4">
            
            {/* EFFECT TYPE CARDS */}
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-2">
                {isFa ? 'انتخاب نوع افکت ذرات / اتمسفر:' : 'Select Particle / Atmospheric Effect:'}
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {EFFECT_PRESETS.map((eff) => {
                  const isSelected = effectType === eff.id;
                  return (
                    <button
                      key={eff.id}
                      type="button"
                      onClick={() => setEffectType(eff.id)}
                      className={`p-3 rounded-xl border text-start transition flex items-start gap-3 cursor-pointer ${
                        isSelected
                          ? 'bg-gradient-to-br from-amber-950/40 to-slate-900 border-amber-500/80 shadow-md shadow-amber-950/30 ring-1 ring-amber-500/50'
                          : 'bg-slate-950 hover:bg-slate-850 border-slate-800 hover:border-slate-700 text-slate-300'
                      }`}
                    >
                      <span className="text-2xl shrink-0 p-1 bg-slate-900/80 rounded-lg border border-slate-800">
                        {eff.icon}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1 mb-0.5">
                          <span className={`text-xs font-bold truncate ${isSelected ? 'text-amber-200' : 'text-slate-200'}`}>
                            {isFa ? eff.titleFa : eff.titleEn}
                          </span>
                          {eff.badgeFa && (
                            <span className={`text-[9px] px-1.5 py-0.2 rounded-full border shrink-0 font-bold ${eff.badgeColor}`}>
                              {isFa ? eff.badgeFa : eff.badgeEn}
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] text-slate-400 line-clamp-2 leading-relaxed">
                          {isFa ? eff.descFa : eff.descEn}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* CUSTOMIZATION SLIDERS */}
            <div className="p-3.5 bg-slate-950 rounded-xl border border-slate-800 space-y-3.5">
              <div className="flex items-center justify-between text-xs font-bold text-slate-300 border-b border-slate-850 pb-2">
                <span className="flex items-center gap-1.5">
                  <Sliders className="w-3.5 h-3.5 text-amber-400" />
                  <span>{isFa ? 'تنظیمات فیزیک، اندازه و کادر ذرات' : 'Physics, Size & Frame Controls'}</span>
                </span>
                <span className="text-[11px] text-slate-400">
                  {isFa ? 'اعمال بلادرنگ در پیش‌نمایش' : 'Real-time update'}
                </span>
              </div>

              {/* Slider: Density / Count */}
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-300">{isFa ? 'تعداد و تراکم ذرات' : 'Particle Density & Count'}</span>
                  <span className="font-mono text-amber-300 font-bold">{density} {isFa ? 'ذره' : 'particles'}</span>
                </div>
                <input
                  type="range"
                  min={4}
                  max={36}
                  step={1}
                  value={density}
                  onChange={(e) => setDensity(Number(e.target.value))}
                  className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-amber-500"
                />
              </div>

              {/* Slider: Particle Size */}
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-300">{isFa ? 'مقیاس اندازه ذرات' : 'Particle Size Scale'}</span>
                  <span className="font-mono text-amber-300 font-bold">{particleSize} px</span>
                </div>
                <input
                  type="range"
                  min={6}
                  max={32}
                  step={1}
                  value={particleSize}
                  onChange={(e) => setParticleSize(Number(e.target.value))}
                  className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-amber-500"
                />
              </div>

              {/* Slider: Speed */}
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-300">{isFa ? 'سرعت حرکت و چرخش' : 'Animation Speed & Rate'}</span>
                  <span className="font-mono text-amber-300 font-bold">{speed.toFixed(1)}x</span>
                </div>
                <input
                  type="range"
                  min={0.4}
                  max={2.5}
                  step={0.1}
                  value={speed}
                  onChange={(e) => setSpeed(Number(e.target.value))}
                  className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-amber-500"
                />
              </div>

              {/* Slider: Box Boundary Padding */}
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-300">{isFa ? 'حاشیه و انبساط کادر لایه (Padding)' : 'Frame Boundary Padding'}</span>
                  <span className="font-mono text-cyan-300 font-bold">{boxPadding > 0 ? `+${boxPadding}` : boxPadding} px</span>
                </div>
                <input
                  type="range"
                  min={-20}
                  max={60}
                  step={2}
                  value={boxPadding}
                  onChange={(e) => setBoxPadding(Number(e.target.value))}
                  className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-500"
                />
                <div className="flex justify-between text-[10px] text-slate-500 mt-0.5">
                  <span>{isFa ? 'منقبض (کاملاً درون لایه)' : 'Tighter inside'}</span>
                  <span>{isFa ? 'پیش‌فرض' : 'Default (0)'}</span>
                  <span>{isFa ? 'پخش تا لبه‌ها' : 'Expanded outward'}</span>
                </div>
              </div>

              {/* Color Palette Row */}
              <div className="pt-1">
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="text-slate-300 flex items-center gap-1">
                    <PaletteIcon className="w-3.5 h-3.5 text-rose-400" />
                    <span>{isFa ? 'پالت رنگی ذرات' : 'Particle Color Palette'}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setPalette(DEFAULT_PARTICLE_PALETTES[effectType] || [])}
                    className="text-[10px] text-amber-400 hover:text-amber-300 underline cursor-pointer"
                  >
                    {isFa ? 'بازنشانی رنگ پیش‌فرض' : 'Reset Palette'}
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {palette.map((color, idx) => (
                    <div key={idx} className="relative group">
                      <input
                        type="color"
                        value={color}
                        onChange={(e) => {
                          const next = [...palette];
                          next[idx] = e.target.value;
                          setPalette(next);
                        }}
                        className="w-8 h-8 rounded-lg border border-slate-700 bg-transparent cursor-pointer hover:scale-110 transition shadow-xs"
                      />
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() => setPalette([...palette, '#FFFFFF'])}
                    className="h-8 px-2.5 rounded-lg border border-dashed border-slate-700 text-slate-400 hover:text-white hover:border-slate-500 text-xs flex items-center gap-1 transition cursor-pointer"
                  >
                    <span>+</span>
                    <span>{isFa ? 'افزودن رنگ' : 'Add Color'}</span>
                  </button>
                </div>
              </div>

            </div>

          </div>

        </div>

        {/* MODAL FOOTER */}
        <div className="flex items-center justify-between px-5 py-3.5 border-t border-slate-800 bg-slate-950/80">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition cursor-pointer"
          >
            {isFa ? 'انصراف' : 'Cancel'}
          </button>

          <button
            type="button"
            id="btn-apply-particle-effect"
            onClick={handleApply}
            className="px-6 py-2.5 bg-gradient-to-r from-amber-500 via-rose-600 to-indigo-600 hover:from-amber-400 hover:via-rose-500 hover:to-indigo-500 text-white rounded-xl text-xs font-black shadow-lg shadow-amber-500/20 active:scale-98 transition flex items-center gap-2 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>
              {isFa ? '✨ اعمال افکت ذرات روی کادر لایه' : '✨ Apply Particle Effect to Layer'}
            </span>
          </button>
        </div>

      </div>
    </div>
  );
};
