/**
 * GET /api/admin/sync/overview
 * 同步總覽：連線狀態、KPI、數據類型概覽、最近活動、需關注異常。
 * 需 sync.view（四角色皆可）。
 */

import { getSyncOverview } from '../../../services/sync/insights'
import { ok, fail } from '../../../utils/api'

export default defineEventHandler(async (event) => {
  try {
    requirePermission(event, 'sync.view')
    return ok(await getSyncOverview())
  } catch (err) {
    return fail(event, err)
  }
})
