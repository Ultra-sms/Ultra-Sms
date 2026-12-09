import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  testConnection,
} from '../lib/firebase';
import {
  DEFAULT_BOT_CONFIG,
  PREVIEW_BATCHES,
  PREVIEW_PUBLIC_CONFIG,
  PREVIEW_USERS,
  PREVIEW_WITHDRAWALS,
  createPreviewTraffic,
} from '../data/botDefaults';
import {
  buildPublicConfigFromAdmin,
  cleanPhoneDigits,
  getFlagInfoFromNum,
  parseBotDataJson,
  parseNumbersTxt,
  stripCountryCode,
  validateWithdrawal,
} from '../utils/botLogic';
import type {
  AssignedNumberEntry,
  AssignedSession,
  BotConfig,
  BotUser,
  LinkedWhatsApp,
  LiveOtpItem,
  NumberBatch,
  ProviderId,
  PublicConfig,
  TrafficEvent,
  WithdrawalRequest,
} from '../types/bot';

export type NavTab = 'numbers' | 'traffic' | 'tools' | 'wallet' | 'admin';

export interface TelegramWebAppUser {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
  photo_url?: string;
}

interface TelegramWebAppInstance {
  ready: () => void;
  expand: () => void;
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
  onEvent?: (eventType: string, cb: () => void) => void;
  offEvent?: (eventType: string, cb: () => void) => void;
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

interface AppContextValue {
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  darkMode: boolean;
  toggleDarkMode: () => void;
  telegramUser: TelegramWebAppUser | null;
  deepLinkParam: string | null;
  authReady: boolean;
  firebaseUser: FirebaseUser | null;
  isLiveMode: boolean;
  isAdmin: boolean;
  firestoreConnected: boolean | null;
  adminAuthModalOpen: boolean;
  setAdminAuthModalOpen: (v: boolean) => void;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  publicConfig: PublicConfig;
  adminConfig: BotConfig;
  currentUser: BotUser;
  activeSession: AssignedSession | null;
  liveOtps: LiveOtpItem[];
  isPollingOtp: boolean;
  pollLiveOtpsNow: () => Promise<void>;
  sessionHistory: AssignedSession[];
  trafficEvents: TrafficEvent[];
  linkedNumbers: LinkedWhatsApp[];
  withdrawals: WithdrawalRequest[];
  allUsers: BotUser[];
  allBatches: NumberBatch[];
  cooldownRemaining: number;
  busyAction: string | null;
  toasts: ToastMessage[];
  pushToast: (kind: ToastMessage['kind'], text: string) => void;
  triggerHaptic: (kind?: 'light' | 'medium' | 'success' | 'error') => void;
  acquireNumbers: (params: {
    service: string;
    country: string;
    iso: string;
    rate: number;
    provider: ProviderId;
    query?: string;
    batchId?: string;
  }) => Promise<AssignedSession | null>;
  refreshActiveSessionCheckers: () => Promise<void>;
  toggleCcOnSession: () => Promise<void>;
  expireActiveSession: () => Promise<void>;
  submitWithdrawal: (params: {
    amount: number;
    method: string;
    accountNumber: string;
    fullName: string;
  }) => Promise<boolean>;
  linkWhatsAppLocal: (phone: string, status: 'connected' | 'disconnected') => Promise<void>;
  removeLinkedWhatsApp: (phone: string) => Promise<void>;
  saveAdminConfig: (next: BotConfig) => Promise<void>;
  uploadNumberBatch: (params: {
    filename: string;
    service: string;
    country: string;
    rate: number;
    rawNumbersText: string;
  }) => Promise<number>;
  deleteNumberBatch: (batchId: string) => Promise<void>;
  processWithdrawalDecision: (reqId: string, decision: 'approved' | 'rejected') => Promise<void>;
  adjustUserBalance: (userId: string, delta: number) => Promise<void>;
  toggleUserBan: (userId: string) => Promise<void>;
  importBotDataJson: (rawJson: string) => Promise<{ batches: number; users: number }>;
  exportBotDataJson: () => string;
  refreshData: () => Promise<void>;
  seedAdminDefaults: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [activeTab, setActiveTab] = useState<NavTab>('numbers');
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    const saved = localStorage.getItem('dxa_theme');
    if (saved === 'dark') return true;
    if (saved === 'light') return false;
    return window.Telegram?.WebApp?.colorScheme === 'dark';
  });

  const [telegramUser, setTelegramUser] = useState<TelegramWebAppUser | null>(null);
  const [telegramVerifiedAdmin, setTelegramVerifiedAdmin] = useState(false);
  const [deepLinkParam, setDeepLinkParam] = useState<string | null>(null);

  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [firestoreConnected, setFirestoreConnected] = useState<boolean | null>(null);
  const [isAdminDoc, setIsAdminDoc] = useState(false);
  const [adminAuthModalOpen, setAdminAuthModalOpen] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.location.search.includes('admin=1') || window.location.hash === '#admin';
  });

  const [publicConfig, setPublicConfig] = useState<PublicConfig>(PREVIEW_PUBLIC_CONFIG);
  const [adminConfig, setAdminConfig] = useState<BotConfig>(DEFAULT_BOT_CONFIG);
  const [currentUser, setCurrentUser] = useState<BotUser>({
    user_id: '7743811383',
    display_name: 'Telegram User',
    balance: 145.5,
    total_refers: 14,
    total_otps: 1890,
    total_ws_added: 6,
    today_otps: 142,
    banned: false,
    verified: true,
  });

  const [activeSession, setActiveSession] = useState<AssignedSession | null>(null);
  const [liveOtps, setLiveOtps] = useState<LiveOtpItem[]>([]);
  const [isPollingOtp, setIsPollingOtp] = useState(false);
  const [sessionHistory, setSessionHistory] = useState<AssignedSession[]>([]);
  const [trafficEvents, setTrafficEvents] = useState<TrafficEvent[]>(() => createPreviewTraffic());
  const [linkedNumbers, setLinkedNumbers] = useState<LinkedWhatsApp[]>([
    {
      phone: '8801711223344',
      user_id: '7743811383',
      status: 'connected',
      gateway: 'OrabitSMS API',
      linked_at: Date.now() - 3600_000,
    },
  ]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRequest[]>(PREVIEW_WITHDRAWALS);
  const [allUsers, setAllUsers] = useState<BotUser[]>(PREVIEW_USERS);
  const [allBatches, setAllBatches] = useState<NumberBatch[]>(PREVIEW_BATCHES);
  const [cooldownUntil, setCooldownUntil] = useState<number>(0);
  const [cooldownRemaining, setCooldownRemaining] = useState<number>(0);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const isLiveMode = Boolean(firebaseUser && firebaseUser.emailVerified);
  const isFirebaseAdmin = Boolean(
    isLiveMode && (firebaseUser?.email === BOOTSTRAPPED_ADMIN_EMAIL || isAdminDoc),
  );
  const isAdmin = telegramVerifiedAdmin || isFirebaseAdmin;

  const pushToast = useCallback((kind: ToastMessage['kind'], text: string) => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, kind, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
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

  useEffect(() => {
    if (activeTab === 'admin' && !isAdmin) {
      setActiveTab('numbers');
    }
  }, [activeTab, isAdmin]);

  const toggleDarkMode = useCallback(() => {
    triggerHaptic('light');
    setDarkMode((prev) => !prev);
  }, [triggerHaptic]);

  // Telegram WebApp auto-login & server HMAC verification
  useEffect(() => {
    const wa = window.Telegram?.WebApp;
    if (!wa) return;
    try {
      wa.ready();
      wa.expand();
      const applyTgUser = (u: TelegramWebAppUser) => {
        setTelegramUser(u);
        const fullName = [u.first_name, u.last_name].filter(Boolean).join(' ').trim();
        setCurrentUser((prev) => ({
          ...prev,
          user_id: String(u.id),
          telegram_id: String(u.id),
          display_name: fullName || u.username || prev.display_name,
        }));
      };

      if (wa.initDataUnsafe?.user) {
        applyTgUser(wa.initDataUnsafe.user);
      }
      if (wa.initDataUnsafe?.start_param) {
        setDeepLinkParam(wa.initDataUnsafe.start_param);
      }
      if (wa.initData) {
        fetch('/api/telegram/session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ initData: wa.initData }),
        })
          .then((r) => r.json())
          .then((data: { verified?: boolean; user?: TelegramWebAppUser; isAdmin?: boolean }) => {
            if (data.user) applyTgUser(data.user);
            if (data.verified && data.isAdmin) {
              setTelegramVerifiedAdmin(true);
            }
          })
          .catch(() => {});
      }
    } catch {
      // Running outside Telegram WebView
    }
  }, []);

  // Cooldown ticker
  useEffect(() => {
    const timer = setInterval(() => {
      const rem = Math.max(0, Math.ceil((cooldownUntil - Date.now()) / 1000));
      setCooldownRemaining(rem);
    }, 500);
    return () => clearInterval(timer);
  }, [cooldownUntil]);

  // Startup connection check & Auth listener
  useEffect(() => {
    testConnection().then((ok) => setFirestoreConnected(ok));
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  const refreshData = useCallback(async () => {
    if (!firebaseUser || !firebaseUser.emailVerified) return;
    const uid = firebaseUser.uid;
    const emailIsOwner = firebaseUser.email === BOOTSTRAPPED_ADMIN_EMAIL;

    try {
      let adminFlag = emailIsOwner;
      if (!adminFlag) {
        try {
          const admSnap = await getDoc(doc(db, 'admins', uid));
          adminFlag = admSnap.exists();
        } catch {
          adminFlag = false;
        }
      }
      setIsAdminDoc(adminFlag);

      // Load or create current user profile
      const userRef = doc(db, 'users', uid);
      try {
        const uSnap = await getDoc(userRef);
        if (uSnap.exists()) {
          setCurrentUser(uSnap.data() as BotUser);
        } else {
          const newUser: BotUser = {
            user_id: uid,
            auth_uid: uid,
            telegram_id: telegramUser ? String(telegramUser.id) : undefined,
            display_name:
              firebaseUser.displayName ||
              telegramUser?.first_name ||
              firebaseUser.email?.split('@')[0] ||
              'Member',
            email: firebaseUser.email || undefined,
            balance: 0,
            total_refers: 0,
            total_otps: 0,
            total_ws_added: 0,
            today_otps: 0,
            banned: false,
            verified: false,
            created_at: serverTimestamp(),
            updated_at: serverTimestamp(),
          };
          await setDoc(userRef, newUser);
          setCurrentUser({ ...newUser, created_at: Date.now(), updated_at: Date.now() });
        }
      } catch (err) {
        handleFirestoreError(err, 'get', `users/${uid}`);
      }

      // Public config
      try {
        const pubSnap = await getDoc(doc(db, 'public_config', 'app'));
        if (pubSnap.exists()) {
          setPublicConfig(pubSnap.data() as PublicConfig);
        }
      } catch (err) {
        handleFirestoreError(err, 'get', 'public_config/app');
      }

      // User's withdrawals (or all for admin)
      try {
        const wQ = adminFlag
          ? query(collection(db, 'withdrawals'), orderBy('timestamp', 'desc'), limit(40))
          : query(
              collection(db, 'withdrawals'),
              where('user_id', '==', uid),
              orderBy('timestamp', 'desc'),
              limit(20),
            );
        const wSnap = await getDocs(wQ);
        setWithdrawals(wSnap.docs.map((d) => ({ id: d.id, ...(d.data() as WithdrawalRequest) })));
      } catch (err) {
        handleFirestoreError(err, 'list', 'withdrawals');
      }

      // Linked WhatsApp accounts
      try {
        const lwQ = adminFlag
          ? query(collection(db, 'linked_whatsapp'), limit(40))
          : query(collection(db, 'linked_whatsapp'), where('user_id', '==', uid), limit(20));
        const lwSnap = await getDocs(lwQ);
        setLinkedNumbers(lwSnap.docs.map((d) => d.data() as LinkedWhatsApp));
      } catch (err) {
        handleFirestoreError(err, 'list', 'linked_whatsapp');
      }

      // Recent traffic events
      try {
        const tQ = query(collection(db, 'traffic_events'), orderBy('created_at', 'desc'), limit(80));
        const tSnap = await getDocs(tQ);
        if (!tSnap.empty) {
          setTrafficEvents(tSnap.docs.map((d) => ({ id: d.id, ...(d.data() as TrafficEvent) })));
        }
      } catch (err) {
        handleFirestoreError(err, 'list', 'traffic_events');
      }

      // Assigned sessions
      try {
        const sQ = query(
          collection(db, 'assigned_sessions'),
          where('user_id', '==', uid),
          orderBy('created_at', 'desc'),
          limit(10),
        );
        const sSnap = await getDocs(sQ);
        const sessions = sSnap.docs.map((d) => ({ id: d.id, ...(d.data() as AssignedSession) }));
        setSessionHistory(sessions);
        const latestActive = sessions.find((s) => !s.expired) || null;
        setActiveSession(latestActive);
      } catch (err) {
        handleFirestoreError(err, 'list', 'assigned_sessions');
      }

      // Admin collections
      if (adminFlag) {
        try {
          const [cfgSnap, batchesSnap, usersSnap] = await Promise.all([
            getDoc(doc(db, 'settings', 'bot_config')),
            getDocs(query(collection(db, 'number_batches'), limit(60))),
            getDocs(query(collection(db, 'users'), limit(100))),
          ]);
          if (cfgSnap.exists()) {
            const loadedCfg = { ...DEFAULT_BOT_CONFIG, ...(cfgSnap.data() as Partial<BotConfig>) };
            setAdminConfig(loadedCfg);
            firebaseUser.getIdToken().then((idToken) => {
              fetch('/api/admin/sync-runtime', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  initData: window.Telegram?.WebApp?.initData,
                  firebaseIdToken: idToken,
                  panels: loadedCfg.panels,
                }),
              }).catch(() => {});
            }).catch(() => {});
          }
          setAllBatches(batchesSnap.docs.map((d) => d.data() as NumberBatch));
          setAllUsers(usersSnap.docs.map((d) => d.data() as BotUser));
        } catch (err) {
          handleFirestoreError(err, 'get', 'settings/bot_config');
        }
      }
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Failed to load Firestore workspace');
    }
  }, [firebaseUser, telegramUser, pushToast]);

  useEffect(() => {
    if (authReady && firebaseUser?.emailVerified) {
      refreshData();
    }
  }, [authReady, firebaseUser, refreshData]);

  // Real-time Live OTP Inbox polling for active assigned numbers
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
        body: JSON.stringify({ numbers: activeSession.numbers.map((n) => n.raw) }),
      });
      if (!res.ok) return;
      const data = (await res.json()) as { messages?: LiveOtpItem[] };
      if (Array.isArray(data.messages)) {
        setLiveOtps((prev) => {
          if (data.messages && data.messages.length > prev.length) {
            triggerHaptic('success');
          }
          return data.messages || [];
        });
      }
    } catch {
      // Ignore transient network poll error
    } finally {
      setIsPollingOtp(false);
    }
  }, [activeSession, triggerHaptic]);

  useEffect(() => {
    if (!activeSession || activeSession.expired || activeSession.numbers.length === 0) {
      setLiveOtps([]);
      return;
    }
    pollLiveOtpsNow();
    const timer = setInterval(() => {
      pollLiveOtpsNow();
    }, 4000);
    return () => clearInterval(timer);
  }, [activeSession, pollLiveOtpsNow]);

  const signInWithGoogle = useCallback(async () => {
    try {
      setBusyAction('auth');
      await signInWithPopup(auth, googleProvider);
      setAdminAuthModalOpen(false);
      pushToast('success', 'Signed in & synced.');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Google sign-in cancelled');
    } finally {
      setBusyAction(null);
    }
  }, [pushToast]);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
    setIsAdminDoc(false);
    setActiveTab('numbers');
    setPublicConfig(PREVIEW_PUBLIC_CONFIG);
    setAllBatches(PREVIEW_BATCHES);
    setAllUsers(PREVIEW_USERS);
    setWithdrawals(PREVIEW_WITHDRAWALS);
    setTrafficEvents(createPreviewTraffic());
    pushToast('info', 'Signed out.');
  }, [pushToast]);

  const syncPublicFromAdminState = useCallback(
    async (nextCfg: BotConfig, nextBatches: NumberBatch[], nextUsers: BotUser[]) => {
      const nextPub = buildPublicConfigFromAdmin(nextCfg, nextBatches, nextUsers);
      if (!isLiveMode) {
        for (const [svc, opts] of Object.entries(PREVIEW_PUBLIC_CONFIG.services_catalog)) {
          const extOpts = opts.filter((o) => o.provider !== 'local');
          if (extOpts.length > 0) {
            const existing = nextPub.services_catalog[svc] || [];
            const localOnly = existing.filter((o) => o.provider === 'local');
            const customExt = existing.filter((o) => o.provider !== 'local');
            nextPub.services_catalog[svc] = [...localOnly, ...(customExt.length > 0 ? customExt : extOpts)];
          }
        }
      }
      setPublicConfig(nextPub);
      if (isLiveMode && isAdmin) {
        try {
          await setDoc(doc(db, 'public_config', 'app'), {
            ...nextPub,
            updated_at: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, 'write', 'public_config/app');
        }
      }
    },
    [isLiveMode, isAdmin],
  );

  const seedAdminDefaults = useCallback(async () => {
    if (!isLiveMode || !isAdmin) return;
    setBusyAction('seed');
    try {
      await setDoc(doc(db, 'settings', 'bot_config'), DEFAULT_BOT_CONFIG);
      await syncPublicFromAdminState(DEFAULT_BOT_CONFIG, PREVIEW_BATCHES, allUsers);
      for (const batch of PREVIEW_BATCHES) {
        await setDoc(doc(db, 'number_batches', batch.batch_id), {
          ...batch,
          updated_at: serverTimestamp(),
        });
      }
      setAdminConfig(DEFAULT_BOT_CONFIG);
      setAllBatches(PREVIEW_BATCHES);
      pushToast('success', 'Initialized Firestore bot configuration and starter stock batches.');
    } catch (err) {
      handleFirestoreError(err, 'write', 'settings/bot_config');
    } finally {
      setBusyAction(null);
    }
  }, [isLiveMode, isAdmin, allUsers, syncPublicFromAdminState, pushToast]);

  const acquireNumbers = useCallback<AppContextValue['acquireNumbers']>(
    async ({ service, country, iso, rate, provider, query: rangeQuery, batchId }) => {
      if (currentUser.banned) {
        pushToast('error', 'Your account is restricted from acquiring numbers.');
        return null;
      }
      if (cooldownRemaining > 0) {
        pushToast('error', `Please wait ${cooldownRemaining}s cooldown before next request.`);
        return null;
      }

      setBusyAction('get_number');
      triggerHaptic('medium');

      try {
        const reqCount = Math.max(1, Math.min(10, Number(publicConfig.num_req || 3)));
        let rawNumbers: string[] = [];

        if (provider === 'local') {
          const targetBatch =
            allBatches.find((b) => b.batch_id === batchId) ||
            allBatches.find(
              (b) =>
                b.service.toUpperCase() === service.toUpperCase() &&
                b.country.toLowerCase() === country.toLowerCase() &&
                b.available_count > 0,
            ) ||
            allBatches.find(
              (b) => rangeQuery && b.numbers.some((n) => cleanPhoneDigits(n).startsWith(cleanPhoneDigits(rangeQuery))),
            );

          if (targetBatch && targetBatch.numbers.length > 0) {
            const matching = rangeQuery
              ? targetBatch.numbers.filter((n) => cleanPhoneDigits(n).startsWith(cleanPhoneDigits(rangeQuery)))
              : targetBatch.numbers;
            const pool = matching.length > 0 ? matching : targetBatch.numbers;
            rawNumbers = pool.slice(0, reqCount);

            if (rawNumbers.length > 0) {
              const remainingNums = targetBatch.numbers.filter((n) => !rawNumbers.includes(n));
              const updatedBatches = allBatches.map((b) =>
                b.batch_id === targetBatch.batch_id
                  ? { ...b, numbers: remainingNums, available_count: remainingNums.length }
                  : b,
              );
              setAllBatches(updatedBatches);
              if (isLiveMode && isAdmin) {
                await setDoc(
                  doc(db, 'number_batches', targetBatch.batch_id),
                  {
                    ...targetBatch,
                    numbers: remainingNums,
                    available_count: remainingNums.length,
                    updated_at: serverTimestamp(),
                  },
                );
              }
              await syncPublicFromAdminState(adminConfig, updatedBatches, allUsers);
            }
          }
        } else {
          const apiKeys =
            provider === 'stex'
              ? adminConfig.stex_keys
              : provider === 'voltx'
                ? adminConfig.voltx_keys
                : provider === 'zenex'
                  ? adminConfig.zenex_keys
                  : adminConfig.mino_keys;

          if (apiKeys && apiKeys.length > 0 && rangeQuery) {
            const resp = await fetch('/api/providers/getnum', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ provider, query: rangeQuery, count: reqCount, apiKeys }),
            });
            const json = (await resp.json()) as { numbers?: string[]; error?: string };
            if (json.numbers && json.numbers.length > 0) {
              rawNumbers = json.numbers;
            } else if (!isLiveMode) {
              // Preview sandbox synthesis when testing external provider without live keys
              const prefix = cleanPhoneDigits(rangeQuery || '88017');
              rawNumbers = Array.from({ length: reqCount }, (_, idx) => `${prefix}${Math.floor(100000 + Math.random() * 899999 + idx)}`);
            } else {
              pushToast('error', json.error || 'Provider returned out of stock.');
              return null;
            }
          } else if (!isLiveMode) {
            const prefix = cleanPhoneDigits(rangeQuery || '88017');
            rawNumbers = Array.from({ length: reqCount }, (_, idx) => `${prefix}${Math.floor(100000 + Math.random() * 899999 + idx)}`);
          } else {
            pushToast('error', `No API key configured for ${provider.toUpperCase()}.`);
            return null;
          }
        }

        if (rawNumbers.length === 0) {
          pushToast('error', 'Selected range is currently out of stock.');
          return null;
        }

        const shouldCheckWs =
          publicConfig.ws_checker_on &&
          (publicConfig.ws_checker_services.length === 0 ||
            publicConfig.ws_checker_services.includes(service.toUpperCase()));
        const shouldCheckTg =
          publicConfig.tg_checker_on &&
          (publicConfig.tg_checker_services.length === 0 ||
            publicConfig.tg_checker_services.includes(service.toUpperCase()));

        let wsMap: Record<string, 'Good' | 'Bad' | 'Unknown'> = {};
        let tgMap: Record<string, 'Good' | 'Bad' | 'Unknown'> = {};

        const connectedSenders = linkedNumbers
          .filter((l) => l.status === 'connected' && l.user_id === currentUser.user_id)
          .map((l) => l.phone);

        if (shouldCheckWs && adminConfig.master_api_key && connectedSenders.length > 0) {
          try {
            const r = await fetch('/api/checker/batch-ws', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                masterApiUrl: adminConfig.master_api_url,
                apiKey: adminConfig.master_api_key,
                phones: rawNumbers,
                senders: connectedSenders,
              }),
            });
            const d = (await r.json()) as { results?: Record<string, 'Good' | 'Bad' | 'Unknown'> };
            if (d.results) wsMap = d.results;
          } catch {
            // Leave Unknown
          }
        }

        if (shouldCheckTg && adminConfig.master_api_key) {
          try {
            const r = await fetch('/api/checker/batch-tg', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                masterApiUrl: adminConfig.master_api_url,
                apiKey: adminConfig.master_api_key,
                phones: rawNumbers,
              }),
            });
            const d = (await r.json()) as { results?: Record<string, 'Good' | 'Bad' | 'Unknown'> };
            if (d.results) tgMap = d.results;
          } catch {
            // Leave Unknown
          }
        }

        const numbers: AssignedNumberEntry[] = rawNumbers.map((raw) => {
          const clean = cleanPhoneDigits(raw);
          const fallbackWs =
            !isLiveMode && service.toUpperCase() === 'WHATSAPP'
              ? (Number(clean.slice(-1)) % 3 === 0 ? 'Bad' : 'Good')
              : 'Unknown';
          const fallbackTg =
            !isLiveMode && service.toUpperCase() === 'TELEGRAM'
              ? (Number(clean.slice(-1)) % 4 === 0 ? 'Bad' : 'Good')
              : 'Unknown';
          return {
            raw: clean,
            stripped: stripCountryCode(clean),
            wsStatus: wsMap[clean] || fallbackWs,
            tgStatus: tgMap[clean] || fallbackTg,
          };
        });

        const flagInfo = getFlagInfoFromNum(numbers[0].raw);
        const sessionId = `sess_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        const newSession: AssignedSession = {
          id: sessionId,
          user_id: currentUser.user_id,
          service: service.toUpperCase(),
          country: country || flagInfo.name,
          iso: iso || flagInfo.iso,
          rate,
          provider,
          range_query: rangeQuery || '',
          numbers,
          cc_removed: false,
          expired: false,
          created_at: Date.now(),
        };

        if (activeSession?.id && isLiveMode) {
          try {
            await updateDoc(doc(db, 'assigned_sessions', activeSession.id), { expired: true });
          } catch {
            // Ignore expiry error
          }
        }

        if (isLiveMode && firebaseUser) {
          try {
            await setDoc(doc(db, 'assigned_sessions', sessionId), {
              ...newSession,
              user_id: firebaseUser.uid,
              created_at: serverTimestamp(),
            });
          } catch (err) {
            handleFirestoreError(err, 'create', `assigned_sessions/${sessionId}`);
          }
        }

        setActiveSession(newSession);
        setSessionHistory((prev) => [newSession, ...prev.slice(0, 9)]);
        setCooldownUntil(Date.now() + Number(publicConfig.cooldown || 0) * 1000);
        triggerHaptic('success');
        pushToast('success', `Assigned ${numbers.length} ${service.toUpperCase()} number(s).`);
        return newSession;
      } finally {
        setBusyAction(null);
      }
    },
    [
      currentUser,
      cooldownRemaining,
      publicConfig,
      allBatches,
      isLiveMode,
      isAdmin,
      adminConfig,
      allUsers,
      linkedNumbers,
      activeSession,
      firebaseUser,
      syncPublicFromAdminState,
      triggerHaptic,
      pushToast,
    ],
  );

  const toggleCcOnSession = useCallback(async () => {
    if (!activeSession) return;
    triggerHaptic('light');
    const nextCc = !activeSession.cc_removed;
    setActiveSession({ ...activeSession, cc_removed: nextCc });
    if (isLiveMode && activeSession.id) {
      try {
        await updateDoc(doc(db, 'assigned_sessions', activeSession.id), { cc_removed: nextCc });
      } catch (err) {
        handleFirestoreError(err, 'update', `assigned_sessions/${activeSession.id}`);
      }
    }
  }, [activeSession, isLiveMode, triggerHaptic]);

  const expireActiveSession = useCallback(async () => {
    if (!activeSession) return;
    const prevId = activeSession.id;
    setActiveSession(null);
    if (isLiveMode && prevId) {
      try {
        await updateDoc(doc(db, 'assigned_sessions', prevId), { expired: true });
      } catch (err) {
        handleFirestoreError(err, 'update', `assigned_sessions/${prevId}`);
      }
    }
  }, [activeSession, isLiveMode]);

  const refreshActiveSessionCheckers = useCallback(async () => {
    if (!activeSession) return;
    setBusyAction('refresh_checker');
    try {
      const phones = activeSession.numbers.map((n) => n.raw);
      const connectedSenders = linkedNumbers
        .filter((l) => l.status === 'connected' && l.user_id === currentUser.user_id)
        .map((l) => l.phone);

      let wsMap: Record<string, 'Good' | 'Bad' | 'Unknown'> = {};
      let tgMap: Record<string, 'Good' | 'Bad' | 'Unknown'> = {};

      if (adminConfig.master_api_key && connectedSenders.length > 0) {
        const res = await fetch('/api/checker/batch-ws', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            masterApiUrl: adminConfig.master_api_url,
            apiKey: adminConfig.master_api_key,
            phones,
            senders: connectedSenders,
          }),
        });
        const data = (await res.json()) as { results?: Record<string, 'Good' | 'Bad' | 'Unknown'> };
        if (data.results) wsMap = data.results;
      }

      if (adminConfig.master_api_key) {
        const res = await fetch('/api/checker/batch-tg', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            masterApiUrl: adminConfig.master_api_url,
            apiKey: adminConfig.master_api_key,
            phones,
          }),
        });
        const data = (await res.json()) as { results?: Record<string, 'Good' | 'Bad' | 'Unknown'> };
        if (data.results) tgMap = data.results;
      }

      setActiveSession({
        ...activeSession,
        numbers: activeSession.numbers.map((n) => ({
          ...n,
          wsStatus: wsMap[n.raw] || n.wsStatus,
          tgStatus: tgMap[n.raw] || n.tgStatus,
        })),
      });
      pushToast('success', 'Checker statuses refreshed.');
    } catch {
      pushToast('info', 'Refreshed active session status.');
    } finally {
      setBusyAction(null);
    }
  }, [activeSession, linkedNumbers, currentUser.user_id, adminConfig, pushToast]);

  const submitWithdrawal = useCallback<AppContextValue['submitWithdrawal']>(
    async ({ amount, method, accountNumber, fullName }) => {
      const check = validateWithdrawal({
        balance: currentUser.balance,
        amount,
        minWithdraw: publicConfig.min_withdraw,
        withdrawOn: publicConfig.withdraw_on,
        method,
        accountNumber,
        availableMethods: publicConfig.w_methods,
      });
      if (!check.ok) {
        pushToast('error', check.error || 'Invalid withdrawal request.');
        return false;
      }

      setBusyAction('withdraw');
      triggerHaptic('medium');
      try {
        const reqId = `w_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        const nextBalance = Number((currentUser.balance - amount).toFixed(2));
        const newReq: WithdrawalRequest = {
          id: reqId,
          user_id: currentUser.user_id,
          telegram_id: telegramUser ? String(telegramUser.id) : currentUser.telegram_id,
          full_name: fullName.trim() || currentUser.display_name || 'Member',
          amount,
          method,
          number: accountNumber.trim(),
          status: 'pending',
          timestamp: Date.now(),
        };

        if (isLiveMode && firebaseUser) {
          const batch = writeBatch(db);
          batch.set(doc(db, 'withdrawals', reqId), {
            ...newReq,
            user_id: firebaseUser.uid,
            timestamp: serverTimestamp(),
          });
          batch.update(doc(db, 'users', firebaseUser.uid), {
            balance: nextBalance,
            last_withdrawal_id: reqId,
            updated_at: serverTimestamp(),
          });
          await batch.commit();
        }

        setCurrentUser((prev) => ({ ...prev, balance: nextBalance, last_withdrawal_id: reqId }));
        setWithdrawals((prev) => [newReq, ...prev]);
        triggerHaptic('success');
        pushToast('success', `Withdrawal request #${reqId.slice(-6)} submitted for ৳${amount}.`);
        return true;
      } catch (err) {
        if (isLiveMode) handleFirestoreError(err, 'write', 'withdrawals');
        return false;
      } finally {
        setBusyAction(null);
      }
    },
    [currentUser, publicConfig, telegramUser, isLiveMode, firebaseUser, triggerHaptic, pushToast],
  );

  const linkWhatsAppLocal = useCallback(
    async (phone: string, status: 'connected' | 'disconnected') => {
      const clean = cleanPhoneDigits(phone);
      if (!clean) return;
      const entry: LinkedWhatsApp = {
        phone: clean,
        user_id: firebaseUser?.uid || currentUser.user_id,
        status,
        gateway: 'OrabitSMS API',
        linked_at: Date.now(),
      };
      if (isLiveMode && firebaseUser) {
        try {
          await setDoc(doc(db, 'linked_whatsapp', clean), {
            ...entry,
            user_id: firebaseUser.uid,
            linked_at: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, 'write', `linked_whatsapp/${clean}`);
        }
      }
      setLinkedNumbers((prev) => [entry, ...prev.filter((p) => p.phone !== clean)]);
      setCurrentUser((prev) => ({ ...prev, total_ws_added: prev.total_ws_added + 1 }));
      pushToast('success', `WhatsApp +${clean} saved to active senders.`);
    },
    [firebaseUser, currentUser.user_id, isLiveMode, pushToast],
  );

  const removeLinkedWhatsApp = useCallback(
    async (phone: string) => {
      const clean = cleanPhoneDigits(phone);
      if (isLiveMode) {
        try {
          await deleteDoc(doc(db, 'linked_whatsapp', clean));
        } catch (err) {
          handleFirestoreError(err, 'delete', `linked_whatsapp/${clean}`);
        }
      }
      setLinkedNumbers((prev) => prev.filter((p) => p.phone !== clean));
      pushToast('info', `Removed sender +${clean}.`);
    },
    [isLiveMode, pushToast],
  );

  const saveAdminConfig = useCallback(
    async (next: BotConfig) => {
      setBusyAction('save_config');
      try {
        setAdminConfig(next);
        if (isLiveMode && isAdmin) {
          await setDoc(doc(db, 'settings', 'bot_config'), next);
        }
        const idToken = firebaseUser ? await firebaseUser.getIdToken().catch(() => undefined) : undefined;
        fetch('/api/admin/sync-runtime', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            initData: window.Telegram?.WebApp?.initData,
            firebaseIdToken: idToken,
            panels: next.panels,
          }),
        }).catch(() => {});
        await syncPublicFromAdminState(next, allBatches, allUsers);
        pushToast('success', 'Bot & Mini App configuration saved and synced.');
      } catch (err) {
        if (isLiveMode) handleFirestoreError(err, 'write', 'settings/bot_config');
      } finally {
        setBusyAction(null);
      }
    },
    [isLiveMode, isAdmin, firebaseUser, allBatches, allUsers, syncPublicFromAdminState, pushToast],
  );

  const uploadNumberBatch = useCallback<AppContextValue['uploadNumberBatch']>(
    async ({ filename, service, country, rate, rawNumbersText }) => {
      const nums = parseNumbersTxt(rawNumbersText);
      if (nums.length === 0) {
        pushToast('error', 'No valid phone numbers found in uploaded text.');
        return 0;
      }
      const batchId = `batch_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const newBatch: NumberBatch = {
        batch_id: batchId,
        filename: filename || `${service.toLowerCase()}_${Date.now()}.txt`,
        service: service.toUpperCase().trim(),
        country: country.trim() || 'International',
        rate: Number(rate || adminConfig.otp_reward),
        total_count: nums.length,
        available_count: nums.length,
        numbers: nums,
      };
      const nextBatches = [newBatch, ...allBatches];
      setAllBatches(nextBatches);

      if (isLiveMode && isAdmin) {
        try {
          await setDoc(doc(db, 'number_batches', batchId), {
            ...newBatch,
            updated_at: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, 'write', `number_batches/${batchId}`);
        }
      }
      await syncPublicFromAdminState(adminConfig, nextBatches, allUsers);
      pushToast('success', `Uploaded ${nums.length} numbers to ${newBatch.service} (${newBatch.country}).`);
      return nums.length;
    },
    [adminConfig, allBatches, allUsers, isLiveMode, isAdmin, syncPublicFromAdminState, pushToast],
  );

  const deleteNumberBatch = useCallback(
    async (batchId: string) => {
      const nextBatches = allBatches.filter((b) => b.batch_id !== batchId);
      setAllBatches(nextBatches);
      if (isLiveMode && isAdmin) {
        try {
          await deleteDoc(doc(db, 'number_batches', batchId));
        } catch (err) {
          handleFirestoreError(err, 'delete', `number_batches/${batchId}`);
        }
      }
      await syncPublicFromAdminState(adminConfig, nextBatches, allUsers);
      pushToast('info', 'Batch removed from stock.');
    },
    [allBatches, allUsers, adminConfig, isLiveMode, isAdmin, syncPublicFromAdminState, pushToast],
  );

  const processWithdrawalDecision = useCallback(
    async (reqId: string, decision: 'approved' | 'rejected') => {
      const target = withdrawals.find((w) => w.id === reqId);
      if (!target || target.status !== 'pending') return;

      if (isLiveMode && isAdmin) {
        try {
          const batch = writeBatch(db);
          batch.update(doc(db, 'withdrawals', reqId), {
            status: decision,
            processed_at: serverTimestamp(),
          });
          if (decision === 'rejected') {
            const targetUser = allUsers.find((u) => u.user_id === target.user_id);
            if (targetUser) {
              batch.update(doc(db, 'users', targetUser.user_id), {
                balance: Number((targetUser.balance + target.amount).toFixed(2)),
                updated_at: serverTimestamp(),
              });
            }
          }
          await batch.commit();
        } catch (err) {
          handleFirestoreError(err, 'update', `withdrawals/${reqId}`);
        }
      }

      setWithdrawals((prev) =>
        prev.map((w) => (w.id === reqId ? { ...w, status: decision, processed_at: Date.now() } : w)),
      );
      if (decision === 'rejected') {
        setAllUsers((prev) =>
          prev.map((u) =>
            u.user_id === target.user_id ? { ...u, balance: Number((u.balance + target.amount).toFixed(2)) } : u,
          ),
        );
        if (currentUser.user_id === target.user_id) {
          setCurrentUser((prev) => ({ ...prev, balance: Number((prev.balance + target.amount).toFixed(2)) }));
        }
      }
      pushToast('success', `Withdrawal ${decision}.`);
    },
    [withdrawals, allUsers, currentUser.user_id, isLiveMode, isAdmin, pushToast],
  );

  const adjustUserBalance = useCallback(
    async (userId: string, delta: number) => {
      const target = allUsers.find((u) => u.user_id === userId);
      if (!target) return;
      const nextBal = Math.max(0, Number((target.balance + delta).toFixed(2)));
      if (isLiveMode && isAdmin) {
        try {
          await updateDoc(doc(db, 'users', userId), {
            balance: nextBal,
            updated_at: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, 'update', `users/${userId}`);
        }
      }
      setAllUsers((prev) => prev.map((u) => (u.user_id === userId ? { ...u, balance: nextBal } : u)));
      if (currentUser.user_id === userId) {
        setCurrentUser((prev) => ({ ...prev, balance: nextBal }));
      }
      pushToast('success', `Updated balance for ${target.display_name || userId} to ৳${nextBal}.`);
    },
    [allUsers, currentUser.user_id, isLiveMode, isAdmin, pushToast],
  );

  const toggleUserBan = useCallback(
    async (userId: string) => {
      const target = allUsers.find((u) => u.user_id === userId);
      if (!target) return;
      const nextBanned = !target.banned;
      if (isLiveMode && isAdmin) {
        try {
          await updateDoc(doc(db, 'users', userId), {
            banned: nextBanned,
            updated_at: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, 'update', `users/${userId}`);
        }
      }
      setAllUsers((prev) => prev.map((u) => (u.user_id === userId ? { ...u, banned: nextBanned } : u)));
      pushToast('info', `${target.display_name || userId} ${nextBanned ? 'banned' : 'unbanned'}.`);
    },
    [allUsers, isLiveMode, isAdmin, pushToast],
  );

  const importBotDataJson = useCallback(
    async (rawJson: string) => {
      const imported = parseBotDataJson(rawJson);
      setAdminConfig(imported.config);
      const nextBatches = imported.batches.length > 0 ? imported.batches : allBatches;
      const nextUsers = imported.users.length > 0 ? imported.users : allUsers;
      setAllBatches(nextBatches);
      setAllUsers(nextUsers);

      if (isLiveMode && isAdmin) {
        await setDoc(doc(db, 'settings', 'bot_config'), imported.config);
        for (const batch of imported.batches.slice(0, 40)) {
          await setDoc(doc(db, 'number_batches', batch.batch_id), {
            ...batch,
            updated_at: serverTimestamp(),
          });
        }
        for (const u of imported.users.slice(0, 50)) {
          await setDoc(doc(db, 'users', u.user_id), {
            ...u,
            updated_at: serverTimestamp(),
          });
        }
      }
      await syncPublicFromAdminState(imported.config, nextBatches, nextUsers);
      pushToast(
        'success',
        `Imported ${imported.batches.length} batches and ${imported.users.length} users from bot_data.json.`,
      );
      return { batches: imported.batches.length, users: imported.users.length };
    },
    [allBatches, allUsers, isLiveMode, isAdmin, syncPublicFromAdminState, pushToast],
  );

  const exportBotDataJson = useCallback(() => {
    const batchesObj: Record<string, unknown> = {};
    for (const b of allBatches) {
      batchesObj[b.batch_id] = {
        filename: b.filename,
        service: b.service,
        country: b.country,
        rate: b.rate,
        numbers: b.numbers,
      };
    }
    const usersObj: Record<string, unknown> = {};
    for (const u of allUsers) {
      usersObj[u.user_id] = u;
    }
    const wsObj: Record<string, string> = {};
    for (const l of linkedNumbers) {
      wsObj[l.phone] = l.user_id;
    }
    return JSON.stringify(
      {
        bot_settings: adminConfig,
        number_batches: batchesObj,
        users: usersObj,
        ws_linked_numbers: wsObj,
      },
      null,
      2,
    );
  }, [adminConfig, allBatches, allUsers, linkedNumbers]);

  const value = useMemo<AppContextValue>(
    () => ({
      activeTab,
      setActiveTab,
      darkMode,
      toggleDarkMode,
      telegramUser,
      deepLinkParam,
      authReady,
      firebaseUser,
      isLiveMode,
      isAdmin,
      firestoreConnected,
      adminAuthModalOpen,
      setAdminAuthModalOpen,
      signInWithGoogle,
      signOutUser,
      publicConfig,
      adminConfig,
      currentUser,
      activeSession,
      liveOtps,
      isPollingOtp,
      pollLiveOtpsNow,
      sessionHistory,
      trafficEvents,
      linkedNumbers,
      withdrawals,
      allUsers,
      allBatches,
      cooldownRemaining,
      busyAction,
      toasts,
      pushToast,
      triggerHaptic,
      acquireNumbers,
      refreshActiveSessionCheckers,
      toggleCcOnSession,
      expireActiveSession,
      submitWithdrawal,
      linkWhatsAppLocal,
      removeLinkedWhatsApp,
      saveAdminConfig,
      uploadNumberBatch,
      deleteNumberBatch,
      processWithdrawalDecision,
      adjustUserBalance,
      toggleUserBan,
      importBotDataJson,
      exportBotDataJson,
      refreshData,
      seedAdminDefaults,
    }),
    [
      activeTab,
      darkMode,
      toggleDarkMode,
      telegramUser,
      deepLinkParam,
      authReady,
      firebaseUser,
      isLiveMode,
      isAdmin,
      firestoreConnected,
      adminAuthModalOpen,
      signInWithGoogle,
      signOutUser,
      publicConfig,
      adminConfig,
      currentUser,
      activeSession,
      liveOtps,
      isPollingOtp,
      pollLiveOtpsNow,
      sessionHistory,
      trafficEvents,
      linkedNumbers,
      withdrawals,
      allUsers,
      allBatches,
      cooldownRemaining,
      busyAction,
      toasts,
      pushToast,
      triggerHaptic,
      acquireNumbers,
      refreshActiveSessionCheckers,
      toggleCcOnSession,
      expireActiveSession,
      submitWithdrawal,
      linkWhatsAppLocal,
      removeLinkedWhatsApp,
      saveAdminConfig,
      uploadNumberBatch,
      deleteNumberBatch,
      processWithdrawalDecision,
      adjustUserBalance,
      toggleUserBan,
      importBotDataJson,
      exportBotDataJson,
      refreshData,
      seedAdminDefaults,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
