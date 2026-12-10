import React from 'react';
import {
  Activity,
  Hash,
  Moon,
  Sun,
  Volume2,
  VolumeX,
  Wallet,
  Wrench,
  X,
} from 'lucide-react';
import { useApp, type NavTab } from '../context/AppContext';

const TABS: Array<{ id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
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
  const initials =
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || '')
      .join('') || 'U';

  if (photoUrl && !imgFailed) {
    return (
      <div className="p-0.5 rounded-full bg-gradient-to-tr from-fuchsia-500 via-violet-500 to-cyan-400 shrink-0 shadow-sm shadow-violet-500/30">
        <img
          src={photoUrl}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className={`${sizeClass} rounded-full object-cover bg-white dark:bg-slate-900`}
        />
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className={`${sizeClass} rounded-full bg-gradient-to-br from-fuchsia-500 via-violet-600 to-cyan-500 text-white flex items-center justify-center font-display font-bold text-xs shadow-md shadow-violet-500/30 shrink-0`}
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
    soundEnabled,
    toggleSoundEnabled,
    telegramUser,
    currentUser,
    toasts,
  } = useApp();

  const fullName =
    [telegramUser?.first_name, telegramUser?.last_name].filter(Boolean).join(' ').trim() ||
    currentUser.display_name ||
    'Telegram User';

  const handleLabel = telegramUser?.username
    ? `@${telegramUser.username}`
    : telegramUser?.id
      ? `ID ${telegramUser.id}`
      : 'Session Active';

  return (
    <div className="relative min-h-screen bg-gradient-to-br from-[#f3eeff] via-[#eef6ff] to-[#fff0f8] dark:from-[#080416] dark:via-[#12082a] dark:to-[#071426] text-slate-900 dark:text-slate-100 flex flex-col lg:flex-row overflow-x-hidden">
      {/* Ambient Aurora Mesh Glows (works seamlessly in both Light & Dark mode) */}
      <div aria-hidden="true" className="fixed inset-0 pointer-events-none overflow-hidden z-0">
        <div className="absolute -top-24 -left-20 w-80 h-80 rounded-full bg-fuchsia-400/20 dark:bg-fuchsia-600/25 blur-3xl animate-aurora" />
        <div className="absolute top-1/3 -right-24 w-80 h-80 rounded-full bg-cyan-400/20 dark:bg-cyan-500/20 blur-3xl animate-aurora" />
        <div className="absolute -bottom-24 left-1/4 w-96 h-96 rounded-full bg-violet-400/20 dark:bg-violet-600/25 blur-3xl animate-aurora" />
      </div>

      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-violet-200/70 dark:border-white/10 bg-white/75 dark:bg-[#0f0823]/80 backdrop-blur-xl z-30">
        <div
          data-testid="sidebar-profile"
          className="px-5 py-5 border-b border-violet-200/60 dark:border-white/10 flex items-center gap-3"
        >
          <ProfileAvatar photoUrl={telegramUser?.photo_url} name={fullName} sizeClass="w-10 h-10" />
          <div className="min-w-0">
            <div className="font-display font-bold text-sm text-slate-900 dark:text-white truncate">
              {fullName}
            </div>
            <div className="text-xs text-slate-500 dark:text-violet-200/70 truncate">
              {handleLabel}
            </div>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1.5">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                data-testid={`nav-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-md shadow-violet-600/25'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-violet-500/10 dark:hover:bg-white/10'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-violet-200/60 dark:border-white/10">
          <div className="rounded-2xl bg-gradient-to-br from-violet-600/12 via-fuchsia-500/10 to-cyan-500/12 dark:from-violet-500/20 dark:via-fuchsia-500/15 dark:to-cyan-500/15 border border-violet-300/60 dark:border-white/15 p-3.5">
            <div className="text-xs text-slate-600 dark:text-violet-200/75 font-medium">Real Balance</div>
            <div className="text-xl font-bold font-mono-num text-slate-900 dark:text-white mt-0.5">
              ৳{currentUser.balance.toFixed(2)}
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Column */}
      <div className="relative z-10 flex-1 lg:pl-64 flex flex-col min-h-screen">
        {/* Safe-area friendly Top Header */}
        <header className="sticky top-0 z-20 bg-white/75 dark:bg-[#0f0823]/80 backdrop-blur-xl border-b border-violet-200/70 dark:border-white/10 px-4 sm:px-6 pb-3 tg-safe-top">
          <div className="max-w-5xl mx-auto flex items-center justify-between gap-3">
            {/* Top-Left: Profile Photo + Name + @username */}
            <div data-testid="header-profile" className="flex items-center gap-2.5 min-w-0">
              <div className="lg:hidden">
                <ProfileAvatar photoUrl={telegramUser?.photo_url} name={fullName} sizeClass="w-9 h-9" />
              </div>
              <div className="min-w-0">
                <div className="lg:hidden font-display font-bold text-sm text-slate-900 dark:text-white truncate leading-tight">
                  {fullName}
                </div>
                <div className="lg:hidden text-[11px] text-slate-500 dark:text-violet-200/70 truncate leading-tight mt-0.5">
                  {handleLabel}
                </div>

                <h1 className="hidden lg:block font-display font-bold text-lg tracking-tight truncate bg-gradient-to-r from-violet-700 via-fuchsia-600 to-cyan-600 dark:from-white dark:via-fuchsia-200 dark:to-cyan-200 bg-clip-text text-transparent">
                  {activeTab === 'numbers' && 'ULTRA SMS HUB · Numbers'}
                  {activeTab === 'traffic' && 'ULTRA SMS HUB · Live Traffic'}
                  {activeTab === 'tools' && 'ULTRA SMS HUB · Tools'}
                  {activeTab === 'wallet' && 'ULTRA SMS HUB · Wallet'}
                </h1>
              </div>
            </div>

            {/* Top-Right: Glowing Balance Pill + Sound Toggle + Theme Toggle */}
            <div className="flex items-center gap-2 shrink-0">
              <div
                data-testid="header-balance"
                className="font-mono-num text-xs sm:text-sm font-bold px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500/15 via-violet-500/15 to-fuchsia-500/15 dark:from-emerald-400/20 dark:via-violet-500/25 dark:to-fuchsia-500/20 text-violet-800 dark:text-white border border-violet-300/70 dark:border-fuchsia-400/35 shadow-sm shadow-violet-500/15"
              >
                ৳{currentUser.balance.toFixed(2)}
              </div>

              <button
                type="button"
                onClick={toggleSoundEnabled}
                aria-label={soundEnabled ? 'Mute OTP sound' : 'Enable OTP sound'}
                title={soundEnabled ? 'OTP Sound On' : 'OTP Sound Muted'}
                className="w-10 h-10 rounded-xl bg-white/70 dark:bg-white/8 border border-violet-200/80 dark:border-white/15 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-violet-50 dark:hover:bg-white/15 transition-colors cursor-pointer"
              >
                {soundEnabled ? <Volume2 className="w-4 h-4 text-violet-600 dark:text-fuchsia-400" /> : <VolumeX className="w-4 h-4" />}
              </button>

              <button
                type="button"
                data-testid="theme-toggle-btn"
                onClick={toggleDarkMode}
                aria-label="Toggle color theme"
                className="w-10 h-10 rounded-xl bg-white/70 dark:bg-white/8 border border-violet-200/80 dark:border-white/15 flex items-center justify-center text-slate-700 dark:text-amber-300 hover:bg-violet-50 dark:hover:bg-white/15 transition-colors cursor-pointer"
              >
                {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </header>

        {/* Active View Canvas */}
        <main className="flex-1 px-4 sm:px-6 py-5 pb-24 lg:pb-8">
          <div className="max-w-5xl mx-auto">{children}</div>
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar (4 clean colorful tabs) */}
      <nav
        aria-label="Primary mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/85 dark:bg-[#0f0823]/90 backdrop-blur-xl border-t border-violet-200/70 dark:border-white/10 pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-4 max-w-lg mx-auto">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                data-testid={`mobile-nav-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                className={`flex flex-col items-center justify-center min-h-[58px] gap-1 text-[11px] font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  active
                    ? 'text-violet-700 dark:text-fuchsia-300'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <span
                  className={`px-3 py-1 rounded-xl transition-all ${
                    active
                      ? 'bg-gradient-to-r from-violet-600/15 to-fuchsia-600/15 dark:from-violet-500/30 dark:to-fuchsia-500/30 shadow-xs'
                      : ''
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </span>
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Toast Stack */}
      {toasts.length > 0 && (
        <div className="fixed bottom-20 lg:bottom-5 right-4 z-40 flex flex-col gap-2 max-w-sm w-[calc(100%-2rem)] sm:w-80 pointer-events-none">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`pointer-events-auto flex items-start justify-between gap-2 rounded-xl px-4 py-3 text-xs font-semibold shadow-lg backdrop-blur-xl border ${
                t.kind === 'error'
                  ? 'bg-rose-50/95 dark:bg-rose-950/90 border-rose-300 dark:border-rose-700 text-rose-800 dark:text-rose-200'
                  : t.kind === 'success'
                    ? 'bg-emerald-50/95 dark:bg-emerald-950/90 border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-200'
                    : 'bg-white/95 dark:bg-slate-900/90 border-violet-200 dark:border-white/15 text-slate-800 dark:text-slate-200'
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
