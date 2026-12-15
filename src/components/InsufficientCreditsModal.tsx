import React from 'react';
import { Coins, AlertTriangle, Copy, ShieldCheck, X, ArrowRight, MessageSquare, Send, ExternalLink } from 'lucide-react';
import { UserProfile } from '../services/firebaseProjects';

export const TELEGRAM_SUPPORT_USERNAME = 'rahmatedit';
export const TELEGRAM_SUPPORT_URL = 'https://t.me/rahmatedit';

interface InsufficientCreditsModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: 'fa' | 'en';
  userProfile: UserProfile | null;
  showToast: (msg: string) => void;
  onOpenTelegramRecharge?: () => void;
}

export const InsufficientCreditsModal: React.FC<InsufficientCreditsModalProps> = ({
  isOpen,
  onClose,
  lang,
  userProfile,
  showToast,
  onOpenTelegramRecharge,
}) => {
  const isFa = lang === 'fa';

  if (!isOpen) return null;

  const copyInfo = () => {
    if (!userProfile) return;
    const text = `درخواست شارژ حساب استیکرساز TGS\nایمیل: ${userProfile.email}\nشناسه کاربر (UID): ${userProfile.userId}\nموجودی فعلی: ${userProfile.credits ?? 0} کوین`;
    navigator.clipboard.writeText(text);
    showToast(isFa ? 'اطلاعات کاربری در حافظه کپی شد! می‌توانید به ادمین ارسال کنید.' : 'User info copied to clipboard!');
  };

  const handleOpenTelegram = () => {
    const text = isFa
      ? `سلام، درخواست شارژ کوین استودیو استیکر TGS دارم ⭐️\nایمیل: ${userProfile?.email || 'نامشخص'}\nشناسه کاربری (UID): ${userProfile?.userId || '---'}\nموجودی فعلی: ${userProfile?.credits ?? 0} کوین`
      : `Hello, I need coin recharge for TGS Sticker Studio ⭐️\nEmail: ${userProfile?.email || 'N/A'}\nUser ID: ${userProfile?.userId || '---'}\nCurrent Balance: ${userProfile?.credits ?? 0} Coins`;
    const url = `https://t.me/${TELEGRAM_SUPPORT_USERNAME}?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="fixed inset-0 bg-black/85 backdrop-blur-md z-50 flex items-center justify-center p-3 animate-in fade-in">
      <div className="bg-slate-900 border border-amber-500/40 rounded-3xl w-full max-w-md shadow-2xl shadow-amber-950/40 overflow-hidden flex flex-col" dir={isFa ? 'rtl' : 'ltr'}>
        
        {/* Top Warning Header */}
        <div className="bg-gradient-to-r from-amber-600 via-orange-600 to-rose-600 p-6 text-white text-center relative">
          <button
            onClick={onClose}
            className="absolute top-3 left-3 p-1.5 text-white/80 hover:text-white bg-black/20 hover:bg-black/40 rounded-full transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="w-12 h-12 rounded-2xl bg-white/15 backdrop-blur-md border border-white/20 flex items-center justify-center mx-auto mb-2.5 shadow-lg">
            <Coins className="w-6 h-6 text-amber-200 animate-pulse" />
          </div>

          <h2 className="text-base font-extrabold">
            {isFa ? 'نیاز به شارژ کوین حساب کاربری' : 'Coin Recharge Required'}
          </h2>
          <p className="text-xs text-amber-100 mt-1">
            {isFa 
              ? 'هزینه ساخت هر استیکر ۵ کوین می‌باشد. موجودی حساب شما برای این عملیات کافی نیست.' 
              : 'Creating each sticker costs 5 coins. Your balance is insufficient for this operation.'}
          </p>
        </div>

        {/* Content Body */}
        <div className="p-5 space-y-4 text-xs text-slate-300">
          <div className="p-3.5 bg-slate-950 rounded-xl border border-slate-800 space-y-2">
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span>{isFa ? 'هزینه ساخت هر استیکر:' : 'Cost per Sticker:'}</span>
              <span className="text-amber-400 font-extrabold font-mono text-xs">۵ کوین (5 Coins)</span>
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span>{isFa ? 'موجودی فعلی شما:' : 'Your Current Balance:'}</span>
              <span className="text-rose-400 font-extrabold font-mono text-xs">{userProfile?.credits ?? 0} کوین ({userProfile?.credits ?? 0} Coins)</span>
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span>{isFa ? 'ایمیل حساب:' : 'Account Email:'}</span>
              <span className="text-slate-200 font-mono text-xs">{userProfile?.email}</span>
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span>{isFa ? 'شناسه کاربری (UID):' : 'User ID:'}</span>
              <span className="text-slate-400 font-mono text-[10px] truncate max-w-[170px]">{userProfile?.userId}</span>
            </div>
          </div>

          {/* Telegram Notice Box */}
          <div className="p-3 rounded-2xl bg-sky-950/40 border border-sky-500/40 text-sky-200 text-[11px] leading-relaxed flex items-start gap-2.5">
            <Send className="w-4 h-4 text-sky-400 shrink-0 mt-0.5 -rotate-12" />
            <div>
              <p className="font-bold text-white mb-0.5">
                {isFa ? 'شارژ سریع و پشتیبانی در تلگرام:' : 'Instant Recharge via Telegram:'}
              </p>
              <p className="text-sky-300/90 text-[10.5px]">
                {isFa
                  ? 'جهت شارژ سریع حساب، می‌توانید مستقیماً به آیدی تلگرام @rahmatedit پیام ارسال فرمایید.'
                  : 'For instant balance top-up, contact Telegram support @rahmatedit.'}
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2 pt-1">
            {/* Primary Action: Direct Telegram Recharge */}
            <button
              onClick={handleOpenTelegram}
              className="w-full py-3 px-4 bg-gradient-to-r from-sky-500 via-blue-600 to-cyan-500 hover:from-sky-400 hover:to-cyan-400 text-white font-bold rounded-xl flex items-center justify-center gap-2 shadow-lg shadow-sky-950/60 transition cursor-pointer active:scale-98 text-xs"
            >
              <Send className="w-4 h-4 -rotate-12" />
              <span>{isFa ? 'پیام و شارژ فوری در تلگرام (@rahmatedit)' : 'Instant Recharge in Telegram (@rahmatedit)'}</span>
              <ExternalLink className="w-3.5 h-3.5 opacity-80" />
            </button>

            {onOpenTelegramRecharge && (
              <button
                onClick={() => {
                  onClose();
                  onOpenTelegramRecharge();
                }}
                className="w-full py-2.5 px-4 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-bold rounded-xl flex items-center justify-center gap-2 shadow-sm transition cursor-pointer active:scale-98 text-xs"
              >
                <Coins className="w-4 h-4" />
                <span>{isFa ? 'مشاهده منو و بسته‌های شارژ' : 'View Recharge Packages'}</span>
              </button>
            )}

            <button
              onClick={copyInfo}
              className="w-full py-2 px-4 bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold rounded-xl text-xs transition cursor-pointer flex items-center justify-center gap-1.5"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>{isFa ? 'کپی اطلاعات حساب کاربری' : 'Copy Account Details'}</span>
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="p-3 border-t border-slate-800 bg-slate-950 text-center text-[10px] text-slate-500 flex items-center justify-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
          <span>{isFa ? 'امنیت و استقلال کامل داده‌های هر حساب کاربری' : 'Secure and isolated cloud account'}</span>
        </div>

      </div>
    </div>
  );
};
