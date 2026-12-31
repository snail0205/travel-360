/**
 * POST /api/internal/cron/sync
 * 外部 cron 觸發同步（方案 §8.3）：Header `x-cron-secret` 必須等於環境變數 CRON_SECRET。
 *
 * 每分鐘被外部排程呼叫即可：本端點會檢查所有「啟用且非 CSV」的來源是否到期
 * （last_success_at + frequency_minutes <= now，或從未成功），到期且沒有 running 才真正觸發。
 * 使用外部 cron 而非 Nitro 內建排程，降低部署差異。
 */

import { timingSafeEqual } from 'node:crypto'
import { getHeader } from 'h3'
import { runSync } from '../../../services/sync'
import { listSchedulableSources, type SyncSourceRow } from '../../../services/sync/settings'
import { countRunningRuns } from '../../../services/sync/stage'
import { ok, fail } from '../../../utils/api'
import { CmsError } from '../../../services/errors'

function secretMatches(provided: string, expected: string): boolean {
  const a = Buffer.from(provided)
  const b = Buffer.from(expected)
  if (a.length !== b.length) return false
  return timingSafeEqual(a, b)
}

function isDue(source: SyncSourceRow, now: number): boolean {
  if (!source.frequencyMinutes || source.frequencyMinutes <= 0) return false
  if (!source.lastSuccessAt) return true
  const last = new Date(source.lastSuccessAt).getTime()
  if (Number.isNaN(last)) return true
  return now - last >= source.frequencyMinutes * 60_000
}

export default defineEventHandler(async (event) => {
  try {
    const expected = process.env.CRON_SECRET ?? ''
    if (!expected) throw new CmsError(503, 'CRON_NOT_CONFIGURED', '尚未配置 CRON_SECRET，定時同步不可用')
    const provided = getHeader(event, 'x-cron-secret') ?? ''
    if (!provided || !secretMatches(provided, expected)) {
      throw new CmsError(401, 'INVALID_CRON_SECRET', '定時同步密鑰不正確')
    }

    const now = Date.now()
    const sources = await listSchedulableSources()
    const triggered: { sourceId: string; sourceName: string; runId: number; status: string }[] = []
    const skipped: { sourceId: string; sourceName: string; reason: string }[] = []

    for (const source of sources) {
      if (!isDue(source, now)) {
        skipped.push({ sourceId: source.id, sourceName: source.name, reason: '尚未到期' })
        continue
      }
      if (await countRunningRuns(source.id)) {
        skipped.push({ sourceId: source.id, sourceName: source.name, reason: '已有同步進行中' })
        continue
      }
      const outcome = await runSync({ sourceId: source.id, triggerMode: 'schedule', operatorId: null })
      triggered.push({ sourceId: source.id, sourceName: source.name, runId: outcome.runId, status: outcome.status })
    }

    return ok({ checked: sources.length, triggered, skipped, at: new Date().toISOString() })
  } catch (err) {
    return fail(event, err)
  }
})
