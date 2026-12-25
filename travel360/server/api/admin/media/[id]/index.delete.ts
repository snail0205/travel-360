/**
 * DELETE /api/admin/media/:id
 * 删除素材：旧站静态图不允许删；仍被内容引用（media_refs）返回 409 并列出引用位置。
 */

import { getRouterParam } from 'h3'
import { deleteMedia } from '../../../../services/media'
import { ok, fail } from '../../../../utils/api'

export default defineEventHandler(async (event) => {
  try {
    const ctx = requirePermission(event, 'media.delete')
    const id = getRouterParam(event, 'id') || ''
    return ok(await deleteMedia(id, ctx.user.id))
  } catch (err) {
    return fail(event, err)
  }
})
