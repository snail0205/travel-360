/**
 * PATCH /api/admin/tours/:code/marketing
 * 網站營銷（唯一可寫表單，方案 §7.3）。
 * zod 白名單 + strict：任何只讀同步字段（價格 / 團期 / 狀態碼）都不接收，帶了就 400。
 */

import { getRouterParam, readBody } from 'h3'
import { z } from 'zod'
import { saveTourMarketing } from '../../../../repositories/tour'
import { CmsError } from '../../../../services/errors'
import { ok, fail } from '../../../../utils/api'

const bodySchema = z.strictObject({
  titleOverride: z.string().max(255).optional(),
  subtitle: z.string().max(255).optional(),
  isFeatured: z.boolean().optional(),
  recommendWeight: z.number().int().min(0).max(9999).optional(),
  sort: z.number().int().min(0).max(9999).optional(),
  badge: z.string().max(64).optional(),
  seoTitle: z.string().max(191).optional(),
  seoDesc: z.string().max(500).optional(),
  ogMediaId: z.string().max(64).nullable().optional(),
  contentSource: z.record(z.string(), z.string()).optional(),
  relatedGuideIds: z.array(z.string().max(36)).max(50).optional(),
  tagIds: z.array(z.string().max(36)).max(100).optional()
})

export default defineEventHandler(async (event) => {
  try {
    const ctx = requirePermission(event, 'content.edit')
    const code = getRouterParam(event, 'code') || ''
    if (!code) throw new CmsError(404, 'NOT_FOUND', '缺少團號')

    const parsed = bodySchema.safeParse(await readBody(event))
    if (!parsed.success) {
      const fields = parsed.error.issues.map(issue => ({
        level: 'error' as const,
        field: issue.path.join('.'),
        message: issue.message
      }))
      throw new CmsError(400, 'INVALID_BODY', '請求參數不正確，只接受網站營銷字段', fields)
    }

    const data = await saveTourMarketing(code, parsed.data, ctx.user.id)
    return ok(data)
  } catch (err) {
    return fail(event, err)
  }
})
