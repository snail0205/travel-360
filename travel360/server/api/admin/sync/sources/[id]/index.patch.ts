/**
 * PATCH /api/admin/sync/sources/:id
 * 更新來源配置（名稱、頻率、過期閾值、啟停、config）。僅最高管理員（settings.manage）。
 */

import { readBody } from 'h3'
import { z } from 'zod'
import { updateSyncSource } from '../../../../../services/sync/settings'
import { CmsError } from '../../../../../services/errors'
import { ok, fail } from '../../../../../utils/api'

const bodySchema = z.strictObject({
  name: z.string().max(128).optional(),
  frequencyMinutes: z.number().int().positive().nullable().optional(),
  staleThresholdMinutes: z.number().int().positive().nullable().optional(),
  enabled: z.boolean().optional(),
  config: z.record(z.string(), z.unknown()).optional()
})

export default defineEventHandler(async (event) => {
  try {
    const ctx = requirePermission(event, 'settings.manage')
    const id = getRouterParam(event, 'id')
    if (!id) throw new CmsError(400, 'INVALID_ID', '缺少來源標識')
    const parsed = bodySchema.safeParse(await readBody(event))
    if (!parsed.success) throw new CmsError(400, 'INVALID_BODY', '請求參數不正確')
    const data = await updateSyncSource(id, parsed.data, ctx.user.id)
    return ok(data)
  } catch (err) {
    return fail(event, err)
  }
})
