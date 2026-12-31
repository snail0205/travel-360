/**
 * GET /api/admin/sync/csv/template
 * 動態生成 CSV 模板（表頭 + 示例列 + 說明），供後台下載。需 sync.csv。
 */

import { buildCsvTemplate } from '../../../../services/sync/csv'
import { ok, fail } from '../../../../utils/api'

export default defineEventHandler((event) => {
  try {
    requirePermission(event, 'sync.csv')
    return ok(buildCsvTemplate())
  } catch (err) {
    return fail(event, err)
  }
})
