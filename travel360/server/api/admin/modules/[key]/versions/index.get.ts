/**
 * GET /api/admin/modules/:key/versions
 * 列出該模組配置的歷史版本（每次發佈 / 撤回 / 還原各記一條），分頁返回。
 */

import { getQuery, getRouterParam } from 'h3'
import { isModuleKey } from '../../../../../services/domains'
import { listRevisions } from '../../../../../services/publish'
import { CmsError } from '../../../../../services/errors'
import { ok, fail, toPositiveInt } from '../../../../../utils/api'

export default defineEventHandler(async (event) => {
  try {
    requirePermission(event, 'content.view')
    const key = getRouterParam(event, 'key') || ''
    if (!isModuleKey(key)) throw new CmsError(404, 'UNKNOWN_MODULE', '未知的模組')

    const query = getQuery(event)
    const data = await listRevisions({
      domain: 'module',
      entityId: key,
      page: toPositiveInt(query.page),
      pageSize: toPositiveInt(query.pageSize)
    })
    return ok(data)
  } catch (err) {
    return fail(event, err)
  }
})
