import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Security Rules Static Verification & Dirty-Dozen Invariant Suite
 * Verifies firestore.rules preserves all hardened security invariants documented in security_spec.md.
 */
const rulesPath = path.resolve(process.cwd(), 'firestore.rules');

test('firestore.rules exists and enforces Global Safety Net & email verification', () => {
  const rules = fs.readFileSync(rulesPath, 'utf-8');
  assert.match(rules, /match \/{document=\*\*}[\s\S]*allow read, write: if false;/);
  assert.match(rules, /request\.auth != null && request\.auth\.token\.email_verified == true/);
  assert.match(rules, /request\.auth\.token\.email == 'r95162855@gmail\.com'/);
});

test('Dirty Dozen Invariants: Secret isolation, balance lock, terminal withdrawal state, and PII safety', () => {
  const rules = fs.readFileSync(rulesPath, 'utf-8');

  // 1-2: Strict balance=0 & shadow-field prevention on non-admin user create
  assert.match(rules, /incoming\(\)\.balance == 0/);
  assert.match(rules, /data\.keys\(\)\.hasOnly\(/);

  // 3-4: Balance update ONLY via getAfter withdrawal debit matching exact amount
  assert.match(rules, /getAfter\(\/databases\/\$\(database\)\/documents\/withdrawals\/\$\(incoming\(\)\.last_withdrawal_id\)\)\.data\.amount == \(existing\(\)\.balance - incoming\(\)\.balance\)/);

  // 5-6: Admin-only terminal transition on withdrawals (pending -> approved/rejected)
  assert.match(rules, /allow update: if isAdmin\(\) && isValidId\(reqId\) && isValidWithdrawal\(incoming\(\)\) &&\s*existing\(\)\.status == 'pending'/);

  // 7-8: Positive withdrawal amount, pending status, server timestamp, owner-bound
  assert.match(rules, /data\.amount is number && data\.amount > 0/);
  assert.match(rules, /incoming\(\)\.status == 'pending'/);
  assert.match(rules, /incoming\(\)\.timestamp == request\.time/);

  // 9-10: Secret settings admin-only & PII list guard on users
  assert.match(rules, /match \/settings\/\{docId\}[\s\S]*allow get: if isAdmin\(\)/);
  assert.match(rules, /allow list: if isSignedIn\(\) && \(isAdmin\(\) \|\| resource\.data\.auth_uid == request\.auth\.uid\)/);

  // 11-12: ID validation & reserved keyword bracket syntax
  assert.match(rules, /function isValidId\(id\)/);
  assert.doesNotMatch(rules, /\bdata\.service\b/);
});
