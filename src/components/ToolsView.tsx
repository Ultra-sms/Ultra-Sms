import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  Check,
  Copy,
  KeyRound,
  Link2,
  Smartphone,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { cleanPhoneDigits, generateTotpCode } from '../utils/botLogic';

export function ToolsView() {
  const {
    linkedNumbers,
    currentUser,
    linkWhatsAppLocal,
    removeLinkedWhatsApp,
    pushToast,
    triggerHaptic,
  } = useApp();

  const [totpSecret, setTotpSecret] = useState('');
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
  const mySenders = linkedNumbers.filter((l) => l.user_id === currentUser.user_id);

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
      const res = await fetch('/api/checker/ws-connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: clean }),
      });
      const data = (await res.json()) as { success?: boolean; pairingCode?: string; error?: string };
      if (res.ok && data.success && data.pairingCode) {
        setPairingCode(data.pairingCode);
        linkWhatsAppLocal(clean, 'connected');
        pushToast('success', 'Pairing code generated.');
      } else {
        pushToast('error', data.error || 'Could not obtain WhatsApp pairing code.');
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
      <section className="aurora-glass rounded-3xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-xl bg-gradient-to-br from-violet-600 to-fuchsia-600 text-white flex items-center justify-center shadow-sm shadow-violet-500/30">
              <KeyRound className="w-4 h-4" />
            </span>
            <h2 className="font-display font-bold text-base">2FA Authenticator</h2>
          </div>
          <span className="font-mono-num text-xs font-semibold text-violet-600 dark:text-fuchsia-300">
            {totp.valid ? `${totp.remainingSeconds}s` : 'Ready'}
          </span>
        </div>

        <input
          type="text"
          value={totpSecret}
          onChange={(e) => setTotpSecret(e.target.value)}
          placeholder="Paste Base32 2FA Secret Key..."
          data-testid="totp-secret-input"
          className="w-full px-3.5 min-h-[44px] rounded-xl border border-violet-200/80 dark:border-white/15 bg-white/80 dark:bg-[#0b071b]/80 font-mono-num text-sm focus:outline-none focus:ring-2 focus:ring-fuchsia-500"
        />

        <div className="rounded-2xl bg-white/70 dark:bg-white/[0.05] border border-violet-200/70 dark:border-white/12 p-4 flex items-center justify-between gap-4">
          <div>
            <div className="text-[11px] text-slate-500 dark:text-violet-200/70 font-medium">6-Digit Code</div>
            <div
              data-testid="totp-output-code"
              className="font-mono-num text-3xl sm:text-4xl font-extrabold tracking-widest text-slate-900 dark:text-white mt-0.5"
            >
              {totp.code}
            </div>
            {totpSecret.trim().length > 0 && !totp.valid && totp.error && (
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
            className={`inline-flex items-center gap-1.5 px-4 min-h-[42px] rounded-xl text-white text-xs font-bold cursor-pointer disabled:opacity-50 shrink-0 transition-all ${
              copiedTotp
                ? 'bg-emerald-600 shadow-md shadow-emerald-500/25'
                : 'bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-700 hover:to-fuchsia-700 shadow-md shadow-violet-500/25'
            }`}
          >
            {copiedTotp ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            {copiedTotp ? 'Copied' : 'Copy'}
          </motion.button>
        </div>

        <div className="w-full h-1.5 rounded-full bg-violet-100 dark:bg-white/10 overflow-hidden">
          <div
            className={`h-full transition-all duration-500 ${
              totp.remainingSeconds <= 5 && totp.valid
                ? 'bg-rose-500'
                : 'bg-gradient-to-r from-violet-500 via-fuchsia-500 to-cyan-400'
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </section>

      {/* WhatsApp Linker */}
      <section className="aurora-glass rounded-3xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-500 text-white flex items-center justify-center shadow-sm shadow-emerald-500/30">
              <Smartphone className="w-4 h-4" />
            </span>
            <h2 className="font-display font-bold text-base">WhatsApp Linker</h2>
          </div>
          <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
            Online
          </span>
        </div>

        <form onSubmit={handleRequestPairing} className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            inputMode="numeric"
            value={waPhoneInput}
            onChange={(e) => setWaPhoneInput(e.target.value)}
            placeholder="Phone with CC e.g. 8801711223344"
            className="flex-1 px-3.5 min-h-[44px] rounded-xl border border-violet-200/80 dark:border-white/15 bg-white/80 dark:bg-[#0b071b]/80 font-mono-num text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
          <button
            type="submit"
            disabled={linkingBusy}
            className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[44px] rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white text-xs font-bold shadow-md shadow-emerald-500/25 cursor-pointer disabled:opacity-50"
          >
            <Link2 className="w-3.5 h-3.5" />
            {linkingBusy ? 'Linking...' : 'Link Device'}
          </button>
        </form>

        {pairingCode && (
          <div className="rounded-2xl bg-emerald-500/12 border border-emerald-400/50 p-3.5 flex items-center justify-between gap-3">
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
              className="px-3 min-h-[38px] rounded-xl bg-emerald-600 text-white text-xs font-bold cursor-pointer"
            >
              Copy
            </button>
          </div>
        )}

        <div className="divide-y divide-violet-200/45 dark:divide-white/10">
          {mySenders.length === 0 ? (
            <div className="py-3 text-xs text-slate-500 dark:text-violet-200/70">
              No WhatsApp device linked yet.
            </div>
          ) : (
            mySenders.map((s) => (
              <div key={s.phone} className="py-2.5 flex items-center justify-between gap-2 text-sm">
                <div>
                  <span className="font-mono-num font-semibold">+{s.phone}</span>
                  <span className="ml-2 text-xs text-emerald-600 dark:text-emerald-400 font-semibold capitalize">
                    {s.status}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => removeLinkedWhatsApp(s.phone)}
                  className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-500/10 cursor-pointer"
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
