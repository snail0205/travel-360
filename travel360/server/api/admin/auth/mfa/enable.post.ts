/**
 * POST /api/admin/auth/mfa/enable
 * 完成二次驗證啟用：校驗一次動態口令後寫入啟用時間，並回傳明文恢復碼（僅此一次）。
 */

import { readBody } from 'h3'
import { z } from 'zod'
import { ok, fail } from '../../../../utils/api'
import { enableMfa } from '../../../../services/mfa'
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
    const recoveryCodes = await enableMfa(ctx.user.id, parsed.data.code)
    await writeAuditLog({
      userId: ctx.user.id,
      action: 'auth.mfa_enable',
      domain: 'auth',
      entityId: ctx.user.id
    })
    return ok({ enabled: true, recoveryCodes })
  } catch (err) {
    return fail(event, err)
  }
})
