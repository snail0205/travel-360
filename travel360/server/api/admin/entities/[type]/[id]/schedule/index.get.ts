/**
 * GET /api/admin/entities/:type/:id/schedule
 * 讀取該內容當前的預約發佈（沒有待執行記錄時返回 null）。
 */

import { getRouterParam } from 'h3'
import { isEntityType } from '../../../../../../services/domains'
import { getScheduledPublish } from '../../../../../../services/schedule'
import { CmsError } from '../../../../../../services/errors'
import { ok, fail } from '../../../../../../utils/api'

export default defineEventHandler(async (event) => {
  try {
    requirePermission(event, 'content.view')
    const type = getRouterParam(event, 'type') || ''
    const id = getRouterParam(event, 'id') || ''
    if (!isEntityType(type)) throw new CmsError(404, 'UNKNOWN_TYPE', '未知的內容類型')

    const item = await getScheduledPublish({ domain: type, entityId: id })
    return ok(item)
  } catch (err) {
    return fail(event, err)
  }
})
