import { TOTP } from 'otpauth';
import {
  DEFAULT_BOT_CONFIG,
  LANG_MAP,
  PREMIUM_APPS,
  PREMIUM_FLAGS,
  SERVICE_SMS_KEYWORDS,
} from '../data/botDefaults';
import type {
  BotConfig,
  BotUser,
  LeaderboardEntry,
  NumberBatch,
  PublicConfig,
  ServiceCountryOption,
  TrafficEvent,
  TrafficServiceBucket,
  WithdrawalRequest,
} from '../types/bot';

const SORTED_DIAL_CODES = Object.keys(PREMIUM_FLAGS).sort((a, b) => b.length - a.length);

export function cleanPhoneDigits(input: string): string {
  return String(input || '').replace(/\D+/g, '');
}

export function getFlagInfoFromNum(num: string): {
  char: string;
  iso: string;
  name: string;
  dialCode: string;
} {
  const clean = cleanPhoneDigits(num);
  for (const code of SORTED_DIAL_CODES) {
    if (clean.startsWith(code)) {
      const entry = PREMIUM_FLAGS[code];
      return {
        char: entry.char,
        iso: entry.iso,
        name: entry.name,
        dialCode: code,
      };
    }
  }
  return { char: '🌍', iso: 'XX', name: 'International', dialCode: '' };
}

export function stripCountryCode(numStr: string): string {
  const clean = cleanPhoneDigits(numStr);
  for (const code of SORTED_DIAL_CODES) {
    if (clean.startsWith(code) && clean.length > code.length) {
      return clean.slice(code.length);
    }
  }
  return clean;
}

export function maskNumber(num: string): string {
  const clean = cleanPhoneDigits(num);
  if (clean.length > 6) return `${clean.slice(0, 3)}DXA${clean.slice(-3)}`;
  if (clean.length > 2) return `${clean.slice(0, 1)}DXA${clean.slice(-1)}`;
  return clean;
}

export function extractOtpCode(text: string): string | null {
  const cleanText = String(text || '').replace(/[\u200B-\u200D\uFEFF]/g, '');

  // 1. Multi-part OTPs (e.g., 123-456 or 809 761 or 12-34-56)
  const multiPart = cleanText.match(/(\d{3}[-\s]+\d{3})|(\d{2}[-\s]+\d{2}[-\s]+\d{2})/);
  if (multiPart) {
    return multiPart[0].replace(/\s+/g, '');
  }

  // 2. Google OTP (G-123456)
  const gMatch = cleanText.match(/G-(\d{6})/i);
  if (gMatch) {
    return gMatch[1];
  }

  // 3. Keyword-based extraction
  const kwPattern = /(?:code|is|otp|pin|verification|auth|কোড|رمز|your code)\s*(?:is|:|-|=)?\s*([0-9]{4,10})\b/i;
  const kwMatch = cleanText.match(kwPattern);
  if (kwMatch) {
    return kwMatch[1];
  }

  const kwRevPattern = /\b([0-9]{4,10})\s*(?:is your|is the|কোড)/i;
  const kwRevMatch = cleanText.match(kwRevPattern);
  if (kwRevMatch) {
    return kwRevMatch[1];
  }

  // 4. Fallback 4-8 digit sequence
  const digitMatches = cleanText.match(/(?<!\d)\d{4,8}(?!\d)/);
  if (digitMatches) {
    return digitMatches[0];
  }

  return null;
}

export function detectService(text: string): string | null {
  const lower = String(text || '').toLowerCase();
  for (const [serviceKey, keywords] of Object.entries(SERVICE_SMS_KEYWORDS)) {
    for (const kw of keywords) {
      if (lower.includes(kw)) {
        return serviceKey.toUpperCase();
      }
    }
  }
  return null;
}

export function getServiceDisplayInfo(serviceText: string, msgText = ''): {
  key: string;
  name: string;
  char: string;
} {
  let detected = String(serviceText || '').toUpperCase().trim();
  if (msgText) {
    const fromMsg = detectService(msgText);
    if (fromMsg) detected = fromMsg;
  }

  const cleanS = detected.replace(/[^\w\s]/g, '').trim();
  for (const [appKey, data] of Object.entries(PREMIUM_APPS)) {
    if (
      appKey === detected ||
      appKey === cleanS ||
      (detected && (appKey.includes(detected) || detected.includes(appKey)))
    ) {
      return { key: appKey, name: data.name, char: data.char };
    }
  }

  if (detected.length > 0 && detected.length <= 20) {
    return { key: detected, name: detected, char: '📱' };
  }
  return { key: 'OTHER', name: 'Other', char: '📶' };
}

export function detectLanguage(text: string): { tag: string; name: string } {
  const str = String(text || '');
  if (!str) return { tag: '#EN', name: LANG_MAP['#EN'] };

  const scriptRanges: Array<[number, number, string]> = [
    [0x0600, 0x06ff, '#AR'],
    [0x0980, 0x09ff, '#BN'],
    [0x0900, 0x097f, '#HI'],
    [0x0a00, 0x0a7f, '#PA'],
    [0x0a80, 0x0aff, '#GU'],
    [0x0b00, 0x0b7f, '#OR'],
    [0x0b80, 0x0bff, '#TA'],
    [0x0c00, 0x0c7f, '#TE'],
    [0x0c80, 0x0cff, '#KN'],
    [0x0d00, 0x0d7f, '#ML'],
    [0x0d80, 0x0dff, '#SI'],
    [0x0e00, 0x0e7f, '#TH'],
    [0x0e80, 0x0eff, '#LO'],
    [0x0f00, 0x0fff, '#BO'],
    [0x1000, 0x109f, '#MY'],
    [0x1200, 0x137f, '#AM'],
    [0x1780, 0x17ff, '#KM'],
    [0x10a0, 0x10ff, '#KA'],
    [0x0530, 0x058f, '#HY'],
    [0x0590, 0x05ff, '#HE'],
    [0x0370, 0x03ff, '#EL'],
    [0x0400, 0x04ff, '#RU'],
    [0x4e00, 0x9fff, '#ZH'],
    [0x3040, 0x30ff, '#JA'],
    [0xac00, 0xd7af, '#KO'],
  ];

  for (const char of str) {
    const code = char.charCodeAt(0);
    for (const [start, end, tag] of scriptRanges) {
      if (code >= start && code <= end) {
        return { tag, name: LANG_MAP[tag] || tag };
      }
    }
  }

  const lower = str.toLowerCase();
  const keywordLangs: Array<[string[], string]> = [
    [['kode verifikasi', 'jangan bagikan', 'rahasia'], '#ID'],
    [['kod pengesahan', 'jangan kongsi'], '#MS'],
    [['mã của bạn', 'không chia sẻ', 'mã xác minh'], '#VN'],
    [['ang iyong code', 'huwag ibahagi'], '#TL'],
    [['código', 'tu código', 'verificación', 'no compartas'], '#ES'],
    [['seu código', 'código de verificação', 'não compartilhe'], '#PT'],
    [['code secret', 'ne partagez pas', 'votre code'], '#FR'],
    [['dein code', 'bestätigungscode', 'nicht teilen'], '#DE'],
    [['il tuo codice', 'codice di verifica', 'non condividere'], '#IT'],
    [['twój kod', 'nie udostępniaj', 'kod weryfikacyjny'], '#PL'],
    [['doğrulama kodu', 'paylaşmayın', 'onay kodu'], '#TR'],
    [['jouw code', 'verificatiecode', 'niet delen'], '#NL'],
    [['din kod', 'verifieringskod', 'dela inte'], '#SV'],
    [['bekræftelseskode', 'del ikke'], '#DA'],
    [['bekreftelseskode', 'ikke del'], '#NO'],
    [['vahvistuskoodi', 'älä jaa'], '#FI'],
  ];

  for (const [words, tag] of keywordLangs) {
    if (words.some((w) => lower.includes(w))) {
      return { tag, name: LANG_MAP[tag] || tag };
    }
  }

  return { tag: '#EN', name: LANG_MAP['#EN'] };
}

export function generateTotpCode(
  secretInput: string,
  nowMs: number = Date.now(),
): {
  code: string;
  remainingSeconds: number;
  period: number;
  valid: boolean;
  error?: string;
} {
  const sanitized = String(secretInput || '')
    .toUpperCase()
    .replace(/[\s\-_]+/g, '');
  if (!sanitized || sanitized.length < 8) {
    return {
      code: '------',
      remainingSeconds: 0,
      period: 30,
      valid: false,
      error: 'Enter a Base32 2FA secret key (at least 8 characters).',
    };
  }
  if (!/^[A-Z2-7]+=*$/.test(sanitized)) {
    return {
      code: '------',
      remainingSeconds: 0,
      period: 30,
      valid: false,
      error: 'Secret key contains invalid characters. Use Base32 (A-Z, 2-7).',
    };
  }

  try {
    const totp = new TOTP({
      algorithm: 'SHA1',
      digits: 6,
      period: 30,
      secret: sanitized,
    });
    const code = totp.generate({ timestamp: nowMs });
    const period = 30;
    const epochSec = Math.floor(nowMs / 1000);
    const remainingSeconds = period - (epochSec % period);
    return { code, remainingSeconds, period, valid: true };
  } catch {
    return {
      code: '------',
      remainingSeconds: 0,
      period: 30,
      valid: false,
      error: 'Unable to parse 2FA Base32 secret.',
    };
  }
}

export function parseNumbersTxt(rawText: string): string[] {
  const lines = String(rawText || '').split(/(?:\r?\n|\\n|,|;)+/);
  const seen = new Set<string>();
  const result: string[] = [];

  for (const line of lines) {
    const digits = cleanPhoneDigits(line);
    if (digits.length >= 6 && digits.length <= 20 && !seen.has(digits)) {
      seen.add(digits);
      result.push(digits);
    }
  }
  return result;
}

export function validateWithdrawal(params: {
  balance: number;
  amount: number;
  minWithdraw: number;
  withdrawOn: boolean;
  method: string;
  accountNumber: string;
  availableMethods: string[];
}): { ok: boolean; error?: string } {
  if (!params.withdrawOn) {
    return { ok: false, error: 'Withdrawals are currently paused by admin.' };
  }
  if (!Number.isFinite(params.amount) || params.amount <= 0) {
    return { ok: false, error: 'Enter a valid positive withdrawal amount.' };
  }
  if (params.amount < params.minWithdraw) {
    return {
      ok: false,
      error: `Minimum withdrawal is ৳${params.minWithdraw}.`,
    };
  }
  if (params.amount > params.balance) {
    return {
      ok: false,
      error: `Insufficient balance (available: ৳${params.balance.toFixed(2)}).`,
    };
  }
  if (!params.method || !params.availableMethods.includes(params.method)) {
    return { ok: false, error: 'Select a valid payout method.' };
  }
  const trimmedAccount = String(params.accountNumber || '').trim();
  if (trimmedAccount.length < 3 || trimmedAccount.length > 64) {
    return { ok: false, error: 'Enter a valid payout account/wallet number.' };
  }
  return { ok: true };
}

export function toMillis(ts: unknown): number {
  if (typeof ts === 'number') return ts;
  if (ts && typeof ts === 'object') {
    const maybe = ts as { toMillis?: () => number; seconds?: number };
    if (typeof maybe.toMillis === 'function') return maybe.toMillis();
    if (typeof maybe.seconds === 'number') return maybe.seconds * 1000;
  }
  if (typeof ts === 'string') {
    const parsed = Date.parse(ts);
    if (!Number.isNaN(parsed)) return parsed;
  }
  return 0;
}

export function computeTrafficStats(
  events: TrafficEvent[],
  nowMs: number = Date.now(),
  windowMinutes = 15,
): TrafficServiceBucket[] {
  const cutoff = nowMs - windowMinutes * 60_000;
  const serviceMap = new Map<
    string,
    Map<string, { flag: string; country: string; ranges: Map<string, { count: number; lastSample: string; lastSeenMs: number }> }>
  >();

  for (const ev of events) {
    const createdMs = toMillis(ev.created_at) || nowMs;
    if (createdMs < cutoff) continue;

    const svc = String(ev.service || 'OTHER').toUpperCase();
    const iso = String(ev.iso || 'XX').toUpperCase();
    const flagEntry = Object.values(PREMIUM_FLAGS).find((f) => f.iso === iso);
    const flag = ev.flag || flagEntry?.char || '🌍';
    const country = flagEntry?.name || iso;
    const range = ev.real_range || cleanPhoneDigits(ev.masked_number).slice(0, 5) || iso;

    if (!serviceMap.has(svc)) serviceMap.set(svc, new Map());
    const cMap = serviceMap.get(svc)!;
    if (!cMap.has(iso)) cMap.set(iso, { flag, country, ranges: new Map() });
    const cBucket = cMap.get(iso)!;

    const prev = cBucket.ranges.get(range);
    if (!prev) {
      cBucket.ranges.set(range, { count: 1, lastSample: ev.masked_number, lastSeenMs: createdMs });
    } else {
      prev.count += 1;
      if (createdMs >= prev.lastSeenMs) {
        prev.lastSample = ev.masked_number;
        prev.lastSeenMs = createdMs;
      }
    }
  }

  const output: TrafficServiceBucket[] = [];
  for (const [service, cMap] of serviceMap.entries()) {
    const countries = Array.from(cMap.entries())
      .map(([iso, cVal]) => {
        const ranges = Array.from(cVal.ranges.entries())
          .map(([range, rVal]) => ({ range, ...rVal }))
          .sort((a, b) => b.count - a.count);
        const totalHits = ranges.reduce((sum, r) => sum + r.count, 0);
        return {
          iso,
          flag: cVal.flag,
          country: cVal.country,
          totalHits,
          ranges,
        };
      })
      .sort((a, b) => b.totalHits - a.totalHits);

    const totalHits = countries.reduce((sum, c) => sum + c.totalHits, 0);
    output.push({ service, totalHits, countries });
  }

  return output.sort((a, b) => b.totalHits - a.totalHits);
}

export function computeTopLeaderboard(
  users: BotUser[],
  todayIso: string = new Date().toISOString().slice(0, 10),
  limitCount = 5,
): LeaderboardEntry[] {
  const scored = users
    .filter((u) => !u.banned)
    .map((u) => {
      const todayCount =
        !u.last_otp_date || u.last_otp_date === todayIso ? Number(u.today_otps || 0) : 0;
      return {
        user_id: String(u.user_id),
        display_name: u.display_name || `User #${String(u.user_id).slice(-4)}`,
        today_otps: todayCount,
        total_otps: Number(u.total_otps || 0),
      };
    })
    .filter((u) => u.today_otps > 0 || u.total_otps > 0)
    .sort((a, b) => b.today_otps - a.today_otps || b.total_otps - a.total_otps)
    .slice(0, limitCount);

  return scored.map((entry, idx) => ({
    rank: idx + 1,
    ...entry,
  }));
}

export function buildPublicCatalog(
  config: BotConfig,
  batches: NumberBatch[],
): Record<string, ServiceCountryOption[]> {
  const catalog: Record<string, ServiceCountryOption[]> = {};

  const addOption = (svcRaw: string, opt: ServiceCountryOption) => {
    const svc = svcRaw.toUpperCase().trim();
    if (!catalog[svc]) catalog[svc] = [];
    const existing = catalog[svc].find(
      (item) =>
        item.country.toLowerCase() === opt.country.toLowerCase() &&
        item.provider === opt.provider,
    );
    if (existing) {
      existing.availableCount += opt.availableCount;
      if (opt.ranges?.length) {
        existing.ranges = Array.from(new Set([...(existing.ranges || []), ...opt.ranges]));
      }
    } else {
      catalog[svc].push(opt);
    }
  };

  for (const batch of batches) {
    if (batch.available_count <= 0) continue;
    const sample = batch.numbers[0] || '';
    const flagInfo = getFlagInfoFromNum(sample);
    addOption(batch.service, {
      country: batch.country || flagInfo.name,
      iso: flagInfo.iso,
      flag: flagInfo.char,
      rate: Number(batch.rate || config.otp_reward),
      provider: 'local',
      availableCount: batch.available_count,
      batchId: batch.batch_id,
      ranges: sample ? [cleanPhoneDigits(sample).slice(0, 5)] : [],
    });
  }

  const providerEntries: Array<['stex' | 'voltx' | 'zenex' | 'mino', BotConfig['stex_services']]> = [
    ['stex', config.stex_services],
    ['voltx', config.voltx_services],
    ['zenex', config.zenex_services],
    ['mino', config.mino_services],
  ];

  for (const [provider, svcMap] of providerEntries) {
    for (const [svc, entries] of Object.entries(svcMap || {})) {
      for (const item of entries || []) {
        const firstRange = item.ranges?.[0] || '';
        const flagInfo = getFlagInfoFromNum(firstRange);
        addOption(svc, {
          country: item.country || flagInfo.name,
          iso: item.iso || flagInfo.iso,
          flag: item.flag || flagInfo.char,
          rate: Number(item.rate || config.otp_reward),
          provider,
          availableCount: item.ranges?.length ? item.ranges.length * 10 : 10,
          ranges: item.ranges || [],
        });
      }
    }
  }

  return catalog;
}

export function buildPublicConfigFromAdmin(
  config: BotConfig,
  batches: NumberBatch[],
  users: BotUser[],
): PublicConfig {
  const prefixes = Array.from(
    new Set([
      ...(config.search_countries || []),
      ...(config.voltx_search_countries || []),
      ...(config.zenex_search_countries || []),
      ...(config.mino_search_countries || []),
    ]),
  ).slice(0, 200);

  return {
    withdraw_on: Boolean(config.withdraw_on),
    min_withdraw: Number(config.min_withdraw || 0),
    otp_reward: Number(config.otp_reward || 0),
    refer_reward: Number(config.refer_reward || 0),
    cooldown: Number(config.cooldown || 0),
    num_req: Math.min(20, Math.max(1, Number(config.num_req || 3))),
    num_share: Math.max(1, Number(config.num_share || 1)),
    w_methods: (config.w_methods || []).slice(0, 20),
    otp_link: String(config.otp_link || ''),
    otp_channel_link: String(config.otp_channel_link || ''),
    support_link: String(config.support_link || ''),
    ws_checker_on: Boolean(config.ws_checker_on),
    tg_checker_on: Boolean(config.tg_checker_on),
    ws_checker_services: (config.ws_checker_services || []).slice(0, 50),
    tg_checker_services: (config.tg_checker_services || []).slice(0, 50),
    fj_on: Boolean(config.fj_on),
    fj_channels: (config.fj_channels || []).slice(0, 20),
    services_catalog: buildPublicCatalog(config, batches),
    search_prefixes: prefixes,
    leaderboard: computeTopLeaderboard(users),
  };
}

export interface ImportedBotData {
  config: BotConfig;
  batches: NumberBatch[];
  users: BotUser[];
  withdrawals: WithdrawalRequest[];
  linkedPhones: Array<{ phone: string; user_id: string }>;
}

export function parseBotDataJson(rawJson: string): ImportedBotData {
  const parsed = JSON.parse(rawJson) as Record<string, unknown>;
  const rawSettings = (parsed.bot_settings || parsed.settings || parsed) as Record<string, unknown>;

  const config: BotConfig = {
    ...DEFAULT_BOT_CONFIG,
    admins: Array.isArray(rawSettings.admins) ? rawSettings.admins.map(String) : DEFAULT_BOT_CONFIG.admins,
    panels: Array.isArray(rawSettings.panels)
      ? rawSettings.panels.map((p: Record<string, unknown>, idx: number) => ({
          id: String(p.id || `panel_${idx + 1}`),
          name: String(p.name || `Panel ${idx + 1}`),
          type: p.type === 'Auto Captcha Panel' ? 'Auto Captcha Panel' : 'API Panel',
          login_url: p.login_url ? String(p.login_url) : undefined,
          username: p.username ? String(p.username) : undefined,
          password: p.password ? String(p.password) : undefined,
          msg_link: String(p.msg_link || ''),
          num_col_name: String(p.num_col_name || 'number'),
          msg_col_name: String(p.msg_col_name || 'message'),
          num_col_idx: Number(p.num_col_idx || 1),
          msg_col_idx: Number(p.msg_col_idx || 2),
          active: p.active !== false,
        }))
      : [],
    fw_groups: Array.isArray(rawSettings.fw_groups) ? rawSettings.fw_groups.map(String) : [],
    otp_link: String(rawSettings.otp_link || DEFAULT_BOT_CONFIG.otp_link),
    otp_channel_link: String(rawSettings.otp_channel_link || DEFAULT_BOT_CONFIG.otp_channel_link),
    support_link: String(rawSettings.support_link || DEFAULT_BOT_CONFIG.support_link),
    withdraw_on: rawSettings.withdraw_on !== false,
    min_withdraw: Number(rawSettings.min_withdraw ?? DEFAULT_BOT_CONFIG.min_withdraw),
    otp_reward: Number(rawSettings.otp_reward ?? DEFAULT_BOT_CONFIG.otp_reward),
    refer_reward: Number(rawSettings.refer_reward ?? DEFAULT_BOT_CONFIG.refer_reward),
    cooldown: Number(rawSettings.cooldown ?? DEFAULT_BOT_CONFIG.cooldown),
    num_req: Number(rawSettings.num_req ?? DEFAULT_BOT_CONFIG.num_req),
    num_share: Number(rawSettings.num_share ?? DEFAULT_BOT_CONFIG.num_share),
    w_methods: Array.isArray(rawSettings.w_methods)
      ? rawSettings.w_methods.map(String)
      : DEFAULT_BOT_CONFIG.w_methods,
    w_group: String(rawSettings.w_group || ''),
    fj_on: Boolean(rawSettings.fj_on),
    fj_channels: Array.isArray(rawSettings.fj_channels) ? rawSettings.fj_channels.map(String) : [],
    stex_auto: Boolean(rawSettings.stex_auto),
    voltx_auto: Boolean(rawSettings.voltx_auto),
    zenex_auto: Boolean(rawSettings.zenex_auto),
    mino_auto: Boolean(rawSettings.mino_auto),
    stex_keys: Array.isArray(rawSettings.stex_keys) ? rawSettings.stex_keys.map(String) : [],
    voltx_keys: Array.isArray(rawSettings.voltx_keys) ? rawSettings.voltx_keys.map(String) : [],
    zenex_keys: Array.isArray(rawSettings.zenex_keys) ? rawSettings.zenex_keys.map(String) : [],
    mino_keys: Array.isArray(rawSettings.mino_keys) ? rawSettings.mino_keys.map(String) : [],
    search_countries: Array.isArray(rawSettings.search_countries)
      ? rawSettings.search_countries.map(String)
      : [],
    voltx_search_countries: Array.isArray(rawSettings.voltx_search_countries)
      ? rawSettings.voltx_search_countries.map(String)
      : [],
    zenex_search_countries: Array.isArray(rawSettings.zenex_search_countries)
      ? rawSettings.zenex_search_countries.map(String)
      : [],
    mino_search_countries: Array.isArray(rawSettings.mino_search_countries)
      ? rawSettings.mino_search_countries.map(String)
      : [],
    stex_services: (rawSettings.stex_services as BotConfig['stex_services']) || {},
    voltx_services: (rawSettings.voltx_services as BotConfig['voltx_services']) || {},
    zenex_services: (rawSettings.zenex_services as BotConfig['zenex_services']) || {},
    mino_services: (rawSettings.mino_services as BotConfig['mino_services']) || {},
    ws_checker_on: rawSettings.ws_checker_on !== false,
    tg_checker_on: rawSettings.tg_checker_on !== false,
    ws_checker_services: Array.isArray(rawSettings.ws_checker_services)
      ? rawSettings.ws_checker_services.map(String)
      : [],
    ws_checker_files: Array.isArray(rawSettings.ws_checker_files)
      ? rawSettings.ws_checker_files.map(String)
      : [],
    tg_checker_services: Array.isArray(rawSettings.tg_checker_services)
      ? rawSettings.tg_checker_services.map(String)
      : [],
    tg_checker_files: Array.isArray(rawSettings.tg_checker_files)
      ? rawSettings.tg_checker_files.map(String)
      : [],
    master_api_url: String(rawSettings.master_api_url || DEFAULT_BOT_CONFIG.master_api_url),
    master_api_key: String(rawSettings.master_api_key || ''),
  };

  const batches: NumberBatch[] = [];
  const rawBatches = (parsed.number_batches || {}) as Record<string, Record<string, unknown>>;
  for (const [bid, batch] of Object.entries(rawBatches)) {
    const nums = Array.isArray(batch.numbers) ? batch.numbers.map((n) => cleanPhoneDigits(String(n))) : [];
    batches.push({
      batch_id: bid.replace(/[^a-zA-Z0-9_-]/g, '_'),
      filename: String(batch.filename || `${bid}.txt`),
      service: String(batch.service || 'OTHER').toUpperCase(),
      country: String(batch.country || 'International'),
      rate: Number(batch.rate ?? config.otp_reward),
      total_count: nums.length,
      available_count: nums.length,
      numbers: nums,
    });
  }

  const users: BotUser[] = [];
  const rawUsers = (parsed.users || {}) as Record<string, Record<string, unknown>>;
  for (const [uid, u] of Object.entries(rawUsers)) {
    users.push({
      user_id: String(u.user_id ?? uid),
      telegram_id: String(u.user_id ?? uid),
      display_name: u.display_name ? String(u.display_name) : `TG #${uid}`,
      balance: Number(u.balance || 0),
      total_refers: Number(u.total_refers || 0),
      total_otps: Number(u.total_otps || 0),
      total_ws_added: Number(u.total_ws_added || 0),
      today_otps: Number(u.today_otps || 0),
      last_otp_date: u.last_otp_date ? String(u.last_otp_date) : undefined,
      banned: Boolean(u.banned),
      verified: Boolean(u.verified),
    });
  }

  const linkedPhones: Array<{ phone: string; user_id: string }> = [];
  const rawWs = (parsed.ws_linked_numbers || {}) as Record<string, unknown>;
  for (const [phone, uid] of Object.entries(rawWs)) {
    const cleanPhone = cleanPhoneDigits(phone);
    if (cleanPhone) linkedPhones.push({ phone: cleanPhone, user_id: String(uid) });
  }

  return {
    config,
    batches,
    users,
    withdrawals: [],
    linkedPhones,
  };
}
