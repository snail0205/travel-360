/**
 * GET /api/admin/sync/mapping
 * 數據映射摘要：產品類型 → 網站分類映射 + 尚未映射的來源產品類型。
 * 需 sync.view。
 */

import { getMappingSummary } from '../../../services/sync/insights'
import { ok, fail } from '../../../utils/api'

export default defineEventHandler(async (event) => {
  try {
    requirePermission(event, 'sync.view')
    return ok(await getMappingSummary())
  } catch (err) {
    return fail(event, err)
  }
})
