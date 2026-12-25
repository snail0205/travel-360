/** GET /api/admin/media/:id/usage — 该素材被哪些内容、哪个字段引用 */

import { getRouterParam } from 'h3'
import { getMediaUsage } from '../../../../services/media'
import { ok, fail } from '../../../../utils/api'

export default defineEventHandler(async (event) => {
  try {
    requirePermission(event, 'content.view')
    const id = getRouterParam(event, 'id') || ''
    const items = await getMediaUsage(id)
    return ok({ items })
  } catch (err) {
    return fail(event, err)
  }
})
