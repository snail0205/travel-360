/**
 * GET /api/admin/entities/:type
 * 内容列表（分页 + 状态筛选 + 关键字搜索草稿标题/slug）。
 * type ∈ pages | destinations | guides | faq-groups | branches | banners
 */

import { getQuery, getRouterParam } from 'h3'
import { isEntityType } from '../../../../services/domains'
import { listEntities } from '../../../../services/publish'
import { CmsError } from '../../../../services/errors'
import { ok, fail, toPositiveInt } from '../../../../utils/api'

export default defineEventHandler(async (event) => {
  try {
    requirePermission(event, 'content.view')
    const type = getRouterParam(event, 'type') || ''
    if (!isEntityType(type)) throw new CmsError(404, 'UNKNOWN_TYPE', '未知的內容類型')

    const query = getQuery(event)
    const data = await listEntities({
      type,
      status: typeof query.status === 'string' ? query.status : undefined,
      q: typeof query.q === 'string' ? query.q : undefined,
      page: toPositiveInt(query.page),
      pageSize: toPositiveInt(query.pageSize)
    })
    return ok(data)
  } catch (err) {
    return fail(event, err)
  }
})
