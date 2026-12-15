import React, { useState, useEffect } from 'react';
import { 
  User, 
  Mail, 
  Coins, 
  ShieldCheck, 
  ShieldAlert, 
  Copy, 
  Check, 
  Clock, 
  Calendar, 
  LogOut, 
  Sparkles, 
  X, 
  FolderHeart, 
  ArrowUpRight, 
  AlertCircle,
  History,
  Send,
  Zap
} from 'lucide-react';
import { 
  UserProfile, 
  CreditTransaction, 
  fetchUserTransactions,
  COINS_PER_STICKER 
} from '../services/firebaseProjects';

interface UserProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: 'fa' | 'en';
  userProfile: UserProfile | null;
  onLogout: () => void;
  onOpenCloudProjects: () => void;
  onOpenAdmin?: () => void;
  showToast: (msg: string) => void;
}

export const UserProfileModal: React.FC<UserProfileModalProps> = ({
  isOpen,
  onClose,
  lang,
  userProfile,
  onLogout,
  onOpenCloudProjects,
  onOpenAdmin,
  showToast,
}) => {
  const isFa = lang === 'fa';
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [transactions, setTransactions] = useState<CreditTransaction[]>([]);
  const [loadingTx, setLoadingTx] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'info' | 'transactions'>('info');

  useEffect(() => {
    if (isOpen && userProfile?.userId) {
      setLoadingTx(true);
      fetchUserTransactions(userProfile.userId)
        .then((txs) => setTransactions(txs))
        .catch((err) => console.warn('Error loading user txs:', err))
        .finally(() => setLoadingTx(false));
    }
  }, [isOpen, userProfile?.userId]);

  if (!isOpen || !userProfile) return null;

  const handleCopy = (text: string, fieldId: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(fieldId);
    showToast(isFa ? `${label} در حافظه کپی شد` : `${label} copied to clipboard`);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const handleCopyAdminMessage = () => {
    const msg = isFa
      ? `درخواست شارژ حساب کاربری استودیو استیکر TGS:\n📧 ایمیل: ${userProfile.email}\n🆔 شناسه کاربری (UID): ${userProfile.userId}\n💰 موجودی فعلی: ${userProfile.credits} کوین`
      : `TGS Sticker Studio Recharge Request:\nEmail: ${userProfile.email}\nUser ID: ${userProfile.userId}\nCurrent Balance: ${userProfile.credits} Coins`;
    
    handleCopy(msg, 'admin_msg', isFa ? 'اطلاعات حساب جهت ارسال به ادمین' : 'Account details for admin');
  };

  const stickerCapacity = Math.floor((userProfile.credits || 0) / COINS_PER_STICKER);

  return (
    <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-md z-50 flex items-center justify-center p-3 animate-in fade-in duration-200">
      <div 
        className="bg-slate-900 border border-slate-700/80 rounded-2xl w-full max-w-xl shadow-2xl shadow-cyan-950/40 overflow-hidden flex flex-col max-h-[90vh]"
        dir={isFa ? 'rtl' : 'ltr'}
      >
        
        {/* Header Banner */}
        <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 p-5 border-b border-slate-800 text-white relative">
          <button
            onClick={onClose}
            className="absolute top-4 left-4 p-2 text-slate-400 hover:text-white bg-slate-800/80 hover:bg-slate-700 rounded-xl transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-3.5">
            <div className="w-13 h-13 rounded-2xl bg-gradient-to-tr from-cyan-500 via-indigo-500 to-purple-500 p-0.5 shadow-lg shadow-cyan-950/50 shrink-0">
              <div className="w-full h-full bg-slate-900 rounded-[14px] flex items-center justify-center">
                <User className="w-6 h-6 text-cyan-300" />
              </div>
            </div>

            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-black text-white">
                  {userProfile.displayName || (userProfile.email ? userProfile.email.split('@')[0] : 'کاربر استودیو')}
                </h2>
                {userProfile.role === 'admin' ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-purple-950/90 text-purple-300 border border-purple-500/50 rounded-full text-[10px] font-extrabold">
                    <ShieldAlert className="w-3 h-3 text-amber-400" />
                    <span>{isFa ? 'مدیر سیستم (Admin)' : 'Admin'}</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-950/90 text-emerald-300 border border-emerald-500/40 rounded-full text-[10px] font-bold">
                    <ShieldCheck className="w-3 h-3 text-emerald-400" />
                    <span>{isFa ? 'کاربر عادی' : 'Standard User'}</span>
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 font-mono mt-0.5">
                {userProfile.email}
              </p>
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-slate-800 bg-slate-950/60 p-1.5 gap-1.5">
          <button
            onClick={() => setActiveTab('info')}
            className={`flex-1 py-2 text-xs font-bold rounded-xl transition flex items-center justify-center gap-2 cursor-pointer ${
              activeTab === 'info'
                ? 'bg-slate-800 text-white shadow-sm border border-slate-700'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
            }`}
          >
            <User className="w-3.5 h-3.5 text-cyan-400" />
            <span>{isFa ? 'اطلاعات حساب و کوین‌ها' : 'Account & Coins Info'}</span>
          </button>
          <button
            onClick={() => setActiveTab('transactions')}
            className={`flex-1 py-2 text-xs font-bold rounded-xl transition flex items-center justify-center gap-2 cursor-pointer ${
              activeTab === 'transactions'
                ? 'bg-slate-800 text-white shadow-sm border border-slate-700'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
            }`}
          >
            <History className="w-3.5 h-3.5 text-amber-400" />
            <span>{isFa ? 'تاریخچه تراکنش‌های کوین' : 'Coin Transactions'}</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          
          {activeTab === 'info' ? (
            <>
              {/* Coin Balance Highlight Box */}
              <div className="bg-gradient-to-br from-amber-950/50 via-slate-900 to-amber-950/30 border border-amber-500/40 rounded-2xl p-4.5 relative overflow-hidden shadow-lg">
                <div className="absolute top-0 left-0 w-32 h-32 bg-amber-500/10 rounded-full blur-2xl pointer-events-none"></div>
                
                <div className="flex items-center justify-between relative z-10">
                  <div>
                    <span className="text-[11px] text-amber-300 font-bold uppercase tracking-wider block">
                      {isFa ? 'موجودی کوین‌های شما' : 'Your Coin Balance'}
                    </span>
                    <div className="flex items-baseline gap-2 mt-1">
                      <span className="text-3xl font-black text-amber-300 font-mono tracking-tight">
                        {userProfile.credits ?? 0}
                      </span>
                      <span className="text-xs text-amber-400 font-bold">
                        {isFa ? 'کوین (Coins)' : 'Coins'}
                      </span>
                    </div>
                  </div>

                  <div className="text-left bg-slate-950/70 border border-amber-500/30 rounded-xl px-3 py-2">
                    <span className="text-[10px] text-slate-400 block font-medium">
                      {isFa ? 'ظرفیت ساخت استیکر:' : 'Sticker Capacity:'}
                    </span>
                    <span className="text-sm font-black text-emerald-400 font-mono">
                      {userProfile.role === 'admin' ? (isFa ? 'نامحدود (ادمین)' : 'Unlimited') : `≈ ${stickerCapacity} ${isFa ? 'استیکر' : 'stickers'}`}
                    </span>
                  </div>
                </div>

                <div className="mt-3 pt-3 border-t border-amber-500/20 flex items-center justify-between text-[11px] text-amber-200/90">
                  <div className="flex items-center gap-1.5">
                    <Zap className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>{isFa ? 'تعرفه سیستم: هر ۵ کوین = ۱ استیکر کامل متحرک TGS' : 'Rate: 5 coins = 1 Animated TGS Sticker'}</span>
                  </div>
                </div>
              </div>

              {/* Account Details Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                
                {/* Email Box */}
                <div className="bg-slate-950 p-3.5 rounded-xl border border-slate-800 flex items-center justify-between">
                  <div className="overflow-hidden">
                    <span className="text-[10px] text-slate-500 block font-semibold">{isFa ? 'ایمیل حساب کاربری' : 'Account Email'}</span>
                    <span className="text-xs text-slate-200 font-mono truncate block mt-0.5">{userProfile.email}</span>
                  </div>
                  <button
                    onClick={() => handleCopy(userProfile.email, 'email', isFa ? 'ایمیل' : 'Email')}
                    className="p-1.5 text-slate-400 hover:text-cyan-400 bg-slate-900 hover:bg-slate-800 rounded-lg transition cursor-pointer shrink-0 ml-2"
                    title={isFa ? 'کپی ایمیل' : 'Copy Email'}
                  >
                    {copiedField === 'email' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>

                {/* UID Box */}
                <div className="bg-slate-950 p-3.5 rounded-xl border border-slate-800 flex items-center justify-between">
                  <div className="overflow-hidden">
                    <span className="text-[10px] text-slate-500 block font-semibold">{isFa ? 'شناسه یکتای کاربری (UID)' : 'User ID (UID)'}</span>
                    <span className="text-xs text-slate-200 font-mono truncate block mt-0.5">{userProfile.userId}</span>
                  </div>
                  <button
                    onClick={() => handleCopy(userProfile.userId, 'uid', isFa ? 'شناسه کاربری' : 'UID')}
                    className="p-1.5 text-slate-400 hover:text-cyan-400 bg-slate-900 hover:bg-slate-800 rounded-lg transition cursor-pointer shrink-0 ml-2"
                    title={isFa ? 'کپی شناسه' : 'Copy UID'}
                  >
                    {copiedField === 'uid' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>

                {/* Total Recharged */}
                <div className="bg-slate-950 p-3.5 rounded-xl border border-slate-800">
                  <span className="text-[10px] text-slate-500 block font-semibold">{isFa ? 'مجموع کوین‌های شارژ شده' : 'Total Coins Recharged'}</span>
                  <span className="text-xs font-bold text-amber-300 font-mono block mt-0.5">
                    {userProfile.totalRecharged ?? userProfile.credits ?? 0} {isFa ? 'کوین' : 'Coins'}
                  </span>
                </div>

                {/* Created At */}
                <div className="bg-slate-950 p-3.5 rounded-xl border border-slate-800">
                  <span className="text-[10px] text-slate-500 block font-semibold">{isFa ? 'تاریخ ثبت‌نام' : 'Registered Date'}</span>
                  <span className="text-xs text-slate-300 font-mono block mt-0.5">
                    {userProfile.createdAt ? new Date(userProfile.createdAt).toLocaleDateString(isFa ? 'fa-IR' : 'en-US') : '---'}
                  </span>
                </div>
              </div>

              {/* Request Recharge From Admin Card */}
              <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Send className="w-4 h-4 text-cyan-400" />
                    <span className="text-xs font-extrabold text-slate-200">
                      {isFa ? 'راهنمای شارژ کوین توسط مدیریت' : 'Recharge Request Guide'}
                    </span>
                  </div>
                </div>

                <p className="text-[11px] text-slate-400 leading-relaxed">
                  {isFa 
                    ? 'جهت افزایش موجودی کوین، اطلاعات حساب خود (ایمیل یا شناسه کاربری) را کپی کرده و برای مدیر سیستم ارسال فرمایید تا شارژ در پنل ادمین ثبت گردد.'
                    : 'To recharge coins, copy your account details (Email or UID) and send them to the administrator.'}
                </p>

                <button
                  onClick={handleCopyAdminMessage}
                  className="w-full py-2.5 px-3 bg-indigo-600/30 hover:bg-indigo-600/50 text-indigo-200 border border-indigo-500/40 rounded-xl text-xs font-bold transition cursor-pointer flex items-center justify-center gap-2"
                >
                  {copiedField === 'admin_msg' ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-400" />
                      <span>{isFa ? 'پیام شارژ کپی شد!' : 'Recharge Message Copied!'}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      <span>{isFa ? 'کپی متن درخواست شارژ برای ارسال به ادمین' : 'Copy Recharge Request Text'}</span>
                    </>
                  )}
                </button>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-2 pt-2">
                <button
                  onClick={() => { onClose(); onOpenCloudProjects(); }}
                  className="flex-1 py-2.5 px-3 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl transition cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <FolderHeart className="w-3.5 h-3.5 text-cyan-400" />
                  <span>{isFa ? 'پروژه‌های ابری من' : 'My Cloud Projects'}</span>
                </button>

                {userProfile.role === 'admin' && onOpenAdmin && (
                  <button
                    onClick={() => { onClose(); onOpenAdmin(); }}
                    className="flex-1 py-2.5 px-3 bg-purple-950/80 hover:bg-purple-900/80 text-purple-200 border border-purple-500/40 text-xs font-bold rounded-xl transition cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
                    <span>{isFa ? 'ورود به پنل ادمین' : 'Admin Panel'}</span>
                  </button>
                )}

                <button
                  onClick={() => { onClose(); onLogout(); }}
                  className="py-2.5 px-4 bg-rose-950/40 hover:bg-rose-900/60 text-rose-300 border border-rose-500/40 text-xs font-bold rounded-xl transition cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>{isFa ? 'خروج از حساب' : 'Sign Out'}</span>
                </button>
              </div>
            </>
          ) : (
            /* Transactions History Tab */
            <div className="space-y-3">
              {loadingTx ? (
                <div className="py-12 text-center text-xs text-slate-400 flex flex-col items-center justify-center gap-2">
                  <div className="w-6 h-6 border-2 border-amber-400/30 border-t-amber-400 rounded-full animate-spin"></div>
                  <span>{isFa ? 'در حال دریافت سوابق تراکنش‌ها...' : 'Loading transaction history...'}</span>
                </div>
              ) : transactions.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-500 bg-slate-950 rounded-2xl border border-slate-800 p-6">
                  <History className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                  <p>{isFa ? 'هنوز تراکنشی برای حساب شما ثبت نشده است.' : 'No transactions recorded yet.'}</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {transactions.map((tx) => {
                    const isPositive = tx.amount > 0;
                    return (
                      <div
                        key={tx.id}
                        className="bg-slate-950 p-3 rounded-xl border border-slate-800/80 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-2.5 overflow-hidden">
                          <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                            isPositive ? 'bg-emerald-950/80 text-emerald-400 border border-emerald-500/30' : 'bg-rose-950/80 text-rose-400 border border-rose-500/30'
                          }`}>
                            <Coins className="w-3.5 h-3.5" />
                          </div>
                          <div className="overflow-hidden">
                            <span className="text-xs font-bold text-slate-200 block truncate">
                              {tx.description || (isPositive ? (isFa ? 'شارژ حساب' : 'Recharge') : (isFa ? 'کسر کوین بابت ساخت استیکر' : 'Sticker Creation Deduction'))}
                            </span>
                            <span className="text-[10px] text-slate-500 font-mono block mt-0.5">
                              {tx.createdAt ? new Date(tx.createdAt).toLocaleString(isFa ? 'fa-IR' : 'en-US') : ''}
                            </span>
                          </div>
                        </div>

                        <div className="text-left shrink-0">
                          <span className={`text-xs font-black font-mono px-2 py-0.5 rounded-md ${
                            isPositive ? 'bg-emerald-950/60 text-emerald-300' : 'bg-rose-950/60 text-rose-300'
                          }`}>
                            {isPositive ? `+${tx.amount}` : tx.amount} {isFa ? 'کوین' : 'Coins'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

        </div>

      </div>
    </div>
  );
};
