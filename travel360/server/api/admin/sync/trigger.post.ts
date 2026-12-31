/**
 * POST /api/admin/sync/trigger
 * 手動觸發同步（僅 super_admin / ops_admin，sync.trigger）。
 * 已有 running 時返回 409；失敗 / 拒絕以 200 返回運行結果（含狀態與摘要），
 * 便於前端直接展示，不視為服務端異常。
 */

import { readBody } from 'h3'
import { z } from 'zod'
import { runSync } from '../../../services/sync'
import { CmsError } from '../../../services/errors'
import { writeAuditLog, getClientIp } from '../../../services/audit'
import { ok, fail } from '../../../utils/api'

const bodySchema = z.object({
  sourceId: z.string().max(36).optional()
})

export default defineEventHandler(async (event) => {
  try {
    const ctx = requirePermission(event, 'sync.trigger')
    const parsed = bodySchema.safeParse((await readBody(event).catch(() => ({}))) ?? {})
    if (!parsed.success) throw new CmsError(400, 'INVALID_BODY', '請求參數不正確')

    const outcome = await runSync({
      sourceId: parsed.data.sourceId ?? null,
      triggerMode: 'manual',
      operatorId: ctx.user.id
    })

    await writeAuditLog({
      userId: ctx.user.id,
      ip: getClientIp(event),
      action: 'sync.trigger',
      domain: 'sync',
      entityId: outcome.sourceId ?? undefined,
      after: { runId: outcome.runId, status: outcome.status }
    })

    return ok(outcome)
  } catch (err) {
    return fail(event, err)
  }
})
