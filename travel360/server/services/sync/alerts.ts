/**
 * 同步告警（方案 §8.3 步驟 ⑥）。
 *
 * 失敗 / 拒絕 / 條數異常 → 一律寫日誌；若 system_settings.sync_alert_url 配置了
 * Webhook 則 POST 一份結構化 JSON。告警失敗絕不影響主流程（只打印錯誤）。
 */

import { getAlertUrl } from './settings'

export interface SyncAlertPayload {
  level: 'failed' | 'rejected' | 'warning'
  summary: string
  sourceId?: string | null
  sourceName?: string | null
  runId?: number | null
  detail?: unknown
}

export async function sendSyncAlert(payload: SyncAlertPayload): Promise<void> {
  console.error(`[sync][${payload.level}] ${payload.summary}`)

  try {
    const url = await getAlertUrl()
    if (!url) return
    const body = JSON.stringify({
      event: 'sync.alert',
      level: payload.level,
      summary: payload.summary,
      sourceId: payload.sourceId ?? null,
      sourceName: payload.sourceName ?? null,
      runId: payload.runId ?? null,
      detail: payload.detail ?? null,
      at: new Date().toISOString()
    })
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 5000)
    try {
      await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body,
        signal: controller.signal
      })
    } finally {
      clearTimeout(timer)
    }
  } catch (err) {
    console.error('[sync] 告警 Webhook 發送失敗:', err)
  }
}
