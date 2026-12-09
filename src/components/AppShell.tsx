import React from 'react';
import {
  Activity,
  Hash,
  LogIn,
  LogOut,
  Moon,
  ShieldCheck,
  Sun,
  Wallet,
  Wrench,
  X,
} from 'lucide-react';
import { useApp, type NavTab } from '../context/AppContext';

const BASE_TABS: Array<{ id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'numbers', label: 'Numbers', icon: Hash },
  { id: 'traffic', label: 'Traffic', icon: Activity },
  { id: 'tools', label: 'Tools', icon: Wrench },
  { id: 'wallet', label: 'Wallet', icon: Wallet },
];

function ProfileAvatar({
  photoUrl,
  name,
  sizeClass = 'w-9 h-9',
}: {
  photoUrl?: string;
  name: string;
  sizeClass?: string;
}) {
  const [imgFailed, setImgFailed] = React.useState(false);
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'TG';

  if (photoUrl && !imgFailed) {
    return (
      <img
        src={photoUrl}
        alt={name}
        onError={() => setImgFailed(true)}
        className={`${sizeClass} rounded-full object-cover ring-2 ring-sky-500/20 shrink-0`}
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      className={`${sizeClass} rounded-full bg-gradient-to-br from-sky-500 to-blue-600 text-white flex items-center justify-center font-display font-bold text-xs shadow-xs shrink-0`}
    >
      {initials}
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    activeTab,
    setActiveTab,
    darkMode,
    toggleDarkMode,
    telegramUser,
    firebaseUser,
    isAdmin,
    adminAuthModalOpen,
    setAdminAuthModalOpen,
    signInWithGoogle,
    signOutUser,
    currentUser,
    publicConfig,
    toasts,
    busyAction,
  } = useApp();

  const tabs = isAdmin
    ? [...BASE_TABS, { id: 'admin' as NavTab, label: 'Admin', icon: ShieldCheck }]
    : BASE_TABS;

  const fullName =
    [telegramUser?.first_name, telegramUser?.last_name].filter(Boolean).join(' ').trim() ||
    currentUser.display_name ||
    'Telegram User';

  const handleLabel = telegramUser?.username
    ? `@${telegramUser.username}`
    : `ID ${telegramUser?.id || currentUser.user_id}`;

  return (
    <div className="min-h-screen bg-[#F5F7FA] dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 flex flex-col lg:flex-row">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-200/70 dark:border-slate-800/80 bg-white dark:bg-[#111827] z-30">
        <div
          data-testid="sidebar-profile"
          className="px-5 py-5 border-b border-slate-200/70 dark:border-slate-800/80 flex items-center gap-3"
        >
          <ProfileAvatar photoUrl={telegramUser?.photo_url} name={fullName} sizeClass="w-10 h-10" />
          <div className="min-w-0">
            <div className="font-display font-bold text-sm text-slate-900 dark:text-white truncate">
              {fullName}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {handleLabel}
            </div>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                data-testid={`nav-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200/70 dark:border-slate-800/80 space-y-3">
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3.5">
            <div className="text-xs text-slate-500 dark:text-slate-400">Balance</div>
            <div className="text-xl font-bold font-mono-num text-slate-900 dark:text-white mt-0.5">
              ৳{currentUser.balance.toFixed(2)}
            </div>
          </div>

          {(publicConfig.otp_link || publicConfig.support_link) && (
            <div className="flex items-center gap-2 text-xs">
              {publicConfig.otp_link && (
                <a
                  href={publicConfig.otp_link}
                  target="_blank"
                  rel="noreferrer"
                  className="flex-1 text-center py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 font-medium text-slate-700 dark:text-slate-300 transition-colors"
                >
                  OTP Group
                </a>
              )}
              {publicConfig.support_link && (
                <a
                  href={publicConfig.support_link}
                  target="_blank"
                  rel="noreferrer"
                  className="flex-1 text-center py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 font-medium text-slate-700 dark:text-slate-300 transition-colors"
                >
                  Support
                </a>
              )}
            </div>
          )}
        </div>
      </aside>

      {/* Main Content Column */}
      <div className="flex-1 lg:pl-64 flex flex-col min-h-screen">
        {/* Clean Telegram-Native Top Header */}
        <header className="sticky top-0 z-20 bg-white/90 dark:bg-[#111827]/90 backdrop-blur-md border-b border-slate-200/70 dark:border-slate-800/80 px-4 sm:px-6 py-3">
          <div className="max-w-5xl mx-auto flex items-center justify-between gap-3">
            {/* Top-Left: Profile Photo + Name + @username (mobile) / Page Title (desktop) */}
            <div data-testid="header-profile" className="flex items-center gap-2.5 min-w-0">
              <div className="lg:hidden">
                <ProfileAvatar photoUrl={telegramUser?.photo_url} name={fullName} sizeClass="w-9 h-9" />
              </div>
              <div className="min-w-0">
                <div className="lg:hidden font-display font-bold text-sm text-slate-900 dark:text-white truncate leading-tight">
                  {fullName}
                </div>
                <div className="lg:hidden text-[11px] text-slate-500 dark:text-slate-400 truncate leading-tight mt-0.5">
                  {handleLabel}
                </div>

                <h1 className="hidden lg:block font-display font-bold text-lg tracking-tight truncate">
                  {activeTab === 'numbers' && 'Get Numbers'}
                  {activeTab === 'traffic' && 'Live Traffic & Top Users'}
                  {activeTab === 'tools' && 'Tools'}
                  {activeTab === 'wallet' && 'Wallet & Profile'}
                  {activeTab === 'admin' && 'Admin Panel'}
                </h1>
              </div>
            </div>

            {/* Top-Right: Crisp Balance Pill + Theme Toggle + Optional Admin SignOut */}
            <div className="flex items-center gap-2 shrink-0">
              <div
                data-testid="header-balance"
                className="font-mono-num text-xs sm:text-sm font-bold px-3 py-1.5 rounded-xl bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-200/60 dark:border-sky-500/20"
              >
                ৳{currentUser.balance.toFixed(2)}
              </div>

              <button
                type="button"
                onClick={toggleDarkMode}
                aria-label="Toggle color theme"
                className="w-9 h-9 rounded-xl border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>

              {isAdmin && firebaseUser && (
                <button
                  type="button"
                  onClick={signOutUser}
                  title="Sign out Admin"
                  aria-label="Sign out Admin"
                  className="w-9 h-9 rounded-xl border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Active View Canvas */}
        <main className="flex-1 px-4 sm:px-6 py-5 pb-24 lg:pb-8">
          <div className="max-w-5xl mx-auto">{children}</div>
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Primary mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-[#111827]/95 backdrop-blur-md border-t border-slate-200/80 dark:border-slate-800 pb-[env(safe-area-inset-bottom)]"
      >
        <div className={`grid ${isAdmin ? 'grid-cols-5' : 'grid-cols-4'} max-w-lg mx-auto`}>
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                data-testid={`mobile-nav-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                className={`flex flex-col items-center justify-center min-h-[58px] gap-1 text-[11px] font-medium transition-colors cursor-pointer ${
                  active
                    ? 'text-sky-600 dark:text-sky-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Discreet Admin Verification Modal (only opens via ?admin=1 or #admin) */}
      {adminAuthModalOpen && !isAdmin && (
        <div
          data-testid="admin-auth-modal"
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-display font-bold text-base">
                <ShieldCheck className="w-5 h-5 text-sky-600 dark:text-sky-400" />
                <span>Admin Verification</span>
              </div>
              <button
                type="button"
                aria-label="Close admin prompt"
                onClick={() => setAdminAuthModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Sign in with your authorized owner account to unlock the Admin Panel outside Telegram.
            </p>
            <button
              type="button"
              disabled={busyAction === 'auth'}
              onClick={signInWithGoogle}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50"
            >
              <LogIn className="w-4 h-4" />
              {busyAction === 'auth' ? 'Signing in...' : 'Continue with Google'}
            </button>
          </div>
        </div>
      )}

      {/* Toast Stack */}
      {toasts.length > 0 && (
        <div className="fixed bottom-20 lg:bottom-5 right-4 z-40 flex flex-col gap-2 max-w-sm w-[calc(100%-2rem)] sm:w-80 pointer-events-none">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`pointer-events-auto flex items-start justify-between gap-2 rounded-xl px-4 py-3 text-xs font-medium shadow-lg border ${
                t.kind === 'error'
                  ? 'bg-rose-50 dark:bg-rose-950 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
                  : t.kind === 'success'
                    ? 'bg-emerald-50 dark:bg-emerald-950 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200'
              }`}
            >
              <span>{t.text}</span>
              <X className="w-3.5 h-3.5 opacity-60 shrink-0 mt-0.5" />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
