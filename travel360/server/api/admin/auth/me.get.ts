/**
 * GET /api/admin/auth/me
 * 返回当前登录用户与权限点；未登录由中间件直接返回 401。
 * 前端进入 /admin 时调用它判断登录态。
 */

import { permissionsOf } from '../../../../shared/cms/permissions'

export default defineEventHandler((event) => {
  const ctx = requireAdmin(event)
  return {
    user: ctx.user,
    permissions: permissionsOf(ctx.user.role)
  }
})
