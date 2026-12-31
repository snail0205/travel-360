/**
 * GET /api/admin/tours/:code
 * 旅行團詳情（只讀）：基本資料 / 門戶詳情 / 網站營銷 / 團期。
 * query.scope = future（默認，今天及以後）| history（今天之前）| all。
 */

import { getQuery, getRouterParam } from 'h3'
import { getTourDetail, type DepartureScope } from '../../../../repositories/tour'
import { CmsError } from '../../../../services/errors'
import { ok, fail } from '../../../../utils/api'

const SCOPES: DepartureScope[] = ['future', 'history', 'all']

export default defineEventHandler(async (event) => {
  try {
    requirePermission(event, 'content.view')
    const code = getRouterParam(event, 'code') || ''
    if (!code) throw new CmsError(404, 'NOT_FOUND', '缺少團號')

    const query = getQuery(event)
    const scope = SCOPES.includes(query.scope as DepartureScope) ? (query.scope as DepartureScope) : 'future'
    const data = await getTourDetail(code, scope)
    return ok(data)
  } catch (err) {
    return fail(event, err)
  }
})
