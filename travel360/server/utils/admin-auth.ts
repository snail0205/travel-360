/**
 * 后台接口的鉴权工具（Nitro 自动导入，接口里直接 requireAdmin / requirePermission）。
 *
 * 登录态由 server/middleware/admin-auth.ts 统一解析并挂到 event.context.admin；
 * 这里只负责读取与校验权限点，不重复查库。
 */

import type { H3Event } from 'h3'
import { createError, setCookie, deleteCookie } from 'h3'
import { hasPermission, type AdminUserInfo, type Permission } from '../../shared/cms/permissions'
import { SESSION_COOKIE, SESSION_COOKIE_MAX_AGE_SECONDS } from '../services/auth'

export interface AdminContext {
  user: AdminUserInfo
  token: string
}

/** 已登录即可（任意角色），未登录抛 401 */
export function requireAdmin(event: H3Event): AdminContext {
  const ctx = event.context.admin as AdminContext | undefined
  if (!ctx) {
    throw createError({ statusCode: 401, message: '請先登入' })
  }
  return ctx
}

/** 需要指定权限点，角色不够抛 403 */
export function requirePermission(event: H3Event, permission: Permission): AdminContext {
  const ctx = requireAdmin(event)
  if (!hasPermission(ctx.user.role, permission)) {
    throw createError({ statusCode: 403, message: '沒有操作權限' })
  }
  return ctx
}

/** 写入会话 Cookie（HttpOnly + SameSite=Lax，生产加 Secure） */
export function setSessionCookie(event: H3Event, token: string): void {
  setCookie(event, SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_COOKIE_MAX_AGE_SECONDS
  })
}

/** 清除会话 Cookie（注意 path 必须与写入时一致，否则删不掉） */
export function clearSessionCookie(event: H3Event): void {
  deleteCookie(event, SESSION_COOKIE, { path: '/' })
}
