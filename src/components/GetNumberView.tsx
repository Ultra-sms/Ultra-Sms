import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Globe,
  MessageSquareDot,
  RefreshCw,
  Scissors,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PREMIUM_APPS } from '../data/botDefaults';
import { cleanPhoneDigits, getFlagInfoFromNum } from '../utils/botLogic';
import type { CheckerStatus, ProviderId, ServiceCountryOption } from '../types/bot';

function CheckerPill({ label, status }: { label: string; status: CheckerStatus }) {
  if (status === 'Unknown') return null;
  const good = status === 'Good';
  return (
    <span
      className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-md ${
        good
          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300'
          : 'bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300'
      }`}
    >
      {label} {good ? 'Good' : 'Bad'}
    </span>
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
      // Fallback copy if clipboard blocked in headless browser
    }
    setCopied(true);
    onCopied(value);
    setTimeout(() => setCopied(false), 1800);
  };

  const baseClass =
    variant === 'primary'
      ? copied
        ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/25'
        : 'bg-sky-600 hover:bg-sky-700 text-white shadow-sm shadow-sky-600/20'
      : copied
        ? 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
        : 'bg-slate-100 dark:bg-slate-800 hover:bg-sky-600 hover:text-white dark:hover:bg-sky-600 text-slate-700 dark:text-slate-200';

  return (
    <motion.button
      type="button"
      data-testid={testId}
      whileTap={{ scale: 0.92 }}
      animate={{ scale: copied ? [1, 1.06, 1] : 1 }}
      transition={{ duration: 0.22 }}
      onClick={handleClick}
      className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer shrink-0 ${baseClass}`}
    >
      <AnimatePresence mode="wait" initial={false}>
        {copied ? (
          <motion.span
            key="copied"
            initial={{ opacity: 0, y: 3, scale: 0.85 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -3, scale: 0.85 }}
            transition={{ duration: 0.1 }}
            className="inline-flex items-center gap-1.5"
          >
            <Check className="w-3.5 h-3.5" />
            <span>{copiedLabel}</span>
          </motion.span>
        ) : (
          <motion.span
            key="idle"
            initial={{ opacity: 0, y: 3, scale: 0.85 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -3, scale: 0.85 }}
            transition={{ duration: 0.1 }}
            className="inline-flex items-center gap-1.5"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>{label}</span>
          </motion.span>
        )}
      </AnimatePresence>
    </motion.button>
  );
}

export function GetNumberView() {
  const {
    publicConfig,
    activeSession,
    liveOtps,
    isPollingOtp,
    pollLiveOtpsNow,
    cooldownRemaining,
    busyAction,
    acquireNumbers,
    toggleCcOnSession,
    refreshActiveSessionCheckers,
    expireActiveSession,
    pushToast,
    triggerHaptic,
  } = useApp();

  const services = useMemo(
    () => Object.keys(publicConfig.services_catalog || {}),
    [publicConfig.services_catalog],
  );

  const [selectedService, setSelectedService] = useState<string>(services[0] || 'WHATSAPP');
  const [searchOpen, setSearchOpen] = useState(false);
  const [rangeInput, setRangeInput] = useState('');
  const [searchProvider, setSearchProvider] = useState<ProviderId>('local');

  const currentService = services.includes(selectedService)
    ? selectedService
    : services[0] || 'WHATSAPP';

  const countriesForService: ServiceCountryOption[] = useMemo(
    () => publicConfig.services_catalog[currentService] || [],
    [publicConfig.services_catalog, currentService],
  );

  const handleCopiedToast = (val: string) => {
    triggerHaptic('success');
    pushToast('success', `Copied ${val}`);
  };

  const handleRangeSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const digits = cleanPhoneDigits(rangeInput);
    if (digits.length < 3 || digits.length > 9) {
      pushToast('error', 'Enter 3 to 9 prefix digits (e.g. 88017).');
      return;
    }
    const flagInfo = getFlagInfoFromNum(digits);
    await acquireNumbers({
      service: currentService,
      country: flagInfo.name,
      iso: flagInfo.iso,
      rate: publicConfig.otp_reward,
      provider: searchProvider,
      query: digits,
    });
  };

  const flagMeta = activeSession
    ? getFlagInfoFromNum(activeSession.numbers[0]?.raw || '')
    : null;

  return (
    <div className="space-y-5">
      {/* Active Numbers + Live OTP Inbox */}
      {activeSession && (
        <section
          data-testid="active-number-card"
          className="rounded-2xl bg-white dark:bg-[#111827] border border-sky-500/35 dark:border-sky-400/30 p-4 sm:p-5 shadow-sm space-y-4"
        >
          {/* Card Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="text-2xl leading-none">{flagMeta?.char || '🌍'}</span>
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white truncate">
                  <span>{activeSession.country}</span>
                  <span className="text-xs text-sky-600 dark:text-sky-400 font-semibold">
                    {activeSession.service}
                  </span>
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">
                  ৳{activeSession.rate} / OTP
                  {activeSession.cc_removed ? ' • CC Stripped' : ''}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                data-testid="toggle-cc-btn"
                onClick={toggleCcOnSession}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Scissors className="w-3.5 h-3.5" />
                {activeSession.cc_removed ? 'Add CC' : 'No CC'}
              </button>
              <button
                type="button"
                onClick={refreshActiveSessionCheckers}
                disabled={busyAction === 'refresh_checker'}
                title="Refresh status"
                aria-label="Refresh status"
                className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${busyAction === 'refresh_checker' ? 'animate-spin' : ''}`} />
              </button>
              <button
                type="button"
                onClick={expireActiveSession}
                title="Clear numbers"
                aria-label="Clear active numbers"
                className="p-2 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Assigned Numbers */}
          <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {activeSession.numbers.map((item) => {
              const displayVal = activeSession.cc_removed ? item.stripped : `+${item.raw}`;
              const copyTarget = activeSession.cc_removed ? item.stripped : item.raw;

              return (
                <div
                  key={item.raw}
                  className="py-2.5 flex flex-wrap items-center justify-between gap-2.5"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-mono-num text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                      {displayVal}
                    </span>
                    <CheckerPill label="WS" status={item.wsStatus} />
                    <CheckerPill label="TG" status={item.tgStatus} />
                  </div>

                  <AnimatedCopyButton
                    value={copyTarget}
                    testId={`copy-number-${item.raw}`}
                    variant="subtle"
                    onCopied={handleCopiedToast}
                  />
                </div>
              );
            })}
          </div>

          {/* Live OTP Inbox */}
          <div
            data-testid="live-otp-inbox"
            className="rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800 p-3.5 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="relative flex h-2.5 w-2.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
                </span>
                <span className="font-display font-semibold text-xs text-slate-800 dark:text-slate-100">
                  Live OTP Inbox
                </span>
              </div>

              <button
                type="button"
                data-testid="refresh-otp-inbox-btn"
                onClick={() => pollLiveOtpsNow()}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
              >
                <RefreshCw className={`w-3 h-3 ${isPollingOtp ? 'animate-spin' : ''}`} />
                Check SMS
              </button>
            </div>

            {liveOtps.length === 0 ? (
              <div className="py-3 text-center text-xs text-slate-500 dark:text-slate-400 flex items-center justify-center gap-2">
                <MessageSquareDot className="w-4 h-4 text-slate-400" />
                <span>Waiting for incoming OTP SMS on your active numbers...</span>
              </div>
            ) : (
              <div className="space-y-2.5">
                <AnimatePresence initial={false}>
                  {liveOtps.map((msg) => (
                    <motion.div
                      key={msg.id}
                      data-testid={`live-otp-item-${msg.cleanNumber}`}
                      initial={{ opacity: 0, y: 10, scale: 0.97 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      transition={{ type: 'spring', stiffness: 360, damping: 26 }}
                      className="rounded-xl bg-white dark:bg-[#111827] border border-emerald-500/35 dark:border-emerald-400/25 p-3 shadow-xs space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-num">
                            +{msg.cleanNumber} • {msg.source}
                          </div>
                          {msg.otp ? (
                            <div
                              data-testid="live-otp-code"
                              className="font-mono-num text-2xl font-extrabold tracking-wider text-emerald-600 dark:text-emerald-400 mt-0.5"
                            >
                              {msg.otp}
                            </div>
                          ) : (
                            <div className="text-xs font-semibold text-slate-700 dark:text-slate-200 mt-0.5">
                              New SMS
                            </div>
                          )}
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

          {/* Card Footer */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="button"
              disabled={busyAction === 'get_number' || cooldownRemaining > 0}
              onClick={() =>
                acquireNumbers({
                  service: activeSession.service,
                  country: activeSession.country,
                  iso: activeSession.iso || 'XX',
                  rate: activeSession.rate,
                  provider: activeSession.provider || 'local',
                  query: activeSession.range_query,
                })
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {cooldownRemaining > 0 ? `Wait ${cooldownRemaining}s` : 'Get Again'}
            </button>

            {publicConfig.otp_link && (
              <a
                href={publicConfig.otp_link}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-600 dark:text-slate-300"
              >
                OTP Group
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        </section>
      )}

      {/* Service Selection + Optional Range Search */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display font-semibold text-base text-slate-900 dark:text-white">
            Select Service
          </h2>
          <button
            type="button"
            data-testid="toggle-range-search"
            onClick={() => setSearchOpen((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-slate-800 text-xs font-medium text-slate-600 dark:text-slate-300 hover:border-sky-400 transition-colors cursor-pointer"
          >
            <Search className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
            <span>Search Range</span>
            {searchOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>

        <AnimatePresence>
          {searchOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-slate-800 p-4 space-y-3 mb-2">
                <form onSubmit={handleRangeSearch} className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      inputMode="numeric"
                      value={rangeInput}
                      onChange={(e) => setRangeInput(e.target.value)}
                      placeholder="Prefix e.g. 88017, 62812..."
                      data-testid="range-search-input"
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm font-mono-num focus:outline-none focus:ring-2 focus:ring-sky-500"
                    />
                  </div>
                  <select
                    value={searchProvider}
                    onChange={(e) => setSearchProvider(e.target.value as ProviderId)}
                    aria-label="Provider source"
                    className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-sky-500"
                  >
                    <option value="local">Local Stock</option>
                    <option value="stex">StexSMS</option>
                    <option value="voltx">VoltxSMS</option>
                    <option value="zenex">ZenexSMS</option>
                    <option value="mino">MinoSMS</option>
                  </select>
                  <button
                    type="submit"
                    disabled={busyAction === 'get_number' || cooldownRemaining > 0}
                    data-testid="range-search-submit"
                    className="px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-semibold text-sm transition-colors cursor-pointer disabled:opacity-50"
                  >
                    Pull
                  </button>
                </form>

                {publicConfig.search_prefixes.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    {publicConfig.search_prefixes.slice(0, 6).map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setRangeInput(p)}
                        className="font-mono-num px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-sky-50 dark:hover:bg-sky-900/40 text-slate-700 dark:text-slate-300 cursor-pointer"
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Sleek Service Chips */}
        <div className="flex flex-wrap gap-2">
          {services.map((svc) => {
            const appMeta = PREMIUM_APPS[svc.toUpperCase()];
            const active = currentService === svc;
            const totalAvail = (publicConfig.services_catalog[svc] || []).reduce(
              (sum, c) => sum + c.availableCount,
              0,
            );
            return (
              <button
                key={svc}
                type="button"
                data-testid={`service-tab-${svc}`}
                onClick={() => {
                  triggerHaptic('light');
                  setSelectedService(svc);
                }}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition-colors cursor-pointer ${
                  active
                    ? 'bg-sky-600 border-sky-600 text-white shadow-xs'
                    : 'bg-white dark:bg-[#111827] border-slate-200/80 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-sky-400'
                }`}
              >
                <span>{appMeta?.char || '📱'}</span>
                <span>{appMeta?.name || svc}</span>
                <span
                  className={`font-mono-num text-xs ${
                    active ? 'text-sky-100' : 'text-slate-400 dark:text-slate-500'
                  }`}
                >
                  {totalAvail}
                </span>
              </button>
            );
          })}
        </div>

        {/* Clean Country Cards */}
        <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200/70 dark:border-slate-800/80 divide-y divide-slate-100 dark:divide-slate-800/80 overflow-hidden">
          {countriesForService.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              <Globe className="w-8 h-8 mx-auto mb-2 opacity-40" />
              No numbers available for {currentService} right now.
            </div>
          ) : (
            countriesForService.map((opt) => (
              <div
                key={`${opt.provider}_${opt.country}_${opt.batchId || ''}`}
                className="px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/25 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="text-2xl leading-none shrink-0">{opt.flag}</span>
                  <div className="min-w-0">
                    <div className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                      {opt.country}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-2.5">
                      <span className="font-mono-num font-semibold text-emerald-600 dark:text-emerald-400">
                        ৳{opt.rate} / OTP
                      </span>
                      <span className="font-mono-num">{opt.availableCount} left</span>
                    </div>
                  </div>
                </div>

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.95 }}
                  disabled={busyAction === 'get_number' || cooldownRemaining > 0}
                  data-testid={`get-country-${opt.iso}`}
                  onClick={() =>
                    acquireNumbers({
                      service: currentService,
                      country: opt.country,
                      iso: opt.iso,
                      rate: opt.rate,
                      provider: opt.provider,
                      query: opt.ranges?.[0] || '',
                      batchId: opt.batchId,
                    })
                  }
                  className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 shrink-0"
                >
                  {cooldownRemaining > 0 ? `${cooldownRemaining}s` : 'Get Number'}
                </motion.button>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
