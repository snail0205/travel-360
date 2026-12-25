/**
 * POST /api/admin/entities/:type
 * 新建一条草稿。body: { draft: object }
 * 必填索引字段（如 destinations 的 slug、pages 的 code/slug/template）由服务层校验。
 */

import { getRouterParam, readBody } from 'h3'
import { z } from 'zod'
import { isEntityType } from '../../../../services/domains'
import { createEntityDraft } from '../../../../services/publish'
import { CmsError } from '../../../../services/errors'
import { ok, fail } from '../../../../utils/api'

const bodySchema = z.object({
  draft: z.record(z.string(), z.unknown())
})

export default defineEventHandler(async (event) => {
  try {
    const ctx = requirePermission(event, 'content.edit')
    const type = getRouterParam(event, 'type') || ''
    if (!isEntityType(type)) throw new CmsError(404, 'UNKNOWN_TYPE', '未知的內容類型')

    const parsed = bodySchema.safeParse(await readBody(event))
    if (!parsed.success) throw new CmsError(400, 'INVALID_BODY', '請求參數不正確，需要 draft 物件')

    const data = await createEntityDraft({ type, draft: parsed.data.draft, userId: ctx.user.id })
    return ok(data)
  } catch (err) {
    return fail(event, err)
  }
})
