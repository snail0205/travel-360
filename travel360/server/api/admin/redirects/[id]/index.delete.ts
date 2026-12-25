/**
 * DELETE /api/admin/redirects/:id
 * 刪除重定向（只影響後續請求）。
 */

import { getRouterParam } from 'h3'
import { deleteRedirect } from '../../../../services/redirects'
import { CmsError } from '../../../../services/errors'
import { ok, fail, toPositiveInt } from '../../../../utils/api'

export default defineEventHandler(async (event) => {
  try {
    const ctx = requirePermission(event, 'redirect.manage')
    const id = toPositiveInt(getRouterParam(event, 'id'))
    if (!id) throw new CmsError(404, 'NOT_FOUND', '重定向不存在')

    await deleteRedirect(id, ctx.user.id)
    return ok({ id })
  } catch (err) {
    return fail(event, err)
  }
})
