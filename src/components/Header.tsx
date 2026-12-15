import React, { useRef, useState } from 'react';
import { 
  Sparkles, 
  Upload, 
  Download, 
  Plus, 
  CheckCircle, 
  AlertTriangle, 
  Palette, 
  Code2, 
  MessageSquare, 
  Layers, 
  Zap,
  Globe,
  Sliders,
  PanelRight,
  PanelRightClose,
  Type,
  Flag,
  ChevronDown,
  Cloud,
  Coins,
  ShieldAlert,
  User,
  LogOut,
  LogIn,
  Send,
  ExternalLink,
  Box
} from 'lucide-react';
import { LottieAnimation, TelegramValidationResult } from '../types/tgs';
import { UserProfile } from '../services/firebaseProjects';

interface HeaderProps {
  lang: 'fa' | 'en';
  setLang: (lang: 'fa' | 'en') => void;
  lottie: LottieAnimation;
  validation: TelegramValidationResult;
  userProfile?: UserProfile | null;
  onOpenAuth?: () => void;
  onLogout?: () => void;
  onOpenAdmin?: () => void;
  onOpenUserProfile?: () => void;
  onOpenInsufficientCredits?: () => void;
  onOpenTelegramRecharge?: () => void;
  onNewSticker: () => void;
  onImportFile: (file: File) => void;
  onOpenCloudProjects?: () => void;
  onOpen3DStudio?: () => void;
  onOpenTgsMixer?: () => void;
  onAddTextLayer?: () => void;
  onOpenTemplates: () => void;
  onOpenFlagCustomizer?: () => void;
  onOpenBadgeCustomizer?: () => void;
  onOpenValidator: () => void;
  onOpenRecolor: () => void;
  onOpenJsonEditor: () => void;
  onOpenSimulator: () => void;
  onExportTGS: () => void;
  onExportJSON: () => void;
  onExportPNG: () => void;
  onOpenExportModal?: () => void;
  onOpenLayerExportModal?: () => void;
  isRecolorOpen: boolean;
  isJsonOpen: boolean;
  isSimulatorOpen: boolean;
  isLayerPanelOpen?: boolean;
  onToggleLayerPanel?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  lang,
  setLang,
  lottie,
  validation,
  userProfile,
  onOpenAuth,
  onLogout,
  onOpenAdmin,
  onOpenUserProfile,
  onOpenInsufficientCredits,
  onOpenTelegramRecharge,
  onNewSticker,
  onImportFile,
  onOpenCloudProjects,
  onOpen3DStudio,
  onOpenTgsMixer,
  onAddTextLayer,
  onOpenTemplates,
  onOpenFlagCustomizer,
  onOpenBadgeCustomizer,
  onOpenValidator,
  onOpenRecolor,
  onOpenJsonEditor,
  onOpenSimulator,
  onExportTGS,
  onExportJSON,
  onExportPNG,
  onOpenExportModal,
  onOpenLayerExportModal,
  isRecolorOpen,
  isJsonOpen,
  isSimulatorOpen,
  isLayerPanelOpen,
  onToggleLayerPanel,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [showExportMenu, setShowExportMenu] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportFile(file);
      e.target.value = '';
    }
  };

  const isFa = lang === 'fa';

  return (
    <header id="main-header" className="bg-slate-900 border-b border-slate-800 px-3 py-2 shrink-0 z-40 select-none">
      <div className="flex items-center justify-between gap-2 overflow-x-auto">
        
        {/* Left: Brand & File Actions */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center shadow-md shadow-cyan-500/20 text-white font-black text-base shrink-0">
            <span>T</span>
          </div>
          <div className="hidden sm:block">
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-slate-100 text-sm tracking-tight whitespace-nowrap">
                {isFa ? 'استودیو استیکر TGS' : 'TGS Sticker Studio'}
              </span>
              <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-cyan-500/20 text-cyan-400 border border-cyan-500/30">
                512×512
              </span>
            </div>
          </div>

          <div className="w-[1px] h-4 bg-slate-800 mx-1 hidden sm:block" />

          {/* New Blank */}
          <button
            id="btn-new-sticker"
            onClick={onNewSticker}
            className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 hover:text-white rounded-lg border border-slate-700 transition shrink-0"
            title={isFa ? 'استیکر جدید خالی' : 'New Sticker'}
          >
            <Plus className="w-3.5 h-3.5 text-cyan-400" />
            <span className="hidden md:inline">{isFa ? 'جدید' : 'New'}</span>
          </button>

          {/* Import file */}
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            accept=".tgs,.json,.svg"
            className="hidden"
            id="file-upload-input"
          />
          <button
            id="btn-import-file"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 hover:text-white rounded-lg border border-slate-700 transition shrink-0"
            title={isFa ? 'باز کردن فایل .tgs، .json یا .svg' : 'Open .tgs, .json, or .svg'}
          >
            <Upload className="w-3.5 h-3.5 text-blue-400" />
            <span>{isFa ? 'فایل' : 'Open'}</span>
          </button>

          {/* Cloud Database Projects (Firebase) */}
          {onOpenCloudProjects && (
            <button
              id="btn-cloud-projects"
              onClick={onOpenCloudProjects}
              className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-amber-200 bg-gradient-to-r from-amber-950/80 to-orange-950/80 hover:from-amber-900 hover:to-orange-900 rounded-lg border border-amber-600/50 transition shrink-0 shadow-sm"
              title={isFa ? 'پروژه‌های ذخیره‌شده و در حال ویرایش ابری (Firebase)' : 'Cloud Projects & Auto-Save (Firebase)'}
            >
              <Cloud className="w-3.5 h-3.5 text-amber-400" />
              <span>{isFa ? 'پروژه‌های ابری' : 'Cloud Projects'}</span>
            </button>
          )}

          {/* Quick Add Text */}
          {onAddTextLayer && (
            <button
              id="btn-add-text-header"
              onClick={onAddTextLayer}
              className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-cyan-200 bg-cyan-950/70 hover:bg-cyan-900/90 rounded-lg border border-cyan-700/60 transition shrink-0 shadow-sm"
              title={isFa ? 'افزودن متن به استیکر' : 'Add Text Layer'}
            >
              <Type className="w-3.5 h-3.5 text-cyan-400" />
              <span>{isFa ? 'افزودن متن' : 'Add Text'}</span>
            </button>
          )}

          {/* Templates */}
          <button
            id="btn-templates-library"
            onClick={onOpenTemplates}
            className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-amber-300 bg-amber-950/50 hover:bg-amber-900/70 rounded-lg border border-amber-800/60 transition shrink-0"
            title={isFa ? 'کتابخانه قالب‌های آماده وکتور' : 'Vector Templates'}
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>{isFa ? 'قالب‌ها' : 'Templates'}</span>
          </button>

          {/* 3D Animation Studio */}
          {onOpen3DStudio && (
            <button
              id="btn-open-3d-studio"
              onClick={onOpen3DStudio}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-gradient-to-r from-purple-600 via-indigo-600 to-cyan-600 hover:from-purple-500 hover:to-cyan-500 rounded-lg shadow-md shadow-purple-600/30 transition shrink-0 border border-purple-400/40 animate-pulse hover:animate-none"
              title={isFa ? 'استودیو انیمیشن سه‌بعدی تلگرام (جعبه کادو، پروانه‌ها، ذرات نور و TGS)' : '3D Animation Studio (Box, Butterflies, Particles & TGS)'}
            >
              <Box className="w-3.5 h-3.5 text-yellow-300" />
              <span>{isFa ? 'استودیو سه‌بعدی (3D)' : '3D Studio'}</span>
            </button>
          )}

          {/* TGS Sticker Mixer (2 or 3 TGS combining tool) */}
          {onOpenTgsMixer && (
            <button
              id="btn-open-tgs-mixer"
              onClick={onOpenTgsMixer}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-emerald-100 bg-gradient-to-r from-emerald-950 via-teal-950 to-cyan-950 hover:from-emerald-900 hover:to-teal-900 rounded-lg border border-emerald-500/60 transition shrink-0 shadow-md shadow-emerald-950/60 group"
              title={isFa ? 'ترکیب و ادغام ۲ یا ۳ فایل استیکر متحرک TGS با چیدمان دلخواه' : 'TGS Sticker Mixer: Combine 2 or 3 TGS stickers'}
            >
              <div className="w-4 h-4 rounded-md bg-emerald-500/20 flex items-center justify-center text-emerald-400 group-hover:scale-110 transition-transform">
                <Layers className="w-3 h-3 text-emerald-300" />
              </div>
              <span className="bg-gradient-to-r from-emerald-200 to-teal-100 bg-clip-text text-transparent">
                {isFa ? 'ترکیب TGS' : 'TGS Mixer'}
              </span>
            </button>
          )}

          {/* Dedicated Badge & Checkmark Creator */}
          {onOpenBadgeCustomizer && (
            <button
              id="btn-badge-customizer"
              onClick={onOpenBadgeCustomizer}
              className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-cyan-200 bg-cyan-950/60 hover:bg-cyan-900/80 rounded-lg border border-cyan-800/60 transition shrink-0 shadow-sm"
              title={isFa ? 'سازنده نشان تیک تایید و تغییر رنگ با متن و فونت اختصاصی' : 'Verified Badge & Font Studio'}
            >
              <CheckCircle className="w-3.5 h-3.5 text-cyan-400" />
              <span>{isFa ? 'نشان تیک تایید' : 'Badge Studio'}</span>
            </button>
          )}

          {/* Dedicated Flag Creator */}
          {onOpenFlagCustomizer && (
            <button
              id="btn-flag-customizer"
              onClick={onOpenFlagCustomizer}
              className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-rose-300 bg-rose-950/60 hover:bg-rose-900/80 rounded-lg border border-rose-800/60 transition shrink-0 shadow-sm"
              title={isFa ? 'سازنده پرچم متحرک با رنگ، لوگو و متن دلخواه' : 'Animated Flag Creator'}
            >
              <Flag className="w-3.5 h-3.5 text-rose-400" />
              <span>{isFa ? 'ساخت پرچم' : 'Flag Studio'}</span>
            </button>
          )}
        </div>

        {/* Center: Tools (Recolor, Simulator, JSON) */}
        <div className="flex items-center gap-1 shrink-0">
          {/* Recolor Tool */}
          <button
            id="btn-recolor-tool"
            onClick={onOpenRecolor}
            className={`flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition shrink-0 ${
              isRecolorOpen 
                ? 'bg-purple-900/60 text-purple-200 border-purple-500' 
                : 'text-slate-300 bg-slate-800 hover:bg-slate-700 border-slate-700'
            }`}
            title={isFa ? 'پالت و تعویض گروهی رنگ‌ها' : 'Palette & Recolor'}
          >
            <Palette className="w-3.5 h-3.5 text-purple-400" />
            <span className="hidden lg:inline">{isFa ? 'تغییر رنگ' : 'Recolor'}</span>
          </button>

          {/* Chat Simulator */}
          <button
            id="btn-chat-simulator"
            onClick={onOpenSimulator}
            className={`flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition shrink-0 ${
              isSimulatorOpen 
                ? 'bg-cyan-900/60 text-cyan-200 border-cyan-500' 
                : 'text-slate-300 bg-slate-800 hover:bg-slate-700 border-slate-700'
            }`}
            title={isFa ? 'پیش‌نمایش در چت واقعی تلگرام' : 'Test in Telegram Chat'}
          >
            <MessageSquare className="w-3.5 h-3.5 text-cyan-400" />
            <span className="hidden lg:inline">{isFa ? 'تست چت' : 'Chat Test'}</span>
          </button>

          {/* JSON Inspector */}
          <button
            id="btn-json-editor"
            onClick={onOpenJsonEditor}
            className={`flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition shrink-0 ${
              isJsonOpen 
                ? 'bg-emerald-900/60 text-emerald-200 border-emerald-500' 
                : 'text-slate-300 bg-slate-800 hover:bg-slate-700 border-slate-700'
            }`}
            title={isFa ? 'ویرایشگر کد Lottie JSON' : 'JSON Inspector'}
          >
            <Code2 className="w-3.5 h-3.5 text-emerald-400" />
            <span className="hidden lg:inline">{isFa ? 'کد JSON' : 'JSON'}</span>
          </button>
        </div>

        {/* Right side: Telegram Validation, Language, Export, Sidebar Toggle */}
        <div className="flex items-center gap-1.5 shrink-0">
          
          {/* Dedicated Telegram Account Recharge Menu Button */}
          {onOpenTelegramRecharge && (
            <button
              id="btn-telegram-recharge"
              onClick={onOpenTelegramRecharge}
              className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-bold text-sky-200 bg-gradient-to-r from-sky-950/90 via-blue-950/80 to-slate-900 hover:from-sky-900 hover:to-blue-900 rounded-xl border border-sky-500/50 transition shrink-0 shadow-md shadow-sky-950/60 cursor-pointer active:scale-95 group"
              title={isFa ? 'شارژ حساب و خرید کوین در تلگرام (t.me/rahmatedit)' : 'Recharge Coins via Telegram (t.me/rahmatedit)'}
            >
              <div className="w-4 h-4 rounded-full bg-sky-500/20 flex items-center justify-center text-sky-400 group-hover:scale-110 transition-transform">
                <Send className="w-2.5 h-2.5 -rotate-12" />
              </div>
              <span className="bg-gradient-to-r from-sky-200 to-cyan-100 bg-clip-text text-transparent">
                {isFa ? 'شارژ حساب (تلگرام)' : 'Recharge (Telegram)'}
              </span>
              <span className="hidden xl:inline text-[10px] font-mono text-sky-400/80 bg-sky-950 px-1.5 py-0.5 rounded border border-sky-800/60">
                @rahmatedit
              </span>
            </button>
          )}

          {/* User Auth & Credits Status */}
          {userProfile ? (
            <div className="flex items-center gap-1.5 bg-slate-950/80 p-1 rounded-xl border border-slate-800">
              {/* Credit/Coin Balance Badge */}
              <button
                id="btn-user-credits"
                onClick={userProfile.credits < 5 ? onOpenInsufficientCredits : onOpenUserProfile}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold font-mono transition cursor-pointer ${
                  userProfile.credits >= 5 
                    ? 'bg-amber-950/60 text-amber-300 border border-amber-500/40 hover:bg-amber-900/60' 
                    : 'bg-rose-950/80 text-rose-300 border border-rose-500/60 animate-pulse'
                }`}
                title={isFa ? `مشاهده جزئیات حساب و کوین‌ها (موجودی: ${userProfile.credits} کوین)` : `View Account & Coins (Balance: ${userProfile.credits} coins)`}
              >
                <Coins className="w-3.5 h-3.5 text-amber-400" />
                <span>{userProfile.credits}</span>
                <span className="text-[10px] text-amber-400/80">{isFa ? 'کوین' : 'Coins'}</span>
              </button>

              {/* User Profile Button */}
              {onOpenUserProfile && (
                <button
                  id="btn-open-user-profile"
                  onClick={onOpenUserProfile}
                  className="flex items-center gap-1.5 px-2 py-1 bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700/60 rounded-lg text-xs font-bold transition cursor-pointer"
                  title={isFa ? 'مشاهده حساب کاربری و جزئیات کوین‌ها' : 'User Account & Coins'}
                >
                  <User className="w-3.5 h-3.5 text-cyan-400" />
                  <span className="hidden xl:inline max-w-[100px] truncate font-mono text-[11px]">
                    {userProfile.displayName || userProfile.email.split('@')[0]}
                  </span>
                </button>
              )}

              {/* Admin Panel Button (if role is admin) */}
              {userProfile.role === 'admin' && onOpenAdmin && (
                <button
                  id="btn-open-admin-panel"
                  onClick={onOpenAdmin}
                  className="flex items-center gap-1 px-2 py-1 bg-gradient-to-r from-purple-950 to-indigo-950 hover:from-purple-900 hover:to-indigo-900 text-purple-200 border border-purple-500/50 rounded-lg text-xs font-bold transition shadow-xs cursor-pointer"
                  title={isFa ? 'ورود به پنل مدیریت (/admin)' : 'Open Admin Dashboard (/admin)'}
                >
                  <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
                  <span className="hidden sm:inline">{isFa ? 'پنل ادمین' : 'Admin'}</span>
                </button>
              )}

              {onLogout && (
                <button
                  id="btn-logout"
                  onClick={onLogout}
                  className="p-1 text-slate-400 hover:text-rose-300 hover:bg-rose-950/40 rounded-md transition cursor-pointer"
                  title={isFa ? 'خروج از حساب کاربری' : 'Sign Out'}
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ) : (
            onOpenAuth && (
              <button
                id="btn-open-auth"
                onClick={onOpenAuth}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white rounded-xl text-xs font-bold shadow-md shadow-cyan-950 transition cursor-pointer active:scale-95"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>{isFa ? 'ورود / ثبت‌نام' : 'Sign In'}</span>
              </button>
            )
          )}

          {/* Telegram Status Badge */}
          <button
            id="btn-validation-badge"
            onClick={onOpenValidator}
            className={`flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-medium border transition shrink-0 ${
              validation.isValid
                ? 'bg-emerald-950/60 text-emerald-300 border-emerald-800 hover:bg-emerald-900/60'
                : 'bg-amber-950/60 text-amber-300 border-amber-800 hover:bg-amber-900/60'
            }`}
            title={isFa ? 'بررسی استانداردهای رسمی استیکر تلگرام' : 'Telegram Compliance Checklist'}
          >
            {validation.isValid ? (
              <>
                <CheckCircle className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-[11px] font-mono">{validation.compressedSizeKb} KB</span>
              </>
            ) : (
              <>
                <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                <span className="text-[11px] text-amber-300">{validation.errors.length} {isFa ? 'خطا' : 'err'}</span>
              </>
            )}
          </button>

          {/* Language Switch */}
          <button
            id="btn-lang-toggle"
            onClick={() => {
              const newLang = isFa ? 'en' : 'fa';
              setLang(newLang);
              document.documentElement.dir = newLang === 'fa' ? 'rtl' : 'ltr';
              document.documentElement.lang = newLang;
            }}
            className="flex items-center gap-1 px-2 py-1.5 text-xs text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-lg border border-slate-700 transition shrink-0"
            title="تغییر زبان / Switch Language"
          >
            <Globe className="w-3.5 h-3.5 text-slate-400" />
            <span className="font-mono text-[11px]">{isFa ? 'EN' : 'فا'}</span>
          </button>

          {/* Export Dropdown */}
          <div className="relative shrink-0">
            <div className="flex items-center">
              <button
                id="btn-export-main"
                onClick={() => {
                  if (onOpenExportModal) {
                    onOpenExportModal();
                  } else {
                    setShowExportMenu(!showExportMenu);
                  }
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-950 bg-gradient-to-r from-cyan-400 to-blue-400 hover:from-cyan-300 hover:to-blue-300 rounded-s-lg shadow-md shadow-cyan-950/50 transition active:scale-95 shrink-0 cursor-pointer"
                title={isFa ? 'دانلود و ذخیره خروجی استیکر' : 'Export and download sticker'}
              >
                <Download className="w-3.5 h-3.5" />
                <span>{isFa ? 'دانلود / خروجی' : 'Download'}</span>
              </button>
              <button
                id="btn-export-chevron"
                onClick={() => setShowExportMenu(!showExportMenu)}
                className="px-1.5 py-1.5 text-xs bg-blue-500 hover:bg-blue-400 text-slate-950 rounded-e-lg border-s border-blue-600/40 transition shrink-0 cursor-pointer"
                title={isFa ? 'منوی فرمت‌های خروجی' : 'Export format menu'}
              >
                <ChevronDown className="w-3.5 h-3.5" />
              </button>
            </div>

            {showExportMenu && (
              <div 
                className="absolute end-0 mt-2 w-64 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl p-2 z-50 animate-in fade-in zoom-in-95 duration-100"
              >
                <div className="px-2.5 py-1 text-[10px] font-bold uppercase text-slate-400 border-b border-slate-800 mb-1">
                  {isFa ? 'فرمت‌های خروجی' : 'Export Formats'}
                </div>
                
                {/* Full Export Hub Modal */}
                {onOpenExportModal && (
                  <button
                    id="btn-export-hub-modal"
                    onClick={() => {
                      setShowExportMenu(false);
                      onOpenExportModal();
                    }}
                    className="w-full flex items-center justify-between px-2.5 py-2 text-xs text-cyan-200 hover:bg-cyan-950/70 rounded-lg transition text-start group border border-cyan-800/40 mb-1 bg-cyan-950/20"
                  >
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded bg-cyan-500/30 text-cyan-300 flex items-center justify-center font-bold text-xs">
                        ⚡
                      </div>
                      <div>
                        <div className="font-bold text-cyan-200">{isFa ? 'مرکز دانلود و خروجی کامل' : 'Full Export Hub'}</div>
                        <div className="text-[10px] text-cyan-400/80">{isFa ? 'بررسی حجم، استانداردها و ربات' : 'Validation & Bot Help'}</div>
                      </div>
                    </div>
                  </button>
                )}

                {/* Export .tgs */}
                <button
                  id="btn-export-tgs-item"
                  onClick={() => {
                    setShowExportMenu(false);
                    onExportTGS();
                  }}
                  className="w-full flex items-center justify-between px-2.5 py-2 text-xs text-slate-100 hover:bg-cyan-950/60 hover:text-cyan-300 rounded-lg transition text-start group"
                >
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded bg-cyan-500/20 text-cyan-400 flex items-center justify-center font-bold text-[10px]">
                      TGS
                    </div>
                    <div>
                      <div className="font-semibold">{isFa ? 'استیکر تلگرام (.tgs)' : 'Telegram (.tgs)'}</div>
                      <div className="text-[10px] text-slate-400">{isFa ? 'Gzip استاندارد' : 'Gzip compressed'}</div>
                    </div>
                  </div>
                  <Zap className="w-3.5 h-3.5 text-cyan-400 opacity-0 group-hover:opacity-100 transition" />
                </button>

                {/* Export .json */}
                <button
                  id="btn-export-json-item"
                  onClick={() => {
                    setShowExportMenu(false);
                    onExportJSON();
                  }}
                  className="w-full flex items-center justify-between px-2.5 py-2 text-xs text-slate-100 hover:bg-slate-800 rounded-lg transition text-start group"
                >
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold text-[10px]">
                      JSON
                    </div>
                    <div>
                      <div className="font-semibold">{isFa ? 'لاتی (.json)' : 'Lottie JSON'}</div>
                      <div className="text-[10px] text-slate-400">{isFa ? 'وکتور غیرفشرده' : 'Raw vector JSON'}</div>
                    </div>
                  </div>
                </button>

                {/* Export PNG */}
                <button
                  id="btn-export-png-item"
                  onClick={() => {
                    setShowExportMenu(false);
                    onExportPNG();
                  }}
                  className="w-full flex items-center justify-between px-2.5 py-2 text-xs text-slate-100 hover:bg-slate-800 rounded-lg transition text-start group"
                >
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded bg-purple-500/20 text-purple-400 flex items-center justify-center font-bold text-[10px]">
                      PNG
                    </div>
                    <div>
                      <div className="font-semibold">{isFa ? 'فریم جاری (PNG)' : 'Frame PNG'}</div>
                      <div className="text-[10px] text-slate-400">512×512 transparent</div>
                    </div>
                  </div>
                </button>

                {/* Export Layers as SVG / PNG / ZIP */}
                {onOpenLayerExportModal && (
                  <button
                    id="btn-export-layers-dropdown-item"
                    onClick={() => {
                      setShowExportMenu(false);
                      onOpenLayerExportModal();
                    }}
                    className="w-full flex items-center justify-between px-2.5 py-2 text-xs text-slate-100 hover:bg-slate-800 rounded-lg transition text-start group border-t border-slate-800 mt-1 pt-2"
                  >
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded bg-indigo-500/20 text-indigo-400 flex items-center justify-center font-bold text-[10px]">
                        ZIP
                      </div>
                      <div>
                        <div className="font-semibold text-cyan-300">{isFa ? 'دانلود لایه‌ها (SVG / PNG / ZIP)' : 'Export Layers (ZIP/SVG)'}</div>
                        <div className="text-[10px] text-slate-400">{isFa ? 'استخراج تمام لایه‌های وکتور' : 'Extract individual layers'}</div>
                      </div>
                    </div>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Toggle Layer Panel Sidebar Button */}
          {onToggleLayerPanel && (
            <button
              id="btn-toggle-sidebar"
              onClick={onToggleLayerPanel}
              className={`p-1.5 rounded-lg border transition shrink-0 ${
                isLayerPanelOpen 
                  ? 'bg-cyan-950/60 text-cyan-300 border-cyan-800' 
                  : 'bg-slate-800 text-slate-400 hover:text-white border-slate-700'
              }`}
              title={isFa ? 'نمایش/مخفی‌سازی پنل لایه‌ها و تنظیمات' : 'Toggle Inspector Sidebar'}
            >
              <Layers className="w-4 h-4" />
            </button>
          )}
        </div>

      </div>
    </header>
  );
};

