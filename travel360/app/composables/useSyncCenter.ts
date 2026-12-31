/**
 * 同步中心共用狀態（父級工作台 /admin/system/sync 建立並 provide，8 個子頁面 inject 取用）。
 *
 * 職責：
 *   - 登入權限（sync.view / sync.trigger / sync.csv / settings.manage）
 *   - 同步來源與新鮮度（GET /api/admin/sync/sources）
 *   - 共用動作：手動觸發同步（POST /api/admin/sync/trigger）、連線測試（POST /api/admin/sync/test-connection）
 *   - 統一 Toast、錯誤訊息與「資料版本號」（revision：觸發同步 / 更新來源後遞增，子頁面 watch 重新載入）
 */

import type {
  SyncFieldIssueDto,
  SyncFreshnessDto,
  SyncRunOutcomeDto,
  SyncSourceDto,
  SyncTestResultDto
} from '~~/shared/cms/sync'
import { SYNC_RUN_STATUS_LABELS } from '~~/shared/cms/sync'

function apiError(err: unknown, fallback: string): string {
  const data = (err as { data?: { error?: { message?: string }; message?: string } })?.data
  return data?.error?.message || data?.message || fallback
}

function extractIssues(err: unknown): SyncFieldIssueDto[] {
  const data = (err as { data?: { error?: { fields?: SyncFieldIssueDto[] } } })?.data
  return Array.isArray(data?.error?.fields) ? data!.error!.fields! : []
}

export function useSyncCenter() {
  const permissions = ref<string[]>([])
  const canView = computed(() => permissions.value.includes('sync.view'))
  const canTrigger = computed(() => permissions.value.includes('sync.trigger'))
  const canCsv = computed(() => permissions.value.includes('sync.csv'))
  const canManage = computed(() => permissions.value.includes('settings.manage'))

  const sources = ref<SyncSourceDto[]>([])
  const freshness = ref<SyncFreshnessDto | null>(null)
  const activeTours = ref(0)
  const loading = ref(false)
  const triggering = ref(false)
  const testing = ref(false)
  const errorMessage = ref('')
  const message = ref('')
  const fieldIssues = ref<SyncFieldIssueDto[]>([])
  const lastTest = ref<SyncTestResultDto | null>(null)
  /** 任何會改變來源 / 運行資料的操作後遞增，子頁面 watch 後重新載入 */
  const revision = ref(0)

  const toastMessage = ref('')
  let toastTimer: ReturnType<typeof setTimeout> | undefined

  /** 主要來源：優先「啟用中且可定時同步」的來源，其次任一啟用來源 */
  const activeSource = computed<SyncSourceDto | null>(() => {
    const schedulable = sources.value.filter(s => s.enabled && s.type !== 'csv')
    if (schedulable[0]) return schedulable[0]
    return sources.value.find(s => s.enabled) ?? null
  })
  const schedulableSources = computed(() => sources.value.filter(s => s.type !== 'csv'))
  const enabledSources = computed(() => sources.value.filter(s => s.enabled))

  function showToast(text: string) {
    toastMessage.value = text
    if (toastTimer) clearTimeout(toastTimer)
    toastTimer = setTimeout(() => {
      toastMessage.value = ''
    }, 3200)
  }

  function clearNotices() {
    errorMessage.value = ''
    fieldIssues.value = []
    message.value = ''
  }

  async function loadMe() {
    try {
      const res = await $fetch<{ permissions?: string[] }>('/api/admin/auth/me')
      permissions.value = Array.isArray(res.permissions) ? res.permissions : []
    } catch {
      permissions.value = []
    }
  }

  async function loadBase() {
    loading.value = true
    try {
      const res = await $fetch<{
        data: { items: SyncSourceDto[]; freshness: SyncFreshnessDto; activeTours: number }
      }>('/api/admin/sync/sources')
      sources.value = res.data.items
      freshness.value = res.data.freshness
      activeTours.value = res.data.activeTours
    } catch (err) {
      errorMessage.value = apiError(err, '載入同步來源失敗')
    } finally {
      loading.value = false
    }
  }

  async function triggerSync(sourceId?: string | null): Promise<SyncRunOutcomeDto | null> {
    if (triggering.value) return null
    triggering.value = true
    clearNotices()
    try {
      const res = await $fetch<{ data: SyncRunOutcomeDto }>('/api/admin/sync/trigger', {
        method: 'POST',
        body: sourceId ? { sourceId } : {}
      })
      const outcome = res.data
      const statusLabel = SYNC_RUN_STATUS_LABELS[outcome.status] || outcome.status
      message.value =
        outcome.status === 'success'
          ? `同步完成：新增 ${outcome.inserted}、更新 ${outcome.updated}、下架 ${outcome.removed}`
          : `同步結束（${statusLabel}）${outcome.message ? `：${outcome.message}` : ''}`
      showToast(message.value)
      await loadBase()
      revision.value += 1
      return outcome
    } catch (err) {
      errorMessage.value = apiError(err, '觸發同步失敗')
      fieldIssues.value = extractIssues(err)
      showToast(errorMessage.value)
      return null
    } finally {
      triggering.value = false
    }
  }

  async function testConnection(sourceId?: string | null): Promise<SyncTestResultDto | null> {
    if (testing.value) return null
    testing.value = true
    clearNotices()
    try {
      const res = await $fetch<{ data: SyncTestResultDto }>('/api/admin/sync/test-connection', {
        method: 'POST',
        body: sourceId ? { sourceId } : {}
      })
      lastTest.value = res.data
      showToast(res.data.message)
      return res.data
    } catch (err) {
      errorMessage.value = apiError(err, '連線測試失敗')
      showToast(errorMessage.value)
      return null
    } finally {
      testing.value = false
    }
  }

  function bumpRevision() {
    revision.value += 1
  }

  onScopeDispose(() => {
    if (toastTimer) clearTimeout(toastTimer)
  })

  return {
    permissions,
    canView,
    canTrigger,
    canCsv,
    canManage,
    sources,
    freshness,
    activeTours,
    loading,
    triggering,
    testing,
    errorMessage,
    message,
    fieldIssues,
    lastTest,
    revision,
    toastMessage,
    activeSource,
    schedulableSources,
    enabledSources,
    showToast,
    clearNotices,
    loadMe,
    loadBase,
    triggerSync,
    testConnection,
    bumpRevision
  }
}

export type SyncCenter = ReturnType<typeof useSyncCenter>

// ---------------------------------------------------------------------------
// 顯示格式化工具（同步中心各頁共用）
// ---------------------------------------------------------------------------

function hkParts(value: Date, withTime: boolean): Record<string, string> {
  const parts = new Intl.DateTimeFormat('zh-HK', {
    timeZone: 'Asia/Hong_Kong',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    ...(withTime ? { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false } : {})
  }).formatToParts(value)
  const out: Record<string, string> = {}
  for (const part of parts) out[part.type] = part.value
  return out
}

/** 香港時間顯示：今天 / 昨天 顯示相對日，其餘顯示 YYYY-MM-DD HH:mm */
export function formatSyncTime(value: string | null | undefined, opts: { seconds?: boolean } = {}): string {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return value
  const p = hkParts(d, true)
  const now = new Date()
  const today = hkParts(now, false)
  const yesterday = hkParts(new Date(now.getTime() - 86_400_000), false)
  const time = opts.seconds ? `${p.hour}:${p.minute}:${p.second}` : `${p.hour}:${p.minute}`
  if (p.year === today.year && p.month === today.month && p.day === today.day) return `今天 ${time}`
  if (p.year === yesterday.year && p.month === yesterday.month && p.day === yesterday.day) return `昨天 ${time}`
  return `${p.year}-${p.month}-${p.day} ${time}`
}

/** 完整日期時間（YYYY-MM-DD HH:mm:ss，香港時間） */
export function formatSyncDateTime(value: string | null | undefined): string {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return value
  const p = hkParts(d, true)
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}:${p.second}`
}

export function formatSyncDuration(ms: number | null | undefined): string {
  if (ms === null || ms === undefined) return '—'
  if (ms < 1000) return `${ms}ms`
  return `${(ms / 1000).toFixed(1)}s`
}

export function formatSyncMinutes(minutes: number | null | undefined): string {
  if (!minutes || minutes <= 0) return '—'
  if (minutes < 60) return `${minutes} 分鐘`
  if (minutes < 1440) return `${Math.round(minutes / 60)} 小時`
  return `${Math.round(minutes / 1440)} 天`
}

/** 港幣金額（分 → HK$x,xxx） */
export function formatSyncPrice(cents: number | null | undefined, currency?: string | null): string {
  if (cents === null || cents === undefined) return '—'
  const symbol = currency && currency !== 'HKD' ? `${currency} ` : 'HK$'
  return `${symbol}${Math.round(cents / 100).toLocaleString('en-US')}`
}
