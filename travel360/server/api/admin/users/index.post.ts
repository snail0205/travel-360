/**
 * POST /api/admin/users
 * 新增後台帳號。body: { username, displayName?, role, password }
 */

import { readBody } from 'h3'
import { z } from 'zod'
import { createUser } from '../../../services/users'
import { CmsError } from '../../../services/errors'
import { ok, fail } from '../../../utils/api'

const bodySchema = z.object({
  username: z.string().min(1).max(64),
  displayName: z.string().max(128).optional(),
  role: z.string().min(1),
  password: z.string().min(8).max(200)
})

export default defineEventHandler(async (event) => {
  try {
    const ctx = requirePermission(event, 'user.manage')
    const parsed = bodySchema.safeParse(await readBody(event))
    if (!parsed.success) {
      throw new CmsError(400, 'INVALID_BODY', '請求參數不正確：帳號、角色必填，密碼至少 8 位')
    }
    const data = await createUser({ ...parsed.data, userId: ctx.user.id })
    return ok(data)
  } catch (err) {
    return fail(event, err)
  }
})
