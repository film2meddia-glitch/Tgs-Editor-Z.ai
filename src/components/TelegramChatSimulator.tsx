import React, { useEffect, useRef, useState } from 'react';
import lottie from 'lottie-web';
import { 
  X, 
  MessageSquare, 
  Play, 
  RefreshCw, 
  Smartphone, 
  Monitor, 
  Sun, 
  Moon,
  CheckCheck
} from 'lucide-react';
import { LottieAnimation } from '../types/tgs';
import { sanitizeLottieForPlayer } from '../utils/tgsConverter';

interface TelegramChatSimulatorProps {
  lang: 'fa' | 'en';
  lottieData: LottieAnimation;
  onClose: () => void;
}

export const TelegramChatSimulator: React.FC<TelegramChatSimulatorProps> = ({
  lang,
  lottieData,
  onClose,
}) => {
  const isFa = lang === 'fa';
  const stickerRef = useRef<HTMLDivElement>(null);
  const animInstanceRef = useRef<any>(null);

  const [theme, setTheme] = useState<'dark' | 'light' | 'night'>('night');
  const [stickerSize, setStickerSize] = useState<'normal' | 'large'>('normal');

  useEffect(() => {
    if (!stickerRef.current) return;

    if (animInstanceRef.current) {
      try {
        animInstanceRef.current.destroy();
      } catch (e) {}
      animInstanceRef.current = null;
    }

    try {
      const animData = sanitizeLottieForPlayer(lottieData);
      const anim = lottie.loadAnimation({
        container: stickerRef.current,
        renderer: 'svg',
        loop: true,
        autoplay: true,
        animationData: animData,
      });

      animInstanceRef.current = anim;

      return () => {
        try {
          anim.destroy();
        } catch (e) {}
        if (animInstanceRef.current === anim) {
          animInstanceRef.current = null;
        }
      };
    } catch (err) {
      console.error('Chat simulator lottie render error:', err);
    }
  }, [lottieData]);

  const replaySticker = () => {
    if (animInstanceRef.current) {
      try {
        animInstanceRef.current.goToAndPlay(0, true);
      } catch (e) {}
    }
  };

  const bgStyles = {
    night: 'bg-[#0f1721] text-slate-100',
    dark: 'bg-[#18222d] text-slate-100',
    light: 'bg-[#8ca8b8] text-slate-900',
  };

  const incomingBubble = {
    night: 'bg-[#1e2c3a] text-slate-100',
    dark: 'bg-[#212d3b] text-slate-100',
    light: 'bg-[#ffffff] text-slate-900 shadow-sm',
  };

  const outgoingBubble = {
    night: 'bg-[#2b5278] text-slate-100',
    dark: 'bg-[#2b5278] text-slate-100',
    light: 'bg-[#effdde] text-slate-900 shadow-sm',
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden flex flex-col h-[640px] max-h-[90vh] animate-in fade-in zoom-in-95 duration-150">
        
        {/* Telegram Chat Header */}
        <div className="flex items-center justify-between px-4 py-3 bg-[#17212b] border-b border-slate-800 text-white select-none">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-cyan-500 to-blue-600 flex items-center justify-center font-bold text-sm shadow">
              TG
            </div>
            <div>
              <div className="font-bold text-xs sm:text-sm leading-none">
                {isFa ? 'پیش‌نمایش چت تلگرام' : 'Telegram Chat Preview'}
              </div>
              <div className="text-[11px] text-cyan-400 font-medium mt-0.5">
                {isFa ? 'آنلاین • پخش استیکر متحرک' : 'online • animated sticker'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {/* Theme switcher */}
            <button
              onClick={() => setTheme(theme === 'night' ? 'light' : theme === 'light' ? 'dark' : 'night')}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
              title="تغییر تم چت"
            >
              {theme === 'light' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-cyan-400" />}
            </button>

            <button
              onClick={onClose}
              className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Telegram Chat Message Stage */}
        <div className={`flex-1 ${bgStyles[theme]} p-4 flex flex-col justify-end gap-3 overflow-y-auto relative transition-colors duration-150`}>
          
          {/* Subtle Telegram chat background pattern */}
          <div className="absolute inset-0 opacity-5 pointer-events-none bg-[radial-gradient(#ffffff_1px,transparent_1px)] [background-size:16px_16px]" />

          {/* Incoming Message Bubble */}
          <div className="flex items-end gap-2 max-w-[80%]">
            <div className="w-7 h-7 rounded-full bg-emerald-600 text-white text-[10px] font-bold flex items-center justify-center shrink-0">
              Bot
            </div>
            <div className={`rounded-2xl rounded-bl-sm p-2.5 text-xs ${incomingBubble[theme]} relative leading-relaxed shadow-sm`}>
              <div className="font-bold text-[11px] text-emerald-400 mb-0.5">
                @Stickers Bot
              </div>
              <div>
                {isFa 
                  ? 'استیکر جدید متحرک با موفقیت دریافت شد! برای تست روی آن ضربه بزنید:' 
                  : 'Animated sticker received! Tap to replay loop:'}
              </div>
              <div className="text-[9px] text-slate-400 text-end mt-1 font-mono">
                12:45
              </div>
            </div>
          </div>

          {/* Outgoing Animated Sticker Bubble (No background box, authentic Telegram sticker rendering) */}
          <div className="flex flex-col items-end gap-1 mt-2">
            <div 
              onClick={replaySticker}
              className="relative cursor-pointer group active:scale-95 transition-transform"
              title={isFa ? 'کلیک کنید تا انیمیشن دوباره از اول پخش شود' : 'Click to replay animation'}
            >
              {/* Sticker Lottie Container */}
              <div
                ref={stickerRef}
                style={{
                  width: stickerSize === 'normal' ? '200px' : '260px',
                  height: stickerSize === 'normal' ? '200px' : '260px',
                }}
                className="transition-all duration-150"
              />

              {/* Telegram Timestamp & Double Ticks badge */}
              <div className="absolute bottom-1 right-1 bg-black/40 backdrop-blur-sm text-white text-[10px] font-mono px-1.5 py-0.5 rounded-full flex items-center gap-1 pointer-events-none">
                <span>12:46</span>
                <CheckCheck className="w-3 h-3 text-cyan-400" />
              </div>
            </div>

            <span className="text-[10px] text-slate-400 select-none">
              {isFa ? 'برای تکرار انیمیشن کلیک کنید 👆' : 'Tap sticker to replay 👆'}
            </span>
          </div>

        </div>

        {/* Bottom Simulator Controls */}
        <div className="p-3 bg-[#17212b] border-t border-slate-800 flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <span className="text-slate-400 text-[11px]">{isFa ? 'اندازه:' : 'Size:'}</span>
            <button
              onClick={() => setStickerSize('normal')}
              className={`px-2 py-1 rounded text-xs transition ${stickerSize === 'normal' ? 'bg-cyan-600 text-white font-semibold' : 'text-slate-400 hover:text-white'}`}
            >
              {isFa ? 'استاندارد (۲۰۰px)' : 'Normal (200px)'}
            </button>
            <button
              onClick={() => setStickerSize('large')}
              className={`px-2 py-1 rounded text-xs transition ${stickerSize === 'large' ? 'bg-cyan-600 text-white font-semibold' : 'text-slate-400 hover:text-white'}`}
            >
              {isFa ? 'بزرگ (۲۶۰px)' : 'Large (260px)'}
            </button>
          </div>

          <button
            onClick={replaySticker}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-cyan-400 rounded-lg transition"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{isFa ? 'پخش مجدد' : 'Replay'}</span>
          </button>
        </div>

      </div>
    </div>
  );
};
