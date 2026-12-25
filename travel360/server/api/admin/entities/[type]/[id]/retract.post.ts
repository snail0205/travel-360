/**
 * POST /api/admin/entities/:type/:id/retract
 * 撤回已发布内容：状态改回 draft（保留 published 快照），写撤回记录并失效缓存标签。
 * 本来就是草稿状态时幂等返回，不会重复写记录。
 */

import { getRouterParam } from 'h3'
import { isEntityType } from '../../../../../services/domains'
import { retractEntity } from '../../../../../services/publish'
import { CmsError } from '../../../../../services/errors'
import { ok, fail } from '../../../../../utils/api'

export default defineEventHandler(async (event) => {
  try {
    const ctx = requirePermission(event, 'content.retract')
    const type = getRouterParam(event, 'type') || ''
    const id = getRouterParam(event, 'id') || ''
    if (!isEntityType(type)) throw new CmsError(404, 'UNKNOWN_TYPE', '未知的內容類型')

    const data = await retractEntity({ type, id, userId: ctx.user.id })
    return ok(data)
  } catch (err) {
    return fail(event, err)
  }
})
