/**
 * PATCH /api/admin/entities/:type/:id
 * 保存草稿。body: { version: number, draft: object }
 * - version 必须等于当前版本才能写入（乐观锁），成功后 version+1
 * - 版本不一致返回 409 VERSION_CONFLICT；slug 与他人冲突返回 409 SLUG_TAKEN
 */

import { getRouterParam, readBody } from 'h3'
import { z } from 'zod'
import { isEntityType } from '../../../../../services/domains'
import { saveEntityDraft } from '../../../../../services/publish'
import { CmsError } from '../../../../../services/errors'
import { ok, fail } from '../../../../../utils/api'

const bodySchema = z.object({
  version: z.number().int().min(1),
  draft: z.record(z.string(), z.unknown())
})

export default defineEventHandler(async (event) => {
  try {
    const ctx = requirePermission(event, 'content.edit')
    const type = getRouterParam(event, 'type') || ''
    const id = getRouterParam(event, 'id') || ''
    if (!isEntityType(type)) throw new CmsError(404, 'UNKNOWN_TYPE', '未知的內容類型')

    const parsed = bodySchema.safeParse(await readBody(event))
    if (!parsed.success) throw new CmsError(400, 'INVALID_BODY', '請求參數不正確，需要 version 與 draft')

    const data = await saveEntityDraft({
      type,
      id,
      version: parsed.data.version,
      draft: parsed.data.draft,
      userId: ctx.user.id
    })
    return ok(data)
  } catch (err) {
    return fail(event, err)
  }
})
