/**
 * POST /api/admin/tours/mappings
 * 新增「產品類型 → 網站分類」映射（僅超管）。
 */

import { readBody } from 'h3'
import { z } from 'zod'
import { createProductTypeMapping } from '../../../../repositories/taxonomy'
import { CmsError } from '../../../../services/errors'
import { ok, fail } from '../../../../utils/api'

const bodySchema = z.strictObject({
  sourceValue: z.string().max(128),
  websiteCategoryKey: z.string().max(64),
  enabled: z.boolean().optional(),
  note: z.string().max(255).nullable().optional()
})

export default defineEventHandler(async (event) => {
  try {
    const ctx = requirePermission(event, 'settings.manage')
    const parsed = bodySchema.safeParse(await readBody(event))
    if (!parsed.success) throw new CmsError(400, 'INVALID_BODY', '請求參數不正確')
    const data = await createProductTypeMapping(parsed.data, ctx.user.id)
    return ok(data)
  } catch (err) {
    return fail(event, err)
  }
})
