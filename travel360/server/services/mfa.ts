/**
 * 後台二次驗證（TOTP / RFC 6238）——需求文檔 §4.2「P1 增加管理員二次驗證」。
 *
 * 設計要點
 * - 只依賴 Node 內建 crypto（HMAC-SHA1 + base32），不引第三方 QR / OTP 庫
 * - 密鑰：20 位元組隨機 → base32（32 字元），存 users.totp_secret；totp_enabled_at 為空表示未啟用
 * - 校驗：時間窗 ±1 步（每步 30 秒），容忍用戶端時鐘偏差
 * - 恢復碼：10 組一次性碼，只存 SHA-256 雜湊，用一條刪一條
 * - 登入挑戰：密碼校驗通過但已啟用 MFA 時簽發短期挑戰令牌（記憶體存，單次有效，5 分鐘過期，
 *   最多 5 次嘗試），校驗通過才真正簽發會話；挑戰階段尚未登入，故不掛 event.context.admin
 */

import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto'
import { eq } from 'drizzle-orm'
import { getDb } from '../db/client'
import { users } from '../db/schema'
import { CmsError } from './errors'

const TOTP_STEP_SECONDS = 30
const TOTP_DIGITS = 6
/** 時間窗容忍度（前後各 1 步） */
const TOTP_WINDOW = 1
const RECOVERY_CODE_COUNT = 10
/** 挑戰令牌有效期與最大嘗試次數 */
const CHALLENGE_TTL_MS = 5 * 60 * 1000
const MAX_CHALLENGE_ATTEMPTS = 5

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
/** 恢復碼字元集：去掉 0/O/1/I 等易混淆字元 */
const RECOVERY_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export const MFA_ISSUER = '旅遊360 CMS'

// ---------------------------------------------------------------------------
// base32
// ---------------------------------------------------------------------------

function base32Encode(buf: Buffer): string {
  let bits = 0
  let value = 0
  let output = ''
  for (const byte of buf) {
    value = (value << 8) | byte
    bits += 8
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31]!
      bits -= 5
    }
  }
  if (bits > 0) output += BASE32_ALPHABET[(value << (5 - bits)) & 31]!
  return output
}

function base32Decode(input: string): Buffer {
  const clean = input.toUpperCase().replace(/=+$/, '').replace(/[\s-]/g, '')
  let bits = 0
  let value = 0
  const bytes: number[] = []
  for (const ch of clean) {
    const index = BASE32_ALPHABET.indexOf(ch)
    if (index === -1) continue
    value = (value << 5) | index
    bits += 5
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff)
      bits -= 8
    }
  }
  return Buffer.from(bytes)
}

// ---------------------------------------------------------------------------
// TOTP（RFC 6238 / HOTP RFC 4226）
// ---------------------------------------------------------------------------

/** 產生新的 TOTP 密鑰（base32，32 字元 = 160 bit） */
export function generateTotpSecret(): string {
  return base32Encode(randomBytes(20))
}

function hotp(key: Buffer, counter: number): string {
  const buf = Buffer.alloc(8)
  buf.writeBigUInt64BE(BigInt(counter))
  const hmac = createHmac('sha1', key).update(buf).digest()
  const offset = hmac[hmac.length - 1]! & 0x0f
  const bin =
    ((hmac[offset]! & 0x7f) << 24) |
    (hmac[offset + 1]! << 16) |
    (hmac[offset + 2]! << 8) |
    hmac[offset + 3]!
  return (bin % 10 ** TOTP_DIGITS).toString().padStart(TOTP_DIGITS, '0')
}

function safeEqualText(a: string, b: string): boolean {
  const bufA = Buffer.from(a)
  const bufB = Buffer.from(b)
  return bufA.length === bufB.length && timingSafeEqual(bufA, bufB)
}

/** 校驗一次性動態口令（6 位數字），容忍 ±1 時間步 */
export function verifyTotp(secret: string, code: string, at: number = Date.now()): boolean {
  const normalized = code.replace(/\s/g, '')
  if (!/^\d{6}$/.test(normalized)) return false
  const key = base32Decode(secret)
  if (!key.length) return false
  const counter = Math.floor(at / 1000 / TOTP_STEP_SECONDS)
  for (let i = -TOTP_WINDOW; i <= TOTP_WINDOW; i += 1) {
    if (safeEqualText(hotp(key, counter + i), normalized)) return true
  }
  return false
}

/** 產生 otpauth:// 連結，供驗證器 App 掃碼 / 手動輸入 */
export function buildOtpAuthUri(secret: string, account: string, issuer = MFA_ISSUER): string {
  const label = encodeURIComponent(`${issuer}:${account}`)
  const params = new URLSearchParams({
    secret,
    issuer,
    algorithm: 'SHA1',
    digits: String(TOTP_DIGITS),
    period: String(TOTP_STEP_SECONDS)
  })
  return `otpauth://totp/${label}?${params.toString()}`
}

// ---------------------------------------------------------------------------
// 恢復碼
// ---------------------------------------------------------------------------

function randomRecoveryCode(): string {
  let out = ''
  for (let i = 0; i < 10; i += 1) out += RECOVERY_ALPHABET[randomInt(RECOVERY_ALPHABET.length)]!
  return `${out.slice(0, 5)}-${out.slice(5)}`
}

/** 產生一組明文恢復碼（只在啟用 / 重設時回傳一次） */
export function generateRecoveryCodes(): string[] {
  return Array.from({ length: RECOVERY_CODE_COUNT }, randomRecoveryCode)
}

/** 恢復碼正規化後雜湊：忽略大小寫與分隔符 */
export function hashRecoveryCode(code: string): string {
  const normalized = code.replace(/[^A-Za-z0-9]/g, '').toUpperCase()
  return createHash('sha256').update(normalized).digest('hex')
}

/** 在一組已雜湊恢復碼中查找匹配項，返回其索引（找不到返回 -1） */
export function findRecoveryCodeIndex(hashedCodes: string[], code: string): number {
  const target = hashRecoveryCode(code)
  return hashedCodes.findIndex((hashed) => safeEqualText(hashed, target))
}

// ---------------------------------------------------------------------------
// 登入挑戰令牌（記憶體，單實例部署；與登入限速同一套假設）
// ---------------------------------------------------------------------------

interface Challenge {
  userId: string
  expiresAt: number
  attempts: number
}

const challenges = new Map<string, Challenge>()

function pruneChallenges(now = Date.now()): void {
  for (const [token, item] of challenges) {
    if (item.expiresAt <= now) challenges.delete(token)
  }
}

export interface BeginChallengeResult {
  token: string
  expiresAt: Date
}

/** 簽發一次性挑戰令牌（密碼已通過、等待二次驗證） */
export function beginMfaChallenge(userId: string): BeginChallengeResult {
  pruneChallenges()
  const token = randomBytes(32).toString('base64url')
  const expiresAt = Date.now() + CHALLENGE_TTL_MS
  challenges.set(token, { userId, expiresAt, attempts: 0 })
  return { token, expiresAt: new Date(expiresAt) }
}

export type ChallengeResult =
  | { ok: true; userId: string }
  | { ok: false; reason: 'expired' | 'invalid' }

/**
 * 校驗挑戰令牌與口令。
 * verifyCode 由呼叫方提供（校驗 TOTP 或恢復碼），校驗通過後挑戰立即失效（單次有效）。
 */
export async function consumeMfaChallenge(
  token: string,
  verifyCode: (userId: string) => Promise<boolean>
): Promise<ChallengeResult> {
  const now = Date.now()
  const item = challenges.get(token)
  if (!item || item.expiresAt <= now) {
    if (item) challenges.delete(token)
    return { ok: false, reason: 'expired' }
  }

  const passed = await verifyCode(item.userId)
  if (!passed) {
    item.attempts += 1
    if (item.attempts >= MAX_CHALLENGE_ATTEMPTS) challenges.delete(token)
    return { ok: false, reason: 'invalid' }
  }

  challenges.delete(token)
  return { ok: true, userId: item.userId }
}

/** 校驗失敗時拋出統一錯誤（不區分口令錯誤 / 已過期） */
export function mfaVerifyError(): CmsError {
  return new CmsError(401, 'MFA_INVALID', '驗證碼不正確或已過期，請重新登入', [
    { level: 'error', field: 'code', message: '驗證碼不正確或已過期' }
  ])
}

// ---------------------------------------------------------------------------
// 帳號層操作（讀寫 users 表）
// ---------------------------------------------------------------------------

export interface MfaAccount {
  totpSecret: string | null
  totpEnabledAt: Date | null
  mfaRecoveryCodes: string[] | null
  username: string
}

async function loadMfaAccount(userId: string): Promise<MfaAccount> {
  const rows = await getDb()
    .select({
      username: users.username,
      totpSecret: users.totpSecret,
      totpEnabledAt: users.totpEnabledAt,
      mfaRecoveryCodes: users.mfaRecoveryCodes
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1)
  const row = rows[0]
  if (!row) throw new CmsError(404, 'NOT_FOUND', '帳號不存在')
  return {
    username: row.username,
    totpSecret: row.totpSecret,
    totpEnabledAt: row.totpEnabledAt,
    mfaRecoveryCodes: Array.isArray(row.mfaRecoveryCodes) ? row.mfaRecoveryCodes : null
  }
}

export async function getMfaStatus(userId: string): Promise<{ enabled: boolean; recoveryCodesLeft: number }> {
  const account = await loadMfaAccount(userId)
  return {
    enabled: !!account.totpEnabledAt,
    recoveryCodesLeft: account.mfaRecoveryCodes?.length ?? 0
  }
}

/**
 * 產生新密鑰並暫存（尚未啟用），回傳密鑰與 otpauth 連結供前端呈現。
 * 每次呼叫都覆蓋舊密鑰：未完成啟用前不會生效。
 */
export async function startMfaSetup(
  userId: string
): Promise<{ secret: string; otpauthUri: string }> {
  const account = await loadMfaAccount(userId)
  const secret = generateTotpSecret()
  await getDb()
    .update(users)
    .set({ totpSecret: secret, totpEnabledAt: null, mfaRecoveryCodes: null })
    .where(eq(users.id, userId))
  return { secret, otpauthUri: buildOtpAuthUri(secret, account.username) }
}

/** 完成啟用：校驗一次動態口令後寫入啟用時間並回傳明文恢復碼（僅此一次） */
export async function enableMfa(userId: string, code: string): Promise<string[]> {
  const account = await loadMfaAccount(userId)
  if (!account.totpSecret) {
    throw new CmsError(400, 'MFA_NOT_SETUP', '請先取得驗證密鑰再啟用')
  }
  if (!verifyTotp(account.totpSecret, code)) {
    throw new CmsError(400, 'MFA_CODE_INVALID', '驗證碼不正確，請確認驗證器時間是否準確', [
      { level: 'error', field: 'code', message: '驗證碼不正確' }
    ])
  }
  const recoveryCodes = generateRecoveryCodes()
  await getDb()
    .update(users)
    .set({
      totpEnabledAt: new Date(),
      mfaRecoveryCodes: recoveryCodes.map(hashRecoveryCode)
    })
    .where(eq(users.id, userId))
  return recoveryCodes
}

/** 關閉二次驗證：需提供有效動態口令或恢復碼 */
export async function disableMfa(userId: string, code: string): Promise<void> {
  const account = await loadMfaAccount(userId)
  if (!account.totpEnabledAt) {
    throw new CmsError(400, 'MFA_NOT_ENABLED', '目前未啟用二次驗證')
  }
  if (!verifyAccountCode(account, code)) {
    throw new CmsError(400, 'MFA_CODE_INVALID', '驗證碼不正確', [
      { level: 'error', field: 'code', message: '驗證碼不正確' }
    ])
  }
  await getDb()
    .update(users)
    .set({ totpSecret: null, totpEnabledAt: null, mfaRecoveryCodes: null })
    .where(eq(users.id, userId))
}

/** 重設恢復碼（舊碼全部作廢），需提供有效動態口令或恢復碼 */
export async function regenerateRecoveryCodes(userId: string, code: string): Promise<string[]> {
  const account = await loadMfaAccount(userId)
  if (!account.totpEnabledAt) {
    throw new CmsError(400, 'MFA_NOT_ENABLED', '目前未啟用二次驗證')
  }
  if (!verifyAccountCode(account, code)) {
    throw new CmsError(400, 'MFA_CODE_INVALID', '驗證碼不正確', [
      { level: 'error', field: 'code', message: '驗證碼不正確' }
    ])
  }
  const recoveryCodes = generateRecoveryCodes()
  await getDb()
    .update(users)
    .set({ mfaRecoveryCodes: recoveryCodes.map(hashRecoveryCode) })
    .where(eq(users.id, userId))
  return recoveryCodes
}

/** 校驗動態口令或恢復碼（不消耗恢復碼，供「關閉 / 重設」等已登入操作使用） */
function verifyAccountCode(account: MfaAccount, code: string): boolean {
  if (account.totpSecret && verifyTotp(account.totpSecret, code)) return true
  const codes = account.mfaRecoveryCodes ?? []
  return codes.length > 0 && findRecoveryCodeIndex(codes, code) !== -1
}

/**
 * 登入挑戰階段校驗：動態口令命中直接通過；命中恢復碼則消耗該條。
 * 用於 consumeMfaChallenge 的回呼。
 */
export async function verifyLoginCode(userId: string, code: string): Promise<boolean> {
  const account = await loadMfaAccount(userId)
  if (!account.totpEnabledAt || !account.totpSecret) return false
  if (verifyTotp(account.totpSecret, code)) return true

  const codes = account.mfaRecoveryCodes ?? []
  const index = findRecoveryCodeIndex(codes, code)
  if (index === -1) return false

  // 恢復碼一次性：用掉就刪
  const next = codes.slice()
  next.splice(index, 1)
  await getDb().update(users).set({ mfaRecoveryCodes: next }).where(eq(users.id, userId))
  return true
}

