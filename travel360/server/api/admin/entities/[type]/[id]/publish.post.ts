/**
 * POST /api/admin/entities/:type/:id/publish
 * 发布当前草稿：校验 → 写已发布快照 → 写发布快照记录 → slug 变更自动 301 → 缓存标签失效。
 * 校验不通过返回 422 VALIDATION_FAILED（fields 为问题列表）；重复发布幂等。
 */

import { getRouterParam } from 'h3'
import { isEntityType } from '../../../../../services/domains'
import { publishEntity } from '../../../../../services/publish'
import { CmsError } from '../../../../../services/errors'
import { ok, fail } from '../../../../../utils/api'

export default defineEventHandler(async (event) => {
  try {
    const ctx = requirePermission(event, 'content.publish')
    const type = getRouterParam(event, 'type') || ''
    const id = getRouterParam(event, 'id') || ''
    if (!isEntityType(type)) throw new CmsError(404, 'UNKNOWN_TYPE', '未知的內容類型')

    const data = await publishEntity({ type, id, userId: ctx.user.id })
    return ok(data)
  } catch (err) {
    return fail(event, err)
  }
})
