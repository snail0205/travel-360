/**
 * GET /api/admin/users
 * 後台帳號列表（僅 super_admin 的 user.manage 權限可調用）。
 */

import { listUsers } from '../../../services/users'
import { ok, fail } from '../../../utils/api'

export default defineEventHandler(async (event) => {
  try {
    requirePermission(event, 'user.manage')
    const items = await listUsers()
    return ok({ items })
  } catch (err) {
    return fail(event, err)
  }
})
