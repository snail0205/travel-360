/**
 * GET /api/admin/sync/runs
 * 同步運行記錄（分頁 + 來源 / 狀態篩選）。任何登入角色皆可查看（sync.view）。
 */

import { getQuery } from 'h3'
import { listRuns } from '../../../../services/sync/stage'
import { ok, fail, toPositiveInt } from '../../../../utils/api'

export default defineEventHandler(async (event) => {
  try {
    requirePermission(event, 'sync.view')
    const query = getQuery(event)
    const data = await listRuns({
      sourceId: typeof query.sourceId === 'string' ? query.sourceId : undefined,
      status: typeof query.status === 'string' ? query.status : undefined,
      page: toPositiveInt(query.page),
      pageSize: toPositiveInt(query.pageSize)
    })
    return ok(data)
  } catch (err) {
    return fail(event, err)
  }
})
