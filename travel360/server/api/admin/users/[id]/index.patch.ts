/**
 * PATCH /api/admin/users/:id
 * 修改帳號資料：角色、狀態、顯示名稱、重設密碼（password 留空表示不修改）。
 */

import { getRouterParam, readBody } from 'h3'
import { z } from 'zod'
import { updateUser } from '../../../../services/users'
import { CmsError } from '../../../../services/errors'
import { ok, fail } from '../../../../utils/api'

const bodySchema = z.object({
  role: z.string().optional(),
  status: z.string().optional(),
  displayName: z.string().max(128).optional(),
  password: z.string().max(200).optional()
})

export default defineEventHandler(async (event) => {
  try {
    const ctx = requirePermission(event, 'user.manage')
    const id = getRouterParam(event, 'id') || ''
    const parsed = bodySchema.safeParse(await readBody(event))
    if (!parsed.success) throw new CmsError(400, 'INVALID_BODY', '請求參數不正確')

    const data = await updateUser({
      id,
      role: parsed.data.role,
      status: parsed.data.status,
      displayName: parsed.data.displayName,
      password: parsed.data.password,
      userId: ctx.user.id,
      currentToken: ctx.token
    })
    return ok(data)
  } catch (err) {
    return fail(event, err)
  }
})
