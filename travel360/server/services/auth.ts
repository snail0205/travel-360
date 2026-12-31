/**
 * 认证与会话（后台登录核心，不依赖 Nuxt 上下文，脚本也可直接调用）。
 *
 * 关键规则
 * - 密码：Node 内置 crypto.scrypt（N=16384, r=8, p=1），存 `salt:hash`（均为 hex），不引原生依赖
 * - 会话：随机 32 字节 token 明文只放 HttpOnly Cookie，库里只存 SHA-256
 * - 滑动过期：空闲 30 分钟失效、总时长 ≤ 8 小时；last_seen_at 最多 1 分钟写一次
 * - 登录失败：连续 5 次锁定 15 分钟；叠加按 IP 的内存限速（10 次 / 10 分钟）
 * - 对外错误一律「账号或密码错误」，不暴露账号是否存在、是否被锁
 */

import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { and, eq, ne } from 'drizzle-orm'
import { getDb } from '../db/client'
import { sessions, users } from '../db/schema'
import { beginMfaChallenge, consumeMfaChallenge, verifyLoginCode } from './mfa'
import type { AdminUserInfo, Role } from '../../shared/cms/permissions'

export const SESSION_COOKIE = 't360_admin_session'
/** Cookie 的 maxAge 固定按绝对上限 8 小时，空闲过期由服务端判定 */
export const SESSION_COOKIE_MAX_AGE_SECONDS = 8 * 60 * 60

const SESSION_IDLE_MS = 30 * 60 * 1000
const SESSION_ABS_MS = 8 * 60 * 60 * 1000
/** last_seen_at 写库节流：同一会话 1 分钟内不重复写 */
const SESSION_TOUCH_MS = 60 * 1000

export const MAX_FAILED_ATTEMPTS = 5
const LOCK_MS = 15 * 60 * 1000

const LOGIN_RATE_WINDOW_MS = 10 * 60 * 1000
const LOGIN_RATE_MAX = 10

const scryptAsync = promisify(scryptCallback) as (
  password: string,
  salt: Buffer,
  keylen: number,
  options: { N: number; r: number; p: number }
) => Promise<Buffer>

const SCRYPT_OPTIONS = { N: 16384, r: 8, p: 1 }
const SCRYPT_KEYLEN = 64

/** 内存中的登录限速表：ip → 最近 10 分钟内的尝试时间戳。单实例部署够用 */
const loginAttempts = new Map<string, number[]>()

function sha256Hex(value: string): string {
  return createHash('sha256').update(value).digest('hex')
}

// ---------------------------------------------------------------------------
// 密码哈希
// ---------------------------------------------------------------------------

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16)
  const hash = await scryptAsync(password, salt, SCRYPT_KEYLEN, SCRYPT_OPTIONS)
  return `${salt.toString('hex')}:${hash.toString('hex')}`
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [saltHex, hashHex] = stored.split(':')
  if (!saltHex || !hashHex) return false
  try {
    const salt = Buffer.from(saltHex, 'hex')
    const expected = Buffer.from(hashHex, 'hex')
    const actual = await scryptAsync(password, salt, SCRYPT_KEYLEN, SCRYPT_OPTIONS)
    return expected.length === actual.length && timingSafeEqual(expected, actual)
  } catch {
    return false
  }
}

// ---------------------------------------------------------------------------
// 登录限速（按 IP）
// ---------------------------------------------------------------------------

/** 记录一次尝试；超过阈值返回 false 表示拒绝 */
export function hitLoginRateLimit(ip: string): boolean {
  const now = Date.now()
  const list = (loginAttempts.get(ip) || []).filter((t) => now - t < LOGIN_RATE_WINDOW_MS)
  if (list.length >= LOGIN_RATE_MAX) {
    loginAttempts.set(ip, list)
    return false
  }
  list.push(now)
  loginAttempts.set(ip, list)
  // 简单的表容量保护，避免被大量不同 IP 刷爆内存
  if (loginAttempts.size > 5000) {
    for (const [key, value] of loginAttempts) {
      if (!value.some((t) => now - t < LOGIN_RATE_WINDOW_MS)) loginAttempts.delete(key)
    }
  }
  return true
}

// ---------------------------------------------------------------------------
// 会话
// ---------------------------------------------------------------------------

function toAdminUser(row: {
  id: string
  username: string
  displayName: string | null
  role: string
}): AdminUserInfo {
  return {
    id: row.id,
    username: row.username,
    displayName: row.displayName,
    role: row.role as Role
  }
}

export async function createSession(
  userId: string,
  ip: string,
  ua: string
): Promise<{ token: string; expiresAt: Date }> {
  const token = randomBytes(32).toString('base64url')
  const tokenHash = sha256Hex(token)
  const now = new Date()
  const expiresAt = new Date(now.getTime() + SESSION_IDLE_MS)
  await getDb()
    .insert(sessions)
    .values({
      tokenHash,
      userId,
      createdAt: now,
      lastSeenAt: now,
      expiresAt,
      ip: ip.slice(0, 64),
      ua: ua.slice(0, 255)
    })
  return { token, expiresAt }
}

/**
 * 校验 Cookie 里的 token，返回当前用户；过期、被停用、账号不存在均返回 null。
 * 顺带做滑动续期：last_seen_at 距今超过 1 分钟才写库，避免每个请求都写。
 */
export async function getSessionUser(
  token: string
): Promise<{ user: AdminUserInfo; token: string } | null> {
  const tokenHash = sha256Hex(token)
  const rows = await getDb()
    .select({ session: sessions, user: users })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(eq(sessions.tokenHash, tokenHash))
    .limit(1)

  const row = rows[0]
  if (!row) return null

  const now = new Date()
  if (row.session.expiresAt.getTime() <= now.getTime() || row.user.status !== 'active') {
    await getDb().delete(sessions).where(eq(sessions.tokenHash, tokenHash))
    return null
  }

  if (now.getTime() - row.session.lastSeenAt.getTime() > SESSION_TOUCH_MS) {
    // 空闲窗口往后顺延 30 分钟，但总时长不超过登录后 8 小时
    const absLimit = row.session.createdAt.getTime() + SESSION_ABS_MS
    const nextExpires = Math.min(now.getTime() + SESSION_IDLE_MS, absLimit)
    if (nextExpires <= now.getTime()) {
      await getDb().delete(sessions).where(eq(sessions.tokenHash, tokenHash))
      return null
    }
    await getDb()
      .update(sessions)
      .set({ lastSeenAt: now, expiresAt: new Date(nextExpires) })
      .where(eq(sessions.tokenHash, tokenHash))
  }

  return { user: toAdminUser(row.user), token }
}

export async function destroySession(token: string): Promise<void> {
  await getDb().delete(sessions).where(eq(sessions.tokenHash, sha256Hex(token)))
}

/**
 * 停用账号 / 改密码时踢掉该用户所有会话。
 * keepToken（明文 token）用于保留当前操作者自己的会话（例如自己重设自己的密码）。
 */
export async function destroyUserSessions(userId: string, keepToken?: string): Promise<void> {
  const db = getDb()
  if (keepToken) {
    await db
      .delete(sessions)
      .where(and(eq(sessions.userId, userId), ne(sessions.tokenHash, sha256Hex(keepToken))))
  } else {
    await db.delete(sessions).where(eq(sessions.userId, userId))
  }
}

/** 登录接口的返回：ok / 需要二次验证 / 拒因（拒因只用于服务端区分，返回前端统一展示同一文案） */
export type LoginResult =
  | { status: 'ok'; token: string; expiresAt: Date; user: AdminUserInfo }
  | { status: 'mfa_required'; challengeToken: string; expiresAt: Date; user: AdminUserInfo }
  | { status: 'invalid' }
  | { status: 'rate_limited' }

export async function login(params: {
  username: string
  password: string
  ip: string
  ua: string
}): Promise<LoginResult> {
  if (!hitLoginRateLimit(params.ip)) return { status: 'rate_limited' }

  const db = getDb()
  const rows = await db.select().from(users).where(eq(users.username, params.username)).limit(1)
  const user = rows[0]
  if (!user || user.status !== 'active') return { status: 'invalid' }

  const now = new Date()
  if (user.lockedUntil && user.lockedUntil.getTime() > now.getTime()) {
    return { status: 'invalid' }
  }

  const passwordOk = await verifyPassword(params.password, user.passwordHash)
  if (!passwordOk) {
    const failedAttempts = user.failedAttempts + 1
    const lockedUntil =
      failedAttempts >= MAX_FAILED_ATTEMPTS ? new Date(now.getTime() + LOCK_MS) : null
    await db.update(users).set({ failedAttempts, lockedUntil }).where(eq(users.id, user.id))
    return { status: 'invalid' }
  }

  // 密碼正確：清空失敗計數與鎖定
  await db.update(users).set({ failedAttempts: 0, lockedUntil: null }).where(eq(users.id, user.id))

  // 已啟用二次驗證：不簽發會話，回挑戰令牌等待動態口令 / 恢復碼
  if (user.totpEnabledAt) {
    const challenge = beginMfaChallenge(user.id)
    return {
      status: 'mfa_required',
      challengeToken: challenge.token,
      expiresAt: challenge.expiresAt,
      user: toAdminUser(user)
    }
  }

  // 未啟用二次驗證：記錄最後登入並簽發會話
  await db.update(users).set({ lastLoginAt: now }).where(eq(users.id, user.id))
  const session = await createSession(user.id, params.ip, params.ua)
  return {
    status: 'ok',
    token: session.token,
    expiresAt: session.expiresAt,
    user: toAdminUser(user)
  }
}

/** 二次驗證校驗結果 */
export type CompleteMfaResult =
  | { status: 'ok'; token: string; expiresAt: Date; user: AdminUserInfo }
  | { status: 'invalid' }

/**
 * 完成二次驗證登入：校驗挑戰令牌 + 動態口令 / 恢復碼，通過後才簽發正式會話。
 */
export async function completeMfaLogin(params: {
  challengeToken: string
  code: string
  ip: string
  ua: string
}): Promise<CompleteMfaResult> {
  const result = await consumeMfaChallenge(params.challengeToken, (userId) =>
    verifyLoginCode(userId, params.code)
  )
  if (!result.ok) return { status: 'invalid' }

  const db = getDb()
  const rows = await db.select().from(users).where(eq(users.id, result.userId)).limit(1)
  const user = rows[0]
  if (!user || user.status !== 'active' || !user.totpEnabledAt) return { status: 'invalid' }

  await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, user.id))
  const session = await createSession(user.id, params.ip, params.ua)
  return {
    status: 'ok',
    token: session.token,
    expiresAt: session.expiresAt,
    user: toAdminUser(user)
  }
}
