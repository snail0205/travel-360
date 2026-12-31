/**
 * 同步來源連線健康檢查：供「測試連接 / 測試 API 連接」使用。
 *
 * - API 來源：依 config 對已配置的端點（products / departures / portal）發只讀 GET，
 *   量測延遲與 HTTP 狀態；憑證只從 tokenEnv 指定的環境變數讀取，不回傳明文。
 * - MySQL 來源：以 LEGACY_DB_URL 只讀連線對已配置的視圖執行 `SELECT 1 … LIMIT 1`。
 * - CSV 來源：以檔案上傳為準，無需連線測試。
 *
 * 任何逾時 / 連線失敗都以 ok=false 返回（HTTP 仍為 200），由前端顯示訊息即可。
 */

import { getActiveSource, getSyncSource, type SyncSourceRow } from './settings'
import { getLegacyPool } from './mysql'
import type {
  SyncSourceType,
  SyncTestEndpointDto,
  SyncTestResultDto
} from '../../../shared/cms/sync'

const MAX_TIMEOUT_MS = 8000
const VIEW_IDENT_RE = /^[A-Za-z0-9_$]+(\.[A-Za-z0-9_$]+)?$/

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {}
}

function asText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function baseResult(
  source: SyncSourceRow | null,
  partial: Partial<SyncTestResultDto>
): SyncTestResultDto {
  return {
    ok: false,
    sourceId: source?.id ?? null,
    sourceName: source?.name ?? null,
    sourceType: (source?.type as SyncSourceType | undefined) ?? null,
    latencyMs: null,
    httpStatus: null,
    message: '尚未執行測試',
    checkedAt: new Date().toISOString(),
    endpoints: [],
    ...partial
  }
}

function fetchErrorText(err: unknown, timeoutMs: number): string {
  const e = err as { name?: string; message?: string; cause?: { code?: string; message?: string } }
  if (e?.name === 'TimeoutError' || e?.name === 'AbortError') return `請求逾時（${timeoutMs}ms）`
  const code = e?.cause?.code
  const msg = e?.cause?.message || e?.message || '未知錯誤'
  return code ? `無法連線：${code}（${msg}）` : `無法連線：${msg}`
}

async function testApiSource(source: SyncSourceRow): Promise<SyncTestResultDto> {
  const config = asRecord(source.config)
  const baseUrl = asText(config.baseUrl).replace(/\/+$/, '')
  if (!baseUrl || !/^https?:\/\//i.test(baseUrl)) {
    return baseResult(source, { message: 'API 來源尚未配置合法的 baseUrl（需為 http/https 開頭）' })
  }

  const tokenEnv = asText(config.tokenEnv)
  const token = tokenEnv ? process.env[tokenEnv] ?? '' : ''
  const authHeader = asText(config.authHeader) || 'Authorization'
  const authPrefix = 'authPrefix' in config ? asText(config.authPrefix) : 'Bearer'
  const headers: Record<string, string> = { accept: 'application/json' }
  if (token) headers[authHeader] = authPrefix ? `${authPrefix} ${token}` : token

  const rawTimeout = Number(config.timeoutMs)
  const timeoutMs = Number.isFinite(rawTimeout) && rawTimeout > 0 ? Math.min(MAX_TIMEOUT_MS, rawTimeout) : MAX_TIMEOUT_MS

  const defs: { path: string; label: string }[] = [
    { path: asText(config.productsPath) || '/products', label: '旅遊產品主資料' },
    { path: asText(config.departuresPath) || '/departures', label: '團期與 HKD 報價' }
  ]
  const portalPath = asText(config.portalPath)
  if (portalPath) defs.push({ path: portalPath, label: '門戶詳情' })

  const endpoints: SyncTestEndpointDto[] = []
  for (const def of defs) {
    const url = `${baseUrl}${def.path.startsWith('/') ? def.path : `/${def.path}`}`
    const started = Date.now()
    try {
      const res = await fetch(url, {
        method: 'GET',
        headers,
        redirect: 'follow',
        signal: AbortSignal.timeout(timeoutMs)
      })
      const latencyMs = Date.now() - started
      // 只關心狀態與延遲，主動釋放回應主體避免拉取大資料
      await res.body?.cancel().catch(() => undefined)
      endpoints.push({
        method: 'GET',
        path: def.path,
        label: def.label,
        ok: res.ok,
        httpStatus: res.status,
        latencyMs,
        message: res.ok ? `HTTP ${res.status}` : `HTTP ${res.status} ${res.statusText || ''}`.trim()
      })
    } catch (err) {
      endpoints.push({
        method: 'GET',
        path: def.path,
        label: def.label,
        ok: false,
        httpStatus: null,
        latencyMs: Date.now() - started,
        message: fetchErrorText(err, timeoutMs)
      })
    }
  }

  const ok = endpoints.length > 0 && endpoints.every(e => e.ok)
  const failed = endpoints.filter(e => !e.ok).length
  return baseResult(source, {
    ok,
    latencyMs: endpoints[0]?.latencyMs ?? null,
    httpStatus: endpoints[0]?.httpStatus ?? null,
    endpoints,
    message: ok
      ? `連線正常：${endpoints.length} 個端點響應正常`
      : `連線異常：${failed} / ${endpoints.length} 個端點失敗`
  })
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(Object.assign(new Error('timeout'), { name: 'TimeoutError' })), ms)
  })
  return Promise.race([promise, timeout]).finally(() => {
    if (timer) clearTimeout(timer)
  }) as Promise<T>
}

async function testMysqlSource(source: SyncSourceRow): Promise<SyncTestResultDto> {
  const config = asRecord(source.config)
  const defs: { view: string | null; label: string }[] = []
  const productsView = asText(config.productsView)
  const departuresView = asText(config.departuresView)
  const portalView = asText(config.portalView)
  if (productsView) defs.push({ view: productsView, label: '旅遊產品主資料' })
  if (departuresView) defs.push({ view: departuresView, label: '團期與 HKD 報價' })
  if (portalView) defs.push({ view: portalView, label: '門戶詳情' })
  if (!defs.length) defs.push({ view: null, label: '只讀連線（SELECT 1）' })

  let pool: ReturnType<typeof getLegacyPool>
  try {
    pool = getLegacyPool()
  } catch (err) {
    return baseResult(source, { message: err instanceof Error ? err.message : '老系統只讀連線不可用' })
  }

  const endpoints: SyncTestEndpointDto[] = []
  for (const def of defs) {
    const started = Date.now()
    if (def.view && !VIEW_IDENT_RE.test(def.view)) {
      endpoints.push({
        method: 'SQL',
        path: def.view,
        label: def.label,
        ok: false,
        httpStatus: null,
        latencyMs: null,
        message: '視圖名只能為字母、數字、_、$（可帶 schema 前綴）'
      })
      continue
    }
    const sql = def.view ? `SELECT 1 FROM ${def.view} LIMIT 1` : 'SELECT 1'
    try {
      await withTimeout(pool.query(sql), MAX_TIMEOUT_MS)
      endpoints.push({
        method: 'SQL',
        path: def.view ? `${def.view}` : 'SELECT 1',
        label: def.label,
        ok: true,
        httpStatus: null,
        latencyMs: Date.now() - started,
        message: '查詢成功'
      })
    } catch (err) {
      endpoints.push({
        method: 'SQL',
        path: def.view ?? 'SELECT 1',
        label: def.label,
        ok: false,
        httpStatus: null,
        latencyMs: Date.now() - started,
        message: err instanceof Error ? `查詢失敗：${err.message}` : '查詢失敗'
      })
    }
  }

  const ok = endpoints.length > 0 && endpoints.every(e => e.ok)
  const failed = endpoints.filter(e => !e.ok).length
  return baseResult(source, {
    ok,
    latencyMs: endpoints[0]?.latencyMs ?? null,
    endpoints,
    message: ok
      ? `MySQL 只讀連線正常：${endpoints.length} 個檢查通過`
      : `MySQL 連線檢查失敗：${failed} / ${endpoints.length} 項異常`
  })
}

export async function testSourceConnection(sourceId?: string | null): Promise<SyncTestResultDto> {
  const source = sourceId ? await getSyncSource(sourceId) : await getActiveSource()
  if (!source) {
    return baseResult(null, { message: '尚未配置啟用中的同步來源' })
  }
  if (source.type === 'csv') {
    return baseResult(source, {
      ok: true,
      message: 'CSV 來源以檔案上傳導入，無需外部連線測試'
    })
  }
  if (source.type === 'api') return testApiSource(source)
  if (source.type === 'mysql') return testMysqlSource(source)
  return baseResult(source, { message: `不支援的來源類型：${source.type}` })
}
