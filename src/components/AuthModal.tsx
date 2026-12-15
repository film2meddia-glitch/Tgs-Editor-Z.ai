import React, { useState } from 'react';
import { 
  LogIn, 
  UserPlus, 
  Mail, 
  Lock, 
  User, 
  Sparkles, 
  AlertCircle, 
  CheckCircle2, 
  ShieldCheck, 
  X, 
  ArrowRight,
  Gift
} from 'lucide-react';
import { registerWithEmail, loginWithEmail } from '../services/firebaseProjects';

interface AuthModalProps {
  isOpen: boolean;
  onClose?: () => void;
  lang: 'fa' | 'en';
  showToast: (msg: string) => void;
  isDismissible?: boolean;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  lang,
  showToast,
  isDismissible = false,
}) => {
  const isFa = lang === 'fa';
  const [tab, setTab] = useState<'login' | 'register'>('register');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!email.trim() || !password.trim()) {
      setErrorMsg(isFa ? 'لطفاً ایمیل و رمز عبور را وارد کنید.' : 'Please enter email and password.');
      return;
    }

    if (tab === 'register') {
      if (password.length < 6) {
        setErrorMsg(isFa ? 'رمز عبور باید حداقل ۶ کاراکتر باشد.' : 'Password must be at least 6 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg(isFa ? 'تکرار رمز عبور با رمز عبور مطابقت ندارد.' : 'Passwords do not match.');
        return;
      }
    }

    try {
      if (tab === 'register') {
        const res = await registerWithEmail(email, password, name);
        if (onClose) onClose();
        showToast(
          isFa 
            ? `ثبت‌نام با موفقیت انجام شد! ${res.profile.credits} کوین هدیه اولیه به حسابتان اضافه شد.` 
            : `Registration successful! You received ${res.profile.credits} initial coins.`
        );
      } else {
        await loginWithEmail(email, password);
        if (onClose) onClose();
        showToast(isFa ? 'با موفقیت وارد حساب شدید.' : 'Successfully logged in.');
      }
    } catch (err: any) {
      console.error('Auth error:', err);
      let message = err.message || '';
      if (message.includes('auth/email-already-in-use') || message.includes('قبلاً در سیستم ثبت‌نام شده')) {
        message = isFa ? 'این ایمیل قبلاً در سیستم ثبت شده است. لطفاً وارد شوید.' : 'Email is already registered. Please sign in.';
      } else if (message.includes('auth/wrong-password') || message.includes('auth/invalid-credential') || message.includes('اشتباه است')) {
        message = isFa ? 'ایمیل یا رمز عبور اشتباه است.' : 'Invalid email or password.';
      } else if (message.includes('auth/user-not-found') || message.includes('کاربری با این ایمیل یافت نشد')) {
        message = isFa ? 'کاربری با این ایمیل یافت نشد. لطفاً ابتدا ثبت‌نام کنید.' : 'No user found with this email. Please register.';
      } else if (message.includes('auth/invalid-email')) {
        message = isFa ? 'فرمت ایمیل نامعتبر است.' : 'Invalid email format.';
      } else if (message.includes('Missing or insufficient permissions') || message.includes('permission-denied')) {
        message = isFa ? 'خطای دسترسی دیتابیس برطرف شد، لطفاً مجدداً دکمه ورود یا ثبت‌نام را بزنید.' : 'Permission synced, please click enter or register again.';
      } else if (err.message && typeof err.message === 'string' && !err.message.includes('auth/')) {
        message = err.message;
      } else {
        message = isFa ? 'خطا در احراز هویت. لطفاً دوباره تلاش کنید.' : 'Authentication error. Please try again.';
      }
      setErrorMsg(message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-md z-50 flex items-center justify-center p-3 animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-700/80 rounded-2xl w-full max-w-md shadow-2xl shadow-cyan-950/40 overflow-hidden flex flex-col relative">
        
        {/* Top Decorative Banner */}
        <div className="bg-gradient-to-r from-cyan-600 via-indigo-600 to-purple-600 p-6 text-white text-center relative">
          {isDismissible && onClose && (
            <button
              onClick={onClose}
              className="absolute top-3 left-3 p-1.5 text-white/80 hover:text-white bg-black/20 hover:bg-black/40 rounded-full transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}

          <div className="w-12 h-12 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center mx-auto mb-2.5 shadow-lg">
            <Sparkles className="w-6 h-6 text-cyan-200" />
          </div>

          <h2 className="text-lg font-extrabold tracking-tight">
            {isFa ? 'استودیو انیمیشن و استیکرساز متحرک TGS' : 'Telegram Animated TGS Studio'}
          </h2>
          <p className="text-xs text-cyan-100/90 mt-1">
            {isFa 
              ? 'برای ساخت، ویرایش و ذخیره پروژه‌ها وارد حساب خود شوید' 
              : 'Sign in or register to create, edit, and sync your projects'}
          </p>

          <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 bg-white/15 backdrop-blur-sm rounded-full text-[11px] font-bold text-amber-200 border border-white/20">
            <Gift className="w-3.5 h-3.5 text-amber-300 animate-bounce" />
            <span>{isFa ? '۱۵ کوین هدیه ثبت‌نام (معادل ۳ استیکر - هر استیکر ۵ کوین)' : '15 Free Coins on Registration (3 Stickers - 5 Coins/Sticker)'}</span>
          </div>
        </div>

        {/* Tab Selector */}
        <div className="flex border-b border-slate-800 bg-slate-950/60 p-1.5">
          <button
            type="button"
            onClick={() => { setTab('register'); setErrorMsg(null); }}
            className={`flex-1 py-2 text-xs font-bold rounded-xl transition flex items-center justify-center gap-2 cursor-pointer ${
              tab === 'register' 
                ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-md' 
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <UserPlus className="w-4 h-4" />
            <span>{isFa ? 'ثبت‌نام حساب جدید' : 'Create Account'}</span>
          </button>
          <button
            type="button"
            onClick={() => { setTab('login'); setErrorMsg(null); }}
            className={`flex-1 py-2 text-xs font-bold rounded-xl transition flex items-center justify-center gap-2 cursor-pointer ${
              tab === 'login' 
                ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-md' 
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <LogIn className="w-4 h-4" />
            <span>{isFa ? 'ورود به حساب' : 'Sign In'}</span>
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-3.5">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-500/50 text-rose-200 text-xs flex items-start gap-2 animate-in fade-in">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {tab === 'register' && (
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                {isFa ? 'نام و نام خانوادگی:' : 'Display Name:'}
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none text-slate-500">
                  <User className="w-4 h-4" />
                </div>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={isFa ? 'مثال: علیرضا محمدی' : 'e.g., Alex Walker'}
                  className="w-full bg-slate-950 border border-slate-700 focus:border-cyan-500 text-slate-100 text-xs pr-9 pl-3 py-2.5 rounded-xl focus:outline-hidden transition"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              {isFa ? 'آدرس ایمیل:' : 'Email Address:'}
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none text-slate-500">
                <Mail className="w-4 h-4" />
              </div>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={isFa ? 'you@example.com' : 'you@example.com'}
                className="w-full bg-slate-950 border border-slate-700 focus:border-cyan-500 text-slate-100 text-xs pr-9 pl-3 py-2.5 rounded-xl focus:outline-hidden transition"
                dir="ltr"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              {isFa ? 'رمز عبور:' : 'Password:'}
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none text-slate-500">
                <Lock className="w-4 h-4" />
              </div>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={isFa ? 'حداقل ۶ نویسه' : 'Minimum 6 characters'}
                className="w-full bg-slate-950 border border-slate-700 focus:border-cyan-500 text-slate-100 text-xs pr-9 pl-3 py-2.5 rounded-xl focus:outline-hidden transition"
                dir="ltr"
              />
            </div>
          </div>

          {tab === 'register' && (
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                {isFa ? 'تکرار رمز عبور:' : 'Confirm Password:'}
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none text-slate-500">
                  <Lock className="w-4 h-4" />
                </div>
                <input
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder={isFa ? 'تکرار دقیق رمز عبور' : 'Repeat password'}
                  className="w-full bg-slate-950 border border-slate-700 focus:border-cyan-500 text-slate-100 text-xs pr-9 pl-3 py-2.5 rounded-xl focus:outline-hidden transition"
                  dir="ltr"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={isLoading}
            className="w-full mt-2 py-3 bg-gradient-to-r from-cyan-500 via-blue-600 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 disabled:opacity-50 text-white text-xs font-bold rounded-xl shadow-lg shadow-cyan-950/60 transition cursor-pointer flex items-center justify-center gap-2 active:scale-98"
          >
            {isLoading ? (
              <span className="flex items-center gap-2">
                <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                <span>{isFa ? 'در حال ورود...' : 'Entering...'}</span>
              </span>
            ) : (
              <>
                <span>{tab === 'register' ? (isFa ? 'تکمیل ثبت‌نام و دریافت ۱۵ کوین هدیه' : 'Register & Get 15 Free Coins') : (isFa ? 'ورود آنی به محیط استیکرساز' : 'Instant Sign In')}</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        {/* Footer Note */}
        <div className="px-5 py-3 border-t border-slate-800 bg-slate-950/60 text-center text-[11px] text-slate-500 flex items-center justify-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
          <span>{isFa ? 'اطلاعات و پروژه‌های هر کاربر به صورت مستقل و امن ذخیره می‌شود' : 'Each user data and projects are securely isolated in Firestore'}</span>
        </div>

      </div>
    </div>
  );
};
