/**
 * 同步編排入口（方案 §8.3）。
 *
 * 把適配器 → 校驗 → 暫存 → 差異預覽 → 投影 → 新鮮度 → 告警串成一條流水線：
 *   - runSync           ：定時 / 手動觸發（mysql / api 來源；csv 來源走兩段式）
 *   - previewCsvImport  ：CSV 上傳解析 + 校驗 + 差異預覽（不落投影）
 *   - commitCsvImport   ：確認導入（讀暫存行 → 投影 → 統計）
 *
 * 關鍵約定：
 *   - 同一來源已有 running 時新觸發返回 409
 *   - 列契約不符（CsvContractError）與下架保護（SyncGuardError）→ status='rejected'
 *   - 連線不可用 / 逾時 / 其他異常 → status='failed'
 *   - 失敗或拒絕一律寫日誌 + 觸發告警，且不影響現有投影（投影在單事務內，異常即回滾）
 */

import { CmsError } from '../errors'
import { getAdapter, type RawFetchResult, type SyncInput } from './adapter'
import {
  getActiveSource,
  getGuardrails,
  getSyncSource,
  getVisibilityRules,
  touchSourceStatus,
  type SyncSourceRow
} from './settings'
import { CsvContractError, parseCsvFiles } from './csv'
import { LegacyUnavailableError } from './mysql'
// 引入即註冊 API 適配器（老系統只讀接口開通後設定 config 即可啟用）
import { ApiSourceError } from './api'
import {
  loadCategoryMap,
  loadStatusDicts,
  normalizeAndValidate,
  summarizeIssues,
  type DepartureRecord,
  type PortalRecord,
  type ProductRecord,
  type RowIssue
} from './validate'
import { SyncGuardError, projectSync } from './projection'
import { sendSyncAlert } from './alerts'
import {
  attachImportRun,
  buildStageRows,
  countRunningRuns,
  createImport,
  createRun,
  diffPreview,
  finishRun,
  loadImportMeta,
  loadImportRows,
  markImportStatus,
  type DiffSummary
} from './stage'

/** 單次拉取的逾時（毫秒）：逾時視為整次失敗，不影響既有投影 */
const FETCH_TIMEOUT_MS = 120_000

class SyncTimeoutError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'SyncTimeoutError'
  }
}

async function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new SyncTimeoutError(message)), ms)
  })
  try {
    return await Promise.race([promise, timeout])
  } finally {
    if (timer) clearTimeout(timer)
  }
}

export interface SyncIssueSummary {
  errors: number
  warnings: number
  failedRows: number
}

export interface SyncRunOutcome {
  runId: number
  status: 'success' | 'failed' | 'rejected'
  sourceId: string | null
  sourceName: string | null
  triggerMode: 'manual' | 'schedule'
  readCount: number
  inserted: number
  updated: number
  removed: number
  failed: number
  departures: { inserted: number; updated: number; removed: number }
  changedCodes: number
  issueSummary: SyncIssueSummary
  message: string | null
  errorDetail: unknown
}

const EMPTY_ISSUES: SyncIssueSummary = { errors: 0, warnings: 0, failedRows: 0 }

// ---------------------------------------------------------------------------
// 觸發（定時 / 手動）
// ---------------------------------------------------------------------------

export interface RunSyncInput {
  sourceId?: string | null
  triggerMode: 'manual' | 'schedule'
  operatorId?: string | null
  /** CSV 兩段式之外的直接拉取（目前 UI 走 preview/commit，保留給內部/測試） */
  files?: SyncInput['files']
}

export async function runSync(input: RunSyncInput): Promise<SyncRunOutcome> {
  const source = input.sourceId ? await getSyncSource(input.sourceId) : await getActiveSource()
  if (!source) throw new CmsError(400, 'NO_SOURCE', '尚未配置任何啟用中的同步來源')
  if (source.type === 'csv' && !input.files) {
    throw new CmsError(400, 'CSV_REQUIRES_UPLOAD', 'CSV 來源請改用「CSV 導入」上傳檔案後確認提交')
  }

  const running = await countRunningRuns(source.id)
  if (running > 0) {
    throw new CmsError(409, 'SYNC_RUNNING', '該來源已有同步正在進行，請稍後再試')
  }

  const adapter = getAdapter(source.type)
  if (!adapter) throw new CmsError(500, 'NO_ADAPTER', `不支援的來源類型：${source.type}`)

  const startedAt = Date.now()
  const runId = await createRun({ sourceId: source.id, triggerMode: input.triggerMode, operatorId: input.operatorId })

  try {
    const raw = await withTimeout(
      adapter.fetch({ config: source.config, files: input.files, sourceId: source.id }),
      FETCH_TIMEOUT_MS,
      `讀取來源「${source.name}」逾時，已中止本次同步`
    )
    const norm = await normalizeAndValidate(raw)
    const summary = summarizeIssues(norm.issues)

    await createImport({
      sourceId: source.id,
      runId,
      filename: source.type === 'csv' ? 'products.csv + departures.csv' : null,
      fileKey: null,
      columns: raw.columns as unknown as Record<string, unknown>,
      uploadedBy: input.operatorId ?? null,
      rows: buildStageRows({
        raw: { products: raw.products, departures: raw.departures, portal: raw.portal },
        products: norm.products,
        departures: norm.departures,
        portals: norm.portals,
        issues: norm.issues
      })
    })

    return await projectAndFinish({
      runId,
      startedAt,
      source,
      triggerMode: input.triggerMode,
      products: norm.products,
      departures: norm.departures,
      portals: norm.portals,
      issues: norm.issues,
      summary,
      commit: raw.commit
    })
  } catch (err) {
    return reportFailure({ runId, startedAt, source, triggerMode: input.triggerMode, err })
  }
}

// ---------------------------------------------------------------------------
// CSV 兩段式：上傳預覽 → 確認導入
// ---------------------------------------------------------------------------

export interface CsvPreviewResult {
  importId: number
  filename: string
  columns: Record<string, unknown>
  rowCount: number
  counts: { products: number; departures: number; portals: number }
  issueSummary: SyncIssueSummary
  issues: RowIssue[]
  diff: DiffSummary
}

export async function previewCsvImport(input: {
  files: SyncInput['files']
  sourceId?: string | null
  uploadedBy?: string | null
}): Promise<CsvPreviewResult> {
  let raw: RawFetchResult
  try {
    raw = parseCsvFiles(input.files ?? {}).result
  } catch (err) {
    if (err instanceof CsvContractError) {
      throw new CmsError(422, 'CSV_CONTRACT', err.message, [
        { level: 'error', field: err.file, message: err.message }
      ])
    }
    throw err
  }

  const norm = await normalizeAndValidate(raw)
  const summary = summarizeIssues(norm.issues)
  const filename = 'products.csv + departures.csv'

  const importId = await createImport({
    sourceId: input.sourceId ?? null,
    runId: null,
    filename,
    fileKey: null,
    columns: raw.columns as unknown as Record<string, unknown>,
    uploadedBy: input.uploadedBy ?? null,
    rows: buildStageRows({
      raw: { products: raw.products, departures: raw.departures, portal: raw.portal },
      products: norm.products,
      departures: norm.departures,
      portals: norm.portals,
      issues: norm.issues
    })
  })

  const diff = await diffPreview(norm.products, norm.departures)

  return {
    importId,
    filename,
    columns: raw.columns as unknown as Record<string, unknown>,
    rowCount: raw.products.length + raw.departures.length + raw.portal.length,
    counts: { products: norm.products.length, departures: norm.departures.length, portals: norm.portals.length },
    issueSummary: summary,
    issues: norm.issues,
    diff
  }
}

export async function commitCsvImport(input: {
  importId: number
  operatorId?: string | null
}): Promise<SyncRunOutcome> {
  const meta = await loadImportMeta(input.importId)
  if (!meta) throw new CmsError(404, 'IMPORT_NOT_FOUND', '找不到該導入批次')
  if (meta.status !== 'previewed') throw new CmsError(409, 'IMPORT_NOT_PREVIEWED', '此批次已提交或已拒絕，請重新上傳預覽')
  if (await countRunningRuns(meta.sourceId)) {
    throw new CmsError(409, 'SYNC_RUNNING', '該來源已有同步正在進行，請稍後再試')
  }

  const source = meta.sourceId ? await getSyncSource(meta.sourceId) : await getActiveSource()
  const rows = await loadImportRows(input.importId)
  const okRows = rows.filter(r => r.status !== 'error')
  const products = okRows.filter(r => r.entity === 'product').map(r => reviveProduct(r.payload))
  const departures = okRows.filter(r => r.entity === 'departure').map(r => reviveDeparture(r.payload))
  const portals = okRows.filter(r => r.entity === 'portal').map(r => revivePortal(r.payload))
  const issues = rows.flatMap(r => r.errors)
  const summary: SyncIssueSummary = {
    errors: rows.filter(r => r.status === 'error').length,
    warnings: rows.filter(r => r.status === 'warning').length,
    failedRows: rows.filter(r => r.status === 'error').length
  }

  const startedAt = Date.now()
  const runId = await createRun({
    sourceId: source?.id ?? null,
    triggerMode: 'manual',
    operatorId: input.operatorId ?? null
  })
  await attachImportRun(input.importId, runId)

  try {
    const outcome = await projectAndFinish({
      runId,
      startedAt,
      source,
      triggerMode: 'manual',
      products,
      departures,
      portals,
      issues,
      summary
    })
    await markImportStatus(input.importId, outcome.status === 'success' ? 'committed' : 'rejected')
    return outcome
  } catch (err) {
    await markImportStatus(input.importId, 'rejected')
    return reportFailure({ runId, startedAt, source, triggerMode: 'manual', err })
  }
}

// ---------------------------------------------------------------------------
// 內部：投影 + 收尾
// ---------------------------------------------------------------------------

async function projectAndFinish(params: {
  runId: number
  startedAt: number
  source: SyncSourceRow | null
  triggerMode: 'manual' | 'schedule'
  products: ProductRecord[]
  departures: DepartureRecord[]
  portals: PortalRecord[]
  issues: RowIssue[]
  summary: SyncIssueSummary
  /** 適配器狀態的延後提交（見 RawFetchResult.commit）：僅在投影成功後呼叫 */
  commit?: () => Promise<void>
}): Promise<SyncRunOutcome> {
  const [dicts, categoryByType, rules, guardrails] = await Promise.all([
    loadStatusDicts(),
    loadCategoryMap(),
    getVisibilityRules(),
    getGuardrails()
  ])

  const result = await projectSync({
    products: params.products,
    departures: params.departures,
    portals: params.portals,
    dicts,
    categoryByType,
    rules,
    guardrails
  })

  // 投影成功後才提交適配器狀態（如 API 增量游標 / 全量快照）；
  // 投影拋錯（連線異常 / 下架保護 rejected）時不提交，讓下次同步重拉同一窗口。
  if (params.commit) await params.commit()

  const hasErrors = params.summary.errors > 0
  await finishRun(params.runId, {
    status: 'success',
    startedAt: params.startedAt,
    readCount: result.readCount,
    inserted: result.inserted,
    updated: result.updated,
    removed: result.removed,
    failed: params.summary.failedRows,
    errorSummary: hasErrors ? `成功投影，但跳過 ${params.summary.errors} 行錯誤` : null,
    errorDetail: params.issues.length ? params.issues : null
  })
  if (params.source) await touchSourceStatus(params.source.id, 'success', new Date())

  if (params.summary.errors > 0 || params.summary.warnings > 0) {
    await sendSyncAlert({
      level: 'warning',
      summary: `同步成功，但有 ${params.summary.errors} 行錯誤 / ${params.summary.warnings} 行告警`,
      sourceId: params.source?.id ?? null,
      sourceName: params.source?.name ?? null,
      runId: params.runId,
      detail: params.issues.slice(0, 50)
    })
  }

  return {
    runId: params.runId,
    status: 'success',
    sourceId: params.source?.id ?? null,
    sourceName: params.source?.name ?? null,
    triggerMode: params.triggerMode,
    readCount: result.readCount,
    inserted: result.inserted,
    updated: result.updated,
    removed: result.removed,
    failed: params.summary.failedRows,
    departures: result.departures,
    changedCodes: result.changedCodes.length,
    issueSummary: params.summary,
    message: null,
    errorDetail: params.issues.length ? params.issues : null
  }
}

async function reportFailure(params: {
  runId: number
  startedAt: number
  source: SyncSourceRow | null
  triggerMode: 'manual' | 'schedule'
  err: unknown
}): Promise<SyncRunOutcome> {
  const { err } = params
  let status: 'failed' | 'rejected' = 'failed'
  let message = '同步失敗'
  let detail: unknown = null

  if (err instanceof SyncGuardError) {
    status = 'rejected'
    message = err.summary
    detail = err.detail
  } else if (err instanceof CsvContractError) {
    status = 'rejected'
    message = err.message
    detail = err.detail
  } else if (err instanceof LegacyUnavailableError) {
    message = err.message
  } else if (err instanceof ApiSourceError) {
    message = err.message
  } else if (err instanceof SyncTimeoutError) {
    message = err.message
  } else if (err instanceof Error) {
    message = `同步失敗：${err.message}`
  }

  await finishRun(params.runId, {
    status,
    startedAt: params.startedAt,
    errorSummary: message,
    errorDetail: detail
  })
  if (params.source) await touchSourceStatus(params.source.id, status)

  await sendSyncAlert({
    level: status,
    summary: message,
    sourceId: params.source?.id ?? null,
    sourceName: params.source?.name ?? null,
    runId: params.runId,
    detail
  })

  return {
    runId: params.runId,
    status,
    sourceId: params.source?.id ?? null,
    sourceName: params.source?.name ?? null,
    triggerMode: params.triggerMode,
    readCount: 0,
    inserted: 0,
    updated: 0,
    removed: 0,
    failed: 0,
    departures: { inserted: 0, updated: 0, removed: 0 },
    changedCodes: 0,
    issueSummary: EMPTY_ISSUES,
    message,
    errorDetail: detail
  }
}

// ---------------------------------------------------------------------------
// 暫存行還原（JSON 反序列化後時間為字串，需還原為 Date）
// ---------------------------------------------------------------------------

function toDate(value: unknown): Date | null {
  if (!value) return null
  if (value instanceof Date) return value
  const d = new Date(String(value))
  return Number.isNaN(d.getTime()) ? null : d
}

function reviveProduct(payload: unknown): ProductRecord {
  const r = (payload ?? {}) as ProductRecord
  return { ...r, sourceUpdatedAt: toDate(r.sourceUpdatedAt), raw: (r.raw ?? {}) as ProductRecord['raw'] }
}

function reviveDeparture(payload: unknown): DepartureRecord {
  const r = (payload ?? {}) as DepartureRecord
  return { ...r, sourceUpdatedAt: toDate(r.sourceUpdatedAt), raw: (r.raw ?? {}) as DepartureRecord['raw'] }
}

function revivePortal(payload: unknown): PortalRecord {
  const r = (payload ?? {}) as PortalRecord
  return {
    rowNo: r.rowNo ?? 0,
    tourCode: r.tourCode ?? '',
    portal: (r.portal && typeof r.portal === 'object' ? r.portal : {}) as Record<string, unknown>
  }
}
