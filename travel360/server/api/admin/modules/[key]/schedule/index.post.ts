/**
 * POST /api/admin/modules/:key/schedule
 * 設定（或重新設定）模組配置的定時發佈。body: { scheduledAt: ISO 字串 }
 */

import { getRouterParam, readBody } from 'h3'
import { z } from 'zod'
import { isModuleKey } from '../../../../../services/domains'
import { setScheduledPublish } from '../../../../../services/schedule'
import { CmsError } from '../../../../../services/errors'
import { ok, fail } from '../../../../../utils/api'

const bodySchema = z.object({ scheduledAt: z.string().min(1) })

export default defineEventHandler(async (event) => {
  try {
    const ctx = requirePermission(event, 'content.publish')
    const key = getRouterParam(event, 'key') || ''
    if (!isModuleKey(key)) throw new CmsError(404, 'UNKNOWN_MODULE', '未知的模組')

    const parsed = bodySchema.safeParse(await readBody(event))
    if (!parsed.success) throw new CmsError(400, 'INVALID_BODY', '請求參數不正確，需要 scheduledAt')

    const data = await setScheduledPublish({
      domain: 'module',
      entityId: key,
      scheduledAt: parsed.data.scheduledAt,
      userId: ctx.user.id
    })
    return ok(data)
  } catch (err) {
    return fail(event, err)
  }
})
