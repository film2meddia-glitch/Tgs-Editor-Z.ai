import React, { useState } from 'react';
import { 
  Send, 
  Coins, 
  Copy, 
  Check, 
  ExternalLink, 
  Sparkles, 
  ShieldCheck, 
  X, 
  MessageSquare, 
  Zap, 
  QrCode,
  User,
  Clock,
  ArrowRight,
  Headphones
} from 'lucide-react';
import { UserProfile, COINS_PER_STICKER } from '../services/firebaseProjects';

export const TELEGRAM_SUPPORT_USERNAME = 'rahmatedit';
export const TELEGRAM_SUPPORT_URL = 'https://t.me/rahmatedit';

interface TelegramRechargeModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: 'fa' | 'en';
  userProfile?: UserProfile | null;
  showToast: (msg: string) => void;
}

interface RechargePackage {
  id: string;
  coins: number;
  stickersCount: number;
  titleFa: string;
  titleEn: string;
  badgeFa?: string;
  badgeEn?: string;
  popular?: boolean;
  accent: string;
}

const RECHARGE_PACKAGES: RechargePackage[] = [
  {
    id: 'starter',
    coins: 25,
    stickersCount: 5,
    titleFa: 'بسته پایه (۵ استیکر)',
    titleEn: 'Starter Pack (5 Stickers)',
    accent: 'from-blue-500/20 to-cyan-500/20 border-cyan-500/30 text-cyan-300',
  },
  {
    id: 'standard',
    coins: 50,
    stickersCount: 10,
    titleFa: 'بسته اقتصادی (۱۰ استیکر)',
    titleEn: 'Standard Pack (10 Stickers)',
    badgeFa: 'پیشنهادی',
    badgeEn: 'Popular',
    popular: true,
    accent: 'from-amber-500/25 via-orange-500/20 to-amber-500/25 border-amber-500/50 text-amber-300',
  },
  {
    id: 'pro',
    coins: 100,
    stickersCount: 20,
    titleFa: 'بسته حرفه‌ای (۲۰ استیکر)',
    titleEn: 'Pro Pack (20 Stickers)',
    badgeFa: 'به‌صرفه',
    badgeEn: 'Best Value',
    accent: 'from-purple-500/20 to-indigo-500/20 border-purple-500/40 text-purple-300',
  },
  {
    id: 'master',
    coins: 250,
    stickersCount: 50,
    titleFa: 'بسته مگا (۵۰ استیکر)',
    titleEn: 'Mega Pack (50 Stickers)',
    badgeFa: 'حجم بالا',
    badgeEn: 'Mega Value',
    accent: 'from-emerald-500/20 to-teal-500/20 border-emerald-500/40 text-emerald-300',
  },
];

export const TelegramRechargeModal: React.FC<TelegramRechargeModalProps> = ({
  isOpen,
  onClose,
  lang,
  userProfile,
  showToast,
}) => {
  const isFa = lang === 'fa';
  const [selectedPackage, setSelectedPackage] = useState<RechargePackage>(RECHARGE_PACKAGES[1]);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  if (!isOpen) return null;

  const copyToClipboard = (text: string, fieldId: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(fieldId);
    showToast(isFa ? `${label} در حافظه کپی شد` : `${label} copied to clipboard`);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const generateRechargeMessage = (pkg: RechargePackage) => {
    if (isFa) {
      return `سلام، درخواست شارژ کوین استودیو استیکر TGS دارم ⭐️\n` +
        `📦 بسته انتخابی: ${pkg.titleFa} (${pkg.coins} کوین)\n` +
        `📧 ایمیل حساب: ${userProfile?.email || 'مشخص نشده'}\n` +
        `🆔 شناسه کاربری (UID): ${userProfile?.userId || '---'}\n` +
        `💰 موجودی فعلی: ${userProfile?.credits ?? 0} کوین`;
    }
    return `Hello, I would like to recharge coins for TGS Sticker Studio ⭐️\n` +
      `📦 Package: ${pkg.titleEn} (${pkg.coins} Coins)\n` +
      `📧 Account Email: ${userProfile?.email || 'N/A'}\n` +
      `🆔 User ID (UID): ${userProfile?.userId || '---'}\n` +
      `💰 Current Balance: ${userProfile?.credits ?? 0} Coins`;
  };

  const handleOpenTelegram = (pkg: RechargePackage) => {
    const message = generateRechargeMessage(pkg);
    const encoded = encodeURIComponent(message);
    const url = `https://t.me/${TELEGRAM_SUPPORT_USERNAME}?text=${encoded}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-md z-50 flex items-center justify-center p-3 animate-in fade-in duration-200">
      <div 
        className="bg-slate-900 border border-cyan-500/40 rounded-3xl w-full max-w-xl shadow-2xl shadow-cyan-950/50 overflow-hidden flex flex-col max-h-[92vh]"
        dir={isFa ? 'rtl' : 'ltr'}
      >
        
        {/* Telegram Gradient Header Banner */}
        <div className="bg-gradient-to-r from-sky-600 via-blue-600 to-cyan-600 p-5 text-white relative shadow-lg">
          <button
            onClick={onClose}
            className="absolute top-4 left-4 p-1.5 text-white/80 hover:text-white bg-black/20 hover:bg-black/40 rounded-full transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-3.5">
            <div className="w-13 h-13 rounded-2xl bg-white/15 backdrop-blur-md border border-white/30 flex items-center justify-center shadow-md shadow-blue-950/40 shrink-0">
              <Send className="w-7 h-7 text-white -rotate-12 translate-x-0.5" />
            </div>

            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-black tracking-tight text-white">
                  {isFa ? 'شارژ حساب در تلگرام' : 'Telegram Coin Recharge'}
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-white/20 text-white text-[10px] font-bold border border-white/30 font-mono">
                  @{TELEGRAM_SUPPORT_USERNAME}
                </span>
              </div>
              <p className="text-xs text-sky-100 mt-1">
                {isFa 
                  ? 'افزایش آنی موجودی کوین و پشتیبانی سریع از طریق آیدی تلگرام' 
                  : 'Instant coin recharge & dedicated support via Telegram'}
              </p>
            </div>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1 text-xs text-slate-300">
          
          {/* User Account Snapshot */}
          {userProfile && (
            <div className="p-3 bg-slate-950/90 rounded-2xl border border-slate-800 flex items-center justify-between gap-2 shadow-inner">
              <div className="flex items-center gap-2.5 overflow-hidden">
                <div className="w-8 h-8 rounded-xl bg-cyan-950/60 border border-cyan-500/30 flex items-center justify-center shrink-0">
                  <User className="w-4 h-4 text-cyan-400" />
                </div>
                <div className="overflow-hidden">
                  <span className="text-[10px] text-slate-500 block font-semibold">{isFa ? 'حساب کاربری فعال' : 'Active Account'}</span>
                  <span className="text-xs text-slate-200 font-mono truncate block">{userProfile.email}</span>
                </div>
              </div>

              <div className="text-left shrink-0 bg-amber-950/40 border border-amber-500/30 px-3 py-1.5 rounded-xl">
                <span className="text-[10px] text-amber-400 block font-semibold">{isFa ? 'موجودی فعلی:' : 'Current:'}</span>
                <span className="text-sm font-black text-amber-300 font-mono">
                  {userProfile.credits ?? 0} <span className="text-[10px] font-sans">{isFa ? 'کوین' : 'Coins'}</span>
                </span>
              </div>
            </div>
          )}

          {/* Quick Package Selector */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-slate-200 flex items-center gap-1.5">
                <Coins className="w-4 h-4 text-amber-400" />
                <span>{isFa ? 'بسته‌های پیشنهادی شارژ کوین:' : 'Select Recharge Package:'}</span>
              </span>
              <span className="text-[10px] text-slate-500">
                {isFa ? 'هر ۵ کوین = ۱ استیکر TGS' : '5 coins = 1 TGS Sticker'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {RECHARGE_PACKAGES.map((pkg) => {
                const isSelected = selectedPackage.id === pkg.id;
                return (
                  <div
                    key={pkg.id}
                    onClick={() => setSelectedPackage(pkg)}
                    className={`p-3 rounded-2xl border transition cursor-pointer relative overflow-hidden flex flex-col justify-between ${
                      isSelected
                        ? 'bg-gradient-to-br ' + pkg.accent + ' ring-2 ring-cyan-400/60 shadow-lg'
                        : 'bg-slate-950/70 border-slate-800 hover:border-slate-700 hover:bg-slate-900/60'
                    }`}
                  >
                    {pkg.popular && (
                      <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded-md bg-amber-500 text-slate-950 text-[9px] font-black uppercase tracking-wider shadow-sm">
                        {isFa ? pkg.badgeFa : pkg.badgeEn}
                      </span>
                    )}

                    <div>
                      <span className="text-xs font-black text-slate-100 block">
                        {isFa ? pkg.titleFa : pkg.titleEn}
                      </span>
                      <div className="flex items-baseline gap-1.5 mt-1">
                        <span className="text-xl font-black text-amber-300 font-mono">
                          {pkg.coins}
                        </span>
                        <span className="text-[11px] text-slate-400 font-semibold">
                          {isFa ? 'کوین' : 'Coins'}
                        </span>
                        <span className="text-[10px] text-emerald-400 font-mono bg-emerald-950/60 px-1.5 py-0.2 rounded border border-emerald-500/30 ml-auto">
                          ≈ {pkg.stickersCount} {isFa ? 'استیکر' : 'stickers'}
                        </span>
                      </div>
                    </div>

                    <div className="mt-2 pt-2 border-t border-slate-800/80 flex items-center justify-between text-[10.5px]">
                      <span className="text-slate-400">{isFa ? 'پشتیبانی و فعال‌سازی:' : 'Activation:'}</span>
                      <span className="text-cyan-400 font-bold">{isFa ? 'فوری در تلگرام' : 'Instant via TG'}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Primary Action: Direct Connect to Telegram @rahmatedit */}
          <div className="p-4 rounded-2xl bg-gradient-to-r from-sky-950/70 via-blue-950/50 to-slate-950 border border-sky-500/40 space-y-3 shadow-lg">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Headphones className="w-4 h-4 text-sky-400" />
                <span className="text-xs font-extrabold text-white">
                  {isFa ? 'ارتباط مستقیم با مدیر در تلگرام' : 'Direct Contact on Telegram'}
                </span>
              </div>
              <span className="text-[11px] font-mono text-sky-300 font-bold">
                @{TELEGRAM_SUPPORT_USERNAME}
              </span>
            </div>

            <p className="text-[11px] text-slate-300 leading-relaxed">
              {isFa 
                ? `با کلیک روی دکمه زیر، چت با آیدی @${TELEGRAM_SUPPORT_USERNAME} در تلگرام به همراه پیام پیش‌فرض حاوی اطلاعات اکانت و بسته انتخابی شما باز خواهد شد.`
                : `Clicking the button below will open Telegram chat with @${TELEGRAM_SUPPORT_USERNAME} with your account details and selected package pre-filled.`}
            </p>

            <div className="flex flex-col sm:flex-row gap-2 pt-1">
              {/* Button: Open Telegram */}
              <button
                type="button"
                onClick={() => handleOpenTelegram(selectedPackage)}
                className="flex-1 py-3 px-4 bg-gradient-to-r from-sky-500 via-blue-600 to-cyan-500 hover:from-sky-400 hover:to-cyan-400 text-white font-bold rounded-xl flex items-center justify-center gap-2 shadow-lg shadow-sky-950/80 transition cursor-pointer active:scale-98 text-xs"
              >
                <Send className="w-4 h-4 -rotate-12" />
                <span>{isFa ? `پیام به @${TELEGRAM_SUPPORT_USERNAME} در تلگرام` : `Message @${TELEGRAM_SUPPORT_USERNAME}`}</span>
                <ExternalLink className="w-3.5 h-3.5 opacity-80" />
              </button>

              {/* Button: Copy Telegram Link */}
              <button
                type="button"
                onClick={() => copyToClipboard(TELEGRAM_SUPPORT_URL, 'tg_link', isFa ? 'لینک تلگرام' : 'Telegram Link')}
                className="py-3 px-3.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold rounded-xl flex items-center justify-center gap-1.5 transition cursor-pointer text-xs shrink-0"
                title={TELEGRAM_SUPPORT_URL}
              >
                {copiedField === 'tg_link' ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-400" />
                    <span>{isFa ? 'کپی شد' : 'Copied'}</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>{isFa ? 'کپی لینک' : 'Copy Link'}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Quick Copy Info Card */}
          <div className="p-3.5 bg-slate-950 rounded-2xl border border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span className="font-bold text-slate-300">{isFa ? 'راه‌های ارتباطی پشتیبانی و شارژ:' : 'Support & Contact Methods:'}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
              {/* Telegram Username Box */}
              <div className="p-2.5 bg-slate-900 rounded-xl border border-slate-800 flex items-center justify-between">
                <div>
                  <span className="text-[10px] text-slate-500 block">{isFa ? 'آیدی تلگرام' : 'Telegram ID'}</span>
                  <span className="text-sky-300 font-mono font-bold">@{TELEGRAM_SUPPORT_USERNAME}</span>
                </div>
                <button
                  type="button"
                  onClick={() => copyToClipboard(`@${TELEGRAM_SUPPORT_USERNAME}`, 'tg_id', isFa ? 'آیدی تلگرام' : 'Telegram ID')}
                  className="p-1.5 text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-lg transition cursor-pointer"
                  title={isFa ? 'کپی آیدی' : 'Copy ID'}
                >
                  {copiedField === 'tg_id' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>

              {/* Copy Full Message */}
              <div className="p-2.5 bg-slate-900 rounded-xl border border-slate-800 flex items-center justify-between">
                <div className="overflow-hidden">
                  <span className="text-[10px] text-slate-500 block">{isFa ? 'متن کامل مشخصات' : 'Full Account Text'}</span>
                  <span className="text-amber-300 font-mono text-[10px] truncate block">{userProfile?.email || 'User Info'}</span>
                </div>
                <button
                  type="button"
                  onClick={() => copyToClipboard(generateRechargeMessage(selectedPackage), 'msg_text', isFa ? 'متن مشخصات حساب' : 'Account Details Text')}
                  className="p-1.5 text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-lg transition cursor-pointer"
                  title={isFa ? 'کپی متن مشخصات' : 'Copy Message'}
                >
                  {copiedField === 'msg_text' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
          </div>

        </div>

        {/* Footer */}
        <div className="p-3 border-t border-slate-800 bg-slate-950 text-center text-[10px] text-slate-400 flex items-center justify-between px-5">
          <div className="flex items-center gap-1.5 text-emerald-400">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{isFa ? 'پشتیبانی رسمی استودیو استیکر تلگرام' : 'Official Telegram Sticker Studio Support'}</span>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-200 transition cursor-pointer"
          >
            {isFa ? 'بستن' : 'Close'}
          </button>
        </div>

      </div>
    </div>
  );
};
