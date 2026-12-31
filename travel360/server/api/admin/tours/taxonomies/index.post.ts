/**
 * POST /api/admin/tours/taxonomies
 * 新增分類字典（僅超管：settings.manage）。
 */

import { readBody } from 'h3'
import { z } from 'zod'
import { createTaxonomy } from '../../../../repositories/taxonomy'
import { CmsError } from '../../../../services/errors'
import { ok, fail } from '../../../../utils/api'

const bodySchema = z.strictObject({
  type: z.string().max(32),
  key: z.string().max(64),
  name: z.string().max(128),
  nameEn: z.string().max(128).nullable().optional(),
  sort: z.number().int().min(0).max(9999).optional(),
  enabled: z.boolean().optional()
})

export default defineEventHandler(async (event) => {
  try {
    const ctx = requirePermission(event, 'settings.manage')
    const parsed = bodySchema.safeParse(await readBody(event))
    if (!parsed.success) throw new CmsError(400, 'INVALID_BODY', '請求參數不正確')
    const data = await createTaxonomy(parsed.data, ctx.user.id)
    return ok(data)
  } catch (err) {
    return fail(event, err)
  }
})
