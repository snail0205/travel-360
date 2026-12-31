/**
 * 暫存與差異預覽（方案 §8.3 步驟 ①③）。
 *
 * - sync_runs：每次同步一行，記錄觸發方式 / 狀態 / 計數 / 錯誤摘要與明細
 * - sync_imports + sync_stage_rows：CSV 流程逐行保留原始 payload，供預覽與確認導入
 *
 * 差異預覽在提交前展示「新增 / 更新 / 下架 / 失敗」計數與前 50 條樣例，
 * 讓運營在確認導入前看清影響面。
 */

import { and, desc, eq, isNull, sql, type SQL } from 'drizzle-orm'
import { getDb } from '../../db/client'
import { syncImports, syncRuns, syncSources, syncStageRows, tourDepartures, tours } from '../../db/schema'
import type { DepartureRecord, PortalRecord, ProductRecord, RowIssue } from './validate'

export type StageEntity = 'product' | 'departure' | 'portal'
export type StageStatus = 'ok' | 'warning' | 'error'

export interface StageRowDraft {
  entity: StageEntity
  rowNo: number
  payload: unknown
  status: StageStatus
  errors: RowIssue[]
}

// ---------------------------------------------------------------------------
// sync_runs
// ---------------------------------------------------------------------------

export interface CreateRunInput {
  sourceId: string | null
  triggerMode: 'manual' | 'schedule'
  operatorId?: string | null
}

export async function createRun(input: CreateRunInput): Promise<number> {
  const [result] = await getDb().insert(syncRuns).values({
    sourceId: input.sourceId,
    triggerMode: input.triggerMode,
    status: 'running',
    startedAt: new Date(),
    operatorId: input.operatorId ?? null
  })
  return Number(result.insertId)
}

export interface FinishRunInput {
  status: 'success' | 'failed' | 'rejected'
  startedAt: number
  readCount?: number
  inserted?: number
  updated?: number
  removed?: number
  failed?: number
  errorSummary?: string | null
  errorDetail?: unknown
}

export async function finishRun(runId: number, input: FinishRunInput): Promise<void> {
  await getDb()
    .update(syncRuns)
    .set({
      status: input.status,
      finishedAt: new Date(),
      durationMs: Date.now() - input.startedAt,
      readCount: input.readCount ?? 0,
      inserted: input.inserted ?? 0,
      updated: input.updated ?? 0,
      removed: input.removed ?? 0,
      failed: input.failed ?? 0,
      errorSummary: input.errorSummary ?? null,
      errorDetail: (input.errorDetail ?? null) as never
    })
    .where(eq(syncRuns.id, runId))
}

/** 某來源是否有進行中的同步（方案：已有 running 時新觸發返回 409） */
export async function countRunningRuns(sourceId: string | null): Promise<number> {
  const rows = await getDb()
    .select({ n: sql<number>`count(*)` })
    .from(syncRuns)
    .where(
      sourceId
        ? and(eq(syncRuns.status, 'running'), eq(syncRuns.sourceId, sourceId))
        : eq(syncRuns.status, 'running')
    )
  return Number(rows[0]?.n ?? 0)
}

// ---------------------------------------------------------------------------
// sync_imports + sync_stage_rows
// ---------------------------------------------------------------------------

export function buildStageRows(input: {
  raw: { products: unknown[]; departures: unknown[]; portal: unknown[] }
  products: ProductRecord[]
  departures: DepartureRecord[]
  portals: PortalRecord[]
  issues: RowIssue[]
}): StageRowDraft[] {
  const issuesByKey = new Map<string, RowIssue[]>()
  for (const issue of input.issues) {
    const key = `${issue.entity}:${issue.rowNo}`
    const list = issuesByKey.get(key) ?? []
    list.push(issue)
    issuesByKey.set(key, list)
  }
  const statusOf = (entity: StageEntity, rowNo: number): StageStatus => {
    const list = issuesByKey.get(`${entity}:${rowNo}`) ?? []
    if (list.some(i => i.level === 'error')) return 'error'
    if (list.length) return 'warning'
    return 'ok'
  }

  const rows: StageRowDraft[] = []
  const productByRow = new Map(input.products.map(p => [p.rowNo, p]))
  const departureByRow = new Map(input.departures.map(d => [d.rowNo, d]))
  const portalByRow = new Map(input.portals.map(p => [p.rowNo, p]))

  input.raw.products.forEach((raw, idx) => {
    const rowNo = idx + 2
    rows.push({
      entity: 'product',
      rowNo,
      payload: productByRow.get(rowNo) ?? { raw },
      status: statusOf('product', rowNo),
      errors: issuesByKey.get(`product:${rowNo}`) ?? []
    })
  })
  input.raw.departures.forEach((raw, idx) => {
    const rowNo = idx + 2
    rows.push({
      entity: 'departure',
      rowNo,
      payload: departureByRow.get(rowNo) ?? { raw },
      status: statusOf('departure', rowNo),
      errors: issuesByKey.get(`departure:${rowNo}`) ?? []
    })
  })
  input.raw.portal.forEach((raw, idx) => {
    const rowNo = idx + 2
    rows.push({
      entity: 'portal',
      rowNo,
      payload: portalByRow.get(rowNo) ?? { raw },
      status: statusOf('portal', rowNo),
      errors: issuesByKey.get(`portal:${rowNo}`) ?? []
    })
  })

  return rows
}

export interface CreateImportInput {
  sourceId: string | null
  runId: number | null
  filename: string | null
  fileKey?: string | null
  columns: Record<string, unknown>
  uploadedBy?: string | null
  rows: StageRowDraft[]
}

export async function createImport(input: CreateImportInput): Promise<number> {
  const db = getDb()
  const [result] = await db.insert(syncImports).values({
    sourceId: input.sourceId,
    runId: input.runId,
    filename: input.filename,
    fileKey: input.fileKey ?? null,
    columns: input.columns as never,
    rowCount: input.rows.length,
    status: 'previewed',
    uploadedBy: input.uploadedBy ?? null
  })
  const importId = Number(result.insertId)

  for (let i = 0; i < input.rows.length; i += 200) {
    const part = input.rows.slice(i, i + 200)
    await db.insert(syncStageRows).values(
      part.map(row => ({
        importId,
        entity: row.entity,
        rowNo: row.rowNo,
        payload: row.payload as never,
        status: row.status,
        errors: row.errors as never
      }))
    )
  }
  return importId
}

export interface ImportRow {
  id: number
  entity: StageEntity
  rowNo: number
  payload: unknown
  status: string
  errors: RowIssue[]
}

export async function loadImportRows(importId: number): Promise<ImportRow[]> {
  const rows = await getDb()
    .select()
    .from(syncStageRows)
    .where(eq(syncStageRows.importId, importId))
    .orderBy(syncStageRows.entity, syncStageRows.rowNo)
  return rows.map(r => ({
    id: r.id,
    entity: r.entity as StageEntity,
    rowNo: r.rowNo,
    payload: r.payload,
    status: r.status,
    errors: (Array.isArray(r.errors) ? r.errors : []) as RowIssue[]
  }))
}

export interface ImportMeta {
  id: number
  sourceId: string | null
  runId: number | null
  filename: string | null
  columns: Record<string, unknown>
  rowCount: number
  status: string
  uploadedBy: string | null
  createdAt: string | null
}

export async function loadImportMeta(importId: number): Promise<ImportMeta | null> {
  const rows = await getDb().select().from(syncImports).where(eq(syncImports.id, importId)).limit(1)
  const row = rows[0]
  if (!row) return null
  return {
    id: row.id,
    sourceId: row.sourceId,
    runId: row.runId,
    filename: row.filename,
    columns: (row.columns && typeof row.columns === 'object' ? row.columns : {}) as Record<string, unknown>,
    rowCount: row.rowCount,
    status: row.status,
    uploadedBy: row.uploadedBy,
    createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : null
  }
}

export async function markImportStatus(importId: number, status: 'previewed' | 'committed' | 'rejected'): Promise<void> {
  await getDb().update(syncImports).set({ status }).where(eq(syncImports.id, importId))
}

/** 確認導入時，把 import 綁定到本次 sync_run（預覽階段尚未建立 run） */
export async function attachImportRun(importId: number, runId: number): Promise<void> {
  await getDb().update(syncImports).set({ runId }).where(eq(syncImports.id, importId))
}

// ---------------------------------------------------------------------------
// 差異預覽
// ---------------------------------------------------------------------------

export interface DiffSample {
  entity: StageEntity
  key: string
  change: 'insert' | 'update' | 'remove'
  before: Record<string, unknown> | null
  after: Record<string, unknown> | null
}

export interface DiffSummary {
  products: { insert: number; update: number; remove: number; unchanged: number }
  departures: { insert: number; update: number; remove: number; unchanged: number }
  samples: DiffSample[]
  sampleTotal: number
}

const SAMPLE_LIMIT = 50

function pickProductFields(record: ProductRecord): Record<string, unknown> {
  return {
    name: record.name,
    productNo: record.productNo,
    productStatusCode: record.productStatusCode,
    saleStatusCode: record.saleStatusCode
  }
}

function pickDepartureFields(record: DepartureRecord): Record<string, unknown> {
  return {
    adultCents: record.adultCents,
    displayPriceCents: record.displayPriceCents,
    statusCode: record.statusCode,
    minPax: record.minPax,
    bookedPax: record.bookedPax
  }
}

function emptyBucket() {
  return { insert: 0, update: 0, remove: 0, unchanged: 0 }
}

export async function diffPreview(
  products: ProductRecord[],
  departures: DepartureRecord[]
): Promise<DiffSummary> {
  const db = getDb()
  const [existingTours, existingDepartures] = await Promise.all([
    db
      .select({
        tourCode: tours.tourCode,
        name: tours.name,
        productNo: tours.productNo,
        productStatusCode: tours.productStatusCode,
        saleStatusCode: tours.saleStatusCode
      })
      .from(tours)
      .where(isNull(tours.removedAt)),
    db
      .select({
        tourCode: tourDepartures.tourCode,
        departDate: tourDepartures.departDate,
        adultCents: tourDepartures.adultCents,
        displayPriceCents: tourDepartures.displayPriceCents,
        statusCode: tourDepartures.statusCode,
        minPax: tourDepartures.minPax,
        bookedPax: tourDepartures.bookedPax
      })
      .from(tourDepartures)
      .where(isNull(tourDepartures.removedAt))
  ])

  const productBucket = emptyBucket()
  const departureBucket = emptyBucket()
  const samples: DiffSample[] = []
  const addSample = (s: DiffSample) => {
    if (samples.length < SAMPLE_LIMIT) samples.push(s)
  }

  // products
  const existingProductMap = new Map(existingTours.map(r => [r.tourCode, r]))
  for (const record of products) {
    const prev = existingProductMap.get(record.tourCode)
    if (!prev) {
      productBucket.insert++
      addSample({ entity: 'product', key: record.tourCode, change: 'insert', before: null, after: pickProductFields(record) })
    } else {
      const after = pickProductFields(record)
      const changed =
        prev.name !== record.name ||
        (prev.productNo ?? null) !== record.productNo ||
        (prev.productStatusCode ?? null) !== record.productStatusCode ||
        (prev.saleStatusCode ?? null) !== record.saleStatusCode
      if (changed) {
        productBucket.update++
        addSample({
          entity: 'product',
          key: record.tourCode,
          change: 'update',
          before: { name: prev.name, productNo: prev.productNo, productStatusCode: prev.productStatusCode, saleStatusCode: prev.saleStatusCode },
          after
        })
      } else {
        productBucket.unchanged++
      }
    }
  }
  for (const prev of existingTours) {
    if (!products.some(p => p.tourCode === prev.tourCode)) {
      productBucket.remove++
      addSample({ entity: 'product', key: prev.tourCode, change: 'remove', before: { name: prev.name }, after: null })
    }
  }

  // departures
  const existingDepartureMap = new Map(existingDepartures.map(r => [`${r.tourCode}|${r.departDate}`, r]))
  for (const record of departures) {
    const key = `${record.tourCode}|${record.departDate}`
    const prev = existingDepartureMap.get(key)
    if (!prev) {
      departureBucket.insert++
      addSample({ entity: 'departure', key, change: 'insert', before: null, after: pickDepartureFields(record) })
    } else {
      const after = pickDepartureFields(record)
      const changed =
        (prev.adultCents ?? null) !== record.adultCents ||
        (prev.displayPriceCents ?? null) !== record.displayPriceCents ||
        (prev.statusCode ?? null) !== record.statusCode ||
        (prev.minPax ?? null) !== record.minPax ||
        (prev.bookedPax ?? null) !== record.bookedPax
      if (changed) {
        departureBucket.update++
        addSample({
          entity: 'departure',
          key,
          change: 'update',
          before: { adultCents: prev.adultCents, displayPriceCents: prev.displayPriceCents, statusCode: prev.statusCode },
          after
        })
      } else {
        departureBucket.unchanged++
      }
    }
  }
  const incomingDepartureKeys = new Set(departures.map(d => `${d.tourCode}|${d.departDate}`))
  for (const prev of existingDepartures) {
    if (!incomingDepartureKeys.has(`${prev.tourCode}|${prev.departDate}`)) {
      departureBucket.remove++
    }
  }

  return {
    products: productBucket,
    departures: departureBucket,
    samples,
    sampleTotal: productBucket.insert + productBucket.update + productBucket.remove + departureBucket.insert + departureBucket.update + departureBucket.remove
  }
}

// ---------------------------------------------------------------------------
// 運行記錄查詢（同步中心「運行記錄」頁簽）
// ---------------------------------------------------------------------------

export interface SyncRunRow {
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

export interface ListRunsParams {
  sourceId?: string
  status?: string
  page?: number
  pageSize?: number
}

export interface ListRunsResult {
  items: SyncRunRow[]
  total: number
  page: number
  pageSize: number
}

function runConditions(params: ListRunsParams): SQL | undefined {
  const conds: SQL[] = []
  if (params.sourceId) conds.push(eq(syncRuns.sourceId, params.sourceId))
  if (params.status) conds.push(eq(syncRuns.status, params.status))
  return conds.length ? and(...conds) : undefined
}

export async function listRuns(params: ListRunsParams): Promise<ListRunsResult> {
  const db = getDb()
  const where = runConditions(params)
  const page = Math.max(1, params.page ?? 1)
  const pageSize = Math.min(100, Math.max(1, params.pageSize ?? 20))
  const [rows, counted] = await Promise.all([
    db
      .select({
        id: syncRuns.id,
        sourceId: syncRuns.sourceId,
        sourceName: syncSources.name,
        triggerMode: syncRuns.triggerMode,
        status: syncRuns.status,
        startedAt: syncRuns.startedAt,
        finishedAt: syncRuns.finishedAt,
        durationMs: syncRuns.durationMs,
        readCount: syncRuns.readCount,
        inserted: syncRuns.inserted,
        updated: syncRuns.updated,
        removed: syncRuns.removed,
        failed: syncRuns.failed,
        errorSummary: syncRuns.errorSummary
      })
      .from(syncRuns)
      .leftJoin(syncSources, eq(syncSources.id, syncRuns.sourceId))
      .where(where)
      .orderBy(desc(syncRuns.startedAt), desc(syncRuns.id))
      .limit(pageSize)
      .offset((page - 1) * pageSize),
    db.select({ n: sql<number>`count(*)` }).from(syncRuns).where(where)
  ])

  return {
    items: rows.map(row => ({
      ...row,
      startedAt: row.startedAt instanceof Date ? row.startedAt.toISOString() : null,
      finishedAt: row.finishedAt instanceof Date ? row.finishedAt.toISOString() : null
    })),
    total: Number(counted[0]?.n ?? 0),
    page,
    pageSize
  }
}

export interface SyncRunDetail extends SyncRunRow {
  errorDetail: unknown
  operatorId: string | null
}

export async function getRunDetail(id: number): Promise<SyncRunDetail | null> {
  const rows = await getDb()
    .select({
      id: syncRuns.id,
      sourceId: syncRuns.sourceId,
      sourceName: syncSources.name,
      triggerMode: syncRuns.triggerMode,
      status: syncRuns.status,
      startedAt: syncRuns.startedAt,
      finishedAt: syncRuns.finishedAt,
      durationMs: syncRuns.durationMs,
      readCount: syncRuns.readCount,
      inserted: syncRuns.inserted,
      updated: syncRuns.updated,
      removed: syncRuns.removed,
      failed: syncRuns.failed,
      errorSummary: syncRuns.errorSummary,
      errorDetail: syncRuns.errorDetail,
      operatorId: syncRuns.operatorId
    })
    .from(syncRuns)
    .leftJoin(syncSources, eq(syncSources.id, syncRuns.sourceId))
    .where(eq(syncRuns.id, id))
    .limit(1)
  const row = rows[0]
  if (!row) return null
  return {
    ...row,
    startedAt: row.startedAt instanceof Date ? row.startedAt.toISOString() : null,
    finishedAt: row.finishedAt instanceof Date ? row.finishedAt.toISOString() : null
  }
}
