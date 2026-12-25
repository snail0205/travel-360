/**
 * POST /api/admin/modules/:key/publish
 * 发布模块整份草稿：校验 → 写 published → 写快照记录 → 失效对应缓存标签。
 */

import { getRouterParam } from 'h3'
import { isModuleKey } from '../../../../services/domains'
import { publishModule } from '../../../../services/publish'
import { CmsError } from '../../../../services/errors'
import { ok, fail } from '../../../../utils/api'

export default defineEventHandler(async (event) => {
  try {
    const ctx = requirePermission(event, 'content.publish')
    const key = getRouterParam(event, 'key') || ''
    if (!isModuleKey(key)) throw new CmsError(404, 'UNKNOWN_MODULE', '未知的模組')

    const data = await publishModule({ key, userId: ctx.user.id })
    return ok(data)
  } catch (err) {
    return fail(event, err)
  }
})
