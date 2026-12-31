/**
 * POST /api/admin/auth/mfa/setup
 * 產生新的 TOTP 密鑰（尚未啟用），回傳密鑰與 otpauth 連結供前端呈現二維碼 / 手動輸入。
 * 每次呼叫會覆蓋未啟用的舊密鑰；已啟用時需先關閉再重新設定。
 */

import QRCode from 'qrcode'
import { ok, fail } from '../../../../utils/api'
import { getMfaStatus, startMfaSetup } from '../../../../services/mfa'
import { writeAuditLog } from '../../../../services/audit'
import { CmsError } from '../../../../services/errors'

export default defineEventHandler(async (event) => {
  try {
    const ctx = requireAdmin(event)
    const status = await getMfaStatus(ctx.user.id)
    if (status.enabled) {
      throw new CmsError(400, 'MFA_ALREADY_ENABLED', '二次驗證已啟用，如需重設請先關閉')
    }
    const result = await startMfaSetup(ctx.user.id)
    // 二維碼在服務端就地生成，密鑰不經第三方服務
    const qrDataUrl = await QRCode.toDataURL(result.otpauthUri, {
      errorCorrectionLevel: 'M',
      margin: 1,
      width: 220
    })
    await writeAuditLog({
      userId: ctx.user.id,
      action: 'auth.mfa_setup',
      domain: 'auth',
      entityId: ctx.user.id
    })
    return ok({ secret: result.secret, otpauthUri: result.otpauthUri, qrDataUrl })
  } catch (err) {
    return fail(event, err)
  }
})
