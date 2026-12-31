/**
 * DELETE /api/admin/tours/mappings/:id
 * 刪除映射（後續同步該來源類型將回到「未映射」）。
 */

import { getRouterParam } from 'h3'
import { deleteProductTypeMapping } from '../../../../../repositories/taxonomy'
import { CmsError } from '../../../../../services/errors'
import { ok, fail } from '../../../../../utils/api'

export default defineEventHandler(async (event) => {
  try {
    const ctx = requirePermission(event, 'settings.manage')
    const id = Number(getRouterParam(event, 'id'))
    if (!Number.isInteger(id) || id <= 0) throw new CmsError(404, 'NOT_FOUND', '缺少映射 id')
    const data = await deleteProductTypeMapping(id, ctx.user.id)
    return ok(data)
  } catch (err) {
    return fail(event, err)
  }
})
