/**
 * GET /api/admin/tours/mappings
 * 產品類型 → 網站分類 映射列表 + 可選網站分類下拉。
 */

import { listProductTypeMappings } from '../../../../repositories/taxonomy'
import { ok, fail } from '../../../../utils/api'

export default defineEventHandler(async (event) => {
  try {
    requirePermission(event, 'sync.view')
    const data = await listProductTypeMappings()
    return ok(data)
  } catch (err) {
    return fail(event, err)
  }
})
