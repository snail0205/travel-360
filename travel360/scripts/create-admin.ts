/**
 * 创建 / 重置初始超级管理员（幂等）。
 *
 * 用法（在 travel360 目录）：
 *   npm run admin:create            # 账号不存在则创建；已存在则跳过
 *   npm run admin:create -- --reset # 强制重置该账号的密码、角色、状态，并解锁
 *
 * 账号与密码来自 .env：
 *   CMS_INIT_ADMIN_USERNAME（默认 admin）
 *   CMS_INIT_ADMIN_PASSWORD（必填，至少 8 位）
 */

import 'dotenv/config'
import { randomUUID } from 'node:crypto'
import { eq } from 'drizzle-orm'
import { getDb, closeDb } from '../server/db/client'
import { users } from '../server/db/schema'
import { hashPassword } from '../server/services/auth'

const username = (process.env.CMS_INIT_ADMIN_USERNAME || 'admin').trim()
const password = process.env.CMS_INIT_ADMIN_PASSWORD || ''
const reset = process.argv.includes('--reset')

async function main() {
  if (!username) throw new Error('CMS_INIT_ADMIN_USERNAME 未设置')
  if (password.length < 8) throw new Error('CMS_INIT_ADMIN_PASSWORD 至少 8 位（请在 .env 设置）')

  const db = getDb()
  const existing = await db.select().from(users).where(eq(users.username, username)).limit(1)

  if (existing[0]) {
    if (!reset) {
      console.log(`[create-admin] 账号 "${username}" 已存在，跳过（如需重置密码请加 --reset）`)
      return
    }
    const passwordHash = await hashPassword(password)
    await db
      .update(users)
      .set({
        passwordHash,
        role: 'super_admin',
        status: 'active',
        failedAttempts: 0,
        lockedUntil: null,
        updatedAt: new Date()
      })
      .where(eq(users.id, existing[0].id))
    console.log(`[create-admin] 已重置超级管理员 "${username}" 的密码并解除锁定`)
    return
  }

  const passwordHash = await hashPassword(password)
  const now = new Date()
  await db.insert(users).values({
    id: randomUUID(),
    username,
    passwordHash,
    displayName: '超級管理員',
    role: 'super_admin',
    status: 'active',
    createdAt: now,
    updatedAt: now
  })
  console.log(`[create-admin] 已创建超级管理员 "${username}"（密码取自 .env，不在日志中输出）`)
}

main()
  .catch((err) => {
    console.error('[create-admin] 失败:', err instanceof Error ? err.message : err)
    process.exitCode = 1
  })
  .finally(async () => {
    await closeDb()
  })
