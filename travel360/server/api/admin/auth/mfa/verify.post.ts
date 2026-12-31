/**
 * POST /api/admin/auth/mfa/verify
 * 二次驗證登入第二步：{ challengeToken, code } → 校驗通過後簽發會話。
 *
 * 此路徑在尚未登入時呼叫，已在 server/middleware/admin-auth.ts 白名單放行（仍需同源校驗）。
 */

import { createError, getHeader, readBody } from 'h3'
import { z } from 'zod'
import { completeMfaLogin } from '../../../../services/auth'
import { getClientIp, writeAuditLog } from '../../../../services/audit'
import { permissionsOf } from '../../../../../shared/cms/permissions'

const bodySchema = z.object({
  challengeToken: z.string().min(1),
  code: z.string().trim().min(1).max(32)
})

export default defineEventHandler(async (event) => {
  const parsed = bodySchema.safeParse(await readBody(event))
  if (!parsed.success) {
    throw createError({ statusCode: 400, message: '請輸入驗證碼' })
  }

  const ip = getClientIp(event)
  const ua = getHeader(event, 'user-agent') || ''

  const result = await completeMfaLogin({
    challengeToken: parsed.data.challengeToken,
    code: parsed.data.code,
    ip,
    ua
  })

  if (result.status === 'invalid') {
    await writeAuditLog({ action: 'auth.mfa_failed', domain: 'auth', ip })
    throw createError({ statusCode: 401, message: '驗證碼不正確或已過期，請重新登入' })
  }

  setSessionCookie(event, result.token)

  await writeAuditLog({
    userId: result.user.id,
    action: 'auth.mfa_login',
    domain: 'auth',
    ip
  })

  return {
    user: result.user,
    permissions: permissionsOf(result.user.role)
  }
})
