/**
 * GET /api/admin/tours
 * 旅行團只讀列表（方案 §7.3）：關鍵字（團號 / 產品編號 / 產品名）、網站分類、可見性、
 * 首頁推薦篩選 + 排序 + 分頁；投影 tours LEFT JOIN tour_marketing，均在 SQL 完成。
 */

import { getQuery } from 'h3'
import { listTours } from '../../../repositories/tour'
import { ok, fail, toPositiveInt } from '../../../utils/api'

export default defineEventHandler(async (event) => {
  try {
    requirePermission(event, 'content.view')
    const query = getQuery(event)
    const data = await listTours({
      q: typeof query.q === 'string' ? query.q : undefined,
      categoryKey: typeof query.categoryKey === 'string' ? query.categoryKey : undefined,
      visible: typeof query.visible === 'string' ? query.visible : undefined,
      featured: typeof query.featured === 'string' ? query.featured : undefined,
      sort: typeof query.sort === 'string' ? query.sort : undefined,
      page: toPositiveInt(query.page),
      pageSize: toPositiveInt(query.pageSize)
    })
    return ok(data)
  } catch (err) {
    return fail(event, err)
  }
})
