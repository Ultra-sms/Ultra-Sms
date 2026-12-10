import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Activity, ArrowUpRight, RefreshCw } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getFlagInfoFromNum, getServiceDisplayInfo } from '../utils/botLogic';
import { ServiceLogo } from './ServiceLogo';

function formatRelativeTime(ts: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 10) return 'Just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  return `${Math.floor(diffMin / 60)}h ago`;
}

export function TrafficLeaderboardView() {
  const {
    liveTraffic,
    feedLoading,
    refreshLiveFeed,
    acquireNumbersFromRange,
    busyAction,
  } = useApp();

  const [serviceFilter, setServiceFilter] = useState<string>('ALL');
  const [usingItemId, setUsingItemId] = useState<string | null>(null);

  const availableServices = useMemo(() => {
    const unique = new Set<string>(['ALL']);
    for (const item of liveTraffic) {
      if (item.service) unique.add(item.service.toUpperCase());
    }
    return Array.from(unique);
  }, [liveTraffic]);

  const activeFilter = availableServices.includes(serviceFilter) ? serviceFilter : 'ALL';

  const filteredTraffic = useMemo(() => {
    if (activeFilter === 'ALL') return liveTraffic;
    return liveTraffic.filter((item) => item.service.toUpperCase() === activeFilter);
  }, [liveTraffic, activeFilter]);

  const handleUseRange = async (itemId: string, range: string, service: string) => {
    setUsingItemId(itemId);
    try {
      await acquireNumbersFromRange({
        range,
        service,
        switchToNumbers: true,
      });
    } finally {
      setUsingItemId(null);
    }
  };

  return (
    <div className="space-y-4">
      <section className="aurora-glass rounded-3xl overflow-hidden">
        {/* Live Traffic Header */}
        <div className="p-4 sm:p-5 border-b border-violet-200/60 dark:border-white/10 space-y-3.5 bg-gradient-to-r from-violet-500/8 via-fuchsia-500/8 to-cyan-500/8">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="w-7 h-7 rounded-xl bg-gradient-to-br from-violet-600 to-fuchsia-600 text-white flex items-center justify-center shadow-sm shadow-violet-500/30">
                  <Activity className="w-4 h-4" />
                </span>
                <h2 className="font-display font-bold text-base text-slate-900 dark:text-white">
                  Real-Time Panel OTP Traffic
                </h2>
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-violet-200/75 mt-1">
                Live OTPs arriving on the panel · Tap Use to pull numbers from that range
              </p>
            </div>

            <button
              type="button"
              onClick={() => refreshLiveFeed()}
              aria-label="Refresh live traffic"
              className="p-2.5 rounded-xl border border-violet-200/80 dark:border-white/15 bg-white/70 dark:bg-white/5 hover:bg-violet-50 dark:hover:bg-white/10 text-slate-600 dark:text-slate-200 cursor-pointer shrink-0"
            >
              <RefreshCw className={`w-4 h-4 ${feedLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {/* Service Filter Chips with Real SVG Logos */}
          {availableServices.length > 1 && (
            <div className="flex flex-wrap gap-2">
              {availableServices.map((svc) => {
                const active = activeFilter === svc;
                const info = svc === 'ALL' ? null : getServiceDisplayInfo(svc);
                return (
                  <button
                    key={svc}
                    type="button"
                    onClick={() => setServiceFilter(svc)}
                    className={`inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                      active
                        ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 border-transparent text-white shadow-sm shadow-violet-500/25'
                        : 'bg-white/70 dark:bg-white/[0.06] border-violet-200/70 dark:border-white/12 text-slate-700 dark:text-slate-200 hover:border-violet-400'
                    }`}
                  >
                    {svc !== 'ALL' && <ServiceLogo service={svc} size="xs" animate={active} />}
                    <span>{svc === 'ALL' ? 'All Services' : info?.name || svc}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Live Feed List */}
        {feedLoading && filteredTraffic.length === 0 ? (
          <div className="divide-y divide-violet-200/40 dark:divide-white/10">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="p-4 flex items-center justify-between gap-3 animate-pulse">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-violet-200/60 dark:bg-white/10" />
                  <div className="space-y-1.5">
                    <div className="w-40 h-3.5 rounded bg-violet-200/60 dark:bg-white/10" />
                    <div className="w-56 h-3 rounded bg-violet-100/60 dark:bg-white/5" />
                  </div>
                </div>
                <div className="w-16 h-9 rounded-xl bg-violet-200/60 dark:bg-white/10" />
              </div>
            ))}
          </div>
        ) : filteredTraffic.length === 0 ? (
          <div className="py-12 px-4 text-center text-sm text-slate-500 dark:text-slate-400">
            No live OTP hits found yet. Updating automatically every 3 seconds...
          </div>
        ) : (
          <div className="divide-y divide-violet-200/45 dark:divide-white/10">
            {filteredTraffic.map((item) => {
              const flag = getFlagInfoFromNum(item.range);
              const svc = getServiceDisplayInfo(item.service, item.messagePreview);
              const isBusyThis = busyAction === 'get_number' && usingItemId === item.id;

              return (
                <div
                  key={item.id}
                  data-testid={`traffic-item-${item.range}`}
                  className="p-4 sm:px-5 flex items-center justify-between gap-3 hover:bg-violet-500/5 dark:hover:bg-white/[0.04] transition-colors"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span
                      className="text-2xl sm:text-[28px] leading-none shrink-0 mt-0.5 animate-flag-wave"
                      aria-hidden="true"
                    >
                      {flag.char}
                    </span>
                    <div className="mt-0.5 shrink-0">
                      <ServiceLogo service={svc.key} size="sm" animate withTile />
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm font-bold text-slate-900 dark:text-white">
                        <span>{flag.name}</span>
                        <span className="text-slate-300 dark:text-white/25">·</span>
                        <span className="text-xs text-violet-600 dark:text-fuchsia-300 font-bold">
                          {svc.name}
                        </span>
                        <span className="text-slate-300 dark:text-white/25">·</span>
                        <span className="text-[11px] font-normal text-slate-400">
                          {formatRelativeTime(item.timestamp)}
                        </span>
                      </div>

                      <div className="font-mono-num text-xs text-slate-600 dark:text-slate-300 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span>Range {item.range}</span>
                        <span>·</span>
                        <span>{item.maskedNumber}</span>
                        {item.otp && (
                          <>
                            <span>·</span>
                            <span className="font-extrabold text-emerald-600 dark:text-emerald-400">
                              OTP {item.otp}
                            </span>
                          </>
                        )}
                      </div>

                      {item.messagePreview && (
                        <p className="text-xs text-slate-500 dark:text-violet-200/65 line-clamp-1 break-all">
                          {item.messagePreview}
                        </p>
                      )}
                    </div>
                  </div>

                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.94 }}
                    disabled={busyAction === 'get_number'}
                    data-testid={`traffic-use-${item.range}`}
                    onClick={() => handleUseRange(item.id, item.range, svc.key)}
                    className="inline-flex items-center justify-center gap-1 px-4 min-h-[42px] rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-700 hover:to-fuchsia-700 text-white text-xs font-bold shadow-sm shadow-violet-600/25 shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    <span>{isBusyThis ? 'Pulling...' : 'Use'}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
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
