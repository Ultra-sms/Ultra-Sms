import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { cleanPhoneDigits, getFlagInfoFromNum, stripCountryCode } from '../utils/botLogic';
import { playOtpArrivalSound, unlockNotificationAudio } from '../utils/sound';
import type {
  AssignedNumberEntry,
  AssignedSession,
  BotUser,
  HotRangeBucket,
  LinkedWhatsApp,
  LiveOtpItem,
  LiveTrafficHit,
  WithdrawalRequest,
} from '../types/bot';

export type NavTab = 'numbers' | 'traffic' | 'tools' | 'wallet';

export interface TelegramWebAppUser {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
  photo_url?: string;
}

interface TelegramWebAppInstance {
  ready: () => void;
  isVersionAtLeast?: (version: string) => boolean;
  colorScheme?: 'light' | 'dark';
  initData?: string;
  initDataUnsafe?: {
    user?: TelegramWebAppUser;
    start_param?: string;
  };
  HapticFeedback?: {
    impactOccurred: (style: 'light' | 'medium' | 'heavy') => void;
    notificationOccurred: (type: 'error' | 'success' | 'warning') => void;
  };
}

declare global {
  interface Window {
    Telegram?: {
      WebApp?: TelegramWebAppInstance;
    };
  }
}

export interface ToastMessage {
  id: string;
  kind: 'success' | 'error' | 'info';
  text: string;
}

export interface RuntimeSettings {
  otp_reward: number;
  min_withdraw: number;
  withdraw_on: boolean;
  w_methods: string[];
}

interface AppContextValue {
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  darkMode: boolean;
  toggleDarkMode: () => void;
  soundEnabled: boolean;
  toggleSoundEnabled: () => void;
  telegramUser: TelegramWebAppUser | null;
  settings: RuntimeSettings;
  currentUser: BotUser;
  hotRanges: HotRangeBucket[];
  liveTraffic: LiveTrafficHit[];
  feedLoading: boolean;
  refreshLiveFeed: () => Promise<void>;
  activeSession: AssignedSession | null;
  liveOtps: LiveOtpItem[];
  isPollingOtp: boolean;
  pollLiveOtpsNow: () => Promise<void>;
  linkedNumbers: LinkedWhatsApp[];
  withdrawals: WithdrawalRequest[];
  busyAction: string | null;
  toasts: ToastMessage[];
  pushToast: (kind: ToastMessage['kind'], text: string) => void;
  triggerHaptic: (kind?: 'light' | 'medium' | 'success' | 'error') => void;
  acquireNumbersFromRange: (params: {
    range: string;
    service?: string;
    switchToNumbers?: boolean;
  }) => Promise<AssignedSession | null>;
  toggleCcOnSession: () => void;
  expireActiveSession: () => void;
  submitWithdrawal: (params: {
    amount: number;
    method: string;
    accountNumber: string;
    fullName: string;
  }) => Promise<boolean>;
  linkWhatsAppLocal: (phone: string, status: 'connected' | 'disconnected') => void;
  removeLinkedWhatsApp: (phone: string) => void;
}

const DEFAULT_SETTINGS: RuntimeSettings = {
  otp_reward: 2.5,
  min_withdraw: 30,
  withdraw_on: true,
  w_methods: ['bKash', 'Nagad', 'Binance'],
};

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [activeTab, setActiveTab] = useState<NavTab>('numbers');
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    const saved = localStorage.getItem('dxa_theme');
    if (saved === 'dark') return true;
    if (saved === 'light') return false;
    return window.Telegram?.WebApp?.colorScheme === 'dark';
  });
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    return localStorage.getItem('dxa_sound') !== 'off';
  });

  const [telegramUser, setTelegramUser] = useState<TelegramWebAppUser | null>(null);
  const [settings, setSettings] = useState<RuntimeSettings>(DEFAULT_SETTINGS);
  const [currentUser, setCurrentUser] = useState<BotUser>({
    user_id: 'guest_session',
    display_name: 'Telegram User',
    balance: 0,
    total_refers: 0,
    total_otps: 0,
    total_ws_added: 0,
    today_otps: 0,
    banned: false,
    verified: true,
  });

  const [hotRanges, setHotRanges] = useState<HotRangeBucket[]>([]);
  const [liveTraffic, setLiveTraffic] = useState<LiveTrafficHit[]>([]);
  const [feedLoading, setFeedLoading] = useState<boolean>(true);
  const [activeSession, setActiveSession] = useState<AssignedSession | null>(null);
  const [liveOtps, setLiveOtps] = useState<LiveOtpItem[]>([]);
  const [isPollingOtp, setIsPollingOtp] = useState(false);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRequest[]>([]);
  const [linkedNumbers, setLinkedNumbers] = useState<LinkedWhatsApp[]>([]);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const seenOtpIdsRef = useRef<Set<string>>(new Set());

  const pushToast = useCallback((kind: ToastMessage['kind'], text: string) => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-2), { id, kind, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const triggerHaptic = useCallback((kind: 'light' | 'medium' | 'success' | 'error' = 'light') => {
    const wa = window.Telegram?.WebApp;
    const hf = wa?.HapticFeedback;
    if (!hf || !wa?.isVersionAtLeast?.('6.1')) return;
    if (kind === 'success' || kind === 'error') {
      hf.notificationOccurred(kind);
    } else {
      hf.impactOccurred(kind);
    }
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
    localStorage.setItem('dxa_theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  const toggleDarkMode = useCallback(() => {
    triggerHaptic('light');
    setDarkMode((prev) => !prev);
  }, [triggerHaptic]);

  const toggleSoundEnabled = useCallback(() => {
    unlockNotificationAudio();
    setSoundEnabled((prev) => {
      const next = !prev;
      localStorage.setItem('dxa_sound', next ? 'on' : 'off');
      if (next) playOtpArrivalSound();
      return next;
    });
  }, []);

  // Telegram WebApp compact launch (NO wa.expand()) & auto-session sync
  useEffect(() => {
    const wa = window.Telegram?.WebApp;
    let fallbackTgUser: TelegramWebAppUser | undefined;
    let initData = '';

    if (wa) {
      try {
        wa.ready();
        // Deliberately do NOT call wa.expand() so Mini App opens in comfortable compact view
        if (wa.initDataUnsafe?.user) {
          fallbackTgUser = wa.initDataUnsafe.user;
          setTelegramUser(wa.initDataUnsafe.user);
        }
        initData = wa.initData || '';
      } catch {
        // Running outside Telegram WebView
      }
    }

    fetch('/api/user/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ initData, user: fallbackTgUser }),
    })
      .then((r) => r.json())
      .then((data: {
        user?: BotUser & { username?: string; photo_url?: string };
        withdrawals?: WithdrawalRequest[];
        settings?: RuntimeSettings;
      }) => {
        if (data.user) {
          setCurrentUser(data.user);
          if (!fallbackTgUser && data.user.user_id !== 'guest_session') {
            setTelegramUser({
              id: Number(data.user.user_id) || 0,
              first_name: data.user.display_name,
              username: data.user.username,
              photo_url: data.user.photo_url,
            });
          }
          try {
            const savedSenders = localStorage.getItem(`dxa_senders_${data.user.user_id}`);
            if (savedSenders) setLinkedNumbers(JSON.parse(savedSenders) as LinkedWhatsApp[]);
          } catch {
            // Ignore local sender parse errors
          }
        }
        if (Array.isArray(data.withdrawals)) setWithdrawals(data.withdrawals);
        if (data.settings) setSettings(data.settings);
      })
      .catch(() => {});
  }, []);

  // Live Panel Feed polling (Hot Ranges + Real-Time Traffic)
  const refreshLiveFeed = useCallback(async () => {
    try {
      const res = await fetch('/api/live/feed');
      if (!res.ok) return;
      const data = (await res.json()) as {
        hotRanges?: HotRangeBucket[];
        traffic?: LiveTrafficHit[];
      };
      if (Array.isArray(data.hotRanges)) setHotRanges(data.hotRanges);
      if (Array.isArray(data.traffic)) setLiveTraffic(data.traffic);
    } catch {
      // Ignore transient poll error
    } finally {
      setFeedLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshLiveFeed();
    const timer = setInterval(() => {
      refreshLiveFeed();
    }, 3000);
    return () => clearInterval(timer);
  }, [refreshLiveFeed]);

  // Superfast number pull directly from built-in server API
  const acquireNumbersFromRange = useCallback<AppContextValue['acquireNumbersFromRange']>(
    async ({ range, service = 'WHATSAPP', switchToNumbers = false }) => {
      unlockNotificationAudio();
      const digits = cleanPhoneDigits(range);
      if (digits.length < 3 || digits.length > 10) {
        pushToast('error', 'Enter 3 to 10 range digits (e.g. 26134).');
        return null;
      }

      setBusyAction('get_number');
      triggerHaptic('medium');

      try {
        const res = await fetch('/api/numbers/pull', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            range: digits,
            service,
            userId: currentUser.user_id,
            count: 3,
          }),
        });
        const data = (await res.json()) as {
          numbers?: string[];
          service?: string;
          range?: string;
          rate?: number;
          error?: string;
        };

        if (!res.ok || !data.numbers || data.numbers.length === 0) {
          pushToast('error', data.error || 'No numbers available for this range right now.');
          return null;
        }

        const numbers: AssignedNumberEntry[] = data.numbers.map((raw) => {
          const clean = cleanPhoneDigits(raw);
          return {
            raw: clean,
            stripped: stripCountryCode(clean),
            wsStatus: 'Unknown',
            tgStatus: 'Unknown',
          };
        });

        const flagInfo = getFlagInfoFromNum(numbers[0].raw);
        const session: AssignedSession = {
          id: `sess_${Date.now()}`,
          user_id: currentUser.user_id,
          service: (data.service || service).toUpperCase(),
          country: flagInfo.name,
          iso: flagInfo.iso,
          rate: Number(data.rate ?? settings.otp_reward),
          range_query: digits,
          numbers,
          cc_removed: false,
          expired: false,
          created_at: Date.now(),
        };

        seenOtpIdsRef.current.clear();
        setLiveOtps([]);
        setActiveSession(session);
        if (switchToNumbers) setActiveTab('numbers');
        triggerHaptic('success');
        pushToast('success', `${numbers.length} numbers ready.`);
        return session;
      } catch {
        pushToast('error', 'Failed to pull numbers. Please try again.');
        return null;
      } finally {
        setBusyAction(null);
      }
    },
    [currentUser.user_id, settings.otp_reward, pushToast, triggerHaptic],
  );

  // Superfast real-time Live OTP polling + Sound Notification
  const pollLiveOtpsNow = useCallback(async () => {
    if (!activeSession || activeSession.expired || activeSession.numbers.length === 0) {
      setLiveOtps([]);
      return;
    }
    setIsPollingOtp(true);
    try {
      const res = await fetch('/api/otp/poll', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          numbers: activeSession.numbers.map((n) => n.raw),
          userId: currentUser.user_id,
        }),
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        messages?: LiveOtpItem[];
        user?: BotUser;
      };
      if (data.user) {
        setCurrentUser(data.user);
      }
      if (Array.isArray(data.messages)) {
        let hasBrandNewOtp = false;
        for (const m of data.messages) {
          if (!seenOtpIdsRef.current.has(m.id)) {
            seenOtpIdsRef.current.add(m.id);
            hasBrandNewOtp = true;
          }
        }
        setLiveOtps(data.messages);
        if (hasBrandNewOtp) {
          triggerHaptic('success');
          if (soundEnabled) playOtpArrivalSound();
          pushToast('success', 'New OTP received!');
        }
      }
    } catch {
      // Ignore transient poll error
    } finally {
      setIsPollingOtp(false);
    }
  }, [activeSession, currentUser.user_id, soundEnabled, triggerHaptic, pushToast]);

  useEffect(() => {
    if (!activeSession || activeSession.expired || activeSession.numbers.length === 0) {
      setLiveOtps([]);
      return;
    }
    pollLiveOtpsNow();
    const timer = setInterval(() => {
      pollLiveOtpsNow();
    }, 2000);
    return () => clearInterval(timer);
  }, [activeSession, pollLiveOtpsNow]);

  const toggleCcOnSession = useCallback(() => {
    if (!activeSession) return;
    triggerHaptic('light');
    setActiveSession({ ...activeSession, cc_removed: !activeSession.cc_removed });
  }, [activeSession, triggerHaptic]);

  const expireActiveSession = useCallback(() => {
    setActiveSession(null);
    setLiveOtps([]);
    seenOtpIdsRef.current.clear();
  }, []);

  const submitWithdrawal = useCallback<AppContextValue['submitWithdrawal']>(
    async ({ amount, method, accountNumber, fullName }) => {
      setBusyAction('withdraw');
      triggerHaptic('medium');
      try {
        const res = await fetch('/api/user/withdraw', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId: currentUser.user_id,
            fullName,
            amount,
            method,
            accountNumber,
          }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          user?: BotUser;
          withdrawal?: WithdrawalRequest;
          error?: string;
        };
        if (!res.ok || !data.ok) {
          pushToast('error', data.error || 'Withdrawal failed.');
          return false;
        }
        if (data.user) setCurrentUser(data.user);
        if (data.withdrawal) setWithdrawals((prev) => [data.withdrawal!, ...prev]);
        triggerHaptic('success');
        pushToast('success', `Withdrawal submitted for ৳${amount}.`);
        return true;
      } catch {
        pushToast('error', 'Failed to submit withdrawal.');
        return false;
      } finally {
        setBusyAction(null);
      }
    },
    [currentUser.user_id, triggerHaptic, pushToast],
  );

  const linkWhatsAppLocal = useCallback(
    (phone: string, status: 'connected' | 'disconnected') => {
      const clean = cleanPhoneDigits(phone);
      if (!clean) return;
      const entry: LinkedWhatsApp = {
        phone: clean,
        user_id: currentUser.user_id,
        status,
        linked_at: Date.now(),
      };
      setLinkedNumbers((prev) => {
        const next = [entry, ...prev.filter((p) => p.phone !== clean)];
        try {
          localStorage.setItem(`dxa_senders_${currentUser.user_id}`, JSON.stringify(next));
        } catch {
          // Ignore storage error
        }
        return next;
      });
      pushToast('success', `Linked +${clean}.`);
    },
    [currentUser.user_id, pushToast],
  );

  const removeLinkedWhatsApp = useCallback(
    (phone: string) => {
      const clean = cleanPhoneDigits(phone);
      setLinkedNumbers((prev) => {
        const next = prev.filter((p) => p.phone !== clean);
        try {
          localStorage.setItem(`dxa_senders_${currentUser.user_id}`, JSON.stringify(next));
        } catch {
          // Ignore storage error
        }
        return next;
      });
      pushToast('info', `Removed +${clean}.`);
    },
    [currentUser.user_id, pushToast],
  );

  const value = useMemo<AppContextValue>(
    () => ({
      activeTab,
      setActiveTab,
      darkMode,
      toggleDarkMode,
      soundEnabled,
      toggleSoundEnabled,
      telegramUser,
      settings,
      currentUser,
      hotRanges,
      liveTraffic,
      feedLoading,
      refreshLiveFeed,
      activeSession,
      liveOtps,
      isPollingOtp,
      pollLiveOtpsNow,
      linkedNumbers,
      withdrawals,
      busyAction,
      toasts,
      pushToast,
      triggerHaptic,
      acquireNumbersFromRange,
      toggleCcOnSession,
      expireActiveSession,
      submitWithdrawal,
      linkWhatsAppLocal,
      removeLinkedWhatsApp,
    }),
    [
      activeTab,
      darkMode,
      toggleDarkMode,
      soundEnabled,
      toggleSoundEnabled,
      telegramUser,
      settings,
      currentUser,
      hotRanges,
      liveTraffic,
      feedLoading,
      refreshLiveFeed,
      activeSession,
      liveOtps,
      isPollingOtp,
      pollLiveOtpsNow,
      linkedNumbers,
      withdrawals,
      busyAction,
      toasts,
      pushToast,
      triggerHaptic,
      acquireNumbersFromRange,
      toggleCcOnSession,
      expireActiveSession,
      submitWithdrawal,
      linkWhatsAppLocal,
      removeLinkedWhatsApp,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
