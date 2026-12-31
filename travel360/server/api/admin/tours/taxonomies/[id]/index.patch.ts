/**
 * PATCH /api/admin/tours/taxonomies/:id
 * 更新分類字典（名稱 / key / 排序 / 啟用）。
 */

import { getRouterParam, readBody } from 'h3'
import { z } from 'zod'
import { updateTaxonomy } from '../../../../../repositories/taxonomy'
import { CmsError } from '../../../../../services/errors'
import { ok, fail } from '../../../../../utils/api'

const bodySchema = z.strictObject({
  key: z.string().max(64).optional(),
  name: z.string().max(128).optional(),
  nameEn: z.string().max(128).nullable().optional(),
  sort: z.number().int().min(0).max(9999).optional(),
  enabled: z.boolean().optional()
})

export default defineEventHandler(async (event) => {
  try {
    const ctx = requirePermission(event, 'settings.manage')
    const id = getRouterParam(event, 'id') || ''
    if (!id) throw new CmsError(404, 'NOT_FOUND', '缺少標籤 id')
    const parsed = bodySchema.safeParse(await readBody(event))
    if (!parsed.success) throw new CmsError(400, 'INVALID_BODY', '請求參數不正確')
    const data = await updateTaxonomy(id, parsed.data, ctx.user.id)
    return ok(data)
  } catch (err) {
    return fail(event, err)
  }
})
