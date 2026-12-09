import express, { type Request, type Response } from 'express';
import dotenv from 'dotenv';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as cheerio from 'cheerio';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);

const STEX_BASE_URL = 'https://api.2oo9.cloud/MXS47FLFX0U/tness/@public/api';
const VOLTX_BASE_URL = 'https://api.2oo9.cloud/MXS47FLFX0U/tnevs/@public/api';
const ZENEX_BASE_URL = 'https://api.zenexnetwork.com';
const MINO_BASE_URL = 'https://minosms.com';
const DEFAULT_CHECKER_URL = 'https://bot.orabitsms.site/api';

function cleanDigits(val: unknown): string {
  return String(val ?? '').replace(/\D+/g, '');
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
    throw new Error('Private or loopback hostnames are blocked.');
  }
  return parsed;
}

function solveMathCaptcha(text: string): string {
  const match = text.match(/(\d{1,3})\s*(\+|\-|\*|x|\/|plus|minus|times|divided|div)\s*(\d{1,3})/i);
  if (!match) return '0';
  const a = Number.parseInt(match[1], 10);
  const op = match[2].toLowerCase();
  const b = Number.parseInt(match[3], 10);
  if (op === '+' || op === 'plus') return String(a + b);
  if (op === '-' || op === 'minus') return String(a - b);
  if (op === '*' || op === 'x' || op === 'times') return String(a * b);
  if (op === '/' || op === 'div' || op === 'divided') return String(b !== 0 ? Math.floor(a / b) : 0);
  return '0';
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

async function fetchJsonWithTimeout(url: string, init: RequestInit, timeoutMs = 15000): Promise<{ status: number; data: Record<string, unknown> }> {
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

interface TelegramParsedUser {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
  photo_url?: string;
}

interface CachedPanel {
  id: string;
  name: string;
  type: 'API Panel' | 'Auto Captcha Panel';
  login_url?: string;
  username?: string;
  password?: string;
  msg_link: string;
  num_col_name: string;
  msg_col_name: string;
  num_col_idx: number;
  msg_col_idx: number;
  active?: boolean;
}

interface LiveOtpMessage {
  id: string;
  number: string;
  cleanNumber: string;
  otp: string | null;
  text: string;
  source: string;
  timestamp: number;
}

const runtimePanels: CachedPanel[] = [];
const liveOtpInbox: LiveOtpMessage[] = [];
let lastPanelPollAt = 0;

function getAdminTelegramIds(): Set<string> {
  const raw = process.env.ADMIN_TELEGRAM_IDS || '7743811383';
  return new Set(
    raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  );
}

function verifyTelegramInitData(initData: string): {
  verified: boolean;
  user: TelegramParsedUser | null;
  isAdmin: boolean;
  reason?: string;
} {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!initData) {
    return { verified: false, user: null, isAdmin: false, reason: 'Missing initData' };
  }

  try {
    const params = new URLSearchParams(initData);
    const rawUser = params.get('user');
    const parsedUser = rawUser ? (JSON.parse(rawUser) as TelegramParsedUser) : null;

    if (!token) {
      return {
        verified: false,
        user: parsedUser,
        isAdmin: false,
        reason: 'Server TELEGRAM_BOT_TOKEN not configured',
      };
    }

    const hash = params.get('hash');
    if (!hash) {
      return { verified: false, user: parsedUser, isAdmin: false, reason: 'Missing hash' };
    }

    params.delete('hash');
    const dataCheckString = Array.from(params.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${k}=${v}`)
      .join('\n');

    const secretKey = crypto.createHmac('sha256', 'WebAppData').update(token).digest();
    const computedHash = crypto.createHmac('sha256', secretKey).update(dataCheckString).digest('hex');
    const verified = crypto.timingSafeEqual(Buffer.from(computedHash, 'hex'), Buffer.from(hash, 'hex'));

    if (!verified || !parsedUser) {
      return { verified: false, user: null, isAdmin: false, reason: 'Signature mismatch' };
    }

    const isAdmin = getAdminTelegramIds().has(String(parsedUser.id));
    return { verified: true, user: parsedUser, isAdmin };
  } catch {
    return { verified: false, user: null, isAdmin: false, reason: 'Verification failed' };
  }
}

async function fetchPanelRows(panel: Record<string, unknown>): Promise<{
  ok: boolean;
  statusMessage: string;
  sampleRows: Array<{ number: string; message: string; otp: string | null }>;
}> {
  const {
    type = 'API Panel',
    login_url = '',
    username = '',
    password = '',
    msg_link = '',
    num_col_name = 'number',
    msg_col_name = 'message',
    num_col_idx = 1,
    msg_col_idx = 2,
  } = panel;

  const headers: Record<string, string> = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0.0.0 Safari/537.36',
  };
  let cookieHeader = '';

  if (type === 'Auto Captcha Panel' && String(login_url).trim()) {
    const loginTarget = validateExternalHttpUrl(String(login_url));
    const pageRes = await fetch(loginTarget.toString(), { headers });
    const setCookie = pageRes.headers.getSetCookie?.() || [];
    cookieHeader = setCookie.map((c) => c.split(';')[0]).join('; ');
    const html = await pageRes.text();
    const $ = cheerio.load(html);
    const form = $('form').first();
    if (form.length === 0) {
      return { ok: false, statusMessage: 'No HTML login form found at login URL', sampleRows: [] };
    }

    const formData = new URLSearchParams();
    form.find('input[type="hidden"]').each((_i, el) => {
      const name = $(el).attr('name');
      if (name) formData.set(name, $(el).attr('value') || '');
    });

    const answer = solveMathCaptcha(form.text() || html);
    const userField =
      form.find('input[name*="user" i], input[name*="email" i], input[name*="login" i]').attr('name') || 'username';
    const passField = form.find('input[type="password"]').attr('name') || 'password';
    const capField =
      form.find('input[name*="ans" i], input[name*="captcha" i], input[placeholder*="answer" i]').attr('name') ||
      'answer';

    formData.set(userField, String(username || ''));
    formData.set(passField, String(password || ''));
    formData.set(capField, answer);

    const actionAttr = form.attr('action');
    const postTarget = actionAttr ? new URL(actionAttr, loginTarget).toString() : loginTarget.toString();
    const loginPost = await fetch(postTarget, {
      method: 'POST',
      headers: {
        ...headers,
        Cookie: cookieHeader,
        Referer: loginTarget.toString(),
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: formData.toString(),
      redirect: 'manual',
    });
    const postCookies = loginPost.headers.getSetCookie?.() || [];
    if (postCookies.length > 0) {
      cookieHeader = [cookieHeader, ...postCookies.map((c) => c.split(';')[0])].filter(Boolean).join('; ');
    }
  }

  if (!String(msg_link).trim()) {
    return { ok: true, statusMessage: 'Login handshake completed (no message link provided)', sampleRows: [] };
  }

  const msgTarget = validateExternalHttpUrl(String(msg_link));
  const cdrRes = await fetch(msgTarget.toString(), {
    headers: { ...headers, ...(cookieHeader ? { Cookie: cookieHeader } : {}) },
  });
  const bodyText = await cdrRes.text();
  const sampleRows: Array<{ number: string; message: string; otp: string | null }> = [];

  try {
    const parsedJson = JSON.parse(bodyText) as unknown;
    const rows = Array.isArray(parsedJson)
      ? parsedJson
      : Array.isArray((parsedJson as Record<string, unknown>)?.aaData)
        ? ((parsedJson as Record<string, unknown>).aaData as unknown[])
        : Array.isArray((parsedJson as Record<string, unknown>)?.data)
          ? ((parsedJson as Record<string, unknown>).data as unknown[])
          : [];
    for (const item of rows.slice(0, 25)) {
      if (Array.isArray(item)) {
        const num = String(item[Number(num_col_idx) - 1] || '');
        const msg = String(item[Number(msg_col_idx) - 1] || '');
        sampleRows.push({ number: num, message: msg.slice(0, 200), otp: extractOtpInline(msg) });
      } else if (item && typeof item === 'object') {
        const rec = item as Record<string, unknown>;
        const num = String(rec[String(num_col_name)] || rec.number || rec.phone || '');
        const msg = String(rec[String(msg_col_name)] || rec.message || rec.sms || '');
        sampleRows.push({ number: num, message: msg.slice(0, 200), otp: extractOtpInline(msg) });
      }
    }
  } catch {
    const $ = cheerio.load(bodyText);
    $('table tr')
      .slice(1, 25)
      .each((_i, tr) => {
        const cells = $(tr)
          .find('td')
          .map((_j, td) => $(td).text().trim())
          .get();
        if (cells.length > 0) {
          const num = cells[Math.max(0, Number(num_col_idx) - 1)] || '';
          const msg = cells[Math.max(0, Number(msg_col_idx) - 1)] || '';
          if (num || msg) {
            sampleRows.push({ number: num, message: msg.slice(0, 200), otp: extractOtpInline(msg) });
          }
        }
      });
  }

  return {
    ok: cdrRes.ok,
    statusMessage: `HTTP ${cdrRes.status} · Parsed ${sampleRows.length} rows`,
    sampleRows,
  };
}

function recordOtpMessage(msg: { number: string; text: string; otp?: string | null; source: string }) {
  const cleanNumber = cleanDigits(msg.number);
  if (!cleanNumber || !msg.text) return;
  const otp = msg.otp ?? extractOtpInline(msg.text);
  const id = `${cleanNumber}_${otp || msg.text.slice(0, 24)}`;
  if (liveOtpInbox.some((m) => m.id === id)) return;
  liveOtpInbox.unshift({
    id,
    number: msg.number,
    cleanNumber,
    otp,
    text: msg.text.slice(0, 280),
    source: msg.source,
    timestamp: Date.now(),
  });
  if (liveOtpInbox.length > 300) {
    liveOtpInbox.length = 300;
  }
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      telegramConfigured: Boolean(process.env.TELEGRAM_BOT_TOKEN),
      timestamp: Date.now(),
    });
  });

  app.post('/api/providers/getnum', async (req: Request, res: Response) => {
    try {
      const { provider, query, count = 3, apiKeys = [] } = req.body as {
        provider?: string;
        query?: string;
        count?: number;
        apiKeys?: string[];
      };

      const targetCount = Math.min(10, Math.max(1, Number(count) || 1));
      const cleanQuery = String(query || '').trim();
      const keys = Array.isArray(apiKeys) ? apiKeys.map((k) => String(k).trim()).filter(Boolean) : [];
      if (!provider || !cleanQuery || keys.length === 0) {
        res.status(400).json({ error: 'Provider, range query, and at least one API key are required.' });
        return;
      }

      const fetched: string[] = [];
      let lastError = '';

      for (let i = 0; i < targetCount; i += 1) {
        if (fetched.length >= targetCount) break;
        for (const apiKey of keys) {
          try {
            if (provider === 'stex' || provider === 'voltx') {
              const baseUrl = provider === 'stex' ? STEX_BASE_URL : VOLTX_BASE_URL;
              const { data } = await fetchJsonWithTimeout(`${baseUrl}/getnum`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', mauthapi: apiKey },
                body: JSON.stringify({ rid: cleanQuery }),
              }, 10000);
              const meta = (data.meta || {}) as Record<string, unknown>;
              const payload = (data.data || {}) as Record<string, unknown>;
              if (Number(meta.code) === 200 && payload) {
                const num = cleanDigits(payload.no_plus_number || payload.national_number || payload.number || '');
                if (num) {
                  fetched.push(num);
                  break;
                }
              } else if (meta.message || data.message) {
                lastError = String(meta.message || data.message);
              }
            } else if (provider === 'zenex') {
              const { data } = await fetchJsonWithTimeout(`${ZENEX_BASE_URL}/v1/getnum`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', mapikey: apiKey },
                body: JSON.stringify({ range: cleanQuery, is_national: false, remove_plus: false }),
              }, 10000);
              const meta = (data.meta || {}) as Record<string, unknown>;
              const payload = (data.data || {}) as Record<string, unknown>;
              if (Number(meta.code) === 200 && payload) {
                const num = cleanDigits(payload.full_number || payload.number || '');
                if (num) {
                  fetched.push(num);
                  break;
                }
              } else if (meta.message || data.message) {
                lastError = String(meta.message || data.message);
              }
            } else if (provider === 'mino') {
              const { data } = await fetchJsonWithTimeout(`${MINO_BASE_URL}/getnumber`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'X-MINO-API-KEY': apiKey },
                body: JSON.stringify({ api_key: apiKey, rid: cleanQuery, national_format: 0, remove_plus: 0 }),
              }, 10000);
              const nested = (data.data && typeof data.data === 'object') ? (data.data as Record<string, unknown>) : {};
              const rawNum = cleanDigits(data.number || nested.number || nested.no_plus_number || '');
              if (rawNum) {
                fetched.push(rawNum);
                break;
              } else if (data.message || data.error) {
                lastError = String(data.message || data.error);
              }
            }
          } catch (err) {
            lastError = err instanceof Error ? err.message : 'Upstream provider request failed';
          }
        }
      }

      res.json({ numbers: fetched, error: fetched.length === 0 ? (lastError || 'No stock returned by provider') : undefined });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Provider proxy failed' });
    }
  });

  app.post('/api/providers/sync-traffic', async (req: Request, res: Response) => {
    try {
      const { provider, apiKey } = req.body as { provider?: string; apiKey?: string };
      const key = String(apiKey || '').trim();
      if (!provider || !key) {
        res.status(400).json({ error: 'Provider and API key are required.' });
        return;
      }

      if (provider === 'stex' || provider === 'voltx') {
        const base = provider === 'stex' ? STEX_BASE_URL : VOLTX_BASE_URL;
        const [consoleRes, successRes] = await Promise.all([
          fetchJsonWithTimeout(`${base}/console`, { method: 'GET', headers: { mauthapi: key } }, 10000),
          fetchJsonWithTimeout(`${base}/success-otp`, { method: 'GET', headers: { mauthapi: key } }, 10000),
        ]);
        res.json({ ok: true, console: consoleRes.data, successOtp: successRes.data });
        return;
      }

      if (provider === 'zenex') {
        const [activeRes, successRes] = await Promise.all([
          fetchJsonWithTimeout(`${ZENEX_BASE_URL}/v1/active-ranges`, { method: 'GET', headers: { mapikey: key } }, 10000),
          fetchJsonWithTimeout(`${ZENEX_BASE_URL}/v1/numsuccess/info`, { method: 'GET', headers: { mapikey: key } }, 10000),
        ]);
        res.json({ ok: true, activeRanges: activeRes.data, successOtp: successRes.data });
        return;
      }

      if (provider === 'mino') {
        const url = new URL(`${MINO_BASE_URL}/console`);
        url.searchParams.set('api_key', key);
        const consoleRes = await fetchJsonWithTimeout(url.toString(), { method: 'GET', headers: { 'X-MINO-API-KEY': key } }, 10000);
        res.json({ ok: true, console: consoleRes.data });
        return;
      }

      res.status(400).json({ error: 'Unsupported provider.' });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Traffic sync failed' });
    }
  });

  app.post('/api/checker/ws-status', async (req: Request, res: Response) => {
    try {
      const { masterApiUrl, apiKey } = req.body as { masterApiUrl?: string; apiKey?: string };
      const key = String(apiKey || '').trim();
      if (!key) {
        res.status(400).json({ error: 'Master API key is not configured.' });
        return;
      }
      const baseUrl = validateExternalHttpUrl(masterApiUrl || DEFAULT_CHECKER_URL);
      const endpoint = new URL(`${baseUrl.toString().replace(/\/$/, '')}/user-status`);
      endpoint.searchParams.set('apiKey', key);
      const { status, data } = await fetchJsonWithTimeout(endpoint.toString(), { method: 'GET' }, 10000);
      res.status(status >= 400 ? status : 200).json(data);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Checker status error' });
    }
  });

  app.post('/api/checker/ws-connect', async (req: Request, res: Response) => {
    try {
      const { masterApiUrl, apiKey, phone } = req.body as {
        masterApiUrl?: string;
        apiKey?: string;
        phone?: string;
      };
      const key = String(apiKey || '').trim();
      const cleanPhone = cleanDigits(phone || '');
      if (!key || cleanPhone.length < 7) {
        res.status(400).json({ error: 'Valid phone number and Master API key are required.' });
        return;
      }
      const baseUrl = validateExternalHttpUrl(masterApiUrl || DEFAULT_CHECKER_URL);
      const endpoint = `${baseUrl.toString().replace(/\/$/, '')}/connect-whatsapp`;
      const { status, data } = await fetchJsonWithTimeout(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey: key, phone: cleanPhone }),
      }, 20000);
      res.status(status >= 400 ? status : 200).json(data);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'WhatsApp connect failed' });
    }
  });

  app.post('/api/checker/batch-ws', async (req: Request, res: Response) => {
    try {
      const { masterApiUrl, apiKey, phones = [], senders = [] } = req.body as {
        masterApiUrl?: string;
        apiKey?: string;
        phones?: string[];
        senders?: string[];
      };
      const key = String(apiKey || '').trim();
      const cleanPhones = phones.map(cleanDigits).filter(Boolean).slice(0, 25);
      const cleanSenders = senders.map(cleanDigits).filter(Boolean);
      if (!key || cleanPhones.length === 0 || cleanSenders.length === 0) {
        res.status(400).json({ error: 'API key, phones, and at least one linked sender are required.' });
        return;
      }

      const baseUrl = validateExternalHttpUrl(masterApiUrl || DEFAULT_CHECKER_URL);
      const endpoint = `${baseUrl.toString().replace(/\/$/, '')}/check-whatsapp-batch`;
      const { data } = await fetchJsonWithTimeout(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${key}`,
        },
        body: JSON.stringify({
          apiKey: key,
          phones: cleanPhones,
          sender: cleanSenders[0],
          senders: cleanSenders,
        }),
      }, 25000);

      const results: Record<string, 'Good' | 'Bad' | 'Unknown'> = {};
      for (const p of cleanPhones) results[p] = 'Unknown';
      const extractList = (arr: unknown, label: 'Good' | 'Bad') => {
        if (!Array.isArray(arr)) return;
        for (const item of arr) {
          const raw = typeof item === 'object' && item !== null ? (item as Record<string, unknown>).phone : item;
          const list = Array.isArray(raw) ? raw : [raw];
          for (const ph of list) {
            const c = cleanDigits(ph);
            if (c) results[c] = label;
          }
        }
      };
      extractList(data.notActive, 'Good');
      extractList(data.active, 'Bad');
      res.json({ results, raw: data });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'WS batch check failed' });
    }
  });

  app.post('/api/checker/batch-tg', async (req: Request, res: Response) => {
    try {
      const { masterApiUrl, apiKey, phones = [] } = req.body as {
        masterApiUrl?: string;
        apiKey?: string;
        phones?: string[];
      };
      const key = String(apiKey || '').trim();
      const cleanPhones = phones.map(cleanDigits).filter(Boolean).slice(0, 25);
      if (!key || cleanPhones.length === 0) {
        res.status(400).json({ error: 'API key and phones are required.' });
        return;
      }

      const baseUrl = validateExternalHttpUrl(masterApiUrl || DEFAULT_CHECKER_URL);
      const endpoint = `${baseUrl.toString().replace(/\/$/, '')}/check-telegram-batch`;
      const { data } = await fetchJsonWithTimeout(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${key}`,
        },
        body: JSON.stringify({ apiKey: key, phones: cleanPhones }),
      }, 25000);

      const results: Record<string, 'Good' | 'Bad' | 'Unknown'> = {};
      for (const p of cleanPhones) results[p] = 'Unknown';
      const extractList = (arr: unknown, label: 'Good' | 'Bad') => {
        if (!Array.isArray(arr)) return;
        for (const item of arr) {
          const raw = typeof item === 'object' && item !== null ? (item as Record<string, unknown>).phone : item;
          const list = Array.isArray(raw) ? raw : [raw];
          for (const ph of list) {
            const c = cleanDigits(ph);
            if (c) results[c] = label;
          }
        }
      };
      extractList(data.notActive, 'Good');
      extractList(data.active, 'Bad');
      res.json({ results, raw: data });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'TG batch check failed' });
    }
  });

  app.post('/api/panels/test', async (req: Request, res: Response) => {
    try {
      const result = await fetchPanelRows(req.body as Record<string, unknown>);
      res.json({
        ok: result.ok,
        statusMessage: result.statusMessage,
        sampleRows: result.sampleRows.slice(0, 8),
      });
    } catch (err) {
      res.status(500).json({ ok: false, statusMessage: err instanceof Error ? err.message : 'Panel test error', sampleRows: [] });
    }
  });

  app.post('/api/telegram/session', (req: Request, res: Response) => {
    const { initData } = req.body as { initData?: string };
    const result = verifyTelegramInitData(initData || '');
    res.json(result);
  });

  app.post('/api/telegram/verify-initdata', (req: Request, res: Response) => {
    const { initData } = req.body as { initData?: string };
    const result = verifyTelegramInitData(initData || '');
    res.json({ verified: result.verified, reason: result.reason });
  });

  app.post('/api/admin/sync-runtime', async (req: Request, res: Response) => {
    const { initData, firebaseIdToken, panels } = req.body as {
      initData?: string;
      firebaseIdToken?: string;
      panels?: CachedPanel[];
    };

    let authorized = false;
    if (initData) {
      const tg = verifyTelegramInitData(initData);
      if (tg.verified && tg.isAdmin) authorized = true;
    }

    if (!authorized && firebaseIdToken) {
      try {
        const cfgRaw = fs.readFileSync(path.resolve(__dirname, 'firebase-applet-config.json'), 'utf-8');
        const cfg = JSON.parse(cfgRaw) as { apiKey?: string };
        if (cfg.apiKey) {
          const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${cfg.apiKey}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ idToken: firebaseIdToken }),
          });
          const lookup = (await r.json()) as { users?: Array<{ email?: string; emailVerified?: boolean }> };
          const u = lookup.users?.[0];
          if (u && u.email === 'r95162855@gmail.com' && u.emailVerified) {
            authorized = true;
          }
        }
      } catch {
        authorized = false;
      }
    }

    if (!authorized) {
      res.status(403).json({ error: 'Admin verification required.' });
      return;
    }

    if (Array.isArray(panels)) {
      runtimePanels.length = 0;
      for (const p of panels.slice(0, 30)) {
        if (p && p.msg_link) runtimePanels.push(p);
      }
    }

    res.json({ ok: true, panelCount: runtimePanels.length });
  });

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
    const { number, text, otp, source = 'Bot Push' } = req.body as {
      number?: string;
      text?: string;
      otp?: string;
      source?: string;
    };
    if (!number || !text) {
      res.status(400).json({ error: 'number and text required' });
      return;
    }
    recordOtpMessage({ number, text, otp, source });
    res.json({ ok: true });
  });

  app.post('/api/otp/poll', async (req: Request, res: Response) => {
    const { numbers = [] } = req.body as { numbers?: string[] };
    const cleanTargets = numbers.map(cleanDigits).filter((n) => n.length >= 6);
    if (cleanTargets.length === 0) {
      res.json({ messages: [], panelCount: runtimePanels.length });
      return;
    }

    // Throttle upstream panel polling to once every 4 seconds
    if (runtimePanels.length > 0 && Date.now() - lastPanelPollAt > 4000) {
      lastPanelPollAt = Date.now();
      await Promise.allSettled(
        runtimePanels
          .filter((p) => p.active !== false)
          .slice(0, 6)
          .map(async (panel) => {
            const parsed = await fetchPanelRows(panel as unknown as Record<string, unknown>);
            for (const row of parsed.sampleRows) {
              recordOtpMessage({
                number: row.number,
                text: row.message,
                otp: row.otp,
                source: panel.name || 'Panel',
              });
            }
          }),
      );
    }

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

    res.json({ messages: matches.slice(0, 20), panelCount: runtimePanels.length });
  });

  app.post('/api/telegram/notify', async (req: Request, res: Response) => {
    const token = process.env.TELEGRAM_BOT_TOKEN;
    if (!token) {
      res.status(400).json({ ok: false, error: 'TELEGRAM_BOT_TOKEN is not configured on the server.' });
      return;
    }
    const { chatId, text } = req.body as { chatId?: string; text?: string };
    if (!chatId || !text) {
      res.status(400).json({ ok: false, error: 'chatId and text are required.' });
      return;
    }

    try {
      const tgRes = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: chatId, text: String(text).slice(0, 4000) }),
      });
      const tgData = (await tgRes.json()) as Record<string, unknown>;
      res.status(tgRes.ok ? 200 : 400).json(tgData);
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'Telegram request failed' });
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

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`DXA OTP Mini App server listening on http://0.0.0.0:${PORT}`);
  });
}

createApp();
