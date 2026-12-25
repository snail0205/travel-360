/**
 * POST /api/admin/redirects
 * 新增重定向。body: { sourcePath, targetPath, statusCode?, note?, enabled? }
 */

import { readBody } from 'h3'
import { z } from 'zod'
import { createRedirect } from '../../../services/redirects'
import { CmsError } from '../../../services/errors'
import { ok, fail } from '../../../utils/api'

const bodySchema = z.object({
  sourcePath: z.string().min(1).max(512),
  targetPath: z.string().min(1).max(512),
  statusCode: z.number().int().optional(),
  note: z.string().max(255).optional(),
  enabled: z.boolean().optional()
})

export default defineEventHandler(async (event) => {
  try {
    const ctx = requirePermission(event, 'redirect.manage')
    const parsed = bodySchema.safeParse(await readBody(event))
    if (!parsed.success) throw new CmsError(400, 'INVALID_BODY', '請求參數不正確')
    const data = await createRedirect(parsed.data, ctx.user.id)
    return ok(data)
  } catch (err) {
    return fail(event, err)
  }
})
