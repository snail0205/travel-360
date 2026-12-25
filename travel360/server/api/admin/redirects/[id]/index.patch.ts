/**
 * PATCH /api/admin/redirects/:id
 * 修改重定向（含啟用 / 停用）。
 */

import { getRouterParam, readBody } from 'h3'
import { z } from 'zod'
import { updateRedirect } from '../../../../services/redirects'
import { CmsError } from '../../../../services/errors'
import { ok, fail, toPositiveInt } from '../../../../utils/api'

const bodySchema = z.object({
  sourcePath: z.string().min(1).max(512),
  targetPath: z.string().min(1).max(512),
  statusCode: z.number().int().optional(),
  note: z.string().max(255).optional(),
  enabled: z.boolean().optional()
})

export default defineEventHandler(async (event) => {
  try {
    const ctx = requirePermission(event, 'redirect.manage')
    const id = toPositiveInt(getRouterParam(event, 'id'))
    if (!id) throw new CmsError(404, 'NOT_FOUND', '重定向不存在')

    const parsed = bodySchema.safeParse(await readBody(event))
    if (!parsed.success) throw new CmsError(400, 'INVALID_BODY', '請求參數不正確')

    const data = await updateRedirect(id, parsed.data, ctx.user.id)
    return ok(data)
  } catch (err) {
    return fail(event, err)
  }
})
