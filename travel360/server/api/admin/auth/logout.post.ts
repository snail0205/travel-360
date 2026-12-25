/**
 * POST /api/admin/auth/logout
 * 删除当前会话记录（令牌立即失效）+ 清 Cookie + 记审计。
 */

import { destroySession } from '../../../services/auth'
import { getClientIp, writeAuditLog } from '../../../services/audit'

export default defineEventHandler(async (event) => {
  const ctx = requireAdmin(event)

  await destroySession(ctx.token)
  clearSessionCookie(event)

  await writeAuditLog({
    userId: ctx.user.id,
    action: 'auth.logout',
    domain: 'auth',
    ip: getClientIp(event)
  })

  return { ok: true }
})
