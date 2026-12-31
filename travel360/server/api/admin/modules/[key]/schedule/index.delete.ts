/**
 * DELETE /api/admin/modules/:key/schedule
 * 取消該模組配置待執行的預約發佈。
 */

import { getRouterParam } from 'h3'
import { isModuleKey } from '../../../../../services/domains'
import { cancelScheduledPublish } from '../../../../../services/schedule'
import { CmsError } from '../../../../../services/errors'
import { ok, fail } from '../../../../../utils/api'

export default defineEventHandler(async (event) => {
  try {
    const ctx = requirePermission(event, 'content.publish')
    const key = getRouterParam(event, 'key') || ''
    if (!isModuleKey(key)) throw new CmsError(404, 'UNKNOWN_MODULE', '未知的模組')

    const data = await cancelScheduledPublish({ domain: 'module', entityId: key, userId: ctx.user.id })
    return ok(data)
  } catch (err) {
    return fail(event, err)
  }
})
