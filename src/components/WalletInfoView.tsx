import React, { useState } from 'react';
import {
  ArrowDownToLine,
  Hash,
  History,
  UserCheck,
  Wallet,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { toMillis } from '../utils/botLogic';

export function WalletInfoView() {
  const {
    currentUser,
    settings,
    withdrawals,
    telegramUser,
    submitWithdrawal,
    busyAction,
  } = useApp();

  const [method, setMethod] = useState(settings.w_methods[0] || 'bKash');
  const [accountNumber, setAccountNumber] = useState('');
  const [fullName, setFullName] = useState(
    currentUser.display_name || telegramUser?.first_name || '',
  );
  const [amountStr, setAmountStr] = useState(String(settings.min_withdraw || 30));

  const selectedMethod = settings.w_methods.includes(method)
    ? method
    : settings.w_methods[0] || 'bKash';

  const userIdDisplay = telegramUser?.id ? String(telegramUser.id) : currentUser.user_id;
  const userWithdrawals = withdrawals.filter((w) => w.user_id === currentUser.user_id);

  const handleWithdraw = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await submitWithdrawal({
      amount: Number(amountStr),
      method: selectedMethod,
      accountNumber,
      fullName: fullName || currentUser.display_name || 'Member',
    });
    if (ok) {
      setAccountNumber('');
    }
  };

  return (
    <div className="space-y-6">
      {/* Real User Stats Grid */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        <div className="aurora-glass rounded-2xl p-4 relative overflow-hidden">
          <div className="text-xs text-slate-500 dark:text-violet-200/75 flex items-center justify-between font-medium">
            <span>Real Balance</span>
            <Wallet className="w-4 h-4 text-violet-600 dark:text-fuchsia-400" />
          </div>
          <div
            data-testid="wallet-balance"
            className="font-mono-num text-2xl font-extrabold text-slate-900 dark:text-white mt-1.5"
          >
            ৳{currentUser.balance.toFixed(2)}
          </div>
        </div>

        <div className="aurora-glass rounded-2xl p-4">
          <div className="text-xs text-slate-500 dark:text-violet-200/75 flex items-center justify-between font-medium">
            <span>OTPs Received</span>
            <UserCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="font-mono-num text-2xl font-extrabold text-slate-900 dark:text-white mt-1.5">
            {currentUser.total_otps}
            <span className="text-xs font-normal text-slate-400 ml-2">
              ({currentUser.today_otps || 0} today)
            </span>
          </div>
        </div>

        <div className="aurora-glass rounded-2xl p-4">
          <div className="text-xs text-slate-500 dark:text-violet-200/75 flex items-center justify-between font-medium">
            <span>Telegram ID</span>
            <Hash className="w-4 h-4 text-cyan-500" />
          </div>
          <div className="font-mono-num text-xl font-extrabold text-slate-900 dark:text-white mt-1.5 truncate">
            {userIdDisplay}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Withdrawal Request Form */}
        <section className="lg:col-span-6 aurora-glass rounded-3xl p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-violet-200/60 dark:border-white/10">
            <div className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-xl bg-gradient-to-br from-violet-600 to-fuchsia-600 text-white flex items-center justify-center shadow-sm shadow-violet-500/30">
                <ArrowDownToLine className="w-4 h-4" />
              </span>
              <h2 className="font-display font-bold text-base">Withdraw Funds</h2>
            </div>
            <span className="text-xs font-mono-num text-slate-500 dark:text-violet-200/75">
              Min: ৳{settings.min_withdraw}
            </span>
          </div>

          <form onSubmit={handleWithdraw} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-violet-200/80 mb-1.5">
                Payout Method
              </label>
              <div className="flex flex-wrap gap-2">
                {settings.w_methods.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMethod(m)}
                    className={`px-3.5 min-h-[40px] rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                      selectedMethod === m
                        ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 border-transparent text-white shadow-sm shadow-violet-500/25'
                        : 'bg-white/70 dark:bg-white/[0.05] border-violet-200/80 dark:border-white/12 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-violet-200/80 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Account holder name"
                  className="w-full px-3.5 min-h-[44px] rounded-xl border border-violet-200/80 dark:border-white/15 bg-white/80 dark:bg-[#0b071b]/80 text-sm focus:outline-none focus:ring-2 focus:ring-fuchsia-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-violet-200/80 mb-1">
                  Amount (৳)
                </label>
                <div className="relative">
                  <input
                    type="number"
                    step="0.01"
                    min={settings.min_withdraw}
                    required
                    value={amountStr}
                    onChange={(e) => setAmountStr(e.target.value)}
                    data-testid="withdraw-amount-input"
                    className="w-full px-3.5 min-h-[44px] pr-14 rounded-xl border border-violet-200/80 dark:border-white/15 bg-white/80 dark:bg-[#0b071b]/80 font-mono-num text-sm focus:outline-none focus:ring-2 focus:ring-fuchsia-500"
                  />
                  <button
                    type="button"
                    onClick={() => setAmountStr(String(currentUser.balance))}
                    className="absolute right-2 top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-md bg-violet-100 dark:bg-white/10 text-violet-700 dark:text-white text-[11px] font-bold cursor-pointer"
                  >
                    Max
                  </button>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-violet-200/80 mb-1">
                {selectedMethod} Wallet / Account Number
              </label>
              <input
                type="text"
                required
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                placeholder={`Enter ${selectedMethod} number or Pay ID`}
                data-testid="withdraw-account-input"
                className="w-full px-3.5 min-h-[44px] rounded-xl border border-violet-200/80 dark:border-white/15 bg-white/80 dark:bg-[#0b071b]/80 font-mono-num text-sm focus:outline-none focus:ring-2 focus:ring-fuchsia-500"
              />
            </div>

            <button
              type="submit"
              disabled={busyAction === 'withdraw'}
              data-testid="withdraw-submit-btn"
              className="w-full min-h-[44px] rounded-xl bg-gradient-to-r from-violet-600 via-fuchsia-600 to-pink-600 hover:from-violet-700 hover:to-pink-700 text-white font-bold text-sm shadow-lg shadow-fuchsia-600/20 transition-all cursor-pointer disabled:opacity-50"
            >
              {busyAction === 'withdraw' ? 'Submitting...' : 'Submit Withdrawal Request'}
            </button>
          </form>
        </section>

        {/* Recent Withdrawal History */}
        <section className="lg:col-span-6 aurora-glass rounded-3xl p-4 sm:p-5">
          <div className="flex items-center gap-2 pb-3 border-b border-violet-200/60 dark:border-white/10">
            <History className="w-4 h-4 text-violet-500 dark:text-fuchsia-400" />
            <h2 className="font-display font-bold text-base">Payout History</h2>
          </div>

          {userWithdrawals.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500 dark:text-violet-200/70">
              No withdrawal requests yet.
            </div>
          ) : (
            <div className="divide-y divide-violet-200/45 dark:divide-white/10 mt-1">
              {userWithdrawals.map((w) => {
                const ts = toMillis(w.timestamp);
                return (
                  <div key={w.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-slate-900 dark:text-white">
                        {w.method} · <span className="font-mono-num">{w.number}</span>
                      </div>
                      <div className="text-xs text-slate-400 mt-0.5">
                        {ts ? new Date(ts).toLocaleString() : 'Just now'}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono-num text-sm font-extrabold">৳{w.amount}</div>
                      <span
                        className={`inline-block text-[11px] font-bold capitalize ${
                          w.status === 'approved'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : w.status === 'rejected'
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {w.status}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
