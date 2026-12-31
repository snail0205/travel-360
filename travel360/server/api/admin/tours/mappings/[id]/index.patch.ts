/**
 * PATCH /api/admin/tours/mappings/:id
 * 更新映射（來源類型 / 網站分類 / 啟用 / 備註）。
 */

import { getRouterParam, readBody } from 'h3'
import { z } from 'zod'
import { updateProductTypeMapping } from '../../../../../repositories/taxonomy'
import { CmsError } from '../../../../../services/errors'
import { ok, fail } from '../../../../../utils/api'

const bodySchema = z.strictObject({
  sourceValue: z.string().max(128).optional(),
  websiteCategoryKey: z.string().max(64).optional(),
  enabled: z.boolean().optional(),
  note: z.string().max(255).nullable().optional()
})

export default defineEventHandler(async (event) => {
  try {
    const ctx = requirePermission(event, 'settings.manage')
    const id = Number(getRouterParam(event, 'id'))
    if (!Number.isInteger(id) || id <= 0) throw new CmsError(404, 'NOT_FOUND', '缺少映射 id')
    const parsed = bodySchema.safeParse(await readBody(event))
    if (!parsed.success) throw new CmsError(400, 'INVALID_BODY', '請求參數不正確')
    const data = await updateProductTypeMapping(id, parsed.data, ctx.user.id)
    return ok(data)
  } catch (err) {
    return fail(event, err)
  }
})
