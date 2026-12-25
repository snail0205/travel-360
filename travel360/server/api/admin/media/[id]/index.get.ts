/** GET /api/admin/media/:id — 素材详情 */

import { getRouterParam } from 'h3'
import { getMedia } from '../../../../services/media'
import { ok, fail } from '../../../../utils/api'

export default defineEventHandler(async (event) => {
  try {
    requirePermission(event, 'content.view')
    const id = getRouterParam(event, 'id') || ''
    return ok(await getMedia(id))
  } catch (err) {
    return fail(event, err)
  }
})
