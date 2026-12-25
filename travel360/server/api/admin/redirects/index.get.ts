/**
 * GET /api/admin/redirects
 * 重定向列表（分頁 + 關鍵字 + 啟用狀態篩選）。
 */

import { getQuery } from 'h3'
import { listRedirects } from '../../../services/redirects'
import { ok, fail, toPositiveInt } from '../../../utils/api'

export default defineEventHandler(async (event) => {
  try {
    requirePermission(event, 'content.view')
    const query = getQuery(event)
    const enabled =
      query.enabled === 'true' ? true : query.enabled === 'false' ? false : undefined
    const data = await listRedirects({
      q: typeof query.q === 'string' ? query.q : undefined,
      enabled,
      page: toPositiveInt(query.page),
      pageSize: toPositiveInt(query.pageSize)
    })
    return ok(data)
  } catch (err) {
    return fail(event, err)
  }
})
