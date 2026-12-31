/**
 * PATCH /api/admin/settings
 * 更新同步相關系統設定。僅最高管理員（settings.manage）。
 */

import { readBody } from 'h3'
import { z } from 'zod'
import { updateSettings } from '../../../services/sync/settings'
import { CmsError } from '../../../services/errors'
import { ok, fail } from '../../../utils/api'

const bodySchema = z.strictObject({
  alertUrl: z.string().max(512).optional(),
  priceDisplayMode: z.enum(['pending_confirm', 'confirmed_only']).optional(),
  guardrails: z
    .object({
      maxDropRatio: z.number().min(0).max(1).optional(),
      minAbsolute: z.number().int().min(0).optional()
    })
    .optional(),
  visibilityRules: z
    .object({
      requireCategory: z.boolean().optional(),
      requirePortalComplete: z.boolean().optional()
    })
    .optional()
})

export default defineEventHandler(async (event) => {
  try {
    const ctx = requirePermission(event, 'settings.manage')
    const parsed = bodySchema.safeParse(await readBody(event))
    if (!parsed.success) throw new CmsError(400, 'INVALID_BODY', '請求參數不正確')
    const data = await updateSettings(parsed.data, ctx.user.id)
    return ok(data)
  } catch (err) {
    return fail(event, err)
  }
})
