/**
 * 後台帳號管理（users 表）。僅 super_admin 擁有 user.manage 權限（接口層已攔截）。
 *
 * 防呆規則：
 * - 不能停用自己的帳號、不能修改自己的角色（避免把自己鎖在門外）
 * - 系統至少保留一個「啟用中的超級管理員」：停用或降級最後一位超級管理員會被拒絕
 * - 停用帳號 / 重設密碼後立即踢掉該用戶所有會話（重設自己的密碼時保留當前會話）
 * - 對外一律不回傳 passwordHash；審計日誌只記關鍵欄位，絕不記密碼
 */

import { randomUUID } from 'node:crypto'
import { and, eq, ne, sql } from 'drizzle-orm'
import { getDb } from '../db/client'
import { users } from '../db/schema'
import { isRole, type Role } from '../../shared/cms/permissions'
import { destroyUserSessions, hashPassword } from './auth'
import { writeAuditLog } from './audit'
import { CmsError } from './errors'

export const MIN_PASSWORD_LENGTH = 8
const USERNAME_RE = /^[a-zA-Z0-9][a-zA-Z0-9._-]{2,31}$/
const USER_STATUSES = ['active', 'disabled'] as const

export interface UserListItem {
  id: string
  username: string
  displayName: string | null
  role: Role
  status: string
  failedAttempts: number
  lockedUntil: Date | null
  lastLoginAt: Date | null
  createdAt: Date
  updatedAt: Date
}

/** 對外輸出的欄位（明確排除 passwordHash） */
const USER_COLUMNS = {
  id: users.id,
  username: users.username,
  displayName: users.displayName,
  role: users.role,
  status: users.status,
  failedAttempts: users.failedAttempts,
  lockedUntil: users.lockedUntil,
  lastLoginAt: users.lastLoginAt,
  createdAt: users.createdAt,
  updatedAt: users.updatedAt
}

function isDuplicateError(err: unknown): boolean {
  const e = err as { code?: string; cause?: { code?: string } }
  return e?.code === 'ER_DUP_ENTRY' || e?.cause?.code === 'ER_DUP_ENTRY'
}

function assertRole(value: string): Role {
  if (!isRole(value)) {
    throw new CmsError(400, 'INVALID_ROLE', '無效的角色', [
      { level: 'error', field: 'role', message: '角色必須是 super_admin / ops_admin / editor / viewer' }
    ])
  }
  return value
}

function assertPassword(password: string): void {
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new CmsError(400, 'WEAK_PASSWORD', `密碼至少 ${MIN_PASSWORD_LENGTH} 位`, [
      { level: 'error', field: 'password', message: `密碼至少 ${MIN_PASSWORD_LENGTH} 位` }
    ])
  }
}

/** 除 excludeId 之外，還有幾個啟用中的超級管理員 */
async function countOtherActiveSuperAdmins(excludeId: string): Promise<number> {
  const rows = await getDb()
    .select({ n: sql<number>`count(*)` })
    .from(users)
    .where(and(eq(users.role, 'super_admin'), eq(users.status, 'active'), ne(users.id, excludeId)))
  return Number(rows[0]?.n ?? 0)
}

export async function listUsers(): Promise<UserListItem[]> {
  const rows = await getDb().select(USER_COLUMNS).from(users).orderBy(users.createdAt)
  return rows.map(row => ({ ...row, role: row.role as Role }))
}

export async function getUser(id: string): Promise<UserListItem | null> {
  const rows = await getDb().select(USER_COLUMNS).from(users).where(eq(users.id, id)).limit(1)
  const row = rows[0]
  return row ? { ...row, role: row.role as Role } : null
}

export async function createUser(input: {
  username: string
  displayName?: string
  role: string
  password: string
  userId: string
}): Promise<{ id: string }> {
  const username = input.username.trim()
  if (!USERNAME_RE.test(username)) {
    throw new CmsError(400, 'INVALID_USERNAME', '帳號需為 3–32 位英文字母、數字或 . _ -', [
      { level: 'error', field: 'username', message: '帳號需為 3–32 位英文字母、數字或 . _ -' }
    ])
  }
  const role = assertRole(input.role)
  assertPassword(input.password)

  const dup = await getDb().select({ id: users.id }).from(users).where(eq(users.username, username)).limit(1)
  if (dup[0]) {
    throw new CmsError(409, 'USERNAME_TAKEN', `帳號「${username}」已被使用`, [
      { level: 'error', field: 'username', message: `帳號「${username}」已被使用` }
    ])
  }

  const id = randomUUID()
  const now = new Date()
  const displayName = (input.displayName || '').trim() || null
  const passwordHash = await hashPassword(input.password)

  try {
    await getDb()
      .insert(users)
      .values({
        id,
        username,
        passwordHash,
        displayName,
        role,
        status: 'active',
        createdAt: now,
        createdBy: input.userId,
        updatedAt: now,
        updatedBy: input.userId
      })
  } catch (err) {
    if (isDuplicateError(err)) {
      throw new CmsError(409, 'USERNAME_TAKEN', `帳號「${username}」已被使用`)
    }
    throw err
  }

  await writeAuditLog({
    userId: input.userId,
    action: 'user.create',
    domain: 'user',
    entityId: id,
    after: { username, displayName, role }
  })
  return { id }
}

export async function updateUser(input: {
  id: string
  role?: string
  status?: string
  displayName?: string
  password?: string
  userId: string
  /** 當前操作者的會話 token：重設自己密碼時保留該會話 */
  currentToken?: string
}): Promise<UserListItem> {
  const rows = await getDb().select().from(users).where(eq(users.id, input.id)).limit(1)
  const target = rows[0]
  if (!target) throw new CmsError(404, 'NOT_FOUND', '帳號不存在')

  const isSelf = target.id === input.userId
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const set: Record<string, any> = {}
  const before: Record<string, unknown> = {}
  const after: Record<string, unknown> = {}
  let killSessions = false
  let passwordReset = false

  // 角色
  if (input.role !== undefined && input.role !== target.role) {
    const nextRole = assertRole(input.role)
    if (isSelf) {
      throw new CmsError(400, 'CANNOT_CHANGE_SELF', '不能修改自己的角色')
    }
    if (target.role === 'super_admin' && target.status === 'active' && nextRole !== 'super_admin') {
      if ((await countOtherActiveSuperAdmins(target.id)) === 0) {
        throw new CmsError(400, 'LAST_SUPER_ADMIN', '系統至少需保留一個啟用中的超級管理員')
      }
    }
    before.role = target.role
    after.role = nextRole
    set.role = nextRole
  }

  // 狀態
  if (input.status !== undefined && input.status !== target.status) {
    if (!(USER_STATUSES as readonly string[]).includes(input.status)) {
      throw new CmsError(400, 'INVALID_STATUS', '狀態必須是 active 或 disabled', [
        { level: 'error', field: 'status', message: '狀態必須是 active 或 disabled' }
      ])
    }
    if (isSelf) {
      throw new CmsError(400, 'CANNOT_DISABLE_SELF', '不能停用自己的帳號')
    }
    if (input.status === 'disabled' && target.role === 'super_admin' && target.status === 'active') {
      if ((await countOtherActiveSuperAdmins(target.id)) === 0) {
        throw new CmsError(400, 'LAST_SUPER_ADMIN', '系統至少需保留一個啟用中的超級管理員')
      }
    }
    before.status = target.status
    after.status = input.status
    set.status = input.status
    if (input.status === 'disabled') {
      killSessions = true
    } else {
      // 重新啟用時順帶解鎖
      set.failedAttempts = 0
      set.lockedUntil = null
    }
  }

  // 顯示名稱
  if (input.displayName !== undefined) {
    const next = input.displayName.trim() || null
    if (next !== (target.displayName ?? null)) {
      before.displayName = target.displayName ?? null
      after.displayName = next
      set.displayName = next
    }
  }

  // 重設密碼（留空表示不改）
  if (input.password !== undefined && input.password !== '') {
    assertPassword(input.password)
    set.passwordHash = await hashPassword(input.password)
    set.failedAttempts = 0
    set.lockedUntil = null
    passwordReset = true
    killSessions = true
  }

  if (Object.keys(set).length) {
    await getDb()
      .update(users)
      .set({ ...set, updatedAt: new Date(), updatedBy: input.userId })
      .where(eq(users.id, target.id))
  }

  if (killSessions) {
    // 重設自己的密碼時保留當前會話，避免把自己立即踢下線
    await destroyUserSessions(target.id, isSelf ? input.currentToken : undefined)
  }

  if (Object.keys(after).length) {
    await writeAuditLog({
      userId: input.userId,
      action: 'user.update',
      domain: 'user',
      entityId: target.id,
      before,
      after
    })
  }
  if (passwordReset) {
    await writeAuditLog({
      userId: input.userId,
      action: 'user.reset_password',
      domain: 'user',
      entityId: target.id
    })
  }

  const updated = await getUser(target.id)
  if (!updated) throw new CmsError(404, 'NOT_FOUND', '帳號不存在')
  return updated
}
