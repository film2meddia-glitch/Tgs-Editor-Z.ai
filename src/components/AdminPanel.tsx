import React, { useState, useEffect } from 'react';
import { 
  ShieldAlert, 
  Users, 
  Coins, 
  ArrowLeft, 
  Search, 
  PlusCircle, 
  MinusCircle, 
  RefreshCw, 
  History, 
  CheckCircle, 
  Copy, 
  UserCheck, 
  Sparkles, 
  X, 
  Filter,
  Layers,
  ArrowUpRight,
  TrendingUp,
  AlertTriangle
} from 'lucide-react';
import { 
  UserProfile, 
  CreditTransaction, 
  adminFetchAllUsers, 
  adminRechargeUserCredit, 
  adminUpdateUserRole, 
  adminFetchTransactions 
} from '../services/firebaseProjects';

interface AdminPanelProps {
  currentUser: UserProfile;
  onBackToStudio: () => void;
  lang: 'fa' | 'en';
  showToast: (msg: string) => void;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({
  currentUser,
  onBackToStudio,
  lang,
  showToast,
}) => {
  const isFa = lang === 'fa';
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [transactions, setTransactions] = useState<CreditTransaction[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'users' | 'transactions'>('users');
  
  // Custom Recharge Modal State
  const [selectedUserForRecharge, setSelectedUserForRecharge] = useState<UserProfile | null>(null);
  const [rechargeAmount, setRechargeAmount] = useState<number>(50);
  const [rechargeNote, setRechargeNote] = useState<string>('شارژ مستقیم توسط مدیریت');
  const [isSubmittingRecharge, setIsSubmittingRecharge] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [usersList, txList] = await Promise.all([
        adminFetchAllUsers(),
        adminFetchTransactions()
      ]);
      setUsers(usersList);
      setTransactions(txList);
    } catch (err: any) {
      console.error('Failed to load admin data:', err);
      showToast(isFa ? 'خطا در دریافت اطلاعات ادمین' : 'Failed to fetch admin data');
    } finally {
      setIsLoading(false);
    }
  };

  const handleQuickRecharge = async (targetUser: UserProfile, amount: number) => {
    try {
      const res = await adminRechargeUserCredit(targetUser.userId, amount, currentUser, `شارژ سریع +${amount}`);
      showToast(
        isFa 
          ? `حساب ${targetUser.email} با موفقیت ${amount} شارژ شد (موجودی جدید: ${res.newCredits})` 
          : `Recharged ${amount} credits to ${targetUser.email}`
      );
      setUsers((prev) =>
        prev.map((u) => (u.userId === targetUser.userId ? { ...u, credits: res.newCredits } : u))
      );
    } catch (err: any) {
      showToast(isFa ? 'خطا در انجام شارژ کاربر' : 'Failed to recharge user');
    }
  };

  const handleCustomRechargeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserForRecharge) return;
    if (rechargeAmount === 0) {
      showToast(isFa ? 'مقدار شارژ نمی‌تواند صفر باشد' : 'Amount cannot be zero');
      return;
    }

    setIsSubmittingRecharge(true);
    try {
      const res = await adminRechargeUserCredit(
        selectedUserForRecharge.userId,
        rechargeAmount,
        currentUser,
        rechargeNote.trim() || 'شارژ توسط مدیر'
      );
      showToast(
        isFa 
          ? `شارژ انجام شد! موجودی جدید ${selectedUserForRecharge.email}: ${res.newCredits}` 
          : `Credit updated! New balance: ${res.newCredits}`
      );
      setUsers((prev) =>
        prev.map((u) => (u.userId === selectedUserForRecharge.userId ? { ...u, credits: res.newCredits } : u))
      );
      setSelectedUserForRecharge(null);
    } catch (err: any) {
      showToast(isFa ? 'خطا در ثبت شارژ' : 'Failed to process recharge');
    } finally {
      setIsSubmittingRecharge(false);
    }
  };

  const handleToggleAdminRole = async (targetUser: UserProfile) => {
    const newRole = targetUser.role === 'admin' ? 'user' : 'admin';
    const confirmMsg = isFa 
      ? `آیا از تغییر دسترسی ${targetUser.email} به "${newRole === 'admin' ? 'مدیر سیستم' : 'کاربر عادی'}" مطمئن هستید؟` 
      : `Change role of ${targetUser.email} to ${newRole}?`;

    if (!window.confirm(confirmMsg)) return;

    try {
      await adminUpdateUserRole(targetUser.userId, newRole);
      setUsers((prev) =>
        prev.map((u) => (u.userId === targetUser.userId ? { ...u, role: newRole } : u))
      );
      showToast(isFa ? 'نقش کاربری تغییر یافت' : 'User role updated');
    } catch (err) {
      showToast(isFa ? 'خطا در تغییر نقش کاربر' : 'Failed to update role');
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    showToast(isFa ? 'در حافظه کپی شد' : 'Copied to clipboard');
  };

  const filteredUsers = users.filter((u) => {
    const q = searchQuery.toLowerCase();
    return (
      u.email.toLowerCase().includes(q) ||
      (u.displayName && u.displayName.toLowerCase().includes(q)) ||
      u.userId.toLowerCase().includes(q)
    );
  });

  const totalCreditsInCirculation = users.reduce((acc, u) => acc + (u.credits || 0), 0);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
      
      {/* Top Admin Header */}
      <header className="bg-slate-900/90 border-b border-slate-800 backdrop-blur-md sticky top-0 z-40 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            onClick={onBackToStudio}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl border border-slate-700 transition cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{isFa ? 'بازگشت به محیط استودیو' : 'Back to Studio'}</span>
          </button>

          <div className="h-5 w-px bg-slate-800"></div>

          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400">
              <ShieldAlert className="w-4 h-4" />
            </div>
            <div>
              <h1 className="text-sm font-extrabold text-white flex items-center gap-1.5">
                <span>{isFa ? 'پنل مدیریت و شارژ حساب کاربران (/admin)' : 'Admin Dashboard & User Credits (/admin)'}</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 font-mono">
                  Super Admin
                </span>
              </h1>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <div className="hidden sm:flex items-center gap-2 px-3 py-1 bg-slate-950 rounded-xl border border-slate-800 text-slate-400">
            <span>{isFa ? 'مدیر فعال:' : 'Admin:'}</span>
            <span className="text-amber-400 font-bold font-mono">{currentUser.email}</span>
          </div>

          <button
            onClick={loadData}
            disabled={isLoading}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold transition cursor-pointer active:scale-95"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>{isFa ? 'به‌روزرسانی' : 'Refresh'}</span>
          </button>
        </div>
      </header>

      {/* Main Admin Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 space-y-6">
        
        {/* KPI Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-center gap-3.5 shadow-lg">
            <div className="w-12 h-12 rounded-xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
              <Users className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs text-slate-400 font-medium">{isFa ? 'تعداد کل کاربران ثبت‌نامی' : 'Total Users'}</p>
              <h3 className="text-xl font-black text-white mt-0.5">{users.length}</h3>
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-center gap-3.5 shadow-lg">
            <div className="w-12 h-12 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
              <Coins className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs text-slate-400 font-medium">{isFa ? 'مجموع کوین‌های در گردش (نرخ: ۵ کوین/استیکر)' : 'Total Active Coins (Rate: 5 coins/sticker)'}</p>
              <h3 className="text-xl font-black text-amber-300 mt-0.5">{totalCreditsInCirculation} {isFa ? 'کوین' : 'Coins'}</h3>
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-center gap-3.5 shadow-lg">
            <div className="w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <TrendingUp className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs text-slate-400 font-medium">{isFa ? 'تعداد تراکنش‌های ثبت‌شده' : 'Transactions Logged'}</p>
              <h3 className="text-xl font-black text-emerald-400 mt-0.5">{transactions.length}</h3>
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-center gap-3.5 shadow-lg">
            <div className="w-12 h-12 rounded-xl bg-purple-500/10 border border-purple-500/30 flex items-center justify-center text-purple-400">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs text-slate-400 font-medium">{isFa ? 'تعداد مدیران سیستم' : 'Admin Accounts'}</p>
              <h3 className="text-xl font-black text-purple-300 mt-0.5">
                {users.filter((u) => u.role === 'admin').length}
              </h3>
            </div>
          </div>
        </div>

        {/* Tab & Search Controls */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab('users')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                activeTab === 'users' 
                  ? 'bg-gradient-to-r from-cyan-600 to-blue-600 text-white shadow-md' 
                  : 'bg-slate-950 text-slate-400 hover:text-slate-200 border border-slate-800'
              }`}
            >
              <Users className="w-4 h-4" />
              <span>{isFa ? `لیست کاربران و شارژ حساب (${users.length})` : `Users & Balance (${users.length})`}</span>
            </button>

            <button
              onClick={() => setActiveTab('transactions')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                activeTab === 'transactions' 
                  ? 'bg-gradient-to-r from-cyan-600 to-blue-600 text-white shadow-md' 
                  : 'bg-slate-950 text-slate-400 hover:text-slate-200 border border-slate-800'
              }`}
            >
              <History className="w-4 h-4" />
              <span>{isFa ? `تاریخچه تراکنش‌ها (${transactions.length})` : `Audit History (${transactions.length})`}</span>
            </button>
          </div>

          {activeTab === 'users' && (
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={isFa ? 'جستجو بر اساس ایمیل، نام یا شناسه کاربر...' : 'Search by email, name or UID...'}
                className="w-full bg-slate-950 border border-slate-800 focus:border-cyan-500 text-slate-200 text-xs pr-9 pl-3 py-2 rounded-xl focus:outline-hidden transition"
              />
            </div>
          )}
        </div>

        {/* Users Management Tab */}
        {activeTab === 'users' && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
            {isLoading ? (
              <div className="py-20 text-center text-slate-400">
                <RefreshCw className="w-8 h-8 mx-auto mb-3 animate-spin text-amber-500" />
                <p className="text-xs">{isFa ? 'در حال دریافت لیست کاربران از دیتابیس...' : 'Loading users from database...'}</p>
              </div>
            ) : filteredUsers.length === 0 ? (
              <div className="py-16 text-center text-slate-500">
                <Users className="w-10 h-10 mx-auto mb-2 text-slate-600" />
                <p className="text-xs font-semibold">{isFa ? 'هیچ کاربری با این مشخصات یافت نشد' : 'No users match the search criteria'}</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-950 text-slate-400 uppercase tracking-wider text-[11px] border-b border-slate-800">
                    <tr>
                      <th className="py-3.5 px-4 font-bold">{isFa ? 'کاربر' : 'User'}</th>
                      <th className="py-3.5 px-4 font-bold">{isFa ? 'ایمیل و شناسه' : 'Email & UID'}</th>
                      <th className="py-3.5 px-4 font-bold">{isFa ? 'نقش' : 'Role'}</th>
                      <th className="py-3.5 px-4 font-bold text-center">{isFa ? 'موجودی کوین (۵ کوین/استیکر)' : 'Coins Balance'}</th>
                      <th className="py-3.5 px-4 font-bold text-center">{isFa ? 'شارژ سریع کوین' : 'Quick Coin Recharge'}</th>
                      <th className="py-3.5 px-4 font-bold text-left">{isFa ? 'عملیات مدیر' : 'Actions'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {filteredUsers.map((user) => {
                      const isCurrentAdmin = user.userId === currentUser.userId;
                      return (
                        <tr key={user.userId} className="hover:bg-slate-800/40 transition">
                          {/* User Avatar & Name */}
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2.5">
                              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white font-bold text-xs uppercase shadow-sm">
                                {user.displayName ? user.displayName.charAt(0) : user.email.charAt(0)}
                              </div>
                              <div>
                                <h4 className="font-bold text-white text-xs">
                                  {user.displayName || (isFa ? 'بدون نام' : 'No Name')}
                                </h4>
                                <span className="text-[10px] text-slate-500 font-mono">
                                  {new Date(user.createdAt).toLocaleDateString(isFa ? 'fa-IR' : 'en-US')}
                                </span>
                              </div>
                            </div>
                          </td>

                          {/* Email & UID */}
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-1.5 text-slate-300 font-mono text-[11px]">
                              <span>{user.email}</span>
                              <button
                                onClick={() => copyToClipboard(user.email)}
                                className="text-slate-500 hover:text-slate-300 p-0.5 rounded cursor-pointer"
                                title={isFa ? 'کپی ایمیل' : 'Copy Email'}
                              >
                                <Copy className="w-3 h-3" />
                              </button>
                            </div>
                            <span className="text-[10px] text-slate-500 font-mono block truncate max-w-[140px]" title={user.userId}>
                              UID: {user.userId}
                            </span>
                          </td>

                          {/* Role Badge */}
                          <td className="py-3 px-4">
                            <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                              user.role === 'admin' 
                                ? 'bg-amber-500/20 text-amber-300 border-amber-500/40' 
                                : 'bg-slate-800 text-slate-300 border-slate-700'
                            }`}>
                              {user.role === 'admin' ? <ShieldAlert className="w-3 h-3 text-amber-400" /> : <UserCheck className="w-3 h-3 text-slate-400" />}
                              <span>{user.role === 'admin' ? (isFa ? 'مدیر سیستم' : 'Admin') : (isFa ? 'کاربر عادی' : 'User')}</span>
                            </span>
                          </td>

                          {/* Credit/Coin Balance */}
                          <td className="py-3 px-4 text-center">
                            <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-950/40 border border-amber-500/40 rounded-xl">
                              <Coins className="w-3.5 h-3.5 text-amber-400" />
                              <span className="font-extrabold text-amber-300 font-mono text-sm">
                                {user.credits ?? 0}
                              </span>
                              <span className="text-[10px] text-amber-400/80 font-bold">{isFa ? 'کوین' : 'Coins'}</span>
                            </div>
                            <span className="block text-[9px] text-slate-500 mt-0.5 font-mono">
                              ≈ {Math.floor((user.credits ?? 0) / 5)} {isFa ? 'استیکر' : 'stickers'}
                            </span>
                          </td>

                          {/* Quick Recharge Buttons */}
                          <td className="py-3 px-4 text-center">
                            <div className="flex items-center justify-center gap-1">
                              {[
                                { amt: 25, label: isFa ? '+۲۵ (۵ استیکر)' : '+25' },
                                { amt: 50, label: isFa ? '+۵۰ (۱۰ استیکر)' : '+50' },
                                { amt: 100, label: isFa ? '+۱۰۰ (۲۰ استیکر)' : '+100' }
                              ].map(({ amt, label }) => (
                                <button
                                  key={amt}
                                  onClick={() => handleQuickRecharge(user, amt)}
                                  className="px-2 py-1 bg-emerald-950 hover:bg-emerald-900 border border-emerald-500/40 text-emerald-300 rounded-lg font-bold text-[10px] transition cursor-pointer active:scale-95"
                                  title={label}
                                >
                                  +{amt}
                                </button>
                              ))}
                            </div>
                          </td>

                          {/* Actions */}
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2">
                              <button
                                onClick={() => {
                                  setSelectedUserForRecharge(user);
                                  setRechargeAmount(50);
                                }}
                                className="px-3 py-1.5 bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 text-white rounded-xl text-xs font-bold transition shadow-sm cursor-pointer"
                              >
                                {isFa ? 'شارژ دلخواه' : 'Custom'}
                              </button>

                              {!isCurrentAdmin && (
                                <button
                                  onClick={() => handleToggleAdminRole(user)}
                                  className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white rounded-lg transition cursor-pointer"
                                  title={user.role === 'admin' ? (isFa ? 'حذف دسترسی مدیریت' : 'Demote') : (isFa ? 'ارتقا به مدیر' : 'Make Admin')}
                                >
                                  <ShieldAlert className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Transactions Audit Tab */}
        {activeTab === 'transactions' && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
            {transactions.length === 0 ? (
              <div className="py-16 text-center text-slate-500">
                <History className="w-10 h-10 mx-auto mb-2 text-slate-600" />
                <p className="text-xs font-semibold">{isFa ? 'هیچ تراکنشی هنوز ثبت نشده است' : 'No transactions recorded yet'}</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-950 text-slate-400 uppercase tracking-wider text-[11px] border-b border-slate-800">
                    <tr>
                      <th className="py-3.5 px-4 font-bold">{isFa ? 'تاریخ و زمان' : 'Timestamp'}</th>
                      <th className="py-3.5 px-4 font-bold">{isFa ? 'ایمیل کاربر' : 'User Email'}</th>
                      <th className="py-3.5 px-4 font-bold">{isFa ? 'تغییر اعتبار' : 'Amount'}</th>
                      <th className="py-3.5 px-4 font-bold">{isFa ? 'نوع تراکنش' : 'Type'}</th>
                      <th className="py-3.5 px-4 font-bold">{isFa ? 'توضیحات' : 'Description'}</th>
                      <th className="py-3.5 px-4 font-bold">{isFa ? 'مدیر ثبت‌کننده' : 'Logged By'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {transactions.map((tx) => (
                      <tr key={tx.id} className="hover:bg-slate-800/40 transition">
                        <td className="py-3 px-4 font-mono text-[11px] text-slate-400">
                          {new Date(tx.createdAt).toLocaleString(isFa ? 'fa-IR' : 'en-US')}
                        </td>
                        <td className="py-3 px-4 font-mono text-slate-200 font-bold">
                          {tx.userEmail || tx.userId}
                        </td>
                        <td className="py-3 px-4">
                          <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-bold font-mono text-xs ${
                            tx.amount > 0 
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' 
                              : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                          }`}>
                            {tx.amount > 0 ? `+${tx.amount}` : tx.amount} {isFa ? 'شارژ' : 'Cr'}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <span className="text-[11px] text-slate-300">
                            {tx.type === 'admin_recharge' ? (isFa ? 'شارژ توسط ادمین' : 'Admin Recharge') :
                             tx.type === 'usage_deduction' ? (isFa ? 'مصرف بابت ویرایش' : 'Usage') :
                             tx.type === 'initial_bonus' ? (isFa ? 'هدیه ثبت‌نام' : 'Signup Bonus') : tx.type}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-slate-400">
                          {tx.description || '-'}
                        </td>
                        <td className="py-3 px-4 font-mono text-slate-400 text-[11px]">
                          {tx.adminEmail || '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

      </main>

      {/* Custom Recharge Modal */}
      {selectedUserForRecharge && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-3 animate-in fade-in">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-md shadow-2xl p-5 overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400">
                  <Coins className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold text-white">
                  {isFa ? 'شارژ دلخواه حساب کاربری' : 'Custom Credit Recharge'}
                </h3>
              </div>
              <button
                onClick={() => setSelectedUserForRecharge(null)}
                className="text-slate-400 hover:text-white p-1 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCustomRechargeSubmit} className="space-y-4">
              <div className="p-3 bg-slate-950 rounded-xl border border-slate-800">
                <span className="text-xs text-slate-400 block">{isFa ? 'کاربر دریافت‌کننده:' : 'Target User:'}</span>
                <span className="text-xs font-bold text-white font-mono">{selectedUserForRecharge.email}</span>
                <span className="text-[11px] text-amber-400 block mt-1">
                  {isFa 
                    ? `موجودی فعلی: ${selectedUserForRecharge.credits} کوین (معادل ${Math.floor(selectedUserForRecharge.credits / 5)} استیکر)` 
                    : `Current Balance: ${selectedUserForRecharge.credits} Coins (≈ ${Math.floor(selectedUserForRecharge.credits / 5)} stickers)`}
                </span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  {isFa ? 'تعداد کوین شارژ (هر ۵ کوین = ۱ استیکر):' : 'Coins Amount (5 coins = 1 sticker):'}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    required
                    value={rechargeAmount}
                    onChange={(e) => setRechargeAmount(Number(e.target.value))}
                    className="w-full bg-slate-950 border border-slate-700 focus:border-amber-500 text-amber-300 text-sm font-bold px-3 py-2 rounded-xl focus:outline-hidden"
                  />
                  <span className="text-xs text-slate-400 shrink-0">{isFa ? 'کوین' : 'Coins'}</span>
                </div>
                <span className="text-[10px] text-slate-400 mt-1 block font-mono">
                  {isFa 
                    ? `معادل ${rechargeAmount > 0 ? Math.floor(rechargeAmount / 5) : 0} استیکر کامل تلگرام` 
                    : `≈ ${rechargeAmount > 0 ? Math.floor(rechargeAmount / 5) : 0} Telegram stickers`}
                </span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  {isFa ? 'توضیحات یا یادداشت (دلیل شارژ):' : 'Audit Note / Reason:'}
                </label>
                <input
                  type="text"
                  value={rechargeNote}
                  onChange={(e) => setRechargeNote(e.target.value)}
                  placeholder={isFa ? 'مثال: پرداخت دستی یا هدیه تشویقی' : 'e.g., Manual payment or loyalty bonus'}
                  className="w-full bg-slate-950 border border-slate-700 focus:border-amber-500 text-slate-100 text-xs px-3 py-2 rounded-xl focus:outline-hidden"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setSelectedUserForRecharge(null)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold rounded-xl"
                >
                  {isFa ? 'انصراف' : 'Cancel'}
                </button>

                <button
                  type="submit"
                  disabled={isSubmittingRecharge}
                  className="px-5 py-2 bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-slate-950 text-xs font-extrabold rounded-xl shadow-lg transition cursor-pointer active:scale-95"
                >
                  {isSubmittingRecharge ? (isFa ? 'در حال ثبت...' : 'Processing...') : (isFa ? 'تایید و افزایش شارژ' : 'Confirm Recharge')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
