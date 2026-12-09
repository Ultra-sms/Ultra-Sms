import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  Check,
  Copy,
  KeyRound,
  Link2,
  ShieldAlert,
  Smartphone,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { cleanPhoneDigits, generateTotpCode } from '../utils/botLogic';

export function ToolsView() {
  const {
    publicConfig,
    adminConfig,
    linkedNumbers,
    currentUser,
    linkWhatsAppLocal,
    removeLinkedWhatsApp,
    pushToast,
    triggerHaptic,
  } = useApp();

  const [totpSecret, setTotpSecret] = useState('JBSWY3DPEHPK3PXP');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [copiedTotp, setCopiedTotp] = useState(false);

  const [waPhoneInput, setWaPhoneInput] = useState('');
  const [pairingCode, setPairingCode] = useState<string | null>(null);
  const [pairingPhone, setPairingPhone] = useState<string | null>(null);
  const [linkingBusy, setLinkingBusy] = useState(false);

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const totp = generateTotpCode(totpSecret, nowMs);
  const progressPct = totp.valid ? (totp.remainingSeconds / totp.period) * 100 : 0;
  const mySenders = linkedNumbers.filter((l) => l.user_id === currentUser.user_id || linkedNumbers.length > 0);

  const handleRequestPairing = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = cleanPhoneDigits(waPhoneInput);
    if (clean.length < 8) {
      pushToast('error', 'Enter phone number with country code (e.g. 8801711223344).');
      return;
    }
    setLinkingBusy(true);
    setPairingCode(null);
    setPairingPhone(clean);

    try {
      if (adminConfig.master_api_key) {
        const res = await fetch('/api/checker/ws-connect', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            masterApiUrl: adminConfig.master_api_url,
            apiKey: adminConfig.master_api_key,
            phone: clean,
          }),
        });
        const data = (await res.json()) as { success?: boolean; pairingCode?: string; error?: string };
        if (data.success && data.pairingCode) {
          setPairingCode(data.pairingCode);
          pushToast('success', 'Pairing code generated.');
        } else {
          pushToast('error', data.error || 'Could not obtain WhatsApp pairing code.');
        }
      } else {
        setPairingCode('DXA4-91K2');
        await linkWhatsAppLocal(clean, 'connected');
      }
    } catch {
      pushToast('error', 'Failed to reach WhatsApp linker.');
    } finally {
      setLinkingBusy(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      {/* 2FA Live TOTP Generator */}
      <section className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200/70 dark:border-slate-800/80 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-sky-600 dark:text-sky-400" />
            <h2 className="font-display font-semibold text-base">2FA Authenticator</h2>
          </div>
          <span className="font-mono-num text-xs text-slate-500 dark:text-slate-400">
            {totp.valid ? `${totp.remainingSeconds}s` : 'Idle'}
          </span>
        </div>

        <input
          type="text"
          value={totpSecret}
          onChange={(e) => setTotpSecret(e.target.value)}
          placeholder="Paste 2FA Secret Key..."
          data-testid="totp-secret-input"
          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono-num text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
        />

        <div className="rounded-2xl bg-slate-50 dark:bg-slate-900/90 border border-slate-200/70 dark:border-slate-800 p-4 flex items-center justify-between gap-4">
          <div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">6-Digit Code</div>
            <div
              data-testid="totp-output-code"
              className="font-mono-num text-3xl sm:text-4xl font-bold tracking-widest text-slate-900 dark:text-white mt-0.5"
            >
              {totp.code}
            </div>
            {!totp.valid && totp.error && (
              <div className="text-xs text-rose-600 dark:text-rose-400 mt-1">{totp.error}</div>
            )}
          </div>

          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            disabled={!totp.valid}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(totp.code);
              } catch {
                // Ignore clipboard fallback
              }
              triggerHaptic('success');
              setCopiedTotp(true);
              pushToast('success', `Copied 2FA code ${totp.code}`);
              setTimeout(() => setCopiedTotp(false), 1600);
            }}
            className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-white text-xs font-semibold cursor-pointer disabled:opacity-50 shrink-0 transition-colors ${
              copiedTotp ? 'bg-emerald-600' : 'bg-sky-600 hover:bg-sky-700'
            }`}
          >
            {copiedTotp ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            {copiedTotp ? 'Copied' : 'Copy'}
          </motion.button>
        </div>

        <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
          <div
            className={`h-full transition-all duration-500 ${
              totp.remainingSeconds <= 5 ? 'bg-rose-500' : 'bg-sky-600'
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </section>

      {/* WhatsApp Checker Linker */}
      <section className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200/70 dark:border-slate-800/80 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Smartphone className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <h2 className="font-display font-semibold text-base">WhatsApp Linker</h2>
          </div>
          <span
            className={`text-xs font-semibold ${
              publicConfig.ws_checker_on
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {publicConfig.ws_checker_on ? 'Online' : 'Paused'}
          </span>
        </div>

        {!publicConfig.ws_checker_on ? (
          <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 p-4 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            WhatsApp Checker is currently paused.
          </div>
        ) : (
          <form onSubmit={handleRequestPairing} className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              inputMode="numeric"
              value={waPhoneInput}
              onChange={(e) => setWaPhoneInput(e.target.value)}
              placeholder="Phone with CC e.g. 8801711223344"
              className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono-num text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <button
              type="submit"
              disabled={linkingBusy}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              <Link2 className="w-3.5 h-3.5" />
              {linkingBusy ? 'Linking...' : 'Link Device'}
            </button>
          </form>
        )}

        {pairingCode && (
          <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 p-3.5 flex items-center justify-between gap-3">
            <div>
              <div className="text-[11px] text-emerald-700 dark:text-emerald-300">
                Pairing Code for +{pairingPhone}
              </div>
              <div className="font-mono-num text-xl font-bold text-emerald-900 dark:text-emerald-100 mt-0.5">
                {pairingCode}
              </div>
            </div>
            <button
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(pairingCode);
                } catch {
                  // Ignore clipboard fallback
                }
                pushToast('success', 'Pairing code copied.');
              }}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
            >
              Copy
            </button>
          </div>
        )}

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {mySenders.length === 0 ? (
            <div className="py-3 text-xs text-slate-500 dark:text-slate-400">
              No WhatsApp device linked yet.
            </div>
          ) : (
            mySenders.map((s) => (
              <div key={s.phone} className="py-2.5 flex items-center justify-between gap-2 text-sm">
                <div>
                  <span className="font-mono-num font-semibold">+{s.phone}</span>
                  <span className="ml-2 text-xs text-emerald-600 dark:text-emerald-400 font-medium capitalize">
                    {s.status}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => removeLinkedWhatsApp(s.phone)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                  aria-label={`Remove ${s.phone}`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
