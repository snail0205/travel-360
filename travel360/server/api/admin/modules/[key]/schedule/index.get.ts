/**
 * GET /api/admin/modules/:key/schedule
 * 讀取該模組配置當前的預約發佈（沒有待執行記錄時返回 null）。
 */

import { getRouterParam } from 'h3'
import { isModuleKey } from '../../../../../services/domains'
import { getScheduledPublish } from '../../../../../services/schedule'
import { CmsError } from '../../../../../services/errors'
import { ok, fail } from '../../../../../utils/api'

export default defineEventHandler(async (event) => {
  try {
    requirePermission(event, 'content.view')
    const key = getRouterParam(event, 'key') || ''
    if (!isModuleKey(key)) throw new CmsError(404, 'UNKNOWN_MODULE', '未知的模組')

    const item = await getScheduledPublish({ domain: 'module', entityId: key })
    return ok(item)
  } catch (err) {
    return fail(event, err)
  }
})
