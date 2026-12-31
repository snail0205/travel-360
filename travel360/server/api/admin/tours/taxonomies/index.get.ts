/**
 * GET /api/admin/tours/taxonomies
 * 分類字典列表（網站分類 / 服務標籤 / 目的地標籤 / 攻略標籤）；query.type 可選。
 * 供營銷表單選標籤、映射維護頁使用。
 */

import { getQuery } from 'h3'
import { listTaxonomies } from '../../../../repositories/taxonomy'
import { ok, fail } from '../../../../utils/api'

export default defineEventHandler(async (event) => {
  try {
    requirePermission(event, 'sync.view')
    const query = getQuery(event)
    const data = await listTaxonomies(typeof query.type === 'string' ? query.type : undefined)
    return ok({ items: data })
  } catch (err) {
    return fail(event, err)
  }
})
