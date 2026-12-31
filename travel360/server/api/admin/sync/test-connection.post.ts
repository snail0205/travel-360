/**
 * POST /api/admin/sync/test-connection
 * 測試同步來源連線（API / MySQL 只讀連線 / CSV 免測）。需 sync.view。
 * body: { sourceId?: string }（省略時取啟用中最優先的來源）
 */

import { readBody } from 'h3'
import { z } from 'zod'
import { testSourceConnection } from '../../../services/sync/health'
import { CmsError } from '../../../services/errors'
import { ok, fail } from '../../../utils/api'

const bodySchema = z.object({
  sourceId: z.string().max(36).optional()
})

export default defineEventHandler(async (event) => {
  try {
    requirePermission(event, 'sync.view')
    const parsed = bodySchema.safeParse((await readBody(event).catch(() => ({}))) ?? {})
    if (!parsed.success) throw new CmsError(400, 'INVALID_BODY', '請求參數不正確')
    return ok(await testSourceConnection(parsed.data.sourceId))
  } catch (err) {
    return fail(event, err)
  }
})
