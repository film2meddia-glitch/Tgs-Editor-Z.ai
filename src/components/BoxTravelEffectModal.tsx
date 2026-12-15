import React, { useState, useMemo, useRef, useEffect } from 'react';
import { 
  Package, 
  Sparkles, 
  MapPin, 
  Target, 
  ArrowRight, 
  RotateCw, 
  Check, 
  X, 
  Sliders, 
  Palette, 
  HelpCircle,
  Play,
  Maximize2,
  RefreshCw,
  Zap,
  Move
} from 'lucide-react';
import { LottieAnimation, BoxTravelEffectOptions } from '../types/tgs';
import { getLayerTransformValues } from '../utils/tgsConverter';

interface BoxTravelEffectModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: 'fa' | 'en';
  lottieData: LottieAnimation;
  selectedLayerIndex: number | null;
  onApplyEffect: (layerInd: number, options: BoxTravelEffectOptions) => void;
}

const PRESET_PATHS = [
  {
    id: 'bottom-to-top',
    titleFa: 'از پایین به بالا',
    titleEn: 'Bottom to Top',
    start: { x: 256, y: 400 },
    end: { x: 256, y: 140 },
    arc: 120,
  },
  {
    id: 'diag-launch',
    titleFa: 'مورب (پایین-چپ به بالا-راست)',
    titleEn: 'Diagonal Launch',
    start: { x: 130, y: 390 },
    end: { x: 382, y: 140 },
    arc: 110,
  },
  {
    id: 'center-to-top',
    titleFa: 'از مرکز به بالا',
    titleEn: 'Center to Top',
    start: { x: 256, y: 270 },
    end: { x: 256, y: 100 },
    arc: 90,
  },
  {
    id: 'left-to-right',
    titleFa: 'قوسی (چپ به راست)',
    titleEn: 'Left to Right Arc',
    start: { x: 120, y: 280 },
    end: { x: 392, y: 280 },
    arc: 140,
  },
  {
    id: 'bottom-to-center',
    titleFa: 'از جعبه پایین به مرکز بوم',
    titleEn: 'Bottom to Center',
    start: { x: 256, y: 420 },
    end: { x: 256, y: 240 },
    arc: 80,
  },
];

const BOX_PALETTES = [
  { nameFa: 'قرمز یلدایی و طلایی', nameEn: 'Festive Red & Gold', box: '#EA5455', ribbon: '#FFD700' },
  { nameFa: 'نیلی و فیروزه‌ای', nameEn: 'Indigo & Cyan', box: '#4F46E5', ribbon: '#06B6D4' },
  { nameFa: 'زمردی و لیمویی', nameEn: 'Emerald & Lemon', box: '#059669', ribbon: '#FACC15' },
  { nameFa: 'بنفش رویایی و صورتی', nameEn: 'Purple & Pink', box: '#9333EA', ribbon: '#F472B6' },
  { nameFa: 'آبی تلگرام و سفید', nameEn: 'Telegram Blue & White', box: '#0088CC', ribbon: '#FFFFFF' },
  { nameFa: 'طلایی لوکس و مشکی', nameEn: 'Luxury Gold & Dark', box: '#D97706', ribbon: '#1E293B' },
];

export const BoxTravelEffectModal: React.FC<BoxTravelEffectModalProps> = ({
  isOpen,
  onClose,
  lang,
  lottieData,
  selectedLayerIndex,
  onApplyEffect,
}) => {
  const isFa = lang === 'fa';

  const selectedLayer = useMemo(() => {
    if (selectedLayerIndex == null) return null;
    return lottieData.layers.find((l) => l.ind === selectedLayerIndex) || null;
  }, [lottieData, selectedLayerIndex]);

  // Initial Coordinates based on selected layer
  const initialLayerPos = useMemo(() => {
    if (!selectedLayer) return { x: 256, y: 256 };
    const t = getLayerTransformValues(selectedLayer);
    return { x: Math.round(t.posX), y: Math.round(t.posY) };
  }, [selectedLayer]);

  // Point 1: Origin (مکان اول / جعبه)
  const [startPos, setStartPos] = useState<{ x: number; y: number }>({ x: 256, y: 390 });
  // Point 2: Target (مکان دوم / مقصد)
  const [endPos, setEndPos] = useState<{ x: number; y: number }>({ x: 256, y: 150 });

  // Mode: currently editing start or end on click
  const [activePointSelect, setActivePointSelect] = useState<'start' | 'end'>('start');

  // Box Appearance Options
  const [boxStyle, setBoxStyle] = useState<'gift-box' | 'mystery-box' | 'portal' | 'minimal-pop'>('gift-box');
  const [includeBoxLayer, setIncludeBoxLayer] = useState<boolean>(true);
  const [boxColor, setBoxColor] = useState<string>('#EA5455');
  const [ribbonColor, setRibbonColor] = useState<string>('#FFD700');
  const [fadeBoxAfterPop, setFadeBoxAfterPop] = useState<boolean>(false);

  // Motion Parameters
  const [arcHeight, setArcHeight] = useState<number>(110);
  const [spinDegrees, setSpinDegrees] = useState<number>(360);
  const [flightDuration, setFlightDuration] = useState<number>(24);
  const [startFrame, setStartFrame] = useState<number>(8);
  const [reboundBounce, setReboundBounce] = useState<boolean>(true);

  // When opening modal, initialize Point 2 or Point 1 with current layer location
  useEffect(() => {
    if (isOpen && selectedLayer) {
      const t = getLayerTransformValues(selectedLayer);
      const currX = Math.round(t.posX);
      const currY = Math.round(t.posY);
      // If layer is already at some position, make that the destination, and place the box below it
      if (currY < 320) {
        setEndPos({ x: currX, y: currY });
        setStartPos({ x: currX, y: Math.min(430, currY + 220) });
      } else {
        setStartPos({ x: currX, y: currY });
        setEndPos({ x: currX, y: Math.max(80, currY - 220) });
      }
    }
  }, [isOpen, selectedLayer]);

  // Interactive Mini-Canvas Dragging & Clicking
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [isDragging, setIsDragging] = useState<'start' | 'end' | null>(null);

  const getCanvasCoords = (e: React.MouseEvent<SVGSVGElement>): { x: number; y: number } => {
    if (!svgRef.current) return { x: 256, y: 256 };
    const rect = svgRef.current.getBoundingClientRect();
    const rawX = e.clientX - rect.left;
    const rawY = e.clientY - rect.top;
    // Map 0..rect.width to 0..512
    const clampedX = Math.max(20, Math.min(492, Math.round((rawX / rect.width) * 512)));
    const clampedY = Math.max(20, Math.min(492, Math.round((rawY / rect.height) * 512)));
    return { x: clampedX, y: clampedY };
  };

  const handleCanvasMouseDown = (e: React.MouseEvent<SVGSVGElement>) => {
    const coords = getCanvasCoords(e);
    // Check if clicked near start or end handle
    const distToStart = Math.hypot(coords.x - startPos.x, coords.y - startPos.y);
    const distToEnd = Math.hypot(coords.x - endPos.x, coords.y - endPos.y);

    if (distToStart < 35) {
      setIsDragging('start');
      setActivePointSelect('start');
    } else if (distToEnd < 35) {
      setIsDragging('end');
      setActivePointSelect('end');
    } else {
      // Clicked somewhere else: update the active selected point
      if (activePointSelect === 'start') {
        setStartPos(coords);
      } else {
        setEndPos(coords);
      }
    }
  };

  const handleCanvasMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!isDragging) return;
    const coords = getCanvasCoords(e);
    if (isDragging === 'start') {
      setStartPos(coords);
    } else if (isDragging === 'end') {
      setEndPos(coords);
    }
  };

  const handleCanvasMouseUp = () => {
    setIsDragging(null);
  };

  // Trajectory Bezier Arc calculation for preview
  const midX = (startPos.x + endPos.x) / 2;
  const apexY = Math.min(startPos.y, endPos.y) - arcHeight;
  // Control point for Quadratic curve Q cx cy endX endY
  // For quadratic curve, peak = (start + 2*control + end)/4 => control = 2*peak - (start+end)/2
  const ctrlX = midX;
  const ctrlY = 2 * apexY - (startPos.y + endPos.y) / 2;
  const pathD = `M ${startPos.x} ${startPos.y} Q ${ctrlX} ${ctrlY} ${endPos.x} ${endPos.y}`;

  const handleApply = () => {
    if (!selectedLayer) return;
    onApplyEffect(selectedLayer.ind, {
      startPos,
      endPos,
      boxStyle,
      includeBoxLayer,
      boxColor,
      ribbonColor,
      arcHeight,
      flightDuration,
      startFrame,
      spinDegrees,
      reboundBounce,
      fadeBoxAfterPop,
    });
    onClose();
  };

  if (!isOpen || !selectedLayer) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
      <div 
        className="bg-slate-900 border border-indigo-500/40 rounded-2xl max-w-2xl w-full max-h-[92vh] flex flex-col shadow-2xl shadow-indigo-950/60 overflow-hidden"
        dir={isFa ? 'rtl' : 'ltr'}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between bg-gradient-to-r from-slate-900 via-indigo-950/40 to-slate-900">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500 to-rose-600 flex items-center justify-center shadow-lg shadow-rose-500/20 text-white">
              <Package className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-black text-slate-100 flex items-center gap-2">
                <span>{isFa ? 'افکت خروج از جعبه و پرواز به مقصد' : 'Box Pop-Out & Travel Path Effect'}</span>
                <span className="text-[10px] bg-indigo-500/20 text-indigo-300 border border-indigo-500/40 px-2 py-0.5 rounded-full font-mono">
                  NEW ✨
                </span>
              </h2>
              <p className="text-xs text-slate-400">
                {isFa 
                  ? `اعمال روی لایه: «${selectedLayer.nm || selectedLayer.ind}»` 
                  : `Target Layer: "${selectedLayer.nm || selectedLayer.ind}"`}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-100 hover:bg-slate-800 rounded-lg transition"
            title={isFa ? 'بستن' : 'Close'}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 overflow-y-auto space-y-5 custom-scrollbar text-slate-200">

          {/* Section 1: Interactive 2D Visual Coordinate Canvas */}
          <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-indigo-400" />
                <span className="text-xs font-bold text-slate-200">
                  {isFa ? 'انتخاب بصری مکان اول (مبدأ) و مکان دوم (مقصد):' : 'Interactive Origin & Destination Picker:'}
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-xs">
                <button
                  type="button"
                  onClick={() => setActivePointSelect('start')}
                  className={`px-2.5 py-1 rounded-lg font-bold border transition flex items-center gap-1.5 ${
                    activePointSelect === 'start'
                      ? 'bg-amber-500/20 text-amber-300 border-amber-500/50 shadow-sm'
                      : 'bg-slate-900 text-slate-400 border-slate-700 hover:text-slate-200'
                  }`}
                >
                  <span>🎁</span>
                  <span>{isFa ? `مکان اول: (${startPos.x}, ${startPos.y})` : `Start: (${startPos.x}, ${startPos.y})`}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActivePointSelect('end')}
                  className={`px-2.5 py-1 rounded-lg font-bold border transition flex items-center gap-1.5 ${
                    activePointSelect === 'end'
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50 shadow-sm'
                      : 'bg-slate-900 text-slate-400 border-slate-700 hover:text-slate-200'
                  }`}
                >
                  <span>🎯</span>
                  <span>{isFa ? `مکان دوم: (${endPos.x}, ${endPos.y})` : `End: (${endPos.x}, ${endPos.y})`}</span>
                </button>
              </div>
            </div>

            <p className="text-[11px] text-slate-400">
              {isFa 
                ? 'روی صفحه زیر کلیک یا نشانگرها را بکشید تا مکان اول (جعبه بازشونده) و مکان دوم (فرود لایه) مشخص شود:' 
                : 'Click or drag the handles below to set origin (box opening) and destination (landing point):'}
            </p>

            {/* Visual SVG Stage (512x512 normalized) */}
            <div className="flex flex-col sm:flex-row items-center gap-4">
              <div className="relative w-[280px] h-[280px] bg-slate-900/90 rounded-xl border border-slate-700 overflow-hidden shadow-inner flex-shrink-0 select-none">
                {/* 512 Grid lines */}
                <div className="absolute inset-0 bg-[linear-gradient(to_right,#33415518_1px,transparent_1px),linear-gradient(to_bottom,#33415518_1px,transparent_1px)] bg-[size:35px_35px]" />
                
                {/* Center crosshair */}
                <div className="absolute left-1/2 top-0 bottom-0 w-px bg-slate-700/30" />
                <div className="absolute top-1/2 left-0 right-0 h-px bg-slate-700/30" />

                <svg
                  ref={svgRef}
                  viewBox="0 0 512 512"
                  className="w-full h-full cursor-crosshair relative z-10"
                  onMouseDown={handleCanvasMouseDown}
                  onMouseMove={handleCanvasMouseMove}
                  onMouseUp={handleCanvasMouseUp}
                  onMouseLeave={handleCanvasMouseUp}
                >
                  <defs>
                    <linearGradient id="pathGradient" x1="0%" y1="100%" x2="0%" y2="0%">
                      <stop offset="0%" stopColor="#F59E0B" />
                      <stop offset="50%" stopColor="#EC4899" />
                      <stop offset="100%" stopColor="#10B981" />
                    </linearGradient>
                    <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
                      <feDropShadow dx="0" dy="0" stdDeviation="6" floodColor="#EC4899" floodOpacity="0.7" />
                    </filter>
                  </defs>

                  {/* Arced Flight Path Trajectory */}
                  <path
                    d={pathD}
                    fill="none"
                    stroke="url(#pathGradient)"
                    strokeWidth="5"
                    strokeDasharray="8 6"
                    className="opacity-90"
                  />

                  {/* Dynamic Traveling Particle Dot */}
                  <circle r="7" fill="#FBBF24" filter="url(#glow)">
                    <animateMotion
                      path={pathD}
                      dur="1.8s"
                      repeatCount="indefinite"
                    />
                  </circle>

                  {/* Point 1 Handle: Start / Box (Amber) */}
                  <g transform={`translate(${startPos.x}, ${startPos.y})`} className="cursor-grab active:cursor-grabbing">
                    <circle r="22" fill="#F59E0B" fillOpacity="0.25" stroke="#F59E0B" strokeWidth="2" />
                    <rect x="-14" y="-12" width="28" height="24" rx="4" fill="#EA5455" stroke="#FFF" strokeWidth="1.5" />
                    <rect x="-4" y="-12" width="8" height="24" fill="#FFD700" />
                    <text x="0" y="32" textAnchor="middle" fill="#FBBF24" fontSize="18" fontWeight="bold">
                      {isFa ? '۱. مبدأ (جعبه)' : '1. Origin'}
                    </text>
                  </g>

                  {/* Point 2 Handle: End / Target (Emerald) */}
                  <g transform={`translate(${endPos.x}, ${endPos.y})`} className="cursor-grab active:cursor-grabbing">
                    <circle r="22" fill="#10B981" fillOpacity="0.25" stroke="#10B981" strokeWidth="2" />
                    <circle r="12" fill="#10B981" stroke="#FFF" strokeWidth="1.5" />
                    <circle r="4" fill="#FFF" />
                    <text x="0" y="32" textAnchor="middle" fill="#34D399" fontSize="18" fontWeight="bold">
                      {isFa ? '۲. مقصد' : '2. Target'}
                    </text>
                  </g>
                </svg>

                {/* Coordinate legend overlays */}
                <div className="absolute top-2 left-2 z-20 pointer-events-none text-[9px] font-mono text-slate-500 bg-slate-950/70 px-1.5 py-0.5 rounded">
                  (0, 0)
                </div>
                <div className="absolute bottom-2 right-2 z-20 pointer-events-none text-[9px] font-mono text-slate-500 bg-slate-950/70 px-1.5 py-0.5 rounded">
                  (512, 512)
                </div>
              </div>

              {/* Coordinates Inputs & Quick Placement Presets */}
              <div className="flex-1 space-y-3 w-full">
                {/* Start Coordinates */}
                <div className="bg-slate-900/80 p-2.5 rounded-lg border border-slate-800 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-amber-400 flex items-center gap-1">
                      <span>🎁</span>
                      <span>{isFa ? 'نقطه اول (مبدأ / جعبه):' : 'Point 1 (Origin / Box):'}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setStartPos(initialLayerPos)}
                      className="text-[10px] text-indigo-300 hover:text-indigo-200 underline cursor-pointer"
                    >
                      {isFa ? 'استفاده از مکان فعلی لایه' : 'Use Layer Current Pos'}
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2" dir="ltr">
                    <div className="flex items-center gap-1.5 bg-slate-950 px-2 py-1 rounded border border-slate-800">
                      <span className="text-[10px] text-slate-400 font-mono">X:</span>
                      <input
                        type="number"
                        min="0"
                        max="512"
                        value={startPos.x}
                        onChange={(e) => setStartPos({ ...startPos, x: Number(e.target.value) })}
                        className="w-full bg-transparent text-xs font-mono text-slate-200 focus:outline-none"
                      />
                    </div>
                    <div className="flex items-center gap-1.5 bg-slate-950 px-2 py-1 rounded border border-slate-800">
                      <span className="text-[10px] text-slate-400 font-mono">Y:</span>
                      <input
                        type="number"
                        min="0"
                        max="512"
                        value={startPos.y}
                        onChange={(e) => setStartPos({ ...startPos, y: Number(e.target.value) })}
                        className="w-full bg-transparent text-xs font-mono text-slate-200 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                {/* End Coordinates */}
                <div className="bg-slate-900/80 p-2.5 rounded-lg border border-slate-800 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-emerald-400 flex items-center gap-1">
                      <span>🎯</span>
                      <span>{isFa ? 'نقطه دوم (مقصد فرود):' : 'Point 2 (Destination):'}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setEndPos(initialLayerPos)}
                      className="text-[10px] text-indigo-300 hover:text-indigo-200 underline cursor-pointer"
                    >
                      {isFa ? 'استفاده از مکان فعلی لایه' : 'Use Layer Current Pos'}
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2" dir="ltr">
                    <div className="flex items-center gap-1.5 bg-slate-950 px-2 py-1 rounded border border-slate-800">
                      <span className="text-[10px] text-slate-400 font-mono">X:</span>
                      <input
                        type="number"
                        min="0"
                        max="512"
                        value={endPos.x}
                        onChange={(e) => setEndPos({ ...endPos, x: Number(e.target.value) })}
                        className="w-full bg-transparent text-xs font-mono text-slate-200 focus:outline-none"
                      />
                    </div>
                    <div className="flex items-center gap-1.5 bg-slate-950 px-2 py-1 rounded border border-slate-800">
                      <span className="text-[10px] text-slate-400 font-mono">Y:</span>
                      <input
                        type="number"
                        min="0"
                        max="512"
                        value={endPos.y}
                        onChange={(e) => setEndPos({ ...endPos, y: Number(e.target.value) })}
                        className="w-full bg-transparent text-xs font-mono text-slate-200 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                {/* Quick Presets */}
                <div className="space-y-1">
                  <span className="text-[11px] text-slate-400 font-medium block">
                    {isFa ? 'مسیرهای آماده پرتاب:' : 'Ready-made trajectories:'}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {PRESET_PATHS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setStartPos(p.start);
                          setEndPos(p.end);
                          setArcHeight(p.arc);
                        }}
                        className="text-[10px] px-2 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded border border-slate-700 transition"
                      >
                        {isFa ? p.titleFa : p.titleEn}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Section 2: Box Style & Visual Identity */}
          <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-200 flex items-center gap-2">
                <Package className="w-4 h-4 text-rose-400" />
                <span>{isFa ? 'طراحی وکتور جعبه بازشونده در مبدأ:' : 'Animated Box Vector at Origin:'}</span>
              </span>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeBoxLayer}
                  onChange={(e) => setIncludeBoxLayer(e.target.checked)}
                  className="rounded border-slate-700 text-indigo-600 focus:ring-0 w-4 h-4 cursor-pointer"
                />
                <span className="text-xs text-indigo-300 font-bold">
                  {isFa ? 'افزودن وکتور جعبه کادو' : 'Add Animated Box'}
                </span>
              </label>
            </div>

            {includeBoxLayer && (
              <div className="space-y-3 pt-1 border-t border-slate-800/80">
                {/* Box Color Palettes */}
                <div className="space-y-1.5">
                  <span className="text-[11px] text-slate-400 font-medium">
                    {isFa ? 'رنگ‌بندی جعبه کادو و روبان:' : 'Box & Ribbon Color Theme:'}
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {BOX_PALETTES.map((pal, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          setBoxColor(pal.box);
                          setRibbonColor(pal.ribbon);
                        }}
                        className={`p-2 rounded-lg border text-start flex items-center gap-2 transition cursor-pointer ${
                          boxColor === pal.box && ribbonColor === pal.ribbon
                            ? 'bg-indigo-950/60 border-indigo-400 text-white shadow-xs'
                            : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <div className="flex items-center gap-1 shrink-0">
                          <span className="w-3.5 h-3.5 rounded-full border border-white/20" style={{ backgroundColor: pal.box }} />
                          <span className="w-3.5 h-3.5 rounded-full border border-white/20" style={{ backgroundColor: pal.ribbon }} />
                        </div>
                        <span className="text-[10px] font-semibold truncate">
                          {isFa ? pal.nameFa : pal.nameEn}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Fade Out Box Checkbox */}
                <div className="flex items-center justify-between text-xs text-slate-300 bg-slate-900/60 px-3 py-2 rounded-lg border border-slate-800">
                  <span>{isFa ? 'محو شدن تدریجی جعبه پس از خروج لایه' : 'Fade box out after launch'}</span>
                  <input
                    type="checkbox"
                    checked={fadeBoxAfterPop}
                    onChange={(e) => setFadeBoxAfterPop(e.target.checked)}
                    className="rounded border-slate-700 text-indigo-600 focus:ring-0 w-4 h-4 cursor-pointer"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Section 3: Motion & Physics Sliders */}
          <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-3">
            <span className="text-xs font-bold text-slate-200 flex items-center gap-2">
              <Sliders className="w-4 h-4 text-emerald-400" />
              <span>{isFa ? 'تنظیمات حرکت و فیزیک پرواز:' : 'Motion & Flight Physics:'}</span>
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Arc Height Slider */}
              <div className="space-y-1">
                <div className="flex justify-between text-xs text-slate-400">
                  <span>{isFa ? 'ارتفاع قوس پرتاب:' : 'Arc Height:'}</span>
                  <span className="font-mono text-indigo-400">{arcHeight}px</span>
                </div>
                <div dir="ltr">
                  <input
                    type="range"
                    min="30"
                    max="220"
                    value={arcHeight}
                    onChange={(e) => setArcHeight(Number(e.target.value))}
                    className="w-full h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                  />
                </div>
              </div>

              {/* Spin Degrees */}
              <div className="space-y-1">
                <div className="flex justify-between text-xs text-slate-400">
                  <span>{isFa ? 'چرخش حین پرواز:' : 'Rotation in Flight:'}</span>
                  <span className="font-mono text-indigo-400">{spinDegrees}°</span>
                </div>
                <div className="flex gap-1.5">
                  {[0, 180, 360, 720].map((deg) => (
                    <button
                      key={deg}
                      type="button"
                      onClick={() => setSpinDegrees(deg)}
                      className={`flex-1 py-1 rounded text-xs font-mono font-bold border transition ${
                        spinDegrees === deg
                          ? 'bg-indigo-600 text-white border-indigo-400'
                          : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
                      }`}
                    >
                      {deg}°
                    </button>
                  ))}
                </div>
              </div>

              {/* Flight Duration (Frames) */}
              <div className="space-y-1">
                <div className="flex justify-between text-xs text-slate-400">
                  <span>{isFa ? 'مدت زمان پرواز:' : 'Flight Duration:'}</span>
                  <span className="font-mono text-indigo-400">{flightDuration} {isFa ? 'فریم' : 'frames'}</span>
                </div>
                <div dir="ltr">
                  <input
                    type="range"
                    min="14"
                    max="45"
                    value={flightDuration}
                    onChange={(e) => setFlightDuration(Number(e.target.value))}
                    className="w-full h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                  />
                </div>
              </div>

              {/* Rebound Bounce Toggle */}
              <div className="flex items-center justify-between text-xs text-slate-300 bg-slate-900/60 px-3 py-2 rounded-lg border border-slate-800 self-end">
                <span>{isFa ? 'ریباند فنری هنگام فرود در مقصد' : 'Spring rebound landing'}</span>
                <input
                  type="checkbox"
                  checked={reboundBounce}
                  onChange={(e) => setReboundBounce(e.target.checked)}
                  className="rounded border-slate-700 text-indigo-600 focus:ring-0 w-4 h-4 cursor-pointer"
                />
              </div>
            </div>
          </div>

        </div>

        {/* Footer Actions */}
        <div className="px-5 py-4 border-t border-slate-800 bg-slate-950 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-400 hover:text-slate-200 hover:bg-slate-900 rounded-xl transition"
          >
            {isFa ? 'انصراف' : 'Cancel'}
          </button>

          <button
            type="button"
            onClick={handleApply}
            className="px-6 py-2.5 bg-gradient-to-r from-amber-500 via-rose-600 to-indigo-600 hover:from-amber-400 hover:via-rose-500 hover:to-indigo-500 text-white rounded-xl text-xs font-black flex items-center gap-2 transition shadow-lg shadow-rose-500/25 active:scale-95 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>{isFa ? '✨ اعمال افکت خروج از جعبه و پرواز به مقصد' : '✨ Apply Box Pop-Out & Travel'}</span>
          </button>
        </div>

      </div>
    </div>
  );
};
