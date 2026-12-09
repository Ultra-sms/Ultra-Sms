# Security Specification & Threat Model

## 1. Data Invariants
1. **Identity & Role Integrity**: Only authenticated, email-verified users (`request.auth.token.email_verified == true`) can mutate data. Admin privileges are granted solely via `/admins/{uid}` or the bootstrapped verified owner email (`r95162855@gmail.com`). Users can never self-assign `isAdmin`, `banned`, `verified`, or inflate `balance` on registration or profile update.
2. **Secret Isolation**: Provider API keys (`stex_keys`, `voltx_keys`, `zenex_keys`, `mino_keys`, `master_api_key`) and Auto Captcha Panel credentials reside exclusively in `/settings/bot_config` (admin-only read/write). Non-admin users read `/public_config/app`, which exposes only rates, methods, and service/country catalog metadata.
3. **Atomic Balance & Withdrawal Integrity**: Users can only decrease their `balance` in an atomic batch synchronized with creating a `pending` withdrawal request in `/withdrawals/{reqId}` where `existing().balance - incoming().balance == getAfter(...).data.amount` and `incoming().balance >= 0`.
4. **Terminal State Locking**: Once a withdrawal request transitions from `pending` to `approved` or `rejected`, non-admin mutations are impossible, and admins cannot mutate an already finalized withdrawal (`existing().status == 'pending'`).
5. **PII & User Privacy**: Reading `/users/{userId}` or `/withdrawals/{reqId}` is restricted to the owning user (`request.auth.uid`) or an Admin. `allow list` rules always enforce `resource.data.user_id == request.auth.uid || isAdmin()`.
6. **Stock Claim Integrity**: Regular users cannot list `/number_batches` (raw unmasked stock). Users claim active `/stock_items/{itemId}` strictly within bounded queries and can only increment `shares` by 1 and append their own UID to `used_by`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Balance Inflation on Create**: `{ user_id: "uid1", auth_uid: "uid1", balance: 99999, total_refers: 0, total_otps: 0, total_ws_added: 0, banned: false, verified: false }` -> **DENIED** (balance must be 0).
2. **Shadow Field Injection on User Create**: `{ user_id: "uid1", auth_uid: "uid1", balance: 0, ..., isAdmin: true }` -> **DENIED** (`hasOnly` rejects extra key `isAdmin`).
3. **Unverified Email Spoofing Admin**: Token `{ email: "r95162855@gmail.com", email_verified: false }` reading `/settings/bot_config` -> **DENIED** (`email_verified == true` enforced).
4. **Balance Manipulation Without Withdrawal**: User updating `/users/uid1` with `{ balance: 500, updated_at: request.time }` -> **DENIED** (users cannot increase balance or modify without `getAfter` withdrawal match).
5. **User Approving Own Withdrawal**: User updating `/withdrawals/W_123` with `{ status: "approved" }` -> **DENIED** (only `isAdmin()` can update withdrawals).
6. **Re-processing Terminal Withdrawal**: Admin updating `/withdrawals/W_123` when `existing().status == "approved"` -> **DENIED** (terminal state locked).
7. **Negative Withdrawal Amount**: User creating `/withdrawals/W_124` with `{ amount: -100, status: "pending" }` -> **DENIED** (`amount > 0` required).
8. **Cross-User Withdrawal Creation**: User `uid1` creating `/withdrawals/W_125` with `{ user_id: "uid2", amount: 50 }` -> **DENIED** (`incoming().user_id == request.auth.uid`).
9. **Non-Admin Reading Secret API Keys**: Regular user `get` on `/settings/bot_config` -> **DENIED** (admin-only).
10. **Non-Admin Listing All Users (PII Scrape)**: Regular user running `list` on `/users` without UID filter -> **DENIED** (`resource.data.auth_uid == request.auth.uid || isAdmin()`).
11. **ID Poisoning / Oversized String**: Creating `/withdrawals/<200-char-id>` or `{ method: "<2KB string>" }` -> **DENIED** (`isValidId` <= 128 chars, `method.size() <= 60`).
12. **Client-Forged Timestamp**: Creating `/withdrawals/W_126` with `{ timestamp: "2020-01-01T00:00:00Z" }` -> **DENIED** (`incoming().timestamp == request.time`).
