/**
 * POST /api/admin/auth/login
 * 入参：{ username, password }
 * 成功：写会话 Cookie，返回当前用户与权限点；失败统一 401「帳號或密碼錯誤」。
 */

import { createError, getHeader, readBody } from 'h3'
import { z } from 'zod'
import { login } from '../../../services/auth'
import { getClientIp, writeAuditLog } from '../../../services/audit'
import { permissionsOf } from '../../../../shared/cms/permissions'

const bodySchema = z.object({
  username: z.string().trim().min(1).max(64),
  password: z.string().min(1).max(200)
})

export default defineEventHandler(async (event) => {
  const parsed = bodySchema.safeParse(await readBody(event))
  if (!parsed.success) {
    throw createError({ statusCode: 400, message: '請輸入帳號與密碼' })
  }

  const ip = getClientIp(event)
  const ua = getHeader(event, 'user-agent') || ''

  const result = await login({
    username: parsed.data.username,
    password: parsed.data.password,
    ip,
    ua
  })

  if (result.status === 'rate_limited') {
    throw createError({ statusCode: 429, message: '嘗試次數過多，請稍後再試' })
  }

  if (result.status === 'invalid') {
    // 失败也记审计（不记密码）
    await writeAuditLog({
      action: 'auth.login_failed',
      domain: 'auth',
      ip,
      after: { username: parsed.data.username }
    })
    throw createError({ statusCode: 401, message: '帳號或密碼錯誤' })
  }

  if (result.status === 'mfa_required') {
    // 密码通过但账号已启用二次验证：暂不签发会话，回挑战令牌等待第二步
    await writeAuditLog({
      userId: result.user.id,
      action: 'auth.mfa_challenge',
      domain: 'auth',
      ip
    })
    return {
      mfaRequired: true as const,
      challengeToken: result.challengeToken,
      expiresAt: result.expiresAt.toISOString()
    }
  }

  setSessionCookie(event, result.token)

  await writeAuditLog({
    userId: result.user.id,
    action: 'auth.login',
    domain: 'auth',
    ip
  })

  return {
    user: result.user,
    permissions: permissionsOf(result.user.role)
  }
})
