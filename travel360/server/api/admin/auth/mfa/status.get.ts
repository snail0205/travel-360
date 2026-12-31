/**
 * GET /api/admin/auth/mfa/status
 * 查詢目前登入帳號的二次驗證狀態（是否啟用、剩餘恢復碼數量）。
 */

import { ok, fail } from '../../../../utils/api'
import { getMfaStatus } from '../../../../services/mfa'

export default defineEventHandler(async (event) => {
  try {
    const ctx = requireAdmin(event)
    return ok(await getMfaStatus(ctx.user.id))
  } catch (err) {
    return fail(event, err)
  }
})
