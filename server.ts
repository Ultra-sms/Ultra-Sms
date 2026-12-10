import express, { type Request, type Response } from 'express';
import dotenv from 'dotenv';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);

const VOLTX_BASE_URL = 'https://api.2oo9.cloud/MXS47FLFX0U/tnevs/@public/api';
const PANEL_API_KEY = process.env.VOLTX_API_KEY || 'MJCF6COWYA4';
const DEFAULT_CHECKER_URL = 'https://bot.orabitsms.site/api';
const OTP_REWARD_BDT = Number(process.env.OTP_REWARD || 2.5);
const MIN_WITHDRAW_BDT = Number(process.env.MIN_WITHDRAW || 30);
const DEFAULT_METHODS = ['bKash', 'Nagad', 'Binance'];

const DATA_DIR = path.resolve(__dirname, '.data');
const STORE_PATH = path.join(DATA_DIR, 'runtime-store.json');

interface TelegramParsedUser {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
  photo_url?: string;
}

interface StoredUser {
  user_id: string;
  telegram_id: string;
  display_name: string;
  username?: string;
  photo_url?: string;
  balance: number;
  total_otps: number;
  today_otps: number;
  last_otp_date: string;
  total_ws_added: number;
  banned: boolean;
  verified: boolean;
}

interface StoredWithdrawal {
  id: string;
  user_id: string;
  full_name: string;
  amount: number;
  method: string;
  number: string;
  status: 'pending' | 'approved' | 'rejected';
  timestamp: number;
}

interface LiveOtpMessage {
  id: string;
  number: string;
  cleanNumber: string;
  otp: string | null;
  text: string;
  service: string;
  timestamp: number;
}

interface LiveTrafficHit {
  id: string;
  service: string;
  range: string;
  maskedNumber: string;
  otp: string | null;
  messagePreview: string;
  timestamp: number;
}

interface HotRangeBucket {
  range: string;
  service: string;
  hits: number;
  lastTimestamp: number;
}

interface PersistentStore {
  users: Record<string, StoredUser>;
  withdrawals: StoredWithdrawal[];
  creditedOtpIds: string[];
}

function cleanDigits(val: unknown): string {
  return String(val ?? '').replace(/\D+/g, '');
}

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function maskPhone(raw: string): string {
  const digits = cleanDigits(raw);
  if (digits.length < 6) return `${digits}•••`;
  const head = digits.slice(0, Math.min(6, digits.length - 2));
  const tail = digits.slice(-2);
  return `${head}••••${tail}`;
}

function normalizeServiceName(rawSid: string, msgText: string): string {
  const combined = `${rawSid} ${msgText}`.toLowerCase();
  if (combined.includes('whatsapp') || combined.includes('whatsa')) return 'WHATSAPP';
  if (combined.includes('telegram') || combined.includes('t.me')) return 'TELEGRAM';
  if (combined.includes('facebook') || combined.includes('meta') || /\bfb\b/.test(combined)) return 'FACEBOOK';
  if (combined.includes('google') || combined.includes('gmail') || combined.includes('g-')) return 'GOOGLE';
  if (combined.includes('instagram') || combined.includes('insta')) return 'INSTAGRAM';
  if (combined.includes('tiktok')) return 'TIKTOK';
  if (combined.includes('binance') || combined.includes('bnb')) return 'BINANCE';
  if (combined.includes('apple') || combined.includes('icloud') || combined.includes('itunes')) return 'APPLE';
  if (combined.includes('amazon') || combined.includes('amzn')) return 'AMAZON';
  if (combined.includes('paypal')) return 'PAYPAL';
  if (combined.includes('discord')) return 'DISCORD';
  if (combined.includes('snapchat')) return 'SNAPCHAT';
  if (combined.includes('microsoft') || combined.includes('outlook') || combined.includes('hotmail')) return 'MICROSOFT';
  if (combined.includes('netflix')) return 'NETFLIX';
  if (combined.includes('uber')) return 'UBER';
  if (combined.includes('twitter') || combined.includes('x.com')) return 'TWITTER';
  if (combined.includes('bybit')) return 'BYBIT';
  if (combined.includes('shopee')) return 'SHOPEE';
  if (combined.includes('viber')) return 'VIBER';
  if (combined.includes('signal')) return 'SIGNAL';
  if (combined.includes('chatgpt') || combined.includes('openai')) return 'CHATGPT';
  const clean = rawSid.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  return clean && clean !== 'UNKNOWN' ? clean.slice(0, 16) : 'SMS';
}

function extractOtpInline(text: string): string | null {
  const clean = String(text || '').replace(/[\u200B-\u200D\uFEFF]/g, '');
  const multi = clean.match(/(\d{3}[-\s]+\d{3})|(\d{2}[-\s]+\d{2}[-\s]+\d{2})/);
  if (multi) return multi[0].replace(/\s+/g, '');
  const gMatch = clean.match(/G-(\d{6})/i);
  if (gMatch) return gMatch[1];
  const digits = clean.match(/(?<!\d)\d{4,8}(?!\d)/);
  return digits ? digits[0] : null;
}

function loadStore(): PersistentStore {
  try {
    if (fs.existsSync(STORE_PATH)) {
      const raw = JSON.parse(fs.readFileSync(STORE_PATH, 'utf-8')) as Partial<PersistentStore>;
      return {
        users: raw.users || {},
        withdrawals: Array.isArray(raw.withdrawals) ? raw.withdrawals : [],
        creditedOtpIds: Array.isArray(raw.creditedOtpIds) ? raw.creditedOtpIds : [],
      };
    }
  } catch {
    // Fall back to fresh empty store
  }
  return { users: {}, withdrawals: [], creditedOtpIds: [] };
}

const store: PersistentStore = loadStore();

function saveStore() {
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    if (store.creditedOtpIds.length > 2000) {
      store.creditedOtpIds = store.creditedOtpIds.slice(-1500);
    }
    fs.writeFileSync(STORE_PATH, JSON.stringify(store, null, 2));
  } catch {
    // Non-fatal persistence warning
  }
}

function ensureUser(uid: string, profile?: Partial<TelegramParsedUser>): StoredUser {
  const cleanId = uid.trim() || 'guest_session';
  const fullName = [profile?.first_name, profile?.last_name].filter(Boolean).join(' ').trim();
  const existing = store.users[cleanId];
  const today = todayIsoDate();

  if (existing) {
    let changed = false;
    if (fullName && existing.display_name !== fullName) {
      existing.display_name = fullName;
      changed = true;
    }
    if (profile?.username && existing.username !== profile.username) {
      existing.username = profile.username;
      changed = true;
    }
    if (profile?.photo_url && existing.photo_url !== profile.photo_url) {
      existing.photo_url = profile.photo_url;
      changed = true;
    }
    if (existing.last_otp_date !== today) {
      existing.today_otps = 0;
      existing.last_otp_date = today;
      changed = true;
    }
    if (changed) saveStore();
    return existing;
  }

  const created: StoredUser = {
    user_id: cleanId,
    telegram_id: cleanId,
    display_name: fullName || profile?.username || 'Telegram User',
    username: profile?.username,
    photo_url: profile?.photo_url,
    balance: 0,
    total_otps: 0,
    today_otps: 0,
    last_otp_date: today,
    total_ws_added: 0,
    banned: false,
    verified: true,
  };
  store.users[cleanId] = created;
  saveStore();
  return created;
}

function validateExternalHttpUrl(rawUrl: string): URL {
  const normalized = rawUrl.startsWith('http://') || rawUrl.startsWith('https://')
    ? rawUrl.trim()
    : `https://${rawUrl.trim()}`;
  const parsed = new URL(normalized);
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only HTTP/HTTPS URLs are permitted.');
  }
  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host.endsWith('.local') ||
    host.startsWith('127.') ||
    host.startsWith('10.') ||
    host.startsWith('192.168.') ||
    host.startsWith('169.254.') ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host)
  ) {
    throw new Error('Private hostnames are blocked.');
  }
  return parsed;
}

async function fetchJsonWithTimeout(url: string, init: RequestInit, timeoutMs = 9000): Promise<{ status: number; data: Record<string, unknown> }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    const text = await res.text();
    try {
      return { status: res.status, data: JSON.parse(text) as Record<string, unknown> };
    } catch {
      return { status: res.status, data: { raw: text.slice(0, 500) } };
    }
  } finally {
    clearTimeout(timer);
  }
}

function verifyTelegramInitData(initData: string): {
  verified: boolean;
  user: TelegramParsedUser | null;
} {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!initData) return { verified: false, user: null };

  try {
    const params = new URLSearchParams(initData);
    const rawUser = params.get('user');
    const parsedUser = rawUser ? (JSON.parse(rawUser) as TelegramParsedUser) : null;
    if (!token) return { verified: false, user: parsedUser };

    const hash = params.get('hash');
    if (!hash) return { verified: false, user: parsedUser };

    params.delete('hash');
    const dataCheckString = Array.from(params.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${k}=${v}`)
      .join('\n');

    const secretKey = crypto.createHmac('sha256', 'WebAppData').update(token).digest();
    const computedHash = crypto.createHmac('sha256', secretKey).update(dataCheckString).digest('hex');
    const verified = crypto.timingSafeEqual(Buffer.from(computedHash, 'hex'), Buffer.from(hash, 'hex'));

    return { verified, user: verified ? parsedUser : parsedUser };
  } catch {
    return { verified: false, user: null };
  }
}

const liveOtpInbox: LiveOtpMessage[] = [];
const liveTrafficFeed: LiveTrafficHit[] = [];
let hotRangesCache: HotRangeBucket[] = [];
const numberOwners = new Map<string, { userId: string; rate: number }>();
let lastFeedRefreshAt = 0;
let inflightRefresh: Promise<void> | null = null;

function recordLiveOtp(entry: { id: string; number: string; text: string; otp: string | null; service: string; timestamp: number }) {
  const cleanNumber = cleanDigits(entry.number);
  if (!cleanNumber || !entry.text) return;

  if (!liveOtpInbox.some((m) => m.id === entry.id)) {
    liveOtpInbox.unshift({
      id: entry.id,
      number: entry.number,
      cleanNumber,
      otp: entry.otp,
      text: entry.text.slice(0, 280),
      service: entry.service,
      timestamp: entry.timestamp,
    });
    if (liveOtpInbox.length > 400) liveOtpInbox.length = 400;
  }

  // Credit real balance automatically once per unique OTP
  if (entry.otp && !store.creditedOtpIds.includes(entry.id)) {
    for (const [assignedNum, owner] of numberOwners.entries()) {
      const suffixA = assignedNum.slice(-8);
      const suffixB = cleanNumber.slice(-8);
      const matched =
        cleanNumber === assignedNum ||
        (suffixA.length >= 7 && cleanNumber.endsWith(suffixA)) ||
        (suffixB.length >= 7 && assignedNum.endsWith(suffixB));
      if (matched) {
        store.creditedOtpIds.push(entry.id);
        const user = ensureUser(owner.userId);
        user.balance = Number((user.balance + owner.rate).toFixed(2));
        user.total_otps += 1;
        user.today_otps += 1;
        saveStore();
        break;
      }
    }
  }
}

async function refreshPanelFeed(force = false): Promise<void> {
  if (!force && Date.now() - lastFeedRefreshAt < 2000) return;
  if (inflightRefresh) return inflightRefresh;

  inflightRefresh = (async () => {
    try {
      lastFeedRefreshAt = Date.now();
      const [consoleRes, successRes] = await Promise.allSettled([
        fetchJsonWithTimeout(`${VOLTX_BASE_URL}/console`, { method: 'GET', headers: { mauthapi: PANEL_API_KEY } }, 8000),
        fetchJsonWithTimeout(`${VOLTX_BASE_URL}/success-otp`, { method: 'GET', headers: { mauthapi: PANEL_API_KEY } }, 8000),
      ]);

      const nextTraffic: LiveTrafficHit[] = [];
      const rangeBuckets = new Map<string, HotRangeBucket>();

      if (successRes.status === 'fulfilled') {
        const data = (successRes.value.data?.data || {}) as Record<string, unknown>;
        const otps = Array.isArray(data.otps) ? (data.otps as Array<Record<string, unknown>>) : [];
        for (const item of otps) {
          const num = cleanDigits(item.number || '');
          const msgText = String(item.message || '');
          const sid = String(item.sid || '');
          const ts = Number(item.time || Date.now());
          const otp = extractOtpInline(msgText);
          const otpId = String(item.otp_id || `${num}_${otp || ts}`);
          const service = normalizeServiceName(sid, msgText);
          const range = num.slice(0, 6) || num.slice(0, 5);

          if (num && msgText) {
            recordLiveOtp({ id: otpId, number: num, text: msgText, otp, service, timestamp: ts });
            nextTraffic.push({
              id: `otp_${otpId}`,
              service,
              range,
              maskedNumber: maskPhone(num),
              otp,
              messagePreview: msgText.slice(0, 110),
              timestamp: ts,
            });
          }

          if (range.length >= 3) {
            const key = `${service}_${range}`;
            const cur = rangeBuckets.get(key) || { range, service, hits: 0, lastTimestamp: 0 };
            cur.hits += 1;
            cur.lastTimestamp = Math.max(cur.lastTimestamp, ts);
            rangeBuckets.set(key, cur);
          }
        }
      }

      if (consoleRes.status === 'fulfilled') {
        const data = (consoleRes.value.data?.data || {}) as Record<string, unknown>;
        const hits = Array.isArray(data.hits) ? (data.hits as Array<Record<string, unknown>>) : [];
        for (let i = 0; i < hits.length; i += 1) {
          const hit = hits[i];
          const rawRange = String(hit.range || '').replace(/x/gi, '').replace(/\D+/g, '');
          const range = rawRange.slice(0, 9);
          if (range.length < 3) continue;
          const sid = String(hit.sid || '');
          const msgText = String(hit.message || '');
          const ts = Number(hit.time || Date.now() - i * 1000);
          const service = normalizeServiceName(sid, msgText);
          const otp = extractOtpInline(msgText);

          nextTraffic.push({
            id: `hit_${range}_${service}_${ts}_${i}`,
            service,
            range,
            maskedNumber: `${range}••••`,
            otp,
            messagePreview: msgText.slice(0, 110),
            timestamp: ts,
          });

          const key = `${service}_${range}`;
          const cur = rangeBuckets.get(key) || { range, service, hits: 0, lastTimestamp: 0 };
          cur.hits += 2;
          cur.lastTimestamp = Math.max(cur.lastTimestamp, ts);
          rangeBuckets.set(key, cur);
        }
      }

      if (nextTraffic.length > 0) {
        nextTraffic.sort((a, b) => b.timestamp - a.timestamp);
        const dedupedTraffic: LiveTrafficHit[] = [];
        const seen = new Set<string>();
        for (const t of nextTraffic) {
          if (seen.has(t.id)) continue;
          seen.add(t.id);
          dedupedTraffic.push(t);
          if (dedupedTraffic.length >= 60) break;
        }
        liveTrafficFeed.length = 0;
        liveTrafficFeed.push(...dedupedTraffic);
      }

      if (rangeBuckets.size > 0) {
        hotRangesCache = Array.from(rangeBuckets.values())
          .sort((a, b) => b.hits - a.hits || b.lastTimestamp - a.lastTimestamp)
          .slice(0, 10);
      }
    } finally {
      inflightRefresh = null;
    }
  })();

  return inflightRefresh;
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, timestamp: Date.now() });
  });

  // Auto-authenticate Telegram user & return real stored profile + payouts
  app.post('/api/user/session', (req: Request, res: Response) => {
    const { initData, user: rawFallbackUser } = req.body as {
      initData?: string;
      user?: TelegramParsedUser;
    };

    const tg = verifyTelegramInitData(initData || '');
    const tgUser = tg.user || rawFallbackUser || null;
    const uid = tgUser?.id ? String(tgUser.id) : 'guest_session';
    const user = ensureUser(uid, tgUser || undefined);
    const withdrawals = store.withdrawals.filter((w) => w.user_id === user.user_id).slice(0, 20);

    res.json({
      verified: tg.verified,
      user,
      withdrawals,
      settings: {
        otp_reward: OTP_REWARD_BDT,
        min_withdraw: MIN_WITHDRAW_BDT,
        withdraw_on: true,
        w_methods: DEFAULT_METHODS,
      },
    });
  });

  // Real-time panel traffic + top 10 hot ranges
  app.get('/api/live/feed', async (_req: Request, res: Response) => {
    await refreshPanelFeed();
    res.json({
      hotRanges: hotRangesCache,
      traffic: liveTrafficFeed,
      updatedAt: lastFeedRefreshAt,
    });
  });

  // Superfast parallel number pull from built-in panel API
  app.post('/api/numbers/pull', async (req: Request, res: Response) => {
    try {
      const { range, service = 'WHATSAPP', userId = 'guest_session', count = 3 } = req.body as {
        range?: string;
        service?: string;
        userId?: string;
        count?: number;
      };

      const cleanRange = cleanDigits(range || '');
      if (cleanRange.length < 3 || cleanRange.length > 10) {
        res.status(400).json({ error: 'Enter 3 to 10 range digits (e.g. 26134 or 225015).' });
        return;
      }

      const targetCount = Math.min(5, Math.max(1, Number(count) || 3));
      const results = await Promise.allSettled(
        Array.from({ length: targetCount }, () =>
          fetchJsonWithTimeout(
            `${VOLTX_BASE_URL}/getnum`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', mauthapi: PANEL_API_KEY },
              body: JSON.stringify({ rid: cleanRange }),
            },
            7000,
          ),
        ),
      );

      const pulled: string[] = [];
      let lastErr = '';

      for (const r of results) {
        if (r.status === 'fulfilled') {
          const { data } = r.value;
          const meta = (data.meta || {}) as Record<string, unknown>;
          const payload = (data.data || {}) as Record<string, unknown>;
          if (Number(meta.code) === 200 && payload) {
            const num = cleanDigits(payload.no_plus_number || payload.national_number || payload.number || '');
            if (num && !pulled.includes(num)) {
              pulled.push(num);
              numberOwners.set(num, { userId: String(userId), rate: OTP_REWARD_BDT });
            }
          } else if (meta.message || data.message) {
            lastErr = String(meta.message || data.message);
          }
        }
      }

      if (pulled.length === 0) {
        res.status(404).json({ error: lastErr || 'No stock right now for this range. Try another hot range.' });
        return;
      }

      res.json({
        numbers: pulled,
        service: service.toUpperCase(),
        range: cleanRange,
        rate: OTP_REWARD_BDT,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Could not fetch numbers.' });
    }
  });

  // Superfast real-time OTP poll against panel success-otp + liveOtpInbox
  app.post('/api/otp/poll', async (req: Request, res: Response) => {
    const { numbers = [], userId } = req.body as { numbers?: string[]; userId?: string };
    const cleanTargets = numbers.map(cleanDigits).filter((n) => n.length >= 6);
    if (cleanTargets.length === 0) {
      res.json({ messages: [], user: userId ? ensureUser(String(userId)) : undefined });
      return;
    }

    await refreshPanelFeed();

    const matches = liveOtpInbox.filter((msg) =>
      cleanTargets.some((target) => {
        const suffixA = target.slice(-8);
        const suffixB = msg.cleanNumber.slice(-8);
        return (
          msg.cleanNumber === target ||
          (suffixA.length >= 7 && msg.cleanNumber.endsWith(suffixA)) ||
          (suffixB.length >= 7 && target.endsWith(suffixB))
        );
      }),
    );

    res.json({
      messages: matches.slice(0, 20),
      user: userId ? ensureUser(String(userId)) : undefined,
    });
  });

  // Optional push endpoint from Python bot if running in parallel
  app.post('/api/otp/push', (req: Request, res: Response) => {
    const expectedSecret = process.env.OTP_SYNC_SECRET || process.env.TELEGRAM_BOT_TOKEN;
    if (expectedSecret) {
      const authHeader = req.headers.authorization || '';
      if (authHeader !== `Bearer ${expectedSecret}`) {
        res.status(403).json({ error: 'Unauthorized OTP push' });
        return;
      }
    } else if (process.env.NODE_ENV === 'production') {
      res.status(403).json({ error: 'Server sync secret not configured.' });
      return;
    }

    const { number, text, otp, service = 'SMS' } = req.body as {
      number?: string;
      text?: string;
      otp?: string;
      service?: string;
    };
    if (!number || !text) {
      res.status(400).json({ error: 'number and text required' });
      return;
    }
    const cleanNum = cleanDigits(number);
    const extracted = otp ?? extractOtpInline(text);
    const id = `push_${cleanNum}_${extracted || Date.now()}`;
    recordLiveOtp({ id, number: cleanNum, text, otp: extracted, service, timestamp: Date.now() });
    res.json({ ok: true });
  });

  // Real user withdrawal submission
  app.post('/api/user/withdraw', (req: Request, res: Response) => {
    const { userId, fullName, amount, method, accountNumber } = req.body as {
      userId?: string;
      fullName?: string;
      amount?: number;
      method?: string;
      accountNumber?: string;
    };

    const uid = String(userId || '').trim();
    if (!uid) {
      res.status(400).json({ error: 'Invalid user session.' });
      return;
    }
    const user = ensureUser(uid);
    const numAmt = Number(amount || 0);
    if (!Number.isFinite(numAmt) || numAmt < MIN_WITHDRAW_BDT) {
      res.status(400).json({ error: `Minimum withdrawal is ৳${MIN_WITHDRAW_BDT}.` });
      return;
    }
    if (numAmt > user.balance) {
      res.status(400).json({ error: 'Insufficient balance.' });
      return;
    }
    if (!method || !DEFAULT_METHODS.includes(method)) {
      res.status(400).json({ error: 'Select a valid withdrawal method.' });
      return;
    }
    if (!accountNumber || accountNumber.trim().length < 4) {
      res.status(400).json({ error: 'Enter a valid account or wallet number.' });
      return;
    }

    user.balance = Number((user.balance - numAmt).toFixed(2));
    const reqEntry: StoredWithdrawal = {
      id: `w_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      user_id: user.user_id,
      full_name: String(fullName || user.display_name).trim(),
      amount: numAmt,
      method,
      number: accountNumber.trim(),
      status: 'pending',
      timestamp: Date.now(),
    };
    store.withdrawals.unshift(reqEntry);
    saveStore();

    res.json({ ok: true, user, withdrawal: reqEntry });
  });

  // WhatsApp Linker proxy (when user connects sender in Tools)
  app.post('/api/checker/ws-connect', async (req: Request, res: Response) => {
    try {
      const { phone } = req.body as { phone?: string };
      const cleanPhone = cleanDigits(phone || '');
      const key = process.env.MASTER_API_KEY || '';
      if (!key) {
        res.status(400).json({ error: 'WhatsApp Linker gateway key is not configured on server.' });
        return;
      }
      if (cleanPhone.length < 7) {
        res.status(400).json({ error: 'Valid phone number with country code is required.' });
        return;
      }
      const baseUrl = validateExternalHttpUrl(process.env.MASTER_API_URL || DEFAULT_CHECKER_URL);
      const endpoint = `${baseUrl.toString().replace(/\/$/, '')}/connect-whatsapp`;
      const { status, data } = await fetchJsonWithTimeout(
        endpoint,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ apiKey: key, phone: cleanPhone }),
        },
        15000,
      );
      res.status(status >= 400 ? status : 200).json(data);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'WhatsApp connect failed' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      const indexHtml = path.join(distPath, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  // Warm up live feed immediately at server boot so first user sees hot ranges instantly!
  refreshPanelFeed(true).catch(() => {});

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ULTRA SMS HUB server listening on http://0.0.0.0:${PORT}`);
  });
}

createApp();
