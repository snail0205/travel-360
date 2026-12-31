/**
 * POST /api/internal/cron/publish
 * 外部 cron 觸發定時發佈（需求文檔 §6.4 P1）：Header `x-cron-secret` 必須等於環境變數 CRON_SECRET。
 *
 * 每分鐘被外部排程呼叫即可：本端點會找出所有「待執行且已到期」的預約記錄，
 * 逐條自動發佈當前草稿（仍走一次發佈前校驗）。使用外部 cron 而非 Nitro 內建排程，降低部署差異。
 */

import { timingSafeEqual } from 'node:crypto'
import { getHeader } from 'h3'
import { runDueScheduledPublishes } from '../../../services/schedule'
import { ok, fail } from '../../../utils/api'
import { CmsError } from '../../../services/errors'

function secretMatches(provided: string, expected: string): boolean {
  const a = Buffer.from(provided)
  const b = Buffer.from(expected)
  if (a.length !== b.length) return false
  return timingSafeEqual(a, b)
}

export default defineEventHandler(async (event) => {
  try {
    const expected = process.env.CRON_SECRET ?? ''
    if (!expected) throw new CmsError(503, 'CRON_NOT_CONFIGURED', '尚未配置 CRON_SECRET，定時發佈不可用')
    const provided = getHeader(event, 'x-cron-secret') ?? ''
    if (!provided || !secretMatches(provided, expected)) {
      throw new CmsError(401, 'INVALID_CRON_SECRET', '定時發佈密鑰不正確')
    }

    const results = await runDueScheduledPublishes()
    return ok({
      checked: results.length,
      published: results.filter(r => r.ok).length,
      failed: results.filter(r => !r.ok).length,
      results,
      at: new Date().toISOString()
    })
  } catch (err) {
    return fail(event, err)
  }
})
