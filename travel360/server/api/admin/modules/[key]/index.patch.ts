/**
 * PATCH /api/admin/modules/:key
 * 保存模块草稿。body: { version: number, draft: object }
 * 首次创建传 version=0；之后必须带当前 version（乐观锁），冲突返回 409。
 */

import { getRouterParam, readBody } from 'h3'
import { z } from 'zod'
import { isModuleKey } from '../../../../services/domains'
import { saveModuleDraft } from '../../../../services/publish'
import { CmsError } from '../../../../services/errors'
import { ok, fail } from '../../../../utils/api'

const bodySchema = z.object({
  version: z.number().int().min(0),
  draft: z.record(z.string(), z.unknown())
})

export default defineEventHandler(async (event) => {
  try {
    const ctx = requirePermission(event, 'content.edit')
    const key = getRouterParam(event, 'key') || ''
    if (!isModuleKey(key)) throw new CmsError(404, 'UNKNOWN_MODULE', '未知的模組')

    const parsed = bodySchema.safeParse(await readBody(event))
    if (!parsed.success) throw new CmsError(400, 'INVALID_BODY', '請求參數不正確，需要 version 與 draft')

    const data = await saveModuleDraft({
      key,
      version: parsed.data.version,
      draft: parsed.data.draft,
      userId: ctx.user.id
    })
    return ok(data)
  } catch (err) {
    return fail(event, err)
  }
})
