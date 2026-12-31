/**
 * GET /api/admin/entities/:type/:id/versions
 * 列出該內容的歷史版本（每次發佈 / 撤回 / 還原各記一條），分頁返回。
 */

import { getQuery, getRouterParam } from 'h3'
import { isEntityType } from '../../../../../../services/domains'
import { listRevisions } from '../../../../../../services/publish'
import { CmsError } from '../../../../../../services/errors'
import { ok, fail, toPositiveInt } from '../../../../../../utils/api'

export default defineEventHandler(async (event) => {
  try {
    requirePermission(event, 'content.view')
    const type = getRouterParam(event, 'type') || ''
    const id = getRouterParam(event, 'id') || ''
    if (!isEntityType(type)) throw new CmsError(404, 'UNKNOWN_TYPE', '未知的內容類型')

    const query = getQuery(event)
    const data = await listRevisions({
      domain: type,
      entityId: id,
      page: toPositiveInt(query.page),
      pageSize: toPositiveInt(query.pageSize)
    })
    return ok(data)
  } catch (err) {
    return fail(event, err)
  }
})
