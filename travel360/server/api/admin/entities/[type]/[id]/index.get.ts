/**
 * GET /api/admin/entities/:type/:id
 * 内容详情：返回整行（draft 草稿、published 已发布快照、version、状态、审计列）。
 */

import { getRouterParam } from 'h3'
import { isEntityType } from '../../../../../services/domains'
import { getEntity } from '../../../../../services/publish'
import { CmsError } from '../../../../../services/errors'
import { ok, fail } from '../../../../../utils/api'

export default defineEventHandler(async (event) => {
  try {
    requirePermission(event, 'content.view')
    const type = getRouterParam(event, 'type') || ''
    const id = getRouterParam(event, 'id') || ''
    if (!isEntityType(type)) throw new CmsError(404, 'UNKNOWN_TYPE', '未知的內容類型')

    const row = await getEntity(type, id)
    if (!row) throw new CmsError(404, 'NOT_FOUND', '內容不存在')
    return ok(row)
  } catch (err) {
    return fail(event, err)
  }
})
