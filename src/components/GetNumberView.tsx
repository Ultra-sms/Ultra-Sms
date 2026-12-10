import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  Copy,
  Flame,
  Hash,
  MessageSquareDot,
  RefreshCw,
  Scissors,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { cleanPhoneDigits, getFlagInfoFromNum, getServiceDisplayInfo } from '../utils/botLogic';
import { ServiceLogo, getServiceTheme } from './ServiceLogo';
import type { LiveOtpItem } from '../types/bot';

const FEATURED_SERVICES = [
  'WHATSAPP',
  'FACEBOOK',
  'TELEGRAM',
  'GOOGLE',
  'INSTAGRAM',
  'TIKTOK',
  'BINANCE',
  'APPLE',
  'AMAZON',
  'SMS',
];

function doesOtpMatchNumber(otpCleanNum: string, targetRaw: string): boolean {
  if (!otpCleanNum || !targetRaw) return false;
  if (otpCleanNum === targetRaw) return true;
  const suffixA = targetRaw.slice(-8);
  const suffixB = otpCleanNum.slice(-8);
  return (
    (suffixA.length >= 7 && otpCleanNum.endsWith(suffixA)) ||
    (suffixB.length >= 7 && targetRaw.endsWith(suffixB))
  );
}

function AnimatedCopyButton({
  value,
  label = 'Copy',
  copiedLabel = 'Copied',
  testId,
  variant = 'primary',
  onCopied,
}: {
  value: string;
  label?: string;
  copiedLabel?: string;
  testId?: string;
  variant?: 'primary' | 'subtle';
  onCopied: (val: string) => void;
}) {
  const [copied, setCopied] = useState(false);

  const handleClick = async () => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      // Fallback if clipboard API is restricted
    }
    setCopied(true);
    onCopied(value);
    setTimeout(() => setCopied(false), 1800);
  };

  const baseClass =
    variant === 'primary'
      ? copied
        ? 'bg-emerald-600 text-white shadow-md shadow-emerald-500/35'
        : 'bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white shadow-md shadow-emerald-500/30'
      : copied
        ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-400/50'
        : 'bg-violet-500/10 dark:bg-white/10 hover:bg-violet-600 hover:text-white text-slate-700 dark:text-slate-100 border border-violet-300/50 dark:border-white/15';

  return (
    <motion.button
      type="button"
      data-testid={testId}
      whileTap={{ scale: 0.92 }}
      animate={{ scale: copied ? [1, 1.07, 1] : 1 }}
      transition={{ duration: 0.22 }}
      onClick={handleClick}
      className={`inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[40px] rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 ${baseClass}`}
    >
      {copied ? (
        <>
          <Check className="w-3.5 h-3.5" />
          <span>{copiedLabel}</span>
        </>
      ) : (
        <>
          <Copy className="w-3.5 h-3.5" />
          <span>{label}</span>
        </>
      )}
    </motion.button>
  );
}

export function GetNumberView() {
  const {
    settings,
    hotRanges,
    feedLoading,
    refreshLiveFeed,
    activeSession,
    liveOtps,
    isPollingOtp,
    pollLiveOtpsNow,
    soundEnabled,
    busyAction,
    acquireNumbersFromRange,
    toggleCcOnSession,
    expireActiveSession,
    pushToast,
    triggerHaptic,
  } = useApp();

  const [selectedService, setSelectedService] = useState<string>('WHATSAPP');
  const [rangeInput, setRangeInput] = useState<string>('');
  const [pullingRange, setPullingRange] = useState<string | null>(null);

  const visibleHotRanges = useMemo(() => hotRanges.slice(0, 10), [hotRanges]);

  const handleCopiedToast = (val: string) => {
    triggerHaptic('success');
    pushToast('success', `Copied ${val}`);
  };

  const handleRangeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const digits = cleanPhoneDigits(rangeInput);
    if (digits.length < 3 || digits.length > 10) {
      pushToast('error', 'Enter 3 to 10 range digits (e.g. 26134, 88017).');
      return;
    }
    setPullingRange(digits);
    try {
      await acquireNumbersFromRange({
        range: digits,
        service: selectedService,
      });
    } finally {
      setPullingRange(null);
    }
  };

  const handleHotRangePull = async (range: string, service: string) => {
    setRangeInput(range);
    setSelectedService(service);
    setPullingRange(range);
    try {
      await acquireNumbersFromRange({
        range,
        service,
      });
    } finally {
      setPullingRange(null);
    }
  };

  const activeFlagMeta = activeSession
    ? getFlagInfoFromNum(activeSession.numbers[0]?.raw || activeSession.range_query || '')
    : null;

  return (
    <div className="space-y-5">
      {/* Active Pulled Numbers Dashboard with Inline OTP directly beneath each number */}
      {activeSession && (
        <section
          data-testid="active-number-card"
          className="aurora-glass rounded-3xl p-4 sm:p-5 space-y-4 relative overflow-hidden"
        >
          {/* Colorful top gradient accent strip */}
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-violet-500 via-fuchsia-500 to-cyan-400"
          />

          {/* Session Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-violet-200/60 dark:border-white/10">
            <div className="flex items-center gap-3 min-w-0">
              <span className="text-3xl leading-none animate-flag-wave shrink-0">
                {activeFlagMeta?.char || '🌍'}
              </span>
              <ServiceLogo service={activeSession.service} size="sm" animate withTile />
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white truncate">
                  <span>{activeSession.country}</span>
                  <span className="text-xs font-semibold text-violet-600 dark:text-fuchsia-300">
                    {getServiceTheme(activeSession.service).label}
                  </span>
                </div>
                <div className="text-xs text-slate-500 dark:text-violet-200/70 font-mono-num">
                  Range {activeSession.range_query} · ৳{activeSession.rate} / OTP
                  {activeSession.cc_removed ? ' · CC Stripped' : ''}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                data-testid="refresh-otp-inbox-btn"
                onClick={() => pollLiveOtpsNow()}
                title="Check SMS now"
                aria-label="Check SMS now"
                className="inline-flex items-center gap-1 px-3 min-h-[38px] rounded-xl text-xs font-semibold bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-400/40 hover:bg-emerald-500/20 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isPollingOtp ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">Check OTP</span>
              </button>
              <button
                type="button"
                data-testid="toggle-cc-btn"
                onClick={toggleCcOnSession}
                className="inline-flex items-center gap-1 px-3 min-h-[38px] rounded-xl text-xs font-semibold border border-violet-200/80 dark:border-white/15 bg-white/60 dark:bg-white/5 hover:bg-violet-50 dark:hover:bg-white/10 cursor-pointer"
              >
                <Scissors className="w-3.5 h-3.5" />
                {activeSession.cc_removed ? 'Add CC' : 'No CC'}
              </button>
              <button
                type="button"
                onClick={expireActiveSession}
                title="Clear active numbers"
                aria-label="Clear active numbers"
                className="w-9 h-9 rounded-xl flex items-center justify-center text-rose-600 dark:text-rose-400 hover:bg-rose-500/15 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Individual Number Cards — OTP & Copy OTP appear directly underneath each number */}
          <div className="space-y-3" data-testid="live-otp-inbox">
            {activeSession.numbers.map((item) => {
              const displayVal = activeSession.cc_removed ? item.stripped : `+${item.raw}`;
              const copyTarget = activeSession.cc_removed ? item.stripped : item.raw;
              const numFlag = getFlagInfoFromNum(item.raw);
              const matchedOtps: LiveOtpItem[] = liveOtps.filter((m) =>
                doesOtpMatchNumber(m.cleanNumber, item.raw),
              );

              return (
                <div
                  key={item.raw}
                  data-testid={`number-slot-${item.raw}`}
                  className={`rounded-2xl p-3.5 border transition-all ${
                    matchedOtps.length > 0
                      ? 'bg-gradient-to-br from-emerald-500/10 via-white/75 to-cyan-500/10 dark:from-emerald-500/15 dark:via-[#161233]/90 dark:to-cyan-500/12 border-emerald-400/60 dark:border-emerald-400/45 shadow-md shadow-emerald-500/15'
                      : 'bg-white/65 dark:bg-white/[0.04] border-violet-200/70 dark:border-white/12'
                  }`}
                >
                  {/* Top Row: Number + Copy Number Button */}
                  <div className="flex items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-xl leading-none animate-flag-wave shrink-0">
                        {numFlag.char}
                      </span>
                      <span className="font-mono-num text-base sm:text-lg font-extrabold tracking-tight text-slate-900 dark:text-white truncate">
                        {displayVal}
                      </span>
                    </div>

                    <AnimatedCopyButton
                      value={copyTarget}
                      label="Copy"
                      testId={`copy-number-${item.raw}`}
                      variant="subtle"
                      onCopied={handleCopiedToast}
                    />
                  </div>

                  {/* Directly Underneath: Matching OTP + Copy OTP Button */}
                  <div className="mt-3 pt-2.5 border-t border-slate-200/70 dark:border-white/10">
                    {matchedOtps.length === 0 ? (
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-violet-200/70 py-1">
                        <div className="flex items-center gap-2">
                          <span className="relative flex h-2 w-2">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                          </span>
                          <MessageSquareDot className="w-3.5 h-3.5 text-violet-500 dark:text-fuchsia-400" />
                          <span>Waiting for OTP SMS on this number...</span>
                        </div>
                        {soundEnabled ? (
                          <Volume2 className="w-3.5 h-3.5 text-violet-500 dark:text-fuchsia-400 shrink-0" />
                        ) : (
                          <VolumeX className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        )}
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <AnimatePresence initial={false}>
                          {matchedOtps.map((msg) => (
                            <motion.div
                              key={msg.id}
                              data-testid={`live-otp-item-${msg.cleanNumber}`}
                              initial={{ opacity: 0, y: 8, scale: 0.97 }}
                              animate={{ opacity: 1, y: 0, scale: 1 }}
                              exit={{ opacity: 0, scale: 0.96 }}
                              transition={{ type: 'spring', stiffness: 360, damping: 24 }}
                              className="rounded-xl bg-white/90 dark:bg-[#0d192b]/90 border border-emerald-400/55 dark:border-emerald-400/40 p-3 shadow-xs space-y-2"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2.5">
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <ServiceLogo service={msg.service} size="sm" animate withTile />
                                  <div className="min-w-0">
                                    <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                                      {getServiceTheme(msg.service).label} OTP
                                    </div>
                                    <div
                                      data-testid="live-otp-code"
                                      className="font-mono-num text-2xl sm:text-3xl font-extrabold tracking-wider text-emerald-600 dark:text-emerald-300 leading-tight"
                                    >
                                      {msg.otp || 'SMS'}
                                    </div>
                                  </div>
                                </div>

                                {msg.otp && (
                                  <AnimatedCopyButton
                                    value={msg.otp}
                                    label="Copy OTP"
                                    copiedLabel="Copied!"
                                    testId={`copy-otp-${msg.otp}`}
                                    variant="primary"
                                    onCopied={handleCopiedToast}
                                  />
                                )}
                              </div>

                              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed break-words">
                                {msg.text}
                              </p>
                            </motion.div>
                          ))}
                        </AnimatePresence>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-between pt-1">
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              disabled={busyAction === 'get_number'}
              onClick={() =>
                acquireNumbersFromRange({
                  range: activeSession.range_query || '',
                  service: activeSession.service,
                })
              }
              className="inline-flex items-center gap-1.5 px-4 min-h-[40px] rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-700 hover:to-fuchsia-700 text-white text-xs font-bold shadow-md shadow-violet-600/25 cursor-pointer disabled:opacity-50"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {busyAction === 'get_number' ? 'Pulling...' : 'Get Again'}
            </motion.button>
            <span className="text-[11px] font-mono-num text-slate-500 dark:text-violet-200/70">
              Real-time sync · 2s
            </span>
          </div>
        </section>
      )}

      {/* Colorful Instant Range Pull Card with Real Animated Brand Logos */}
      <section className="aurora-glass rounded-3xl p-4 sm:p-5 space-y-4 relative overflow-hidden">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display font-extrabold text-base sm:text-lg text-slate-900 dark:text-white flex items-center gap-2">
              <span className="w-7 h-7 rounded-xl bg-gradient-to-br from-violet-600 to-fuchsia-600 text-white flex items-center justify-center shadow-sm shadow-violet-500/30">
                <Zap className="w-4 h-4" />
              </span>
              <span>Instant Range Pull</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-violet-200/75 mt-1">
              Choose a service & enter range digits, or tap any hot range below · ৳{settings.otp_reward} / OTP
            </p>
          </div>
        </div>

        {/* Animated Real Brand Logo Grid (WhatsApp, Facebook, Telegram, Google, Instagram, TikTok, Binance, Apple, Amazon, All/SMS) */}
        <div className="grid grid-cols-5 gap-1.5 sm:gap-2.5">
          {FEATURED_SERVICES.map((svc) => {
            const theme = getServiceTheme(svc);
            const active = selectedService === svc;
            return (
              <motion.button
                key={svc}
                type="button"
                whileTap={{ scale: 0.93 }}
                data-testid={`service-chip-${svc}`}
                onClick={() => {
                  triggerHaptic('light');
                  setSelectedService(svc);
                }}
                className={`flex flex-col items-center justify-center gap-1.5 py-2 px-0.5 sm:px-1 rounded-2xl border transition-all cursor-pointer ${
                  active
                    ? 'bg-gradient-to-b from-violet-500/18 to-fuchsia-500/15 dark:from-violet-500/30 dark:to-fuchsia-500/25 border-violet-500 dark:border-fuchsia-400 shadow-md shadow-violet-500/20'
                    : 'bg-white/55 dark:bg-white/[0.04] border-violet-200/60 dark:border-white/10 hover:border-violet-400/70'
                }`}
              >
                <ServiceLogo service={svc} size="md" withTile animate active={active} />
                <span
                  className={`text-[9.5px] sm:text-[11px] font-semibold tracking-tight leading-tight text-center truncate max-w-full ${
                    active ? 'text-violet-700 dark:text-white' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {theme.label}
                </span>
              </motion.button>
            );
          })}
        </div>

        {/* Range Input + Gradient Submit */}
        <form onSubmit={handleRangeSubmit} className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Hash className="w-4 h-4 text-violet-500 dark:text-fuchsia-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              inputMode="numeric"
              value={rangeInput}
              onChange={(e) => setRangeInput(e.target.value)}
              placeholder="Enter Range (e.g. 26134, 225015, 88017)"
              data-testid="range-search-input"
              className="w-full pl-10 pr-4 min-h-[46px] rounded-xl border border-violet-200/80 dark:border-white/15 bg-white/80 dark:bg-[#0b071b]/80 text-sm font-mono-num text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-fuchsia-500"
            />
          </div>
          <motion.button
            type="submit"
            whileTap={{ scale: 0.96 }}
            disabled={busyAction === 'get_number'}
            data-testid="range-search-submit"
            className="px-6 min-h-[46px] rounded-xl bg-gradient-to-r from-violet-600 via-fuchsia-600 to-pink-600 hover:from-violet-700 hover:to-pink-700 text-white font-bold text-sm shadow-lg shadow-fuchsia-600/25 transition-all cursor-pointer disabled:opacity-50 shrink-0"
          >
            {busyAction === 'get_number' && !pullingRange ? 'Pulling...' : 'Get Number'}
          </motion.button>
        </form>
      </section>

      {/* Top 5-10 Live Hot OTP Ranges with Waving Flags + Real Service Logos */}
      <section
        data-testid="hot-ranges-section"
        className="aurora-glass rounded-3xl overflow-hidden"
      >
        <div className="px-4 sm:px-5 py-3.5 border-b border-violet-200/60 dark:border-white/10 flex items-center justify-between gap-2 bg-gradient-to-r from-violet-500/8 via-fuchsia-500/8 to-cyan-500/8">
          <div className="flex items-center gap-2">
            <Flame className="w-4 h-4 text-orange-500" />
            <h2 className="font-display font-bold text-base text-slate-900 dark:text-white">
              Hot OTP Ranges
            </h2>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Live
            </span>
          </div>

          <button
            type="button"
            onClick={() => refreshLiveFeed()}
            aria-label="Refresh hot ranges"
            className="p-2 rounded-xl text-slate-500 dark:text-slate-300 hover:text-violet-600 hover:bg-violet-500/10 transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${feedLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {feedLoading && visibleHotRanges.length === 0 ? (
          <div className="divide-y divide-violet-200/40 dark:divide-white/10">
            {Array.from({ length: 5 }).map((_, idx) => (
              <div key={idx} className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 animate-pulse">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-violet-200/60 dark:bg-white/10" />
                  <div className="space-y-1.5">
                    <div className="w-32 h-3.5 rounded bg-violet-200/60 dark:bg-white/10" />
                    <div className="w-24 h-3 rounded bg-violet-100/60 dark:bg-white/5" />
                  </div>
                </div>
                <div className="w-24 h-9 rounded-xl bg-violet-200/60 dark:bg-white/10" />
              </div>
            ))}
          </div>
        ) : visibleHotRanges.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400 space-y-2">
            <p>Waiting for live panel ranges right now.</p>
            <button
              type="button"
              onClick={() => refreshLiveFeed()}
              className="inline-flex items-center gap-1.5 px-4 min-h-[40px] rounded-xl bg-violet-500/10 text-xs font-semibold text-violet-700 dark:text-violet-200 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh Feed
            </button>
          </div>
        ) : (
          <div className="divide-y divide-violet-200/45 dark:divide-white/10">
            {visibleHotRanges.map((bucket) => {
              const flag = getFlagInfoFromNum(bucket.range);
              const svc = getServiceDisplayInfo(bucket.service);
              const isPullingThis = busyAction === 'get_number' && pullingRange === bucket.range;

              return (
                <div
                  key={`${bucket.service}_${bucket.range}`}
                  data-testid={`hot-range-row-${bucket.range}`}
                  className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-violet-500/5 dark:hover:bg-white/[0.04] transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="text-2xl sm:text-[28px] leading-none shrink-0 animate-flag-wave"
                      aria-hidden="true"
                    >
                      {flag.char}
                    </span>
                    <ServiceLogo service={bucket.service} size="sm" animate />
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-slate-900 dark:text-white truncate flex items-center gap-1.5">
                        <span className="truncate">{flag.name}</span>
                        <span className="text-slate-300 dark:text-white/25 shrink-0">·</span>
                        <span className="text-violet-600 dark:text-fuchsia-300 text-xs shrink-0 truncate max-w-[100px]">
                          {svc.name}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 dark:text-violet-200/70 mt-0.5 font-mono-num flex items-center gap-1.5 whitespace-nowrap">
                        <span>{bucket.range}</span>
                        <span>·</span>
                        <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                          {bucket.hits} hits
                        </span>
                      </div>
                    </div>
                  </div>

                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.94 }}
                    disabled={busyAction === 'get_number'}
                    data-testid={`hot-range-pull-${bucket.range}`}
                    onClick={() => handleHotRangePull(bucket.range, bucket.service)}
                    className="px-3.5 sm:px-4 min-h-[40px] rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-700 hover:to-fuchsia-700 text-white text-xs font-bold shadow-sm shadow-violet-600/25 transition-all cursor-pointer disabled:opacity-50 shrink-0 whitespace-nowrap"
                  >
                    {isPullingThis ? 'Pulling...' : 'Get Number'}
                  </motion.button>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
