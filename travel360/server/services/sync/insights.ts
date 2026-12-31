/**
 * 同步中心「洞察」查詢彙整：供總覽、異常與衝突、數據映射、數據同步頁使用。
 *
 * 原則：所有數字都直接由真實資料計算（tours / tour_departures / product_type_mappings /
 * branches / sync_runs / sync_sources），不寫死示例資料；沒有資料時回傳 0 與空陣列，
 * 由前端顯示對應的空狀態。
 */

import { and, asc, desc, eq, inArray, isNotNull, isNull, like, or, sql } from 'drizzle-orm'
import { getDb } from '../../db/client'
import {
  branches,
  productTypeMappings,
  syncRuns,
  syncSources,
  taxonomies,
  tourDepartures,
  tourMarketing,
  tours
} from '../../db/schema'
import { listProductTypeMappings } from '../../repositories/taxonomy'
import { listRuns } from './stage'
import { listSyncSources, type SyncSourceRow } from './settings'
import type { RowIssue } from './validate'
import type {
  SyncConnectionInfoDto,
  SyncDataTypeRowDto,
  SyncErrorItemDto,
  SyncErrorStatsDto,
  SyncMappingSummaryDto,
  SyncOverviewDto,
  SyncProductListDto,
  SyncProductRowDto,
  SyncSourceType
} from '../../../shared/cms/sync'

// ---------------------------------------------------------------------------
// 小工具
// ---------------------------------------------------------------------------

function iso(value: Date | string | null | undefined): string | null {
  if (!value) return null
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value.toISOString()
  return value
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {}
}

function asText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function describeMinutes(minutes: number | null | undefined): string {
  if (!minutes || minutes <= 0) return '—'
  if (minutes < 60) return `${minutes} 分鐘`
  if (minutes < 1440) return `${Math.round(minutes / 60)} 小時`
  return `${Math.round(minutes / 1440)} 天`
}

function isDue(source: SyncSourceRow, now = Date.now()): boolean {
  if (!source.enabled || source.type === 'csv') return false
  if (!source.frequencyMinutes || source.frequencyMinutes <= 0) return false
  if (!source.lastSuccessAt) return true
  const last = new Date(source.lastSuccessAt).getTime()
  if (Number.isNaN(last)) return true
  return now - last >= source.frequencyMinutes * 60_000
}

function endpointOf(source: SyncSourceRow): string {
  const config = asRecord(source.config)
  if (source.type === 'api') {
    const base = asText(config.baseUrl).replace(/\/+$/, '')
    if (!base) return '未配置 baseUrl'
    const path = asText(config.productsPath) || '/products'
    return `${base}${path.startsWith('/') ? path : `/${path}`}`
  }
  if (source.type === 'mysql') {
    const view = asText(config.productsView)
    return view ? `MySQL 只讀視圖 · ${view}` : 'MySQL 只讀視圖（未配置）'
  }
  return 'CSV 檔案導入（後台上傳）'
}

function authInfoOf(source: SyncSourceRow): { label: string; ok: boolean } {
  const config = asRecord(source.config)
  if (source.type === 'api') {
    const tokenEnv = asText(config.tokenEnv)
    if (!tokenEnv) return { label: '未指定憑證環境變數（依接口要求決定是否免鑑權）', ok: true }
    const configured = Boolean(process.env[tokenEnv])
    return {
      label: configured ? `Bearer Token 已配置（環境變數 ${tokenEnv}）` : `環境變數 ${tokenEnv} 尚未配置`,
      ok: configured
    }
  }
  if (source.type === 'mysql') {
    const configured = Boolean(process.env.LEGACY_DB_URL)
    return {
      label: configured ? '只讀連線已配置（LEGACY_DB_URL）' : '未配置老系統只讀連線（LEGACY_DB_URL）',
      ok: configured
    }
  }
  return { label: '檔案上傳（無需外部憑證）', ok: true }
}

/** 同步失敗 / 拒絕 / 帶校驗問題的最近運行（帶出 sourceName 與 errorDetail） */
interface RunIssueRow {
  id: number
  sourceId: string | null
  sourceName: string | null
  status: string
  errorSummary: string | null
  errorDetail: unknown
  startedAt: Date | null
}

async function loadErrorRuns(): Promise<RunIssueRow[]> {
  const rows = await getDb()
    .select({
      id: syncRuns.id,
      sourceId: syncRuns.sourceId,
      sourceName: syncSources.name,
      status: syncRuns.status,
      errorSummary: syncRuns.errorSummary,
      errorDetail: syncRuns.errorDetail,
      startedAt: syncRuns.startedAt
    })
    .from(syncRuns)
    .leftJoin(syncSources, eq(syncSources.id, syncRuns.sourceId))
    .where(or(eq(syncRuns.status, 'failed'), eq(syncRuns.status, 'rejected'), isNotNull(syncRuns.errorDetail)))
    .orderBy(desc(syncRuns.startedAt), desc(syncRuns.id))
    .limit(20)
  return rows
}

// ---------------------------------------------------------------------------
// 異常與衝突
// ---------------------------------------------------------------------------

const ISSUE_LIMIT_PER_RUN = 20
const ERROR_TOTAL_LIMIT = 200

function buildRunLevelError(run: RunIssueRow): SyncErrorItemDto {
  const rejected = run.status === 'rejected'
  const detailObj = run.errorDetail
  const detailText =
    detailObj === null || detailObj === undefined
      ? '本次運行未提供額外明細。'
      : typeof detailObj === 'string'
        ? detailObj
        : JSON.stringify(detailObj, null, 2).slice(0, 1200)
  return {
    id: `run:${run.id}`,
    kind: 'run',
    level: rejected ? 'warning' : 'critical',
    type: rejected ? '同步已拒絕' : '同步失敗',
    code: `RUN-${run.id}`,
    title: run.errorSummary || (rejected ? '同步被下架保護或契約校驗拒絕' : '同步執行失敗'),
    message: run.errorSummary || '同步執行失敗，未寫入任何投影變更。',
    detail: `來源：${run.sourceName || '—'} · 開始時間：${run.startedAt ? iso(run.startedAt) : '—'}\n${detailText}`,
    suggestion: rejected
      ? '請確認來源端資料是否異常驟降，或到「同步設置」調整下架保護閾值後重試拉取。'
      : '請檢查來源連線 / 憑證配置，修正後重新觸發同步。',
    sourceId: run.sourceId,
    runId: run.id,
    target: 'logs'
  }
}

function buildIssueErrors(run: RunIssueRow, issues: RowIssue[]): SyncErrorItemDto[] {
  return issues.slice(0, ISSUE_LIMIT_PER_RUN).map((rawIssue, index) => {
    const issue = asRecord(rawIssue)
    const level = String(issue.level) === 'error' ? 'critical' : 'warning'
    const entity = asText(issue.entity) || 'row'
    const rowNo = Number(issue.rowNo) || 0
    const field = asText(issue.field)
    const message = asText(issue.message) || '資料未通過校驗'
    const entityLabel = entity === 'product' ? '產品' : entity === 'departure' ? '團期' : entity === 'portal' ? '門戶詳情' : entity
    return {
      id: `run:${run.id}:issue:${index}`,
      kind: 'validation' as const,
      level: level as 'critical' | 'warning',
      type: '數據校驗攔截',
      code: `RUN-${run.id} · 第 ${rowNo} 行`,
      title: `${entityLabel}第 ${rowNo} 行校驗未通過：${field ? `${field} ` : ''}${message}`,
      message,
      detail: `來源：${run.sourceName || '—'}；類型：${entityLabel}；行號：${rowNo}${field ? `；欄位：${field}` : ''}。該行已被校驗器攔截，未寫入投影。`,
      suggestion: '請在來源系統修正該行資料後重新同步。',
      sourceId: run.sourceId,
      runId: run.id,
      target: 'logs' as const
    }
  })
}

/** 彙整目前所有「需關注異常」：未映射產品類型 + 失敗/拒絕運行 + 最近運行校驗問題 */
export async function collectSyncErrors(): Promise<SyncErrorItemDto[]> {
  const db = getDb()
  const [typeRows, mappings, runs] = await Promise.all([
    db
      .select({ productType: tours.productType, n: sql<number>`count(*)` })
      .from(tours)
      .where(and(isNull(tours.removedAt), isNotNull(tours.productType)))
      .groupBy(tours.productType),
    db
      .select({ sourceValue: productTypeMappings.sourceValue, enabled: productTypeMappings.enabled })
      .from(productTypeMappings),
    loadErrorRuns()
  ])

  const errors: SyncErrorItemDto[] = []
  const mapped = new Set(mappings.filter(m => m.enabled).map(m => m.sourceValue))

  for (const row of typeRows) {
    const productType = asText(row.productType)
    if (!productType || mapped.has(productType)) continue
    const count = Number(row.n) || 0
    if (count <= 0) continue
    errors.push({
      id: `mapping:${productType}`,
      kind: 'mapping',
      level: 'critical',
      type: '字段映射異常',
      code: productType,
      title: `字段映射異常：來源產品類型「${productType}」未匹配`,
      message: `來源產品類型「${productType}」尚未在 CMS 建立網站分類映射（影響 ${count} 個產品）`,
      detail: `來源產品類型「${productType}」尚未在 T360 CMS「數據映射」綁定目標網站分類；未映射的產品不會進入前台分類列表與篩選。`,
      suggestion: `前往「數據映射」為 ${productType} 指定對應的網站分類。`,
      sourceId: null,
      runId: null,
      target: 'mapping'
    })
  }

  for (const run of runs) {
    if (run.status === 'failed' || run.status === 'rejected') {
      errors.push(buildRunLevelError(run))
      continue
    }
    const issues = Array.isArray(run.errorDetail) ? (run.errorDetail as RowIssue[]) : []
    if (issues.length) errors.push(...buildIssueErrors(run, issues))
  }

  errors.sort((a, b) => (a.level === b.level ? 0 : a.level === 'critical' ? -1 : 1))
  return errors.slice(0, ERROR_TOTAL_LIMIT)
}

export function summarizeSyncErrors(items: SyncErrorItemDto[]): SyncErrorStatsDto {
  return {
    total: items.length,
    critical: items.filter(i => i.level === 'critical').length,
    warning: items.filter(i => i.level === 'warning').length,
    mapping: items.filter(i => i.kind === 'mapping').length,
    validation: items.filter(i => i.kind === 'validation').length,
    run: items.filter(i => i.kind === 'run').length
  }
}

// ---------------------------------------------------------------------------
// 總覽
// ---------------------------------------------------------------------------

function buildConnection(source: SyncSourceRow | null): SyncConnectionInfoDto {
  if (!source) {
    return {
      status: 'unconfigured',
      statusLabel: '未配置',
      sourceId: null,
      sourceName: null,
      sourceType: null,
      endpoint: null,
      lastSuccessAt: null,
      lastStatus: null,
      authLabel: '尚未配置啟用中的同步來源',
      authOk: false,
      maskedConfig: {}
    }
  }
  const auth = authInfoOf(source)
  let status: SyncConnectionInfoDto['status'] = 'idle'
  let statusLabel = '待首次同步'
  if (source.lastStatus === 'success') {
    status = 'connected'
    statusLabel = '正常'
  } else if (source.lastStatus === 'failed') {
    status = 'error'
    statusLabel = '連線異常'
  } else if (source.lastStatus === 'rejected') {
    status = 'error'
    statusLabel = '同步已拒絕'
  }
  return {
    status,
    statusLabel,
    sourceId: source.id,
    sourceName: source.name,
    sourceType: source.type as SyncSourceType,
    endpoint: endpointOf(source),
    lastSuccessAt: source.lastSuccessAt,
    lastStatus: source.lastStatus,
    authLabel: auth.label,
    authOk: auth.ok,
    maskedConfig: source.maskedConfig
  }
}

const DEFAULT_SOURCE_VIEW = { products: '/products', departures: '/departures' }

function dataTypeRows(input: {
  source: SyncSourceRow | null
  tours: number
  departures: number
  mappings: number
  branches: number
  unmapped: number
}): SyncDataTypeRowDto[] {
  const { source, tours: tourCount, departures: departureCount, mappings, branches: branchCount, unmapped } = input
  const config = asRecord(source?.config)
  const lastSyncAt = source?.lastSuccessAt ?? null
  const sourceType = source?.type ?? null

  let productsSource = 'CMS 本地資料'
  let departuresSource = 'CMS 本地資料'
  if (sourceType === 'api') {
    const base = asText(config.baseUrl).replace(/\/+$/, '')
    const productsPath = asText(config.productsPath) || DEFAULT_SOURCE_VIEW.products
    const departuresPath = asText(config.departuresPath) || DEFAULT_SOURCE_VIEW.departures
    const prefix = base ? base : ''
    productsSource = `${prefix}${productsPath}`
    departuresSource = `${prefix}${departuresPath}`
  } else if (sourceType === 'mysql') {
    productsSource = asText(config.productsView) || 'MySQL 視圖（未配置）'
    departuresSource = asText(config.departuresView) || 'MySQL 視圖（未配置）'
  } else if (sourceType === 'csv') {
    productsSource = 'CSV products.csv'
    departuresSource = 'CSV departures.csv'
  }

  const connectionOk = source?.lastStatus === 'success' || source?.lastStatus === null
  const syncStatus: SyncDataTypeRowDto['status'] = source && source.lastStatus && source.lastStatus !== 'success' ? 'warn' : 'ok'
  const syncStatusLabel =
    source && source.lastStatus && source.lastStatus !== 'success' ? '上次同步異常' : lastSyncAt ? '正常' : '待首次同步'

  return [
    {
      key: 'tours',
      label: '旅遊產品',
      source: productsSource,
      direction: '來源 → CMS（只讀核心欄位）',
      count: tourCount,
      lastSyncAt,
      status: connectionOk ? syncStatus : 'warn',
      statusLabel: syncStatusLabel,
      actionType: 'sync',
      actionHref: '/admin/system/sync/data-sync'
    },
    {
      key: 'departures',
      label: '產品團期與價格',
      source: departuresSource,
      direction: '來源 → CMS（團期 / HKD 報價 / 出發地）',
      count: departureCount,
      lastSyncAt,
      status: connectionOk ? syncStatus : 'warn',
      statusLabel: syncStatusLabel,
      actionType: 'sync',
      actionHref: '/admin/system/sync/data-sync'
    },
    {
      key: 'mappings',
      label: '產品分類映射',
      source: 'CMS product_type_mappings',
      direction: '運營人工映射（即時生效）',
      count: mappings,
      lastSyncAt: null,
      status: unmapped > 0 ? 'warn' : 'ok',
      statusLabel: unmapped > 0 ? `${unmapped} 項未映射` : '全部已映射',
      actionType: 'mapping',
      actionHref: '/admin/system/sync/mapping'
    },
    {
      key: 'branches',
      label: '分行與門店資料',
      source: 'CMS 本地內容（未接入同步）',
      direction: '本地維護',
      count: branchCount,
      lastSyncAt: null,
      status: 'idle',
      statusLabel: '本地維護',
      actionType: 'branches',
      actionHref: '/admin/content/branches'
    }
  ]
}

export async function getSyncOverview(): Promise<SyncOverviewDto> {
  const db = getDb()
  const [sources, recentRes, errorItems, tourCountRows, departureCountRows, mappingCountRows, branchCountRows, failedCountRows] =
    await Promise.all([
      listSyncSources(),
      listRuns({ page: 1, pageSize: 5 }),
      collectSyncErrors(),
      db.select({ n: sql<number>`count(*)` }).from(tours).where(isNull(tours.removedAt)),
      db.select({ n: sql<number>`count(*)` }).from(tourDepartures).where(isNull(tourDepartures.removedAt)),
      db
        .select({ n: sql<number>`count(*)` })
        .from(productTypeMappings)
        .where(eq(productTypeMappings.enabled, true)),
      db
        .select({ n: sql<number>`count(*)` })
        .from(branches)
        .where(and(eq(branches.status, 'published'), isNull(branches.archivedAt))),
      db
        .select({ n: sql<number>`count(*)` })
        .from(syncRuns)
        .where(inArray(syncRuns.status, ['failed', 'rejected']))
    ])

  const schedulable = sources.filter(s => s.enabled && s.type !== 'csv')
  const enabled = sources.filter(s => s.enabled)
  const activeSource = schedulable[0] ?? enabled[0] ?? null

  const tourCount = Number(tourCountRows[0]?.n ?? 0)
  const departureCount = Number(departureCountRows[0]?.n ?? 0)
  const mappingCount = Number(mappingCountRows[0]?.n ?? 0)
  const branchCount = Number(branchCountRows[0]?.n ?? 0)
  const failedCount = Number(failedCountRows[0]?.n ?? 0)

  const errorStats = summarizeSyncErrors(errorItems)
  const dueSources = schedulable.filter(s => isDue(s))
  const frequency = activeSource?.frequencyMinutes ?? null
  const nextDueAt =
    activeSource?.lastSuccessAt && frequency
      ? new Date(new Date(activeSource.lastSuccessAt).getTime() + frequency * 60_000).toISOString()
      : null

  return {
    connection: buildConnection(activeSource),
    activeSource,
    kpis: {
      syncedTotal: tourCount + departureCount + mappingCount,
      tours: tourCount,
      departures: departureCount,
      mappings: mappingCount,
      pendingDue: dueSources.length,
      pendingHint: dueSources.length
        ? `${dueSources.length} 個來源已到同步時間`
        : schedulable.length
          ? '所有啟用來源均為最新'
          : '尚未配置定時同步來源',
      failedCount,
      errorStats
    },
    dataTypes: dataTypeRows({
      source: activeSource,
      tours: tourCount,
      departures: departureCount,
      mappings: mappingCount,
      branches: branchCount,
      unmapped: errorStats.mapping
    }),
    recentRuns: recentRes.items,
    errors: errorItems.slice(0, 10),
    schedule: {
      modeLabel: frequency ? `定時自動（每 ${describeMinutes(frequency)}）+ 手動觸發` : '手動觸發',
      frequencyMinutes: frequency,
      nextDueAt
    }
  }
}

// ---------------------------------------------------------------------------
// 數據同步：已同步產品列表（業務欄位只讀 + CMS 展示狀態）
// ---------------------------------------------------------------------------

export async function listSyncProducts(params: { q?: string; page?: number; pageSize?: number }): Promise<SyncProductListDto> {
  const db = getDb()
  const page = Math.max(1, params.page ?? 1)
  const pageSize = Math.min(100, Math.max(1, params.pageSize ?? 15))
  const keyword = (params.q ?? '').trim()

  const where = keyword
    ? or(
        like(tours.name, `%${keyword}%`),
        like(tours.productNo, `%${keyword}%`),
        like(tours.tourCode, `%${keyword}%`)
      )
    : undefined

  const [rows, counted, categoryRows] = await Promise.all([
    db
      .select({
        tourCode: tours.tourCode,
        productNo: tours.productNo,
        name: tours.name,
        categoryKey: tours.categoryKey,
        isVisible: tours.isVisible,
        removedAt: tours.removedAt,
        source: tours.source,
        syncedAt: tours.syncedAt,
        sourceUpdatedAt: tours.sourceUpdatedAt
      })
      .from(tours)
      .where(where)
      .orderBy(asc(tours.tourCode))
      .limit(pageSize)
      .offset((page - 1) * pageSize),
    db.select({ n: sql<number>`count(*)` }).from(tours).where(where),
    db
      .select({ key: taxonomies.key, name: taxonomies.name })
      .from(taxonomies)
      .where(eq(taxonomies.type, 'website_category'))
  ])

  const codes = rows.map(r => r.tourCode)
  const [priceRows, marketingRows] = codes.length
    ? await Promise.all([
        db
          .select({
            tourCode: tourDepartures.tourCode,
            displayPriceCents: tourDepartures.displayPriceCents,
            currency: tourDepartures.currency
          })
          .from(tourDepartures)
          .where(and(inArray(tourDepartures.tourCode, codes), isNull(tourDepartures.removedAt), isNotNull(tourDepartures.displayPriceCents))),
        db.select({ tourCode: tourMarketing.tourCode }).from(tourMarketing).where(inArray(tourMarketing.tourCode, codes))
      ])
    : [[], []]

  const minPrice = new Map<string, number>()
  const currency = new Map<string, string>()
  for (const p of priceRows) {
    const cents = p.displayPriceCents
    if (cents === null || cents === undefined) continue
    const current = minPrice.get(p.tourCode)
    if (current === undefined || cents < current) minPrice.set(p.tourCode, cents)
    if (p.currency && !currency.has(p.tourCode)) currency.set(p.tourCode, p.currency)
  }
  const marketingSet = new Set(marketingRows.map(m => m.tourCode))
  const categoryName = new Map(categoryRows.map(c => [c.key, c.name]))

  const items: SyncProductRowDto[] = rows.map(row => ({
    tourCode: row.tourCode,
    productNo: row.productNo,
    name: row.name,
    categoryKey: row.categoryKey,
    categoryName: row.categoryKey ? (categoryName.get(row.categoryKey) ?? row.categoryKey) : null,
    minPriceCents: minPrice.get(row.tourCode) ?? null,
    currency: currency.get(row.tourCode) ?? (minPrice.has(row.tourCode) ? 'HKD' : null),
    isVisible: row.isVisible,
    removed: row.removedAt !== null,
    source: row.source,
    syncedAt: iso(row.syncedAt),
    sourceUpdatedAt: iso(row.sourceUpdatedAt),
    hasMarketing: marketingSet.has(row.tourCode)
  }))

  return { items, total: Number(counted[0]?.n ?? 0), page, pageSize }
}

// ---------------------------------------------------------------------------
// 數據映射：現有映射 + 未映射產品類型
// ---------------------------------------------------------------------------

export async function getMappingSummary(): Promise<SyncMappingSummaryDto> {
  const db = getDb()
  const [list, typeRows] = await Promise.all([
    listProductTypeMappings(),
    db
      .select({ productType: tours.productType, n: sql<number>`count(*)` })
      .from(tours)
      .where(and(isNull(tours.removedAt), isNotNull(tours.productType)))
      .groupBy(tours.productType)
  ])

  const mappedKeys = new Set(list.items.filter(m => m.enabled).map(m => m.sourceValue))
  const unmapped = typeRows
    .map(row => ({ productType: asText(row.productType), count: Number(row.n) || 0 }))
    .filter(row => row.productType && row.count > 0 && !mappedKeys.has(row.productType))
    .sort((a, b) => b.count - a.count)

  return {
    items: list.items,
    categories: list.categories,
    unmapped,
    totals: {
      mapped: list.items.length,
      enabled: list.items.filter(m => m.enabled).length,
      unmapped: unmapped.length,
      tourCount: list.items.reduce((sum, item) => sum + item.tourCount, 0)
    }
  }
}
