import React, { useState } from 'react';
import {
  ArrowDownToLine,
  Check,
  Copy,
  Gift,
  History,
  UserCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { toMillis } from '../utils/botLogic';

export function WalletInfoView() {
  const {
    currentUser,
    publicConfig,
    withdrawals,
    telegramUser,
    submitWithdrawal,
    busyAction,
    pushToast,
    triggerHaptic,
  } = useApp();

  const [method, setMethod] = useState(publicConfig.w_methods[0] || 'bKash');
  const [accountNumber, setAccountNumber] = useState('');
  const [fullName, setFullName] = useState(
    currentUser.display_name || telegramUser?.first_name || '',
  );
  const [amountStr, setAmountStr] = useState(String(publicConfig.min_withdraw || 30));
  const [copiedRef, setCopiedRef] = useState(false);

  const selectedMethod = publicConfig.w_methods.includes(method)
    ? method
    : publicConfig.w_methods[0] || 'bKash';

  const userIdDisplay = telegramUser?.id ? String(telegramUser.id) : currentUser.user_id;
  const referralLink = `https://t.me/share/url?url=${encodeURIComponent(
    `${window.location.origin}/?ref=${userIdDisplay}`,
  )}`;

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
      {/* My Info Overview Grid */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-slate-800 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between">
            <span>Balance</span>
            <Wallet className="w-4 h-4 text-sky-600 dark:text-sky-400" />
          </div>
          <div
            data-testid="wallet-balance"
            className="font-mono-num text-2xl font-bold text-slate-900 dark:text-white mt-1.5"
          >
            ৳{currentUser.balance.toFixed(2)}
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-slate-800 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between">
            <span>OTPs Received</span>
            <UserCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="font-mono-num text-2xl font-bold text-slate-900 dark:text-white mt-1.5">
            {currentUser.total_otps}
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-slate-800 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between">
            <span>Total Referrals</span>
            <Users className="w-4 h-4 text-amber-500" />
          </div>
          <div className="font-mono-num text-2xl font-bold text-slate-900 dark:text-white mt-1.5">
            {currentUser.total_refers}
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-slate-800 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between">
            <span>WS Added</span>
            <span className="font-mono-num text-[11px] text-slate-400">ID: {userIdDisplay.slice(0, 8)}</span>
          </div>
          <div className="font-mono-num text-2xl font-bold text-slate-900 dark:text-white mt-1.5">
            {currentUser.total_ws_added}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Withdrawal Request Form */}
        <section className="lg:col-span-6 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <ArrowDownToLine className="w-4 h-4 text-sky-600 dark:text-sky-400" />
              <h2 className="font-display font-semibold text-base">Withdraw Funds</h2>
            </div>
            <span className="text-xs font-mono-num text-slate-500 dark:text-slate-400">
              Min: ৳{publicConfig.min_withdraw}
            </span>
          </div>

          {!publicConfig.withdraw_on ? (
            <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-4 text-xs text-amber-800 dark:text-amber-300">
              Withdrawals are currently paused by admin. Please check back shortly.
            </div>
          ) : (
            <form onSubmit={handleWithdraw} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Payout Method
                </label>
                <div className="flex flex-wrap gap-2">
                  {publicConfig.w_methods.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMethod(m)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                        selectedMethod === m
                          ? 'bg-sky-600 border-sky-600 text-white'
                          : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Account holder name"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Amount (৳)
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      step="0.01"
                      min={publicConfig.min_withdraw}
                      required
                      value={amountStr}
                      onChange={(e) => setAmountStr(e.target.value)}
                      data-testid="withdraw-amount-input"
                      className="w-full px-3.5 py-2.5 pr-14 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono-num text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                    />
                    <button
                      type="button"
                      onClick={() => setAmountStr(String(currentUser.balance))}
                      className="absolute right-2 top-1/2 -translate-y-1/2 px-2 py-1 rounded-md bg-slate-200 dark:bg-slate-800 text-[11px] font-semibold cursor-pointer"
                    >
                      Max
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  {selectedMethod} Wallet / Account Number
                </label>
                <input
                  type="text"
                  required
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  placeholder={`Enter ${selectedMethod} number or Pay ID`}
                  data-testid="withdraw-account-input"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono-num text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <button
                type="submit"
                disabled={busyAction === 'withdraw'}
                data-testid="withdraw-submit-btn"
                className="w-full py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-semibold text-sm transition-colors cursor-pointer disabled:opacity-50"
              >
                {busyAction === 'withdraw' ? 'Submitting...' : 'Submit Withdrawal Request'}
              </button>
            </form>
          )}
        </section>

        {/* Referral Program + Recent Withdrawal History */}
        <section className="lg:col-span-6 space-y-6">
          <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Gift className="w-4 h-4 text-amber-500" />
                <h2 className="font-display font-semibold text-base">Referral Program</h2>
              </div>
              <span className="font-mono-num text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                +৳{publicConfig.refer_reward} / invite
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Share your link to earn +৳{publicConfig.refer_reward} when friends join.
            </p>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={`${window.location.origin}/?ref=${userIdDisplay}`}
                className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono-num text-xs text-slate-600 dark:text-slate-300"
              />
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(`${window.location.origin}/?ref=${userIdDisplay}`);
                  triggerHaptic('light');
                  setCopiedRef(true);
                  pushToast('success', 'Referral link copied.');
                  setTimeout(() => setCopiedRef(false), 1600);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold cursor-pointer"
              >
                {copiedRef ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedRef ? 'Copied' : 'Copy'}
              </button>
              <a
                href={referralLink}
                target="_blank"
                rel="noreferrer"
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Share
              </a>
            </div>
          </div>

          <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
              <History className="w-4 h-4 text-slate-500" />
              <h2 className="font-display font-semibold text-base">Payout History</h2>
            </div>

            {userWithdrawals.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                No withdrawal requests yet.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 mt-1">
                {userWithdrawals.map((w) => {
                  const ts = toMillis(w.timestamp);
                  return (
                    <div key={w.id} className="py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 dark:text-white">
                          {w.method} • <span className="font-mono-num">{w.number}</span>
                        </div>
                        <div className="text-xs text-slate-400 mt-0.5">
                          {ts ? new Date(ts).toLocaleString() : 'Just now'}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-mono-num text-sm font-bold">৳{w.amount}</div>
                        <span
                          className={`inline-block text-[11px] font-semibold capitalize ${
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
          </div>
        </section>
      </div>
    </div>
  );
}
