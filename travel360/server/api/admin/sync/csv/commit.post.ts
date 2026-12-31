/**
 * POST /api/admin/sync/csv/commit
 * 確認導入：讀取預覽批次暫存行 → 投影 → 統計。需 sync.csv。
 * body：{ importId }
 */

import { readBody } from 'h3'
import { z } from 'zod'
import { commitCsvImport } from '../../../../services/sync'
import { CmsError } from '../../../../services/errors'
import { writeAuditLog, getClientIp } from '../../../../services/audit'
import { ok, fail } from '../../../../utils/api'

const bodySchema = z.object({
  importId: z.number().int().positive()
})

export default defineEventHandler(async (event) => {
  try {
    const ctx = requirePermission(event, 'sync.csv')
    const parsed = bodySchema.safeParse(await readBody(event))
    if (!parsed.success) throw new CmsError(400, 'INVALID_BODY', '缺少 importId')
    const outcome = await commitCsvImport({ importId: parsed.data.importId, operatorId: ctx.user.id })

    await writeAuditLog({
      userId: ctx.user.id,
      ip: getClientIp(event),
      action: 'sync.csv_commit',
      domain: 'sync',
      entityId: String(parsed.data.importId),
      after: { runId: outcome.runId, status: outcome.status }
    })

    return ok(outcome)
  } catch (err) {
    return fail(event, err)
  }
})
