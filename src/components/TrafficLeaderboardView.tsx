import { useMemo, useState } from 'react';
import { Activity, ArrowUpRight, Flame, Trophy } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PREMIUM_APPS } from '../data/botDefaults';
import { computeTopLeaderboard, computeTrafficStats } from '../utils/botLogic';

export function TrafficLeaderboardView() {
  const {
    trafficEvents,
    publicConfig,
    allUsers,
    acquireNumbers,
    setActiveTab,
    busyAction,
  } = useApp();

  const [windowMinutes, setWindowMinutes] = useState<15 | 60>(15);

  const trafficBuckets = useMemo(
    () => computeTrafficStats(trafficEvents, Date.now(), windowMinutes),
    [trafficEvents, windowMinutes],
  );

  const leaderboard = useMemo(() => {
    if (publicConfig.leaderboard && publicConfig.leaderboard.length > 0) {
      return publicConfig.leaderboard;
    }
    return computeTopLeaderboard(allUsers);
  }, [publicConfig.leaderboard, allUsers]);

  const totalHits = trafficBuckets.reduce((sum, b) => sum + b.totalHits, 0);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Live Traffic Column */}
      <section className="lg:col-span-8 space-y-4">
        <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                <h2 className="font-display font-semibold text-base">
                  Live OTP Traffic Feed
                </h2>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {totalHits} OTPs in the last {windowMinutes}m
              </p>
            </div>

            <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setWindowMinutes(15)}
                className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                  windowMinutes === 15
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                15m
              </button>
              <button
                type="button"
                onClick={() => setWindowMinutes(60)}
                className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                  windowMinutes === 60
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                60m
              </button>
            </div>
          </div>

          {trafficBuckets.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No OTP traffic logged in the last {windowMinutes} minutes.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 mt-2">
              {trafficBuckets.map((svcBucket) => {
                const appInfo = PREMIUM_APPS[svcBucket.service];
                return (
                  <div key={svcBucket.service} className="py-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 font-display font-semibold text-sm">
                        <span>{appInfo?.char || '📱'}</span>
                        <span>{appInfo?.name || svcBucket.service}</span>
                      </div>
                      <span className="font-mono-num text-xs font-semibold text-sky-600 dark:text-sky-400">
                        {svcBucket.totalHits} OTPs
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {svcBucket.countries.map((c) =>
                        c.ranges.map((r) => (
                          <div
                            key={`${c.iso}_${r.range}`}
                            className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 px-3.5 py-2.5"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
                                <span>{c.flag}</span>
                                <span className="truncate">{c.country}</span>
                                <span className="font-mono-num text-slate-400">({r.count}x)</span>
                              </div>
                              <div className="font-mono-num text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                Range {r.range} • {r.lastSample}
                              </div>
                            </div>

                            <button
                              type="button"
                              disabled={busyAction === 'get_number'}
                              onClick={async () => {
                                await acquireNumbers({
                                  service: svcBucket.service,
                                  country: c.country,
                                  iso: c.iso,
                                  rate: publicConfig.otp_reward,
                                  provider: 'local',
                                  query: r.range,
                                });
                                setActiveTab('numbers');
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold shrink-0 cursor-pointer"
                            >
                              Pull
                              <ArrowUpRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )),
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Today's Top 5 Leaderboard Column */}
      <aside className="lg:col-span-4 space-y-4">
        <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-500" />
              <h2 className="font-display font-semibold text-base">Today&apos;s Top 5</h2>
            </div>
            <Flame className="w-4 h-4 text-orange-500" />
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800 mt-2">
            {leaderboard.map((entry) => (
              <div
                key={entry.user_id}
                className="py-3 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`w-7 h-7 rounded-lg flex items-center justify-center font-mono-num text-xs font-bold shrink-0 ${
                      entry.rank === 1
                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                        : entry.rank === 2
                          ? 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                          : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                    }`}
                  >
                    #{entry.rank}
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {entry.display_name}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">
                      All-time: {entry.total_otps}
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div className="font-mono-num text-sm font-bold text-emerald-600 dark:text-emerald-400">
                    {entry.today_otps}
                  </div>
                  <div className="text-[11px] text-slate-400">OTPs today</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </aside>
    </div>
  );
}
