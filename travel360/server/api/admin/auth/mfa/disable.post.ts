/**
 * POST /api/admin/auth/mfa/disable
 * 關閉二次驗證：需提供有效動態口令或恢復碼。
 */

import { readBody } from 'h3'
import { z } from 'zod'
import { ok, fail } from '../../../../utils/api'
import { disableMfa } from '../../../../services/mfa'
import { writeAuditLog } from '../../../../services/audit'
import { CmsError } from '../../../../services/errors'

const bodySchema = z.object({ code: z.string().trim().min(1).max(32) })

export default defineEventHandler(async (event) => {
  try {
    const ctx = requireAdmin(event)
    const parsed = bodySchema.safeParse(await readBody(event))
    if (!parsed.success) {
      throw new CmsError(400, 'INVALID_BODY', '請輸入驗證碼', [
        { level: 'error', field: 'code', message: '請輸入驗證碼' }
      ])
    }
    await disableMfa(ctx.user.id, parsed.data.code)
    await writeAuditLog({
      userId: ctx.user.id,
      action: 'auth.mfa_disable',
      domain: 'auth',
      entityId: ctx.user.id
    })
    return ok({ enabled: false })
  } catch (err) {
    return fail(event, err)
  }
})
