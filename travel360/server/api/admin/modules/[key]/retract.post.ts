/**
 * POST /api/admin/modules/:key/retract
 * 撤回模块：published 置空（草稿保留），写撤回记录并失效缓存标签。
 */

import { getRouterParam } from 'h3'
import { isModuleKey } from '../../../../services/domains'
import { retractModule } from '../../../../services/publish'
import { CmsError } from '../../../../services/errors'
import { ok, fail } from '../../../../utils/api'

export default defineEventHandler(async (event) => {
  try {
    const ctx = requirePermission(event, 'content.retract')
    const key = getRouterParam(event, 'key') || ''
    if (!isModuleKey(key)) throw new CmsError(404, 'UNKNOWN_MODULE', '未知的模組')

    const data = await retractModule({ key, userId: ctx.user.id })
    return ok(data)
  } catch (err) {
    return fail(event, err)
  }
})
