/**
 * GET /api/admin/sync/errors
 * 異常與衝突：未映射產品類型 + 失敗 / 拒絕運行 + 最近運行校驗問題。
 * 需 sync.view。
 */

import { collectSyncErrors, summarizeSyncErrors } from '../../../services/sync/insights'
import { ok, fail } from '../../../utils/api'

export default defineEventHandler(async (event) => {
  try {
    requirePermission(event, 'sync.view')
    const items = await collectSyncErrors()
    return ok({ items, stats: summarizeSyncErrors(items) })
  } catch (err) {
    return fail(event, err)
  }
})
