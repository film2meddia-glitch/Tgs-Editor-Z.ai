import React, { useState } from 'react';
import { 
  Play, 
  Pause, 
  SkipBack, 
  SkipForward, 
  ChevronLeft, 
  ChevronRight, 
  Repeat, 
  Clock, 
  Plus, 
  Trash2, 
  Sliders, 
  Zap,
  Key,
  ChevronUp,
  ChevronDown
} from 'lucide-react';
import { LottieAnimation, LottieLayer } from '../types/tgs';
import { findLayerInLottie } from '../utils/tgsConverter';

interface TimelineProps {
  lang: 'fa' | 'en';
  lottieData: LottieAnimation;
  currentFrame: number;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onSeek: (frame: number) => void;
  onChangeDuration: (totalFrames: number) => void;
  onChangeFps: (fps: number) => void;
  selectedLayerIndex: number | null;
  onAddKeyframe: (layerIndex: number, property: 'p' | 's' | 'r' | 'o') => void;
  onRemoveKeyframe: (layerIndex: number, property: 'p' | 's' | 'r' | 'o', frame: number) => void;
}

export const Timeline: React.FC<TimelineProps> = ({
  lang,
  lottieData,
  currentFrame,
  isPlaying,
  onTogglePlay,
  onSeek,
  onChangeDuration,
  onChangeFps,
  selectedLayerIndex,
  onAddKeyframe,
  onRemoveKeyframe,
}) => {
  const [showKeyframeDrawer, setShowKeyframeDrawer] = useState<boolean>(true);
  const isFa = lang === 'fa';
  const totalFrames = Math.max(1, (lottieData.op || 60) - (lottieData.ip || 0));
  const fps = lottieData.fr || 60;
  const currentTimeSec = (currentFrame / fps).toFixed(2);
  const totalTimeSec = (totalFrames / fps).toFixed(2);

  const selectedLayer = selectedLayerIndex != null ? findLayerInLottie(lottieData, selectedLayerIndex)?.layer : undefined;

  // Helper to extract keyframe times from layer transforms
  const getKeyframesForProperty = (propObj?: { k: any; a?: number }) => {
    if (!propObj || !Array.isArray(propObj.k)) return [];
    if (propObj.a === 1 || (propObj.k.length > 0 && typeof propObj.k[0] === 'object' && 't' in propObj.k[0])) {
      return propObj.k.map((kf: any) => kf.t).filter((t: any) => typeof t === 'number');
    }
    return [];
  };

  return (
    <div id="bottom-timeline" className="bg-slate-900 border-t border-slate-800 p-2.5 flex flex-col gap-2 z-30 select-none shrink-0">
      
      {/* Top row: Transport Controls, Frame Counter, Duration/FPS Settings */}
      <div className="flex items-center justify-between gap-2 overflow-x-auto">
        
        {/* Left: Playback controls */}
        <div className="flex items-center gap-1 shrink-0">
          {/* Jump to start */}
          <button
            id="btn-timeline-start"
            onClick={() => onSeek(0)}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition"
            title={isFa ? 'رفتن به فریم اول' : 'Go to Start'}
          >
            <SkipBack className="w-3.5 h-3.5" />
          </button>

          {/* Prev Frame */}
          <button
            id="btn-timeline-prev"
            onClick={() => onSeek(Math.max(0, currentFrame - 1))}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition"
            title={isFa ? 'یک فریم قبل' : 'Previous Frame'}
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>

          {/* Play / Pause Main Button */}
          <button
            id="btn-timeline-play-toggle"
            onClick={onTogglePlay}
            className="w-8 h-8 flex items-center justify-center rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold shadow-lg shadow-cyan-500/25 transition active:scale-95 shrink-0"
            title={isPlaying ? (isFa ? 'توقف' : 'Pause') : (isFa ? 'پخش' : 'Play')}
          >
            {isPlaying ? (
              <Pause className="w-3.5 h-3.5 fill-current" />
            ) : (
              <Play className="w-3.5 h-3.5 fill-current ms-0.5" />
            )}
          </button>

          {/* Next Frame */}
          <button
            id="btn-timeline-next"
            onClick={() => onSeek(Math.min(totalFrames, currentFrame + 1))}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition"
            title={isFa ? 'یک فریم بعد' : 'Next Frame'}
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>

          {/* Jump to end */}
          <button
            id="btn-timeline-end"
            onClick={() => onSeek(totalFrames)}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition"
            title={isFa ? 'رفتن به فریم آخر' : 'Go to End'}
          >
            <SkipForward className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Center: Current Timecode & Frame Indicator */}
        <div className="flex items-center gap-2 bg-slate-950 px-2.5 py-1 rounded-lg border border-slate-800 shrink-0">
          <div className="flex items-center gap-1 text-xs" dir="ltr">
            <span className="font-mono text-cyan-400 font-bold text-xs min-w-[24px] text-end">
              {currentFrame}
            </span>
            <span className="text-slate-600">/</span>
            <span className="font-mono text-slate-400 text-xs">
              {totalFrames} F
            </span>
          </div>

          <div className="w-[1px] h-3 bg-slate-800" />

          <div className="flex items-center gap-1 text-xs" dir="ltr">
            <span className="font-mono text-slate-200 text-xs">
              {currentTimeSec}s
            </span>
            <span className="text-slate-600">/</span>
            <span className="font-mono text-slate-400 text-xs">
              {totalTimeSec}s
            </span>
          </div>
        </div>

        {/* Right: FPS & Duration Presets & Keyframe drawer toggle */}
        <div className="flex items-center gap-1.5 shrink-0">
          
          {/* FPS Selector */}
          <div className="flex items-center gap-1 text-xs bg-slate-950 px-1.5 py-0.5 rounded-lg border border-slate-800">
            <span className="text-slate-500 text-[10px]">FPS:</span>
            <button
              id="btn-fps-30"
              onClick={() => onChangeFps(30)}
              className={`px-1.5 py-0.5 rounded text-[11px] font-mono transition ${
                fps === 30 ? 'bg-cyan-500/20 text-cyan-300 font-bold' : 'text-slate-400 hover:text-white'
              }`}
            >
              30
            </button>
            <button
              id="btn-fps-60"
              onClick={() => onChangeFps(60)}
              className={`px-1.5 py-0.5 rounded text-[11px] font-mono transition ${
                fps === 60 ? 'bg-cyan-500/20 text-cyan-300 font-bold' : 'text-slate-400 hover:text-white'
              }`}
            >
              60
            </button>
          </div>

          {/* Quick Duration Buttons (Telegram limit: max 3s / 180f) */}
          <div className="hidden sm:flex items-center gap-1 text-xs bg-slate-950 px-1.5 py-0.5 rounded-lg border border-slate-800">
            <span className="text-slate-500 text-[10px]">{isFa ? 'مدت:' : 'Len:'}</span>
            {[30, 60, 90, 120, 180].map((frCount) => (
              <button
                key={frCount}
                onClick={() => onChangeDuration(frCount)}
                className={`px-1 py-0.5 rounded text-[10px] font-mono transition ${
                  totalFrames === frCount 
                    ? 'bg-blue-500/20 text-blue-300 font-bold' 
                    : 'text-slate-400 hover:text-white'
                }`}
                title={`${(frCount / fps).toFixed(1)}s`}
              >
                {frCount}F
              </button>
            ))}
          </div>

          {/* Toggle Keyframe drawer button (if layer selected) */}
          {selectedLayer && (
            <button
              onClick={() => setShowKeyframeDrawer(!showKeyframeDrawer)}
              className={`flex items-center gap-1 px-2 py-1 rounded-lg text-xs border transition ${
                showKeyframeDrawer ? 'bg-cyan-950/60 text-cyan-300 border-cyan-800' : 'bg-slate-800 text-slate-400 border-slate-700'
              }`}
              title={isFa ? 'نمایش/مخفی‌سازی کی‌فریم‌های لایه' : 'Toggle Layer Keyframes'}
            >
              <Key className="w-3 h-3" />
              <span className="hidden md:inline">{isFa ? 'کی‌فریم‌ها' : 'Keys'}</span>
              {showKeyframeDrawer ? <ChevronDown className="w-3 h-3" /> : <ChevronUp className="w-3 h-3" />}
            </button>
          )}
        </div>

      </div>

      {/* Middle: Scrubber Bar - EXPLICIT dir="ltr" to prevent RTL inverted slider bugs */}
      <div className="relative flex flex-col gap-0.5" dir="ltr">
        
        {/* Scrubber Track */}
        <div className="relative w-full h-7 bg-slate-950 rounded-lg border border-slate-800 flex items-center px-2 cursor-pointer overflow-hidden group">
          
          {/* Background Tick marks */}
          <div className="absolute inset-0 flex justify-between items-end px-2 pb-0.5 pointer-events-none opacity-40">
            {Array.from({ length: 11 }).map((_, i) => {
              const tickFrame = Math.round((totalFrames / 10) * i);
              return (
                <div key={`timeline-tick-${i}`} className="flex flex-col items-center">
                  <span className="text-[8px] font-mono text-slate-500 select-none">
                    {tickFrame}
                  </span>
                  <div className="w-[1px] h-1.5 bg-slate-700 mt-0.5" />
                </div>
              );
            })}
          </div>

          {/* Progress fill */}
          <div
            className="absolute left-0 top-0 bottom-0 bg-cyan-500/15 pointer-events-none transition-all duration-75"
            style={{ width: `${(currentFrame / totalFrames) * 100}%` }}
          />

          {/* Native range input overlay for ultra-smooth scrub in LTR */}
          <input
            id="timeline-scrubber-slider"
            type="range"
            min={0}
            max={totalFrames}
            step={1}
            value={currentFrame}
            onChange={(e) => onSeek(parseInt(e.target.value, 10))}
            className="w-full h-full opacity-0 cursor-ew-resize z-10"
          />

          {/* Scrubber Playhead Needle */}
          <div
            className="absolute top-0 bottom-0 w-1.5 bg-cyan-400 rounded pointer-events-none shadow-md shadow-cyan-400/80 -translate-x-1/2 flex items-center justify-center transition-all duration-75"
            style={{ left: `${(currentFrame / totalFrames) * 100}%` }}
          >
            <div className="w-0.5 h-2 bg-white rounded-full" />
          </div>
        </div>

      </div>

      {/* Bottom: Layer Keyframe Track (if a layer is selected and drawer open) */}
      {selectedLayer && showKeyframeDrawer && (
        <div className="bg-slate-950/70 rounded-xl p-2 border border-slate-800/90 flex flex-col gap-1.5 max-h-36 overflow-y-auto animate-in fade-in duration-150">
          <div className="flex items-center justify-between text-xs gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="font-semibold text-slate-300 shrink-0">
                {isFa ? 'تایم‌لاین لایه:' : 'Track:'}
              </span>
              <span className="text-cyan-400 font-mono bg-cyan-950/50 px-1.5 py-0.5 rounded border border-cyan-800/50 text-[11px] truncate max-w-[120px]">
                {selectedLayer.nm}
              </span>
            </div>

            {/* Quick add keyframe controls */}
            <div className="flex items-center gap-1 overflow-x-auto">
              <span className="text-[10px] text-slate-500 shrink-0">{isFa ? 'کی‌فریم:' : 'Add:'}</span>
              <button
                id="btn-add-kf-pos"
                onClick={() => onAddKeyframe(selectedLayer.ind, 'p')}
                className="px-1.5 py-0.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-[10px] rounded border border-slate-700 transition shrink-0"
                title={isFa ? 'ثبت موقعیت در فریم جاری' : 'Keyframe Position'}
              >
                + {isFa ? 'موقعیت' : 'Pos'}
              </button>
              <button
                id="btn-add-kf-scale"
                onClick={() => onAddKeyframe(selectedLayer.ind, 's')}
                className="px-1.5 py-0.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-[10px] rounded border border-slate-700 transition shrink-0"
                title={isFa ? 'ثبت مقیاس در فریم جاری' : 'Keyframe Scale'}
              >
                + {isFa ? 'مقیاس' : 'Scale'}
              </button>
              <button
                id="btn-add-kf-rot"
                onClick={() => onAddKeyframe(selectedLayer.ind, 'r')}
                className="px-1.5 py-0.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-[10px] rounded border border-slate-700 transition shrink-0"
                title={isFa ? 'ثبت چرخش در فریم جاری' : 'Keyframe Rotation'}
              >
                + {isFa ? 'چرخش' : 'Rot'}
              </button>
              <button
                id="btn-add-kf-opacity"
                onClick={() => onAddKeyframe(selectedLayer.ind, 'o')}
                className="px-1.5 py-0.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-[10px] rounded border border-slate-700 transition shrink-0"
                title={isFa ? 'ثبت شفافیت در فریم جاری' : 'Keyframe Opacity'}
              >
                + {isFa ? 'شفافیت' : 'Opacity'}
              </button>
            </div>
          </div>

          {/* Properties keyframe visual lanes - explicitly LTR */}
          <div className="grid grid-cols-1 gap-1 text-[10px] font-mono" dir="ltr">
            {['Position', 'Scale', 'Rotation', 'Opacity'].map((propName) => {
              const propKey = (propName === 'Position' ? 'p' : propName === 'Scale' ? 's' : propName === 'Rotation' ? 'r' : 'o') as 'p' | 's' | 'r' | 'o';
              const keyframeTimes = getKeyframesForProperty(selectedLayer.ks?.[propKey]);

              return (
                <div key={`lane-${propName}`} className="flex items-center gap-2">
                  <span className="w-14 text-slate-400 text-end truncate text-[10px]">
                    {propName}
                  </span>
                  <div className="relative flex-1 h-4 bg-slate-900 rounded border border-slate-800/80">
                    {/* Render diamond markers */}
                    {keyframeTimes.map((kfTime, idx) => {
                      const leftPercent = (kfTime / totalFrames) * 100;
                      const isAtCurrent = Math.round(kfTime) === Math.round(currentFrame);
                      return (
                        <div
                          key={`kf-${propName}-${idx}-${kfTime}`}
                          onClick={() => onSeek(kfTime)}
                          className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-2.5 rotate-45 cursor-pointer transition ${
                            isAtCurrent
                              ? 'bg-amber-400 shadow-md shadow-amber-400/80 scale-125 z-10'
                              : 'bg-cyan-400 hover:bg-cyan-300'
                          }`}
                          style={{ left: `${leftPercent}%` }}
                          title={`Frame ${kfTime}`}
                        />
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

    </div>
  );
};

