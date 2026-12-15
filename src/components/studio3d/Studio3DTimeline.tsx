import React, { useRef } from 'react';
import { 
  Play, 
  Pause, 
  RotateCcw, 
  SkipBack, 
  SkipForward, 
  Clock, 
  Layers, 
  Plus, 
  Trash2, 
  Sliders 
} from 'lucide-react';
import { Studio3DScene, EasingType } from '../../types/studio3d';

interface Studio3DTimelineProps {
  lang: 'fa' | 'en';
  scene: Studio3DScene;
  currentFrame: number;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onSeek: (frame: number) => void;
  onChangeDuration: (duration: number) => void;
  onChangeFps: (fps: number) => void;
  selectedObjectId: string | null;
  onAddKeyframe?: (property: string, value: number, easing?: EasingType) => void;
  onRemoveKeyframe?: (id: string) => void;
}

export const Studio3DTimeline: React.FC<Studio3DTimelineProps> = ({
  lang,
  scene,
  currentFrame,
  isPlaying,
  onTogglePlay,
  onSeek,
  onChangeDuration,
  onChangeFps,
  selectedObjectId,
  onAddKeyframe,
  onRemoveKeyframe,
}) => {
  const timelineTrackRef = useRef<HTMLDivElement>(null);
  const isFa = lang === 'fa';
  const duration = scene.duration || 180;
  const fps = scene.fps || 60;
  const currentTimeSec = (currentFrame / fps).toFixed(2);
  const totalTimeSec = (duration / fps).toFixed(2);

  const handleTrackClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!timelineTrackRef.current) return;
    const rect = timelineTrackRef.current.getBoundingClientRect();
    const clickX = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
    const targetFrame = Math.round((clickX / rect.width) * duration);
    onSeek(targetFrame);
  };

  const handleTrackDrag = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.buttons !== 1 || !timelineTrackRef.current) return;
    const rect = timelineTrackRef.current.getBoundingClientRect();
    const clickX = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
    const targetFrame = Math.round((clickX / rect.width) * duration);
    onSeek(targetFrame);
  };

  const selectedObject = scene.objects.find((o) => o.id === selectedObjectId);

  return (
    <div id="studio3d-timeline" className="bg-slate-900 border-t border-slate-800 p-2.5 flex flex-col gap-2 shrink-0 select-none z-20">
      {/* Top bar: Playback Controls & Frame info */}
      <div className="flex items-center justify-between gap-3 text-xs">
        
        {/* Left: Playback buttons */}
        <div className="flex items-center gap-1.5">
          <button
            id="btn-timeline-rewind"
            onClick={() => onSeek(0)}
            className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700 transition"
            title={isFa ? 'بازگشت به ابتدای انیمیشن' : 'Rewind to start'}
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          
          <button
            id="btn-timeline-prev"
            onClick={() => onSeek(Math.max(0, currentFrame - 1))}
            className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700 transition"
            title={isFa ? 'یک فریم قبل' : 'Previous Frame'}
          >
            <SkipBack className="w-3.5 h-3.5" />
          </button>

          <button
            id="btn-timeline-play-pause"
            onClick={onTogglePlay}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition ${
              isPlaying 
                ? 'bg-amber-600 hover:bg-amber-500 text-white' 
                : 'bg-cyan-600 hover:bg-cyan-500 text-white shadow-md shadow-cyan-600/30'
            }`}
          >
            {isPlaying ? (
              <>
                <Pause className="w-3.5 h-3.5" />
                <span>{isFa ? 'توقف' : 'Pause'}</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>{isFa ? 'پخش' : 'Play'}</span>
              </>
            )}
          </button>

          <button
            id="btn-timeline-next"
            onClick={() => onSeek(Math.min(duration, currentFrame + 1))}
            className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700 transition"
            title={isFa ? 'یک فریم بعد' : 'Next Frame'}
          >
            <SkipForward className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Middle: Frame Counter */}
        <div className="flex items-center gap-2 font-mono text-slate-300 bg-slate-950/80 px-3 py-1 rounded-md border border-slate-800">
          <Clock className="w-3.5 h-3.5 text-cyan-400" />
          <span>
            {currentTimeSec}s / {totalTimeSec}s
          </span>
          <span className="text-slate-600">|</span>
          <span className="text-cyan-400 font-bold">{currentFrame}</span>
          <span className="text-slate-500">/ {duration} f</span>
        </div>

        {/* Right: Duration & FPS Settings */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1 text-slate-400">
            <span>{isFa ? 'طول:' : 'Dur:'}</span>
            <select
              id="select-duration"
              value={duration}
              onChange={(e) => onChangeDuration(Number(e.target.value))}
              className="bg-slate-800 border border-slate-700 rounded px-1.5 py-0.5 text-slate-200 text-[11px] font-mono focus:outline-none focus:border-cyan-500"
            >
              <option value={90}>1.5s (90f)</option>
              <option value={120}>2.0s (120f)</option>
              <option value={180}>3.0s (180f - Telegram Max)</option>
            </select>
          </div>

          <div className="flex items-center gap-1 text-slate-400">
            <span>FPS:</span>
            <select
              id="select-fps"
              value={fps}
              onChange={(e) => onChangeFps(Number(e.target.value))}
              className="bg-slate-800 border border-slate-700 rounded px-1.5 py-0.5 text-slate-200 text-[11px] font-mono focus:outline-none focus:border-cyan-500"
            >
              <option value={60}>60 FPS (Super Smooth)</option>
              <option value={30}>30 FPS (Standard)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Scrubber Track & Multi-track timeline */}
      <div className="relative flex flex-col gap-1 bg-slate-950/90 rounded-lg p-2 border border-slate-800">
        {/* Frame Markers Ruler */}
        <div 
          ref={timelineTrackRef}
          onClick={handleTrackClick}
          onMouseMove={handleTrackDrag}
          className="relative h-6 w-full cursor-pointer select-none bg-slate-900/90 rounded border border-slate-800 overflow-hidden"
        >
          {/* Tick marks */}
          <div className="absolute inset-0 flex justify-between px-1 pointer-events-none">
            {Array.from({ length: 7 }).map((_, i) => {
              const tickFrame = Math.round((i / 6) * duration);
              return (
                <div key={i} className="flex flex-col items-center">
                  <div className="w-[1px] h-2 bg-slate-700 mt-0.5" />
                  <span className="text-[9px] font-mono text-slate-500">{tickFrame}</span>
                </div>
              );
            })}
          </div>

          {/* Progress fill */}
          <div 
            className="absolute top-0 left-0 bottom-0 bg-cyan-500/15 border-r border-cyan-400 pointer-events-none"
            style={{ width: `${(currentFrame / duration) * 100}%` }}
          />

          {/* Scrubber Playhead Handle */}
          <div 
            className="absolute top-0 bottom-0 w-2.5 -ml-1.25 bg-cyan-400 rounded-sm shadow-md shadow-cyan-500/50 pointer-events-none flex items-center justify-center z-10"
            style={{ left: `${(currentFrame / duration) * 100}%` }}
          >
            <div className="w-0.5 h-3 bg-slate-950 rounded-full" />
          </div>
        </div>

        {/* Animation Sub-Tracks Summary */}
        <div className="flex flex-col gap-1 mt-1 text-[11px] font-mono">
          {/* Track 1: Box Lid Opening */}
          <div className="flex items-center justify-between px-2 py-1 rounded bg-slate-900/60 border border-slate-800/60">
            <span className="text-amber-300 font-sans flex items-center gap-1.5">
              <span>🎁</span>
              <span>{isFa ? 'باز شدن در جعبه (Lid Open)' : 'Box Lid Open'}</span>
            </span>
            <div className="flex items-center gap-2 text-[10px] text-slate-400">
              <span className="px-1.5 py-0.5 bg-amber-950/60 text-amber-300 rounded border border-amber-800/50">
                f:30 → f:65
              </span>
              <span className="text-slate-500">Ease Out</span>
            </div>
          </div>

          {/* Track 2: Emerging Butterflies */}
          <div className="flex items-center justify-between px-2 py-1 rounded bg-slate-900/60 border border-slate-800/60">
            <span className="text-sky-300 font-sans flex items-center gap-1.5">
              <span>🦋</span>
              <span>{isFa ? 'پرواز پروانه‌ها (Flight & Flap)' : 'Butterflies Flight'}</span>
            </span>
            <div className="flex items-center gap-2 text-[10px] text-slate-400">
              <span className="px-1.5 py-0.5 bg-sky-950/60 text-sky-300 rounded border border-sky-800/50">
                f:65 → f:165
              </span>
              <span className="text-slate-500">Sine Wave</span>
            </div>
          </div>

          {/* Track 3: Particles & Magic Dust */}
          <div className="flex items-center justify-between px-2 py-1 rounded bg-slate-900/60 border border-slate-800/60">
            <span className="text-yellow-300 font-sans flex items-center gap-1.5">
              <span>✨</span>
              <span>{isFa ? 'ذرات نور و درخشش (Sparkles)' : 'Magic Sparkles'}</span>
            </span>
            <div className="flex items-center gap-2 text-[10px] text-slate-400">
              <span className="px-1.5 py-0.5 bg-yellow-950/60 text-yellow-300 rounded border border-yellow-800/50">
                f:45 → f:170
              </span>
              <span className="text-slate-500">Physics Burst</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
