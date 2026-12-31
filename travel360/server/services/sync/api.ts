/**
 * API 適配器（方案 §8.1 ③；老系統只讀接口開通後即插即用）。
 *
 * 以 HTTP(S) 從母公司接口拉取 products / departures / portal 三份資料，規範化成契約列名
 * （與 CSV / MySQL 完全一致），後續的暫存、校驗、投影、新鮮度、告警全部複用。
 *
 * config（sync_sources.config）：
 *   {
 *     baseUrl: 'https://legacy.example.com/api/v1',   // 必填
 *     productsPath: '/products',                      // 預設 /products
 *     departuresPath: '/departures',                  // 預設 /departures
 *     portalPath: '/portal',                          // 可選
 *     tokenEnv: 'LEGACY_API_TOKEN',                   // 存放憑證的環境變數名（不放明文 token）
 *     authHeader: 'Authorization',                    // 預設 Authorization
 *     authPrefix: 'Bearer',                           // 預設 Bearer；填 '' 則直接放 token
 *     itemsField: 'data.items',                       // 資料陣列在回應中的路徑；省略則自動識別
 *     nextCursorField: 'nextCursor',                  // 游標分頁：回應中的下一頁游標欄位
 *     cursorParam: 'cursor',                          // 游標分頁：請求參數名；設定即啟用游標分頁
 *     pageParam: 'page',                              // 頁碼分頁：請求參數名；設定即啟用頁碼分頁
 *     pageSizeParam: 'pageSize',                      // 頁碼分頁：每頁筆數參數名
 *     pageSize: 500,                                  // 每頁筆數（預設 500）
 *     incrementalField: 'updatedSince',               // 增量欄位（如 updatedSince）；省略則每次全量
 *     updatedAtField: 'updatedAt',                    // 行內更新時間欄位（推算下次增量起點）
 *     fullReconcileHours: 24,                         // 每隔 N 小時全量對賬一次（清理已刪除資料）
 *     timeoutMs: 20000,                               // 單次請求逾時（毫秒）
 *     columns: { products: { tourCode: 'tour_code' }, departures: {…}, portal: {…} }
 *   }
 *
 * 增量說明：投影層要求「輸入即全量快照」（缺失行會被判定下架），所以增量拉取不會直接把
 * 差異行交給投影，而是把差異合併到上一份快照（存 sync_api_states 表，每個來源一行）
 * 後輸出合併後的全量；每隔 fullReconcileHours 做一次全量拉取，清理來源已刪除的記錄。
 *
 * 狀態只在投影成功後才寫回（透過 RawFetchResult.commit 延後提交），避免投影失敗卻已推進游標。
 */

import { eq } from 'drizzle-orm'
import { getDb } from '../../db/client'
import { syncApiStates } from '../../db/schema'
import type { RawFetchResult, SyncAdapter, SyncInput, SyncRawRow } from './adapter'
import { registerAdapter } from './adapter'
import { DEPARTURE_COLUMNS, PORTAL_COLUMNS, PRODUCT_COLUMNS } from './csv'

export class ApiSourceError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ApiSourceError'
  }
}

/** 單次請求最多重試次數（429 / 5xx / 網路錯誤） */
const MAX_RETRIES = 2
/** 單一集合最多翻頁數（防止來源分頁參數異常導致死循環） */
const MAX_PAGES = 200

// ---------------------------------------------------------------------------
// 配置解析
// ---------------------------------------------------------------------------

interface ApiConfig {
  baseUrl: string
  productsPath: string
  departuresPath: string
  portalPath: string | null
  tokenEnv: string | null
  authHeader: string
  authPrefix: string
  itemsField: string | null
  nextCursorField: string
  cursorParam: string | null
  pageParam: string | null
  pageSizeParam: string | null
  pageSize: number
  incrementalField: string | null
  updatedAtField: string
  fullReconcileHours: number
  timeoutMs: number
  columnMaps: {
    products: Record<string, string>
    departures: Record<string, string>
    portal: Record<string, string>
  }
}

const asTrimmed = (v: unknown): string => (typeof v === 'string' ? v.trim() : '')

function asColumnMap(v: unknown): Record<string, string> {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return {}
  const out: Record<string, string> = {}
  for (const [key, value] of Object.entries(v as Record<string, unknown>)) {
    if (typeof value === 'string' && value.trim()) out[key] = value.trim()
  }
  return out
}

function asBoundedInt(v: unknown, fallback: number, min: number, max: number): number {
  const n = typeof v === 'number' ? v : Number(v)
  if (!Number.isFinite(n)) return fallback
  return Math.min(max, Math.max(min, Math.trunc(n)))
}

function parseConfig(raw: Record<string, unknown>): ApiConfig {
  const baseUrl = asTrimmed(raw.baseUrl).replace(/\/+$/, '')
  if (!baseUrl || !/^https?:\/\//i.test(baseUrl)) {
    throw new ApiSourceError('API 來源未正確配置 baseUrl（需為 http/https 開頭的網址）')
  }

  const columnsRaw = raw.columns && typeof raw.columns === 'object' && !Array.isArray(raw.columns)
    ? (raw.columns as Record<string, unknown>)
    : {}
  const pageParam = asTrimmed(raw.pageParam) || null
  const cursorParam = asTrimmed(raw.cursorParam) || null

  return {
    baseUrl,
    productsPath: asTrimmed(raw.productsPath) || '/products',
    departuresPath: asTrimmed(raw.departuresPath) || '/departures',
    portalPath: asTrimmed(raw.portalPath) || null,
    tokenEnv: asTrimmed(raw.tokenEnv) || null,
    authHeader: asTrimmed(raw.authHeader) || 'Authorization',
    authPrefix: 'authPrefix' in raw ? asTrimmed(raw.authPrefix) : 'Bearer',
    itemsField: asTrimmed(raw.itemsField) || null,
    nextCursorField: asTrimmed(raw.nextCursorField) || 'nextCursor',
    cursorParam,
    pageParam,
    pageSizeParam: pageParam ? asTrimmed(raw.pageSizeParam) || 'pageSize' : null,
    pageSize: asBoundedInt(raw.pageSize, 500, 1, 5000),
    incrementalField: asTrimmed(raw.incrementalField) || null,
    updatedAtField: asTrimmed(raw.updatedAtField) || 'updatedAt',
    fullReconcileHours: asBoundedInt(raw.fullReconcileHours, 24, 1, 720),
    timeoutMs: asBoundedInt(raw.timeoutMs, 20_000, 1000, 60_000),
    columnMaps: {
      products: asColumnMap(columnsRaw.products),
      departures: asColumnMap(columnsRaw.departures),
      portal: asColumnMap(columnsRaw.portal)
    }
  }
}

function authHeaders(cfg: ApiConfig): Record<string, string> {
  if (!cfg.tokenEnv) return {}
  const token = process.env[cfg.tokenEnv]
  if (!token) {
    throw new ApiSourceError(`未配置 API 憑證環境變數 ${cfg.tokenEnv}，請於伺服器環境變數設定後重試`)
  }
  const value = cfg.authPrefix ? `${cfg.authPrefix} ${token}` : token
  return { [cfg.authHeader]: value }
}

// ---------------------------------------------------------------------------
// HTTP 請求（逾時 / 429 與 5xx 重試）
// ---------------------------------------------------------------------------

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}

function retryDelayMs(res: Response | null, attempt: number): number {
  const header = res?.headers.get('retry-after')
  if (header) {
    const seconds = Number(header)
    if (Number.isFinite(seconds) && seconds > 0) return Math.min(seconds * 1000, 3000)
  }
  return Math.min(300 * 2 ** attempt, 2000)
}

async function requestJson(url: string, headers: Record<string, string>, timeoutMs: number): Promise<unknown> {
  for (let attempt = 0; ; attempt++) {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutMs)
    let response: Response | null = null
    try {
      response = await fetch(url, {
        method: 'GET',
        headers: { Accept: 'application/json', ...headers },
        signal: controller.signal
      })

      if ((response.status === 429 || response.status >= 500) && attempt < MAX_RETRIES) {
        const delay = retryDelayMs(response, attempt)
        // 重試前必須釋放回應體，否則底層連線（socket）會被一直佔用直到 GC
        try {
          await response.body?.cancel()
        } catch {
          // 回應體可能已被消費，忽略
        }
        await sleep(delay)
        continue
      }
      if (!response.ok) {
        const body = await response.text().catch(() => '')
        const snippet = body.replace(/\s+/g, ' ').trim().slice(0, 160)
        throw new ApiSourceError(`來源接口返回 HTTP ${response.status}${snippet ? `：${snippet}` : ''}`)
      }

      const text = await response.text()
      try {
        return JSON.parse(text) as unknown
      } catch {
        throw new ApiSourceError('來源接口返回的內容不是合法 JSON')
      }
    } catch (err) {
      if (err instanceof ApiSourceError) throw err
      if (attempt >= MAX_RETRIES) {
        const reason = err instanceof Error ? (err.name === 'AbortError' ? `逾時 ${timeoutMs}ms` : err.message) : '未知錯誤'
        throw new ApiSourceError(`連線來源接口失敗（${reason}）：${url}`)
      }
      await sleep(retryDelayMs(null, attempt))
    } finally {
      clearTimeout(timer)
    }
  }
}

// ---------------------------------------------------------------------------
// 回應解析
// ---------------------------------------------------------------------------

function isRecord(v: unknown): v is Record<string, unknown> {
  return Boolean(v) && typeof v === 'object' && !Array.isArray(v)
}

function getPath(source: unknown, path: string): unknown {
  let current: unknown = source
  for (const part of path.split('.').map(p => p.trim()).filter(Boolean)) {
    if (!isRecord(current)) return undefined
    current = current[part]
  }
  return current
}

function findArrayIn(obj: Record<string, unknown>): unknown[] | null {
  const keys = ['data', 'items', 'rows', 'list', 'records', 'results']
  for (const key of keys) {
    const value = obj[key]
    if (Array.isArray(value)) return value
    if (isRecord(value)) {
      for (const inner of keys) {
        if (Array.isArray(value[inner])) return value[inner] as unknown[]
      }
    }
  }
  return null
}

function extractRows(body: unknown, itemsField: string | null): Record<string, unknown>[] {
  let source: unknown
  if (itemsField) {
    source = getPath(body, itemsField)
  } else if (Array.isArray(body)) {
    source = body
  } else if (isRecord(body)) {
    source = findArrayIn(body)
  }
  if (!Array.isArray(source)) {
    throw new ApiSourceError(`來源接口回應中找不到資料陣列${itemsField ? `（欄位路徑 ${itemsField}）` : ''}`)
  }
  return source.filter(isRecord)
}

function extractCursor(body: unknown, field: string): string | null {
  if (!isRecord(body)) return null
  const candidates: unknown[] = [getPath(body, field)]
  if (isRecord(body.data)) candidates.push(getPath(body.data, field))
  if (isRecord(body.meta)) candidates.push(getPath(body.meta, field))
  if (isRecord(body.pagination)) candidates.push(getPath(body.pagination, field))
  for (const value of candidates) {
    if (typeof value === 'string' && value.trim()) return value.trim()
    if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  }
  return null
}

// ---------------------------------------------------------------------------
// 列映射（與 mysql 適配器相同的容錯：契約列名 / snake_case / 大寫）
// ---------------------------------------------------------------------------

function toCell(value: unknown): string {
  if (value === null || value === undefined) return ''
  if (value instanceof Date) return value.toISOString()
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}

function camelToSnake(value: string): string {
  return value.replace(/[A-Z]/g, ch => `_${ch.toLowerCase()}`)
}

function mapRow(row: Record<string, unknown>, columns: readonly string[], columnMap: Record<string, string>): SyncRawRow {
  const lower = new Map<string, unknown>()
  for (const [key, value] of Object.entries(row)) lower.set(key.toLowerCase(), value)

  const out: SyncRawRow = {}
  for (const col of columns) {
    const candidates = [columnMap[col], col, camelToSnake(col), col.toUpperCase(), col.toLowerCase()].filter(
      (c): c is string => Boolean(c)
    )
    out[col] = ''
    for (const key of candidates) {
      if (key in row) {
        out[col] = toCell(row[key])
        break
      }
      const hit = lower.get(key.toLowerCase())
      if (hit !== undefined) {
        out[col] = toCell(hit)
        break
      }
    }
  }
  return out
}

// ---------------------------------------------------------------------------
// 分頁拉取
// ---------------------------------------------------------------------------

function buildUrl(baseUrl: string, path: string, query: Record<string, string>): string {
  // 以 baseUrl 目錄為基準解析相對路徑，不用字串拼接：來源路徑若含 "?" / "#"（或本身是
  // 絕對網址）時，拼接會把它誤併進 baseUrl 而產生錯誤的 URL。
  const url = new URL(path.replace(/^\/+/, ''), `${baseUrl}/`)
  for (const [key, value] of Object.entries(query)) url.searchParams.set(key, value)
  return url.toString()
}

async function fetchCollection(
  path: string,
  baseQuery: Record<string, string>,
  cfg: ApiConfig,
  headers: Record<string, string>
): Promise<Record<string, unknown>[]> {
  const rows: Record<string, unknown>[] = []
  let page = 1
  let cursor: string | null = null
  /** 上一頁首行的簽名：用於偵測「來源忽略 page 參數、每頁都回同一批」的情況 */
  let previousFirstRow: string | null = null

  for (let guard = 0; guard < MAX_PAGES; guard++) {
    const query: Record<string, string> = { ...baseQuery }
    if (cfg.cursorParam) {
      if (cursor) query[cfg.cursorParam] = cursor
    } else if (cfg.pageParam) {
      query[cfg.pageParam] = String(page)
      if (cfg.pageSizeParam) query[cfg.pageSizeParam] = String(cfg.pageSize)
    }

    const body = await requestJson(buildUrl(cfg.baseUrl, path, query), headers, cfg.timeoutMs)
    const pageRows = extractRows(body, cfg.itemsField)
    rows.push(...pageRows)

    if (cfg.cursorParam) {
      const next = extractCursor(body, cfg.nextCursorField)
      if (!next || next === cursor) break
      if (!pageRows.length) break
      cursor = next
      continue
    }
    if (cfg.pageParam) {
      // 以「空頁」作為結束條件。不能用 `pageRows.length < cfg.pageSize` 判斷：
      // 來源常自行限制每頁筆數（小於配置的 pageSize），那樣會在第二頁前就誤判結束、靜默截斷資料。
      if (!pageRows.length) break
      const firstRow = JSON.stringify(pageRows[0])
      if (previousFirstRow !== null && firstRow === previousFirstRow) break
      previousFirstRow = firstRow
      page++
      continue
    }
    break
  }

  return rows
}

// ---------------------------------------------------------------------------
// 增量快照狀態（sync_api_states：每個來源一行）
// ---------------------------------------------------------------------------

interface ApiSnapshot {
  products: Record<string, SyncRawRow>
  departures: Record<string, SyncRawRow>
  portal: Record<string, SyncRawRow>
}

interface ApiState {
  /** 上次成功同步後推算的增量起點（回傳來源原格式字串） */
  updatedSince: string | null
  /** 上次全量拉取時間（ISO）；用於定時全量對賬 */
  lastFullAt: string | null
  snapshot: ApiSnapshot | null
}

async function loadState(sourceId: string): Promise<ApiState | null> {
  const rows = await getDb()
    .select()
    .from(syncApiStates)
    .where(eq(syncApiStates.sourceId, sourceId))
    .limit(1)
  const row = rows[0]
  if (!row) return null
  const snapshotRaw = row.snapshot
  const snapshot = isRecord(snapshotRaw)
    ? {
        products: (isRecord(snapshotRaw.products) ? snapshotRaw.products : {}) as Record<string, SyncRawRow>,
        departures: (isRecord(snapshotRaw.departures) ? snapshotRaw.departures : {}) as Record<string, SyncRawRow>,
        portal: (isRecord(snapshotRaw.portal) ? snapshotRaw.portal : {}) as Record<string, SyncRawRow>
      }
    : null
  return {
    updatedSince: row.updatedSince || null,
    lastFullAt: row.lastFullAt ? row.lastFullAt.toISOString() : null,
    snapshot
  }
}

async function saveState(sourceId: string, state: ApiState): Promise<void> {
  const now = new Date()
  const values = {
    sourceId,
    updatedSince: state.updatedSince,
    lastFullAt: state.lastFullAt ? new Date(state.lastFullAt) : null,
    snapshot: state.snapshot as never,
    updatedAt: now
  }
  await getDb()
    .insert(syncApiStates)
    .values(values)
    .onDuplicateKeyUpdate({
      set: {
        updatedSince: values.updatedSince,
        lastFullAt: values.lastFullAt,
        snapshot: values.snapshot,
        updatedAt: values.updatedAt
      }
    })
}

interface MergedRows {
  /** 有主鍵、可幂等合併的行（寫入快照，供下次增量比對） */
  keyed: Record<string, SyncRawRow>
  /** 缺少主鍵、無法合併的行（僅本批次輸出，交由 validate.ts 記行級錯誤） */
  unkeyed: SyncRawRow[]
}

function mergeRows(
  target: Record<string, SyncRawRow>,
  rows: SyncRawRow[],
  keyOf: (row: SyncRawRow) => string
): MergedRows {
  const keyed: Record<string, SyncRawRow> = { ...target }
  const unkeyed: SyncRawRow[] = []
  for (const row of rows) {
    const key = keyOf(row)
    // 缺主鍵的行既無法被後續批次覆蓋、也無法在來源修復後移除；若寫進快照會永久滯留，
    // 且不同批次自 0 起算的臨時鍵會互相覆蓋。這裡只在本批次輸出（仍交由 validate.ts
    // 記行級錯誤，不靜默丟棄），但不落快照。
    if (key) keyed[key] = row
    else unkeyed.push(row)
  }
  return { keyed, unkeyed }
}

/**
 * 推算下次增量起點：取本批行更新時間的最大值（保留來源原格式字串），
 * 不早於上次的起點（防止來源時鐘回退導致重複拉全量）。
 */
function nextUpdatedSince(previous: string | null, times: string[]): string | null {
  const prevMs = previous ? Date.parse(previous) : Number.NaN
  let best: { ms: number; raw: string } | null = null
  for (const raw of times) {
    const text = raw.trim()
    if (!text) continue
    const ms = Date.parse(text)
    if (Number.isNaN(ms)) continue
    if (!best || ms > best.ms) best = { ms, raw: text }
  }
  if (!best) return previous
  if (!Number.isNaN(prevMs) && best.ms <= prevMs) return previous
  return best.raw
}

function getRawField(row: Record<string, unknown>, field: string): unknown {
  if (field in row) return row[field]
  const snake = camelToSnake(field)
  if (snake in row) return row[snake]
  const lower = field.toLowerCase()
  for (const [key, value] of Object.entries(row)) {
    if (key.toLowerCase() === lower) return value
  }
  return undefined
}

// ---------------------------------------------------------------------------
// 主流程
// ---------------------------------------------------------------------------

function resultOf(
  products: SyncRawRow[],
  departures: SyncRawRow[],
  portal: SyncRawRow[],
  hasPortal: boolean
): RawFetchResult {
  return {
    products,
    departures,
    portal,
    sourceTime: new Date().toISOString(),
    columns: {
      products: [...PRODUCT_COLUMNS],
      departures: [...DEPARTURE_COLUMNS],
      portal: hasPortal ? [...PORTAL_COLUMNS] : null
    }
  }
}

async function fetchApi(input: SyncInput): Promise<RawFetchResult> {
  const cfg = parseConfig(input.config ?? {})
  const headers = authHeaders(cfg)
  const sourceId = input.sourceId ?? null
  const hasPortal = Boolean(cfg.portalPath)

  const state = cfg.incrementalField && sourceId ? await loadState(sourceId) : null
  const lastFullMs = state?.lastFullAt ? Date.parse(state.lastFullAt) : Number.NaN
  const reconcileDue =
    !state?.snapshot ||
    Number.isNaN(lastFullMs) ||
    Date.now() - lastFullMs >= cfg.fullReconcileHours * 3600_000
  const incremental = Boolean(cfg.incrementalField && !reconcileDue && state?.updatedSince)

  const query: Record<string, string> = {}
  if (incremental && cfg.incrementalField && state?.updatedSince) {
    query[cfg.incrementalField] = state.updatedSince
  }

  const [productRaw, departureRaw, portalRaw] = await Promise.all([
    fetchCollection(cfg.productsPath, query, cfg, headers),
    fetchCollection(cfg.departuresPath, query, cfg, headers),
    cfg.portalPath ? fetchCollection(cfg.portalPath, query, cfg, headers) : Promise.resolve([])
  ])

  const productRows = productRaw.map(row => mapRow(row, PRODUCT_COLUMNS, cfg.columnMaps.products))
  const departureRows = departureRaw.map(row => mapRow(row, DEPARTURE_COLUMNS, cfg.columnMaps.departures))
  const portalRows = portalRaw.map(row => mapRow(row, PORTAL_COLUMNS, cfg.columnMaps.portal))

  // 全量模式（未配置增量欄位或無來源標識）：直接輸出本批資料
  if (!cfg.incrementalField || !sourceId) {
    return resultOf(productRows, departureRows, portalRows, hasPortal)
  }

  const nowIso = new Date().toISOString()
  const previous = incremental && state?.snapshot ? state.snapshot : null

  // 增量：把差異合併到上一份快照；全量對賬：以空快照重建。
  const merged = {
    products: mergeRows(previous?.products ?? {}, productRows, row => row.tourCode || row.productNo || ''),
    departures: mergeRows(previous?.departures ?? {}, departureRows, row => `${row.tourCode}|${row.departDate}`),
    portal: mergeRows(previous?.portal ?? {}, portalRows, row => row.tourCode || '')
  }

  const snapshot: ApiSnapshot = {
    products: merged.products.keyed,
    departures: merged.departures.keyed,
    // 來源已不再提供門戶資料（portalPath 清空）時輸出空集合，不沿用上一份快照：
    // 否則舊門戶資料會一直滯留，甚至在 portalPath 重新配置後「復活」。
    portal: hasPortal ? merged.portal.keyed : {}
  }

  // 增量起點：products / departures 取契約列 updatedAt（已由列映射容錯）；
  // portal 無此契約列，改從原始行按 updatedAtField 取值
  const times = [
    ...productRows.map(row => row.updatedAt ?? ''),
    ...departureRows.map(row => row.updatedAt ?? ''),
    ...portalRaw.map(row => toCell(getRawField(row, cfg.updatedAtField)))
  ]

  const nextState: ApiState = {
    updatedSince: nextUpdatedSince(incremental ? state?.updatedSince ?? null : null, times),
    // 增量時保留上次全量時間（對賬計時不重置）；全量時更新為本次時間
    lastFullAt: incremental && state?.lastFullAt ? state.lastFullAt : nowIso,
    snapshot
  }

  // 本次把門戶資料清空（portalPath 配置變更）：即使無差異行也要落盤，避免舊快照留存。
  const portalDropped = !hasPortal && previous !== null && Object.keys(previous.portal).length > 0

  // 增量且本次沒有任何差異行：游標 / 全量時間 / 快照與上次完全相同，跳過寫入，
  // 避免定時同步（多數輪次無變更）反覆重寫整份快照造成寫放大與行鎖競爭。
  const stateUnchanged =
    incremental && !productRows.length && !departureRows.length && !portalRows.length && !portalDropped

  return {
    ...resultOf(
      [...Object.values(snapshot.products), ...merged.products.unkeyed],
      [...Object.values(snapshot.departures), ...merged.departures.unkeyed],
      [...Object.values(snapshot.portal), ...merged.portal.unkeyed],
      hasPortal
    ),
    // 增量游標 / 全量快照延後到「投影成功」後才落盤：投影失敗（failed / rejected）時不推進狀態，
    // 下次同步會用同一 updatedSince 重拉這批差異（投影為幂等 upsert），避免漏資料或對賬計時被誤重置。
    commit: stateUnchanged ? undefined : () => saveState(sourceId, nextState)
  }
}

export const apiAdapter: SyncAdapter = {
  name: 'api',
  type: 'api',
  fetch: fetchApi
}

registerAdapter(apiAdapter)
