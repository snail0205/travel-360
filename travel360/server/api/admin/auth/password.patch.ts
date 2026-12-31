/**
 * PATCH /api/admin/auth/password
 * 修改本人密碼（需求文檔 §7.1「登錄頁、退出登錄、修改本人密碼」）。
 *
 * 入參：{ currentPassword, newPassword }
 * - 校驗原密碼，錯誤統一提示「原密碼不正確」（不區分其他原因）
 * - 新密碼至少 8 位，且不能與原密碼相同
 * - 成功後寫審計日誌（不記密碼），並踢掉該帳號的其他會話、保留當前會話
 */

import { readBody } from 'h3'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { getDb } from '../../../db/client'
import { users } from '../../../db/schema'
import { destroyUserSessions, hashPassword, verifyPassword } from '../../../services/auth'
import { writeAuditLog } from '../../../services/audit'
import { CmsError } from '../../../services/errors'
import { ok, fail } from '../../../utils/api'

const bodySchema = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword: z.string().min(8).max(200)
})

export default defineEventHandler(async (event) => {
  try {
    const ctx = requireAdmin(event)
    const parsed = bodySchema.safeParse(await readBody(event))
    if (!parsed.success) {
      throw new CmsError(400, 'INVALID_BODY', '請填寫原密碼，新密碼至少 8 位', [
        { level: 'error', field: 'newPassword', message: '新密碼至少 8 位' }
      ])
    }

    const rows = await getDb().select().from(users).where(eq(users.id, ctx.user.id)).limit(1)
    const user = rows[0]
    if (!user) throw new CmsError(404, 'NOT_FOUND', '帳號不存在')

    const currentOk = await verifyPassword(parsed.data.currentPassword, user.passwordHash)
    if (!currentOk) {
      throw new CmsError(400, 'WRONG_PASSWORD', '原密碼不正確', [
        { level: 'error', field: 'currentPassword', message: '原密碼不正確' }
      ])
    }
    if (parsed.data.newPassword === parsed.data.currentPassword) {
      throw new CmsError(400, 'SAME_PASSWORD', '新密碼不能與原密碼相同', [
        { level: 'error', field: 'newPassword', message: '新密碼不能與原密碼相同' }
      ])
    }

    const now = new Date()
    await getDb()
      .update(users)
      .set({
        passwordHash: await hashPassword(parsed.data.newPassword),
        failedAttempts: 0,
        lockedUntil: null,
        updatedAt: now,
        updatedBy: ctx.user.id
      })
      .where(eq(users.id, user.id))

    // 其他裝置上的舊會話失效；當前會話保留
    await destroyUserSessions(user.id, ctx.token)

    await writeAuditLog({
      userId: ctx.user.id,
      action: 'auth.change_password',
      domain: 'auth',
      entityId: user.id
    })

    return ok({ changed: true })
  } catch (err) {
    return fail(event, err)
  }
})
