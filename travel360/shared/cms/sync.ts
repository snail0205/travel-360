/**
 * 同步中心前後端共用的 DTO 型別與顯示文案對照（無伺服器執行期依賴）。
 *
 * 對應後端：
 *   - server/services/sync/settings.ts（來源 / 設定）
 *   - server/services/sync/stage.ts（運行記錄）
 *   - server/services/sync/insights.ts（總覽 / 異常 / 產品 / 映射摘要）
 *   - server/services/sync/health.ts（連線測試）
 * 前端頁面 / composable 直接引用同一份定義，避免欄位漂移。
 */

export type SyncSourceType = 'csv' | 'mysql' | 'api'

export interface SyncSourceDto {
  id: string
  name: string
  type: SyncSourceType
  config: Record<string, unknown>
  /** 對外展示用的打碼版本（介面不顯示明文） */
  maskedConfig: Record<string, string>
  frequencyMinutes: number | null
  staleThresholdMinutes: number | null
  enabled: boolean
  lastSuccessAt: string | null
  lastStatus: string | null
  createdAt: string | null
  updatedAt: string | null
}

export interface SyncFreshnessDto {
  configured: boolean
  fresh: boolean
  stale: boolean
  sourceName: string | null
  lastSuccessAt: string | null
  staleThresholdMinutes: number | null
  ageMinutes: number | null
  priceDisplayMode: 'pending_confirm' | 'confirmed_only'
}

export interface SyncRunDto {
  id: number
  sourceId: string | null
  sourceName: string | null
  triggerMode: string
  status: string
  startedAt: string | null
  finishedAt: string | null
  durationMs: number | null
  readCount: number
  inserted: number
  updated: number
  removed: number
  failed: number
  errorSummary: string | null
}

export interface SyncRunDetailDto extends SyncRunDto {
  errorDetail: unknown
  operatorId: string | null
}

export interface SyncRunOutcomeDto {
  runId: number
  status: string
  sourceId: string | null
  sourceName: string | null
  triggerMode: string
  readCount: number
  inserted: number
  updated: number
  removed: number
  failed: number
  departures: { inserted: number; updated: number; removed: number }
  issueSummary: { errors: number; warnings: number; failedRows: number }
  message: string | null
}

/** 異常與衝突清單項目（可由未映射產品類型、失敗運行、校驗問題彙整而來） */
export interface SyncErrorItemDto {
  id: string
  kind: 'mapping' | 'validation' | 'run'
  level: 'critical' | 'warning'
  type: string
  /** 記錄編號（來源產品類型 / 行號 / 運行編號） */
  code: string
  title: string
  message: string
  detail: string
  suggestion: string
  sourceId: string | null
  runId: number | null
  target: 'mapping' | 'logs' | 'data-sync' | 'connections'
}

export interface SyncErrorStatsDto {
  total: number
  critical: number
  warning: number
  mapping: number
  validation: number
  run: number
}

export interface SyncDataTypeRowDto {
  key: string
  label: string
  source: string
  direction: string
  count: number
  lastSyncAt: string | null
  status: 'ok' | 'warn' | 'idle'
  statusLabel: string
  actionType: 'sync' | 'mapping' | 'view' | 'branches'
  actionHref: string | null
}

export interface SyncConnectionInfoDto {
  status: 'connected' | 'error' | 'idle' | 'unconfigured'
  statusLabel: string
  sourceId: string | null
  sourceName: string | null
  sourceType: SyncSourceType | null
  endpoint: string | null
  lastSuccessAt: string | null
  lastStatus: string | null
  authLabel: string
  authOk: boolean
  maskedConfig: Record<string, string>
}

export interface SyncOverviewDto {
  connection: SyncConnectionInfoDto
  activeSource: SyncSourceDto | null
  kpis: {
    syncedTotal: number
    tours: number
    departures: number
    mappings: number
    pendingDue: number
    pendingHint: string
    failedCount: number
    errorStats: SyncErrorStatsDto
  }
  dataTypes: SyncDataTypeRowDto[]
  recentRuns: SyncRunDto[]
  errors: SyncErrorItemDto[]
  schedule: {
    modeLabel: string
    frequencyMinutes: number | null
    nextDueAt: string | null
  }
}

export interface SyncTestEndpointDto {
  method: string
  path: string
  label: string
  ok: boolean
  httpStatus: number | null
  latencyMs: number | null
  message: string
}

export interface SyncTestResultDto {
  ok: boolean
  sourceId: string | null
  sourceName: string | null
  sourceType: SyncSourceType | null
  latencyMs: number | null
  httpStatus: number | null
  message: string
  checkedAt: string
  endpoints: SyncTestEndpointDto[]
}

export interface SyncProductRowDto {
  tourCode: string
  productNo: string | null
  name: string
  categoryKey: string | null
  categoryName: string | null
  minPriceCents: number | null
  currency: string | null
  isVisible: boolean
  removed: boolean
  source: string
  syncedAt: string | null
  sourceUpdatedAt: string | null
  hasMarketing: boolean
}

export interface SyncProductListDto {
  items: SyncProductRowDto[]
  total: number
  page: number
  pageSize: number
}

export interface SyncMappingSummaryDto {
  items: {
    id: number
    sourceValue: string
    websiteCategoryKey: string
    websiteCategoryName: string | null
    enabled: boolean
    note: string | null
    tourCount: number
  }[]
  categories: { key: string; name: string }[]
  unmapped: { productType: string; count: number }[]
  totals: { mapped: number; enabled: number; unmapped: number; tourCount: number }
}

export interface SyncErrorListDto {
  items: SyncErrorItemDto[]
  stats: SyncErrorStatsDto
}

export interface SyncSettingsDto {
  alertUrl: string
  priceDisplayMode: 'pending_confirm' | 'confirmed_only'
  guardrails: { maxDropRatio: number; minAbsolute: number }
  visibilityRules: { requireCategory: boolean; requirePortalComplete: boolean }
}

export interface SyncFieldIssueDto {
  level: string
  field: string
  message: string
}

export interface SyncCsvTemplateDto {
  products: string
  departures: string
  portal: string
  instructions: string[]
}

export interface SyncCsvDiffBucket {
  insert: number
  update: number
  remove: number
  unchanged: number
}

export interface SyncCsvPreviewDto {
  importId: number
  filename: string
  rowCount: number
  counts: { products: number; departures: number; portals: number }
  issueSummary: { errors: number; warnings: number; failedRows: number }
  issues: {
    rowNo: number
    entity: string
    level: string
    field: string
    message: string
  }[]
  diff: {
    products: SyncCsvDiffBucket
    departures: SyncCsvDiffBucket
    samples: unknown[]
    sampleTotal: number
  }
}

// ---------------------------------------------------------------------------
// 顯示文案對照（前後端共用；未命中時回退原始值）
// ---------------------------------------------------------------------------

export const SYNC_SOURCE_TYPE_LABELS: Record<string, string> = {
  mysql: 'MySQL 只讀',
  csv: 'CSV 導入',
  api: 'API 增量'
}

export const SYNC_RUN_STATUS_LABELS: Record<string, string> = {
  success: '成功',
  failed: '失敗',
  rejected: '已拒絕',
  running: '進行中'
}

export const SYNC_TRIGGER_LABELS: Record<string, string> = {
  manual: '手動',
  schedule: '定時'
}

export const SYNC_CONNECTION_STATUS_LABELS: Record<string, string> = {
  connected: '正常',
  error: '異常',
  idle: '待首次同步',
  unconfigured: '未配置'
}
