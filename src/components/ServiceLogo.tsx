import React from 'react';
import { MessageSquare } from 'lucide-react';

export interface ServiceThemeMeta {
  key: string;
  label: string;
  tileBg: string;
  tileBorder: string;
  glowShadow: string;
  textColor: string;
}

const THEME_MAP: Record<string, ServiceThemeMeta> = {
  WHATSAPP: {
    key: 'WHATSAPP',
    label: 'WhatsApp',
    tileBg: 'bg-emerald-500/15 dark:bg-emerald-500/20',
    tileBorder: 'border-emerald-400/50 dark:border-emerald-400/45',
    glowShadow: 'shadow-[0_0_16px_rgba(16,185,129,0.28)]',
    textColor: 'text-emerald-600 dark:text-emerald-400',
  },
  FACEBOOK: {
    key: 'FACEBOOK',
    label: 'Facebook',
    tileBg: 'bg-blue-500/15 dark:bg-blue-500/20',
    tileBorder: 'border-blue-400/55 dark:border-blue-400/45',
    glowShadow: 'shadow-[0_0_16px_rgba(59,130,246,0.3)]',
    textColor: 'text-blue-600 dark:text-blue-400',
  },
  TELEGRAM: {
    key: 'TELEGRAM',
    label: 'Telegram',
    tileBg: 'bg-sky-500/15 dark:bg-sky-500/20',
    tileBorder: 'border-sky-400/55 dark:border-sky-400/45',
    glowShadow: 'shadow-[0_0_16px_rgba(14,165,233,0.3)]',
    textColor: 'text-sky-600 dark:text-sky-400',
  },
  GOOGLE: {
    key: 'GOOGLE',
    label: 'Google',
    tileBg: 'bg-indigo-500/12 dark:bg-indigo-500/20',
    tileBorder: 'border-indigo-400/50 dark:border-indigo-400/45',
    glowShadow: 'shadow-[0_0_16px_rgba(99,102,241,0.26)]',
    textColor: 'text-indigo-600 dark:text-indigo-400',
  },
  INSTAGRAM: {
    key: 'INSTAGRAM',
    label: 'Instagram',
    tileBg: 'bg-pink-500/15 dark:bg-pink-500/20',
    tileBorder: 'border-pink-400/55 dark:border-pink-400/45',
    glowShadow: 'shadow-[0_0_16px_rgba(236,72,153,0.3)]',
    textColor: 'text-pink-600 dark:text-pink-400',
  },
  TIKTOK: {
    key: 'TIKTOK',
    label: 'TikTok',
    tileBg: 'bg-rose-500/12 dark:bg-slate-900/90',
    tileBorder: 'border-rose-400/55 dark:border-cyan-400/50',
    glowShadow: 'shadow-[0_0_16px_rgba(244,63,94,0.28)]',
    textColor: 'text-rose-600 dark:text-cyan-300',
  },
  BINANCE: {
    key: 'BINANCE',
    label: 'Binance',
    tileBg: 'bg-amber-400/18 dark:bg-amber-500/20',
    tileBorder: 'border-amber-400/60 dark:border-amber-400/50',
    glowShadow: 'shadow-[0_0_16px_rgba(245,158,11,0.32)]',
    textColor: 'text-amber-600 dark:text-amber-400',
  },
  APPLE: {
    key: 'APPLE',
    label: 'Apple',
    tileBg: 'bg-slate-900/10 dark:bg-white/12',
    tileBorder: 'border-slate-400/50 dark:border-white/35',
    glowShadow: 'shadow-[0_0_14px_rgba(148,163,184,0.28)]',
    textColor: 'text-slate-800 dark:text-slate-100',
  },
  AMAZON: {
    key: 'AMAZON',
    label: 'Amazon',
    tileBg: 'bg-orange-500/15 dark:bg-orange-500/20',
    tileBorder: 'border-orange-400/55 dark:border-orange-400/45',
    glowShadow: 'shadow-[0_0_16px_rgba(249,115,22,0.28)]',
    textColor: 'text-orange-600 dark:text-orange-400',
  },
  PAYPAL: {
    key: 'PAYPAL',
    label: 'PayPal',
    tileBg: 'bg-blue-600/15 dark:bg-blue-600/20',
    tileBorder: 'border-blue-500/50 dark:border-blue-400/45',
    glowShadow: 'shadow-[0_0_15px_rgba(37,99,235,0.28)]',
    textColor: 'text-blue-700 dark:text-blue-300',
  },
  DISCORD: {
    key: 'DISCORD',
    label: 'Discord',
    tileBg: 'bg-indigo-500/15 dark:bg-indigo-500/22',
    tileBorder: 'border-indigo-400/55 dark:border-indigo-400/45',
    glowShadow: 'shadow-[0_0_15px_rgba(99,102,241,0.3)]',
    textColor: 'text-indigo-600 dark:text-indigo-300',
  },
  SNAPCHAT: {
    key: 'SNAPCHAT',
    label: 'Snapchat',
    tileBg: 'bg-yellow-400/20 dark:bg-yellow-400/20',
    tileBorder: 'border-yellow-400/65 dark:border-yellow-300/50',
    glowShadow: 'shadow-[0_0_15px_rgba(250,204,21,0.32)]',
    textColor: 'text-amber-600 dark:text-yellow-300',
  },
  MICROSOFT: {
    key: 'MICROSOFT',
    label: 'Microsoft',
    tileBg: 'bg-cyan-500/15 dark:bg-cyan-500/20',
    tileBorder: 'border-cyan-400/50 dark:border-cyan-400/45',
    glowShadow: 'shadow-[0_0_15px_rgba(6,182,212,0.28)]',
    textColor: 'text-cyan-700 dark:text-cyan-300',
  },
  NETFLIX: {
    key: 'NETFLIX',
    label: 'Netflix',
    tileBg: 'bg-red-500/15 dark:bg-red-500/20',
    tileBorder: 'border-red-400/55 dark:border-red-400/45',
    glowShadow: 'shadow-[0_0_15px_rgba(239,68,68,0.3)]',
    textColor: 'text-red-600 dark:text-red-400',
  },
  UBER: {
    key: 'UBER',
    label: 'Uber',
    tileBg: 'bg-slate-800/12 dark:bg-slate-700/40',
    tileBorder: 'border-slate-400/45 dark:border-slate-500/50',
    glowShadow: 'shadow-[0_0_14px_rgba(100,116,139,0.25)]',
    textColor: 'text-slate-800 dark:text-slate-200',
  },
  TWITTER: {
    key: 'TWITTER',
    label: 'X / Twitter',
    tileBg: 'bg-sky-500/12 dark:bg-slate-800/70',
    tileBorder: 'border-sky-400/45 dark:border-slate-500/50',
    glowShadow: 'shadow-[0_0_14px_rgba(56,189,248,0.25)]',
    textColor: 'text-sky-700 dark:text-sky-300',
  },
  SMS: {
    key: 'SMS',
    label: 'All / SMS',
    tileBg: 'bg-violet-500/15 dark:bg-violet-500/22',
    tileBorder: 'border-violet-400/55 dark:border-violet-400/45',
    glowShadow: 'shadow-[0_0_16px_rgba(139,92,246,0.3)]',
    textColor: 'text-violet-600 dark:text-violet-300',
  },
};

export function resolveServiceKey(raw: string): string {
  const s = String(raw || '').toUpperCase().trim();
  if (s.includes('WHATS')) return 'WHATSAPP';
  if (s.includes('FACEBOOK') || s === 'FB' || s.includes('META')) return 'FACEBOOK';
  if (s.includes('TELEGRAM') || s === 'TG') return 'TELEGRAM';
  if (s.includes('GOOGLE') || s.includes('GMAIL') || s.includes('YOUTUBE')) return 'GOOGLE';
  if (s.includes('INSTA')) return 'INSTAGRAM';
  if (s.includes('TIKTOK')) return 'TIKTOK';
  if (s.includes('BINANCE') || s === 'BNB') return 'BINANCE';
  if (s.includes('APPLE') || s.includes('ICLOUD')) return 'APPLE';
  if (s.includes('AMAZON') || s.includes('AMZN')) return 'AMAZON';
  if (s.includes('PAYPAL')) return 'PAYPAL';
  if (s.includes('DISCORD')) return 'DISCORD';
  if (s.includes('SNAP')) return 'SNAPCHAT';
  if (s.includes('MICROSOFT') || s.includes('OUTLOOK')) return 'MICROSOFT';
  if (s.includes('NETFLIX')) return 'NETFLIX';
  if (s.includes('UBER')) return 'UBER';
  if (s.includes('TWITTER') || s === 'X') return 'TWITTER';
  return s || 'SMS';
}

export function getServiceTheme(raw: string): ServiceThemeMeta {
  const key = resolveServiceKey(raw);
  if (THEME_MAP[key]) return THEME_MAP[key];
  const pretty = key.length > 1 ? key.charAt(0) + key.slice(1).toLowerCase() : 'SMS';
  return {
    ...THEME_MAP.SMS,
    key,
    label: pretty,
  };
}

function BrandSvg({ serviceKey, className }: { serviceKey: string; className: string }) {
  switch (serviceKey) {
    case 'WHATSAPP':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <circle cx="16" cy="16" r="14" fill="#25D366" />
          <path
            fill="#FFFFFF"
            d="M16 7.4a8.4 8.4 0 0 0-7.24 12.66l-.94 3.45 3.53-.92A8.4 8.4 0 1 0 16 7.4Zm4.82 11.87c-.2.57-1.17 1.09-1.62 1.15-.43.06-.98.08-1.58-.1-.37-.12-.84-.28-1.45-.54-2.56-1.1-4.23-3.68-4.36-3.85-.13-.17-1.04-1.39-1.04-2.65 0-1.26.66-1.88.89-2.13.23-.25.51-.31.68-.31h.49c.16 0 .37-.06.58.44.22.52.73 1.79.8 1.92.06.13.1.28.02.45-.08.17-.12.28-.25.43-.13.15-.27.34-.38.45-.13.13-.26.27-.11.53.15.26.66 1.09 1.42 1.76.98.87 1.8 1.14 2.06 1.27.25.13.4.11.55-.06.15-.17.64-.74.81-1 .17-.25.34-.21.57-.13.24.09 1.49.7 1.75.83.25.13.42.19.48.3.06.11.06.64-.14 1.21Z"
          />
        </svg>
      );
    case 'FACEBOOK':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <circle cx="16" cy="16" r="14" fill="#1877F2" />
          <path
            fill="#FFFFFF"
            d="M17.85 25v-8.1h2.72l.41-3.16h-3.13v-2.02c0-.91.25-1.53 1.56-1.53h1.67V7.36c-.29-.04-1.28-.12-2.43-.12-2.41 0-4.06 1.47-4.06 4.17v2.33h-2.73v3.16h2.73V25h3.26Z"
          />
        </svg>
      );
    case 'TELEGRAM':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <circle cx="16" cy="16" r="14" fill="#229ED9" />
          <path
            fill="#FFFFFF"
            d="M22.7 9.95 8.55 15.4c-.97.39-.96.93-.18 1.17l3.63 1.13 8.41-5.31c.4-.24.76-.11.46.15l-6.81 6.15-.25 3.74c.37 0 .53-.17.74-.37l1.77-1.72 3.68 2.72c.68.37 1.17.18 1.34-.63l2.42-11.4c.24-.98-.38-1.43-1.06-1.15Z"
          />
        </svg>
      );
    case 'GOOGLE':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <circle cx="16" cy="16" r="14" fill="#FFFFFF" />
          <path
            fill="#4285F4"
            d="M25.6 16.23c0-.7-.06-1.37-.18-2.02H16v3.83h5.38a4.6 4.6 0 0 1-2 3.02v2.5h3.23c1.89-1.74 2.99-4.3 2.99-7.33Z"
          />
          <path
            fill="#34A853"
            d="M16 26c2.7 0 4.97-.9 6.62-2.44l-3.23-2.5c-.9.6-2.04.96-3.39.96-2.6 0-4.81-1.76-5.6-4.12H7.06v2.58A10 10 0 0 0 16 26Z"
          />
          <path
            fill="#FBBC05"
            d="M10.4 17.9a6 6 0 0 1 0-3.8v-2.58H7.06a10 10 0 0 0 0 8.96l3.34-2.58Z"
          />
          <path
            fill="#EA4335"
            d="M16 9.98c1.47 0 2.79.5 3.83 1.5l2.87-2.88C20.96 6.98 18.7 6 16 6a10 10 0 0 0-8.94 5.52l3.34 2.58c.79-2.36 3-4.12 5.6-4.12Z"
          />
        </svg>
      );
    case 'INSTAGRAM':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <defs>
            <linearGradient id="igGradLogo" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#F58529" />
              <stop offset="45%" stopColor="#DD2A7B" />
              <stop offset="100%" stopColor="#8134AF" />
            </linearGradient>
          </defs>
          <rect x="3" y="3" width="26" height="26" rx="8" fill="url(#igGradLogo)" />
          <rect x="8.2" y="8.2" width="15.6" height="15.6" rx="4.6" fill="none" stroke="#FFFFFF" strokeWidth="2.1" />
          <circle cx="16" cy="16" r="3.8" fill="none" stroke="#FFFFFF" strokeWidth="2.1" />
          <circle cx="20.7" cy="11.3" r="1.2" fill="#FFFFFF" />
        </svg>
      );
    case 'TIKTOK':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <rect x="3" y="3" width="26" height="26" rx="8" fill="#0F172A" />
          <path
            fill="#25F4EE"
            d="M17.2 8.2h2.5a4.6 4.6 0 0 0 3.7 3.7v2.5a7.1 7.1 0 0 1-3.7-1.15v5.65a5.3 5.3 0 1 1-5.3-5.3c.35 0 .68.04 1 .1v2.6a2.7 2.7 0 1 0 1.8 2.55V8.2Z"
            transform="translate(-0.7, -0.5)"
          />
          <path
            fill="#FE2C55"
            d="M17.2 8.2h2.5a4.6 4.6 0 0 0 3.7 3.7v2.5a7.1 7.1 0 0 1-3.7-1.15v5.65a5.3 5.3 0 1 1-5.3-5.3c.35 0 .68.04 1 .1v2.6a2.7 2.7 0 1 0 1.8 2.55V8.2Z"
            transform="translate(0.7, 0.5)"
          />
          <path
            fill="#FFFFFF"
            d="M17.2 8.2h2.5a4.6 4.6 0 0 0 3.7 3.7v2.5a7.1 7.1 0 0 1-3.7-1.15v5.65a5.3 5.3 0 1 1-5.3-5.3c.35 0 .68.04 1 .1v2.6a2.7 2.7 0 1 0 1.8 2.55V8.2Z"
          />
        </svg>
      );
    case 'BINANCE':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <circle cx="16" cy="16" r="14" fill="#181A20" />
          <path
            fill="#F3BA2F"
            d="M16 7.5 20.6 12.1 18.9 13.8 16 10.9 13.1 13.8 11.4 12.1 16 7.5Zm-6.8 6.8 1.7 1.7-1.7 1.7-1.7-1.7 1.7-1.7Zm13.6 0 1.7 1.7-1.7 1.7-1.7-1.7 1.7-1.7ZM16 13.6l2.4 2.4-2.4 2.4-2.4-2.4 2.4-2.4Zm0 7.5 2.9-2.9 1.7 1.7L16 24.5l-4.6-4.6 1.7-1.7 2.9 2.9Z"
          />
        </svg>
      );
    case 'APPLE':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <circle cx="16" cy="16" r="14" fill="#1E293B" />
          <path
            fill="#FFFFFF"
            d="M19.85 16.55c-.02-2.22 1.82-3.3 1.9-3.35-1.04-1.52-2.66-1.73-3.23-1.75-1.36-.14-2.68.82-3.37.82-.71 0-1.77-.8-2.92-.78-1.48.02-2.86.88-3.62 2.21-1.56 2.7-.4 6.69 1.1 8.88.75 1.08 1.63 2.28 2.78 2.24 1.13-.05 1.56-.72 2.92-.72 1.36 0 1.75.72 2.93.69 1.21-.02 1.97-1.08 2.7-2.17.87-1.25 1.22-2.48 1.24-2.55-.03-.01-2.41-.93-2.43-3.52Zm-2.2-6.56c.61-.75 1.03-1.78.91-2.82-.88.04-1.97.59-2.6 1.33-.56.65-1.06 1.71-.93 2.72.99.08 2-.5 2.62-1.23Z"
          />
        </svg>
      );
    case 'AMAZON':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <circle cx="16" cy="16" r="14" fill="#232F3E" />
          <path
            fill="#FFFFFF"
            d="M18.9 18.6c-.45.28-.96.4-1.48.4-1.24 0-1.95-.76-1.95-2.06v-.35c.86-.05 1.6-.13 2.2-.28v2.29Zm-1.23-7.6c-2.22 0-3.82 1.08-4.16 2.95l2.33.25c.2-.92.8-1.43 1.72-1.43 1.03 0 1.56.55 1.56 1.63v.42c-1.55.14-2.88.36-3.86.79-.98.43-1.56 1.28-1.56 2.47 0 1.67 1.17 2.74 2.86 2.74 1.16 0 2.02-.4 2.73-1.22.24.47.45.82.78 1.1l1.94-1.45c-.4-.54-.54-.9-.54-1.84v-3.5c0-1.97-1.28-2.91-3.72-2.91Z"
          />
          <path
            fill="none"
            stroke="#FF9900"
            strokeWidth="2.1"
            strokeLinecap="round"
            d="M9.2 21.8c3.6 2.3 9.7 2.3 13.3-.2"
          />
          <path fill="#FF9900" d="m21.4 20.6 2.6-.3-.8 2.5-1.8-2.2Z" />
        </svg>
      );
    case 'PAYPAL':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <circle cx="16" cy="16" r="14" fill="#003087" />
          <path fill="#0079C1" d="M13.5 9.5h5.2c2.5 0 3.9 1.3 3.5 3.6-.4 2.6-2.2 4.1-4.8 4.1h-2.1l-.8 4.8h-2.6l1.6-12.5Z" />
          <path fill="#FFFFFF" d="M11.6 11.4h4.8c2.2 0 3.5 1.1 3.1 3.2-.4 2.4-2 3.7-4.4 3.7h-1.8l-.7 4.4h-2.5l1.5-11.3Z" />
        </svg>
      );
    case 'DISCORD':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <circle cx="16" cy="16" r="14" fill="#5865F2" />
          <path
            fill="#FFFFFF"
            d="M21.4 11.2a13.2 13.2 0 0 0-3.3-1c-.15.27-.32.63-.44.91a12.3 12.3 0 0 0-3.32 0c-.12-.28-.29-.64-.44-.91a13.2 13.2 0 0 0-3.3 1C8.5 14.3 7.9 17.3 8.2 20.3c1.38 1.02 2.72 1.64 4.04 2.05.33-.44.62-.91.87-1.4-.47-.18-.92-.4-1.35-.66.11-.08.22-.17.33-.26 2.6 1.2 5.42 1.2 8 0 .1.09.21.18.33.26-.43.26-.88.48-1.35.66.25.49.54.96.87 1.4 1.32-.41 2.66-1.03 4.04-2.05.36-3.48-.61-6.46-2.58-9.1Zm-8.04 7.26c-.79 0-1.44-.73-1.44-1.62s.63-1.62 1.44-1.62c.8 0 1.45.73 1.44 1.62 0 .9-.64 1.62-1.44 1.62Zm5.28 0c-.79 0-1.44-.73-1.44-1.62s.63-1.62 1.44-1.62c.8 0 1.45.73 1.44 1.62 0 .9-.63 1.62-1.44 1.62Z"
          />
        </svg>
      );
    case 'SNAPCHAT':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <circle cx="16" cy="16" r="14" fill="#FFFC00" />
          <path
            fill="#FFFFFF"
            stroke="#0F172A"
            strokeWidth="1.4"
            d="M16 8.6c-2.6 0-4.4 1.9-4.4 4.4v1.6c-.45.14-1.15.05-1.45.4-.28.34.05.8.6 1.05.75.34.95.65.5 1.4-.65 1.1-1.9 1.9-3.05 2.15-.45.1-.55.55-.15.8.85.52 2.1.75 2.6 1.2.35.32.2.85.75 1.05.6.22 1.55-.25 2.55.15.65.26 1.25.85 2.05.85s1.4-.59 2.05-.85c1-.4 1.95.07 2.55-.15.55-.2.4-.73.75-1.05.5-.45 1.75-.68 2.6-1.2.4-.25.3-.7-.15-.8-1.15-.25-2.4-1.05-3.05-2.15-.45-.75-.25-1.06.5-1.4.55-.25.88-.71.6-1.05-.3-.35-1-.26-1.45-.4V13c0-2.5-1.8-4.4-4.4-4.4Z"
          />
        </svg>
      );
    case 'MICROSOFT':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <rect x="4" y="4" width="11" height="11" rx="2" fill="#F25022" />
          <rect x="17" y="4" width="11" height="11" rx="2" fill="#7FBA00" />
          <rect x="4" y="17" width="11" height="11" rx="2" fill="#00A4EF" />
          <rect x="17" y="17" width="11" height="11" rx="2" fill="#FFB900" />
        </svg>
      );
    case 'NETFLIX':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <circle cx="16" cy="16" r="14" fill="#141414" />
          <path fill="#B1060F" d="M10.5 8h3.1v16h-3.1V8Zm7.9 0h3.1v16h-3.1V8Z" />
          <path fill="#E50914" d="M10.5 8h3.1l7.9 16h-3.1L10.5 8Z" />
        </svg>
      );
    case 'TWITTER':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <circle cx="16" cy="16" r="14" fill="#0F172A" />
          <path
            fill="#FFFFFF"
            d="M17.6 14.7 23.1 8.5h-1.3l-4.8 5.4-3.8-5.4H8.8l5.8 8.3-5.8 6.7h1.3l5.1-5.8 4.1 5.8h4.4l-6.1-8.8Zm-1.8 2-.6-.8-4.6-6.5h2l3.7 5.2.6.8 4.9 6.9h-2l-4-5.6Z"
          />
        </svg>
      );
    case 'UBER':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <rect x="3" y="3" width="26" height="26" rx="8" fill="#09091A" />
          <path
            fill="#FFFFFF"
            d="M10.8 10.5h2.5v6.4c0 1.6.95 2.55 2.7 2.55s2.7-.95 2.7-2.55v-6.4h2.5v6.5c0 2.9-2.05 4.75-5.2 4.75s-5.2-1.85-5.2-4.75v-6.5Z"
          />
        </svg>
      );
    default:
      return (
        <div className={`${className} rounded-full bg-gradient-to-br from-violet-500 via-fuchsia-500 to-cyan-500 flex items-center justify-center text-white shadow-xs`}>
          <MessageSquare className="w-[56%] h-[56%]" />
        </div>
      );
  }
}

export function ServiceLogo({
  service,
  size = 'md',
  animate = false,
  withTile = false,
  active = false,
}: {
  service: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  animate?: boolean;
  withTile?: boolean;
  active?: boolean;
}) {
  const theme = getServiceTheme(service);

  const iconSizeMap = {
    xs: 'w-4 h-4',
    sm: 'w-5 h-5',
    md: 'w-7 h-7',
    lg: 'w-9 h-9',
  };

  const tileSizeMap = {
    xs: 'w-6 h-6 rounded-lg',
    sm: 'w-8 h-8 rounded-xl',
    md: 'w-11 h-11 rounded-2xl',
    lg: 'w-13 h-13 rounded-2xl',
  };

  const iconEl = (
    <BrandSvg
      serviceKey={theme.key}
      className={`${iconSizeMap[size]} shrink-0 ${animate ? 'animate-logo-float' : ''}`}
    />
  );

  if (!withTile) {
    return iconEl;
  }

  return (
    <div
      className={`${tileSizeMap[size]} flex items-center justify-center border transition-all duration-200 ${theme.tileBg} ${theme.tileBorder} ${
        active ? `${theme.glowShadow} ring-2 ring-violet-500/60 dark:ring-fuchsia-400/60 scale-105` : theme.glowShadow
      }`}
    >
      {iconEl}
    </div>
  );
}
