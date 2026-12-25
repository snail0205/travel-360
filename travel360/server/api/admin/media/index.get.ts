/**
 * GET /api/admin/media
 * 素材列表（分页 + 关键字 + 来源筛选：upload / legacy）。
 */

import { getQuery } from 'h3'
import { listMedia } from '../../../services/media'
import { ok, fail, toPositiveInt } from '../../../utils/api'

export default defineEventHandler(async (event) => {
  try {
    requirePermission(event, 'content.view')
    const query = getQuery(event)
    const data = await listMedia({
      q: typeof query.q === 'string' ? query.q : undefined,
      source: typeof query.source === 'string' ? query.source : undefined,
      status: typeof query.status === 'string' ? query.status : undefined,
      page: toPositiveInt(query.page),
      pageSize: toPositiveInt(query.pageSize)
    })
    return ok(data)
  } catch (err) {
    return fail(event, err)
  }
})
