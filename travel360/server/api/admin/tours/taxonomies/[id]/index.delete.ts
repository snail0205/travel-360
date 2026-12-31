/**
 * DELETE /api/admin/tours/taxonomies/:id
 * 刪除分類字典；仍被旅行團引用時拒絕（改為停用）。
 */

import { getRouterParam } from 'h3'
import { deleteTaxonomy } from '../../../../../repositories/taxonomy'
import { CmsError } from '../../../../../services/errors'
import { ok, fail } from '../../../../../utils/api'

export default defineEventHandler(async (event) => {
  try {
    const ctx = requirePermission(event, 'settings.manage')
    const id = getRouterParam(event, 'id') || ''
    if (!id) throw new CmsError(404, 'NOT_FOUND', '缺少標籤 id')
    const data = await deleteTaxonomy(id, ctx.user.id)
    return ok(data)
  } catch (err) {
    return fail(event, err)
  }
})
