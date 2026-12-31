/**
 * POST /api/admin/entities/:type/:id/schedule
 * 設定（或重新設定）定時發佈。body: { scheduledAt: ISO 字串 }
 * 到點由外部 cron 呼叫 /api/internal/cron/publish 自動發佈當前草稿。
 */

import { getRouterParam, readBody } from 'h3'
import { z } from 'zod'
import { isEntityType } from '../../../../../../services/domains'
import { setScheduledPublish } from '../../../../../../services/schedule'
import { CmsError } from '../../../../../../services/errors'
import { ok, fail } from '../../../../../../utils/api'

const bodySchema = z.object({ scheduledAt: z.string().min(1) })

export default defineEventHandler(async (event) => {
  try {
    const ctx = requirePermission(event, 'content.publish')
    const type = getRouterParam(event, 'type') || ''
    const id = getRouterParam(event, 'id') || ''
    if (!isEntityType(type)) throw new CmsError(404, 'UNKNOWN_TYPE', '未知的內容類型')

    const parsed = bodySchema.safeParse(await readBody(event))
    if (!parsed.success) throw new CmsError(400, 'INVALID_BODY', '請求參數不正確，需要 scheduledAt')

    const data = await setScheduledPublish({
      domain: type,
      entityId: id,
      scheduledAt: parsed.data.scheduledAt,
      userId: ctx.user.id
    })
    return ok(data)
  } catch (err) {
    return fail(event, err)
  }
})
