/**
 * GET /api/admin/sync/products
 * 已同步產品列表（業務欄位只讀 + CMS 展示狀態），支援關鍵字與分頁。
 * 需 sync.view。
 */

import { getQuery } from 'h3'
import { listSyncProducts } from '../../../services/sync/insights'
import { ok, fail, toPositiveInt } from '../../../utils/api'

export default defineEventHandler(async (event) => {
  try {
    requirePermission(event, 'sync.view')
    const query = getQuery(event)
    const data = await listSyncProducts({
      q: typeof query.q === 'string' ? query.q : undefined,
      page: toPositiveInt(query.page),
      pageSize: toPositiveInt(query.pageSize)
    })
    return ok(data)
  } catch (err) {
    return fail(event, err)
  }
})
