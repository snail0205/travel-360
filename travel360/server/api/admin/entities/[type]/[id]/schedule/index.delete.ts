/**
 * DELETE /api/admin/entities/:type/:id/schedule
 * 取消該內容待執行的預約發佈。
 */

import { getRouterParam } from 'h3'
import { isEntityType } from '../../../../../../services/domains'
import { cancelScheduledPublish } from '../../../../../../services/schedule'
import { CmsError } from '../../../../../../services/errors'
import { ok, fail } from '../../../../../../utils/api'

export default defineEventHandler(async (event) => {
  try {
    const ctx = requirePermission(event, 'content.publish')
    const type = getRouterParam(event, 'type') || ''
    const id = getRouterParam(event, 'id') || ''
    if (!isEntityType(type)) throw new CmsError(404, 'UNKNOWN_TYPE', '未知的內容類型')

    const data = await cancelScheduledPublish({ domain: type, entityId: id, userId: ctx.user.id })
    return ok(data)
  } catch (err) {
    return fail(event, err)
  }
})
