/**
 * PATCH /api/admin/media/:id
 * 编辑素材元数据：body { alt?, title?, isDecorative? }（只改传入字段）。
 */

import { getRouterParam, readBody } from 'h3'
import { z } from 'zod'
import { updateMedia } from '../../../../services/media'
import { CmsError } from '../../../../services/errors'
import { ok, fail } from '../../../../utils/api'

const bodySchema = z.object({
  alt: z.string().max(255).nullable().optional(),
  title: z.string().max(255).nullable().optional(),
  isDecorative: z.boolean().optional()
})

export default defineEventHandler(async (event) => {
  try {
    const ctx = requirePermission(event, 'media.edit')
    const id = getRouterParam(event, 'id') || ''
    const parsed = bodySchema.safeParse(await readBody(event))
    if (!parsed.success) throw new CmsError(400, 'INVALID_BODY', '請求參數不正確')

    const data = await updateMedia(id, parsed.data, ctx.user.id)
    return ok(data)
  } catch (err) {
    return fail(event, err)
  }
})
