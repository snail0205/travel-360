/**
 * GET /api/admin/settings
 * 同步相關系統設定（告警地址、價格口徑、下架保護閾值、可見性規則）。需 sync.view。
 */

import { getSettings } from '../../../services/sync/settings'
import { ok, fail } from '../../../utils/api'

export default defineEventHandler(async (event) => {
  try {
    requirePermission(event, 'sync.view')
    return ok(await getSettings())
  } catch (err) {
    return fail(event, err)
  }
})
