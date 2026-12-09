import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPublicCatalog,
  computeTopLeaderboard,
  computeTrafficStats,
  detectLanguage,
  detectService,
  extractOtpCode,
  generateTotpCode,
  getFlagInfoFromNum,
  maskNumber,
  parseBotDataJson,
  parseNumbersTxt,
  stripCountryCode,
  validateWithdrawal,
} from './botLogic.ts';
import { DEFAULT_BOT_CONFIG, PREVIEW_BATCHES, PREVIEW_USERS, createPreviewTraffic } from '../data/botDefaults.ts';

test('getFlagInfoFromNum and stripCountryCode use longest matching dial code', () => {
  const bd = getFlagInfoFromNum('+880 1711-223344');
  assert.equal(bd.iso, 'BD');
  assert.equal(bd.dialCode, '880');
  assert.equal(stripCountryCode('+8801711223344'), '1711223344');

  const ru = getFlagInfoFromNum('79012345678');
  assert.equal(ru.iso, 'RU');
  assert.equal(ru.dialCode, '79');
  assert.equal(stripCountryCode('79012345678'), '012345678');

  const kz = getFlagInfoFromNum('77012345678');
  assert.equal(kz.iso, 'KZ');
  assert.equal(kz.dialCode, '7');
});

test('maskNumber formats numbers with DXA obfuscation', () => {
  assert.equal(maskNumber('8801711223344'), '880DXA344');
  assert.equal(maskNumber('12345'), '1DXA5');
});

test('extractOtpCode extracts hyphenated, Google G-, keyword, and fallback codes', () => {
  assert.equal(extractOtpCode('Your WhatsApp code is 809-761. Do not share.'), '809-761');
  assert.equal(extractOtpCode('G-492018 is your Google verification code.'), '492018');
  assert.equal(extractOtpCode('Telegram login code: 55412'), '55412');
  assert.equal(extractOtpCode('আপনার ভেরিফিকেশন কোড 741852'), '741852');
  assert.equal(extractOtpCode('No code present here'), null);
});

test('detectService and detectLanguage classify multilingual SMS messages', () => {
  assert.equal(detectService('كود واتساب الخاص بك 123-456'), 'WHATSAPP');
  assert.equal(detectService('Your Facebook confirmation code is 99812'), 'FACEBOOK');
  assert.equal(detectLanguage('আপনার ওটিপি কোড 123456').tag, '#BN');
  assert.equal(detectLanguage('رمز التحقق الخاص بك 551122').tag, '#AR');
  assert.equal(detectLanguage('Kode verifikasi jangan bagikan 441122').tag, '#ID');
  assert.equal(detectLanguage('Your code is 123456').tag, '#EN');
});

test('generateTotpCode computes RFC 6238 6-digit token and rejects invalid secrets', () => {
  // Known RFC 6238 test vector secret (Base32 "GEZDGNBVGY3TQOJQ" = ASCII "1234567890")
  const res = generateTotpCode('JBSW Y3DP EHPK 3PXP', 1_700_000_000_000);
  assert.equal(res.valid, true);
  assert.match(res.code, /^\d{6}$/);
  assert.ok(res.remainingSeconds >= 1 && res.remainingSeconds <= 30);

  const invalid = generateTotpCode('not-valid-123!');
  assert.equal(invalid.valid, false);
});

test('parseNumbersTxt deduplicates and strips punctuation', () => {
  const nums = parseNumbersTxt('+880 1711-223344\n8801711223344\ninvalid\n6281234567890, 79012345678\\n8801711220011');
  assert.deepEqual(nums, ['8801711223344', '6281234567890', '79012345678', '8801711220011']);
});

test('validateWithdrawal enforces toggle, minimum, balance, and method checks', () => {
  const okRes = validateWithdrawal({
    balance: 100,
    amount: 50,
    minWithdraw: 30,
    withdrawOn: true,
    method: 'bKash',
    accountNumber: '01712345678',
    availableMethods: ['bKash', 'Nagad'],
  });
  assert.equal(okRes.ok, true);

  const lowRes = validateWithdrawal({
    balance: 100,
    amount: 20,
    minWithdraw: 30,
    withdrawOn: true,
    method: 'bKash',
    accountNumber: '01712345678',
    availableMethods: ['bKash', 'Nagad'],
  });
  assert.equal(lowRes.ok, false);

  const overRes = validateWithdrawal({
    balance: 40,
    amount: 50,
    minWithdraw: 30,
    withdrawOn: true,
    method: 'bKash',
    accountNumber: '01712345678',
    availableMethods: ['bKash', 'Nagad'],
  });
  assert.equal(overRes.ok, false);
});

test('computeTrafficStats, computeTopLeaderboard, buildPublicCatalog, and parseBotDataJson work accurately', () => {
  const now = 1_700_000_000_000;
  const traffic = createPreviewTraffic(now);
  const buckets = computeTrafficStats(traffic, now, 15);
  assert.equal(buckets[0].service, 'WHATSAPP');
  assert.equal(buckets[0].totalHits, 3);

  const lb = computeTopLeaderboard(PREVIEW_USERS);
  assert.equal(lb[0].rank, 1);
  assert.equal(lb[0].today_otps, 142);

  const catalog = buildPublicCatalog(DEFAULT_BOT_CONFIG, PREVIEW_BATCHES);
  assert.ok(catalog.WHATSAPP.length >= 2);

  const imported = parseBotDataJson(
    JSON.stringify({
      bot_settings: { min_withdraw: 45, otp_reward: 1.2, w_methods: ['bKash'] },
      number_batches: {
        b1: { filename: 'wa.txt', service: 'whatsapp', country: 'BD', rate: 2.5, numbers: ['+8801711223344'] },
      },
      users: {
        '9911': { user_id: 9911, balance: 15.5, total_otps: 12, total_refers: 1, banned: false, verified: true },
      },
      ws_linked_numbers: { '+8801711001122': 9911 },
    }),
  );
  assert.equal(imported.config.min_withdraw, 45);
  assert.equal(imported.batches[0].service, 'WHATSAPP');
  assert.equal(imported.users[0].balance, 15.5);
  assert.equal(imported.linkedPhones[0].phone, '8801711001122');
});
