/**
 * /api/admin/** 统一守卫（Nitro 服务端中间件，所有请求都会经过）。
 *
 * 做三件事：
 * 1. CSRF 防护：写请求（POST/PUT/PATCH/DELETE）必须带 Origin 且与 Host 同源，
 *    没有 Origin 的脚本调用直接拒绝（配合 Cookie SameSite=Lax）。
 * 2. 登录校验：除登录接口外，必须带有效会话 Cookie，否则 401。
 * 3. 把当前登录用户挂到 event.context.admin，供接口里的 requireAdmin / requirePermission 使用。
 *
 * 登录接口本身不需要登录态（否则永远登不上），但同样要做同源校验。
 */

import { createError, deleteCookie, getCookie, getHeader } from 'h3'
import type { H3Event } from 'h3'
import { getSessionUser, SESSION_COOKIE } from '../services/auth'
import type { AdminContext } from '../utils/admin-auth'

/** 不需要登录态的 /api/admin 路径（白名单，新增公开接口必须显式加在这里） */
const PUBLIC_PATHS = new Set([
  '/api/admin/auth/login',
  // 二次验证第二步：此时尚未签发会话，仅凭挑战令牌校验
  '/api/admin/auth/mfa/verify'
])

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

function assertSameOrigin(event: H3Event): void {
  const origin = getHeader(event, 'origin')
  if (!origin) {
    throw createError({ statusCode: 403, message: '缺少 Origin，已拒絕請求' })
  }
  const host = getHeader(event, 'x-forwarded-host') || getHeader(event, 'host') || ''
  let originHost = ''
  try {
    originHost = new URL(origin).host
  } catch {
    throw createError({ statusCode: 403, message: '來源不合法，已拒絕請求' })
  }
  if (!host || originHost !== host) {
    throw createError({ statusCode: 403, message: '跨站請求被拒絕' })
  }
}

export default defineEventHandler(async (event) => {
  const path = (event.path || '').split('?')[0] || ''
  if (!path.startsWith('/api/admin')) return

  if (!SAFE_METHODS.has(event.method.toUpperCase())) {
    assertSameOrigin(event)
  }

  if (PUBLIC_PATHS.has(path)) return

  const token = getCookie(event, SESSION_COOKIE)
  if (!token) {
    throw createError({ statusCode: 401, message: '請先登入' })
  }

  const auth = await getSessionUser(token)
  if (!auth) {
    // Cookie 还在但会话已过期/被踢：顺手清掉，前端拿到 401 后跳回登录页
    deleteCookie(event, SESSION_COOKIE, { path: '/' })
    throw createError({ statusCode: 401, message: '登入已過期，請重新登入' })
  }

  const ctx: AdminContext = { user: auth.user, token }
  event.context.admin = ctx
})
