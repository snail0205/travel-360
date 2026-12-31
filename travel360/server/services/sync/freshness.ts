/**
 * 新鮮度（方案 §8.3）。
 *
 * 前台產品 / 團期接口讀取 sync_sources.last_success_at，對比 stale_threshold_minutes
 * （建議為供應商承諾頻率 ×2）；超過即 stale=true，前台不輸出成團狀態與具體價格。
 *
 * 判定口徑：
 *   - 尚未配置任何啟用來源 → 不視為過期（fresh=true），前台按現狀展示
 *   - 有來源但從未成功（last_success_at 為空）→ 視為「尚未同步」，不算過期（種子 / 手工資料可展示）
 *   - 有 last_success_at 且超過閾值 → stale=true（A7 驗證點）
 */

import { getPriceDisplayMode, listSyncSources, type SyncSourceRow } from './settings'

export interface FreshnessState {
  configured: boolean
  fresh: boolean
  stale: boolean
  sourceId: string | null
  sourceName: string | null
  lastSuccessAt: string | null
  staleThresholdMinutes: number | null
  ageMinutes: number | null
  priceDisplayMode: 'pending_confirm' | 'confirmed_only'
}

const DEFAULT_THRESHOLD_MINUTES = 24 * 60

function ageMinutesOf(lastSuccessAt: string | null): number | null {
  if (!lastSuccessAt) return null
  const t = new Date(lastSuccessAt).getTime()
  if (Number.isNaN(t)) return null
  return Math.max(0, Math.round((Date.now() - t) / 60000))
}

function pickPrimary(enabled: SyncSourceRow[]): SyncSourceRow | null {
  const withTime = enabled
    .filter(s => s.lastSuccessAt)
    .sort((a, b) => new Date(b.lastSuccessAt as string).getTime() - new Date(a.lastSuccessAt as string).getTime())
  return withTime[0] ?? enabled[0] ?? null
}

export async function readFreshness(): Promise<FreshnessState> {
  const [sources, priceDisplayMode] = await Promise.all([listSyncSources(), getPriceDisplayMode()])
  const enabled = sources.filter(s => s.enabled)
  const primary = pickPrimary(enabled)

  if (!primary) {
    return {
      configured: false,
      fresh: true,
      stale: false,
      sourceId: null,
      sourceName: null,
      lastSuccessAt: null,
      staleThresholdMinutes: null,
      ageMinutes: null,
      priceDisplayMode
    }
  }

  const threshold = primary.staleThresholdMinutes ?? DEFAULT_THRESHOLD_MINUTES
  const ageMinutes = ageMinutesOf(primary.lastSuccessAt)
  const stale = ageMinutes !== null && ageMinutes > threshold

  return {
    configured: true,
    fresh: !stale,
    stale,
    sourceId: primary.id,
    sourceName: primary.name,
    lastSuccessAt: primary.lastSuccessAt,
    staleThresholdMinutes: threshold,
    ageMinutes,
    priceDisplayMode
  }
}
