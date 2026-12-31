/**
 * 提交投影（方案 §8.3 步驟 ④）。
 *
 * 單一事務內完成：
 *   - 產品 upsert（on tour_code）、團期 upsert（on tour_code + depart_date）
 *   - 下架判定：整份成功讀取後，缺失的 tour_code / (tour_code, depart_date) 標 removed_at
 *   - 下架保護：總數驟降超過閾值或低於絕對下限 → 整次拒絕（拋 SyncGuardError）
 *   - 計算 is_visible（可見性規則 + 映射分類 + portal_complete + 狀態字典）
 *   - 快取標籤失效：tour-list、tour:<code>（變更團號，前 N）、home、sitemap、destination-list
 *
 * 投影只存來源值，代碼層不做任何加總 / 稅率運算（方案 §12 A14）。
 */

import { inArray, isNull } from 'drizzle-orm'
import { getDb } from '../../db/client'
import { tourDepartures, tours } from '../../db/schema'
import { bumpCacheTags } from '../cache-tags'
import type { DepartureRecord, PortalRecord, ProductRecord, StatusDicts } from './validate'
import { computeIsVisible } from './visibility'
import type { Guardrails, VisibilityRules } from './settings'

/** 下架保護觸發：整次拒絕 */
export class SyncGuardError extends Error {
  constructor(
    public summary: string,
    public detail: unknown
  ) {
    super(summary)
    this.name = 'SyncGuardError'
  }
}

export interface ProjectionInput {
  products: ProductRecord[]
  departures: DepartureRecord[]
  portals: PortalRecord[]
  dicts: StatusDicts
  categoryByType: Map<string, string>
  rules: VisibilityRules
  guardrails: Guardrails
}

export interface ProjectionResult {
  readCount: number
  inserted: number
  updated: number
  removed: number
  departures: { inserted: number; updated: number; removed: number }
  changedCodes: string[]
}

const CHANGED_CODE_LIMIT = 200

export async function projectSync(input: ProjectionInput): Promise<ProjectionResult> {
  const db = getDb()
  const now = new Date()

  const [existingTours, existingDepartures] = await Promise.all([
    db.select().from(tours),
    db
      .select({
        id: tourDepartures.id,
        tourCode: tourDepartures.tourCode,
        departDate: tourDepartures.departDate,
        removedAt: tourDepartures.removedAt
      })
      .from(tourDepartures)
  ])

  const activeTours = existingTours.filter(t => t.removedAt === null)
  const incomingCount = input.products.length

  // ---- 下架保護 ----
  if (incomingCount === 0) {
    throw new SyncGuardError('來源未讀取到任何產品，已拒絕整次同步', { incomingCount, existingActive: activeTours.length })
  }
  if (activeTours.length > 0) {
    const { maxDropRatio, minAbsolute } = input.guardrails
    const dropRatio = 1 - incomingCount / activeTours.length
    if (activeTours.length >= minAbsolute && dropRatio > maxDropRatio) {
      throw new SyncGuardError(`產品總數驟降 ${(dropRatio * 100).toFixed(1)}%（超過閾值 ${(maxDropRatio * 100).toFixed(0)}%），已拒絕整次同步`, {
        incomingCount,
        existingActive: activeTours.length,
        dropRatio
      })
    }
    if (incomingCount < minAbsolute && incomingCount < activeTours.length) {
      throw new SyncGuardError(`產品條數 ${incomingCount} 低於絕對下限 ${minAbsolute}，已拒絕整次同步`, {
        incomingCount,
        existingActive: activeTours.length,
        minAbsolute
      })
    }
  }

  const portalByTour = new Map(input.portals.map(p => [p.tourCode, p.portal]))
  const existingTourMap = new Map(existingTours.map(t => [t.tourCode, t]))
  const existingDepartureMap = new Map(
    existingDepartures.map(d => [`${d.tourCode}|${d.departDate}`, d])
  )

  const incomingCodes = new Set(input.products.map(p => p.tourCode))
  const incomingDepartureKeys = new Set(input.departures.map(d => `${d.tourCode}|${d.departDate}`))

  let inserted = 0
  let updated = 0
  let departureInserted = 0
  let departureUpdated = 0
  const changedCodes: string[] = []

  const removedTourIds = activeTours.filter(t => !incomingCodes.has(t.tourCode)).map(t => t.tourCode)
  const removedDepartureIds = existingDepartures
    .filter(d => d.removedAt === null && !incomingDepartureKeys.has(`${d.tourCode}|${d.departDate}`))
    .map(d => d.id)

  await db.transaction(async (tx) => {
    // ---- 產品 upsert ----
    for (const record of input.products) {
      const existing = existingTourMap.get(record.tourCode)
      const isNew = !existing
      if (isNew) inserted++
      else updated++
      if (changedCodes.length < CHANGED_CODE_LIMIT) changedCodes.push(record.tourCode)

      const categoryKey = record.productType
        ? input.categoryByType.get(record.productType.trim().toLowerCase()) ?? null
        : null
      const incomingPortal = portalByTour.get(record.tourCode)
      const hasIncomingPortal = incomingPortal !== undefined
      const portalComplete = hasIncomingPortal
        ? Object.keys(incomingPortal).length > 0
        : existing?.portalComplete ?? false

      const isVisible = computeIsVisible({
        product: record,
        categoryKey,
        portalComplete,
        rules: input.rules,
        dicts: input.dicts
      })

      const base = {
        tourCode: record.tourCode,
        productNo: record.productNo,
        name: record.name.slice(0, 255),
        productType: record.productType,
        productNature: record.productNature,
        productStatusCode: record.productStatusCode,
        auditStatusCode: record.auditStatusCode,
        saleStatusCode: record.saleStatusCode,
        operateStatusCode: record.operateStatusCode,
        categoryKey,
        portalComplete,
        isVisible,
        source: 'sync',
        sourceUpdatedAt: record.sourceUpdatedAt,
        syncedAt: now,
        removedAt: null as Date | null,
        raw: record.raw as never
      }

      const set: Record<string, unknown> = { ...base }
      if (hasIncomingPortal) set.portal = incomingPortal

      await tx
        .insert(tours)
        .values(hasIncomingPortal ? ({ ...base, portal: incomingPortal as never }) : base)
        .onDuplicateKeyUpdate({ set: set as never })
    }

    // ---- 團期 upsert ----
    for (const record of input.departures) {
      const key = `${record.tourCode}|${record.departDate}`
      const existing = existingDepartureMap.get(key)
      if (existing && existing.removedAt === null) departureUpdated++
      else departureInserted++

      const row = {
        tourCode: record.tourCode,
        departDate: record.departDate,
        currency: record.currency,
        adultCents: record.adultCents,
        childCents: record.childCents,
        infantCents: record.infantCents,
        displayPriceCents: record.displayPriceCents,
        displayPriceNote: record.displayPriceNote,
        minPax: record.minPax,
        bookedPax: record.bookedPax,
        statusCode: record.statusCode,
        statusLabel: record.statusLabel,
        sourceUpdatedAt: record.sourceUpdatedAt,
        syncedAt: now,
        removedAt: null as Date | null
      }
      await tx
        .insert(tourDepartures)
        .values(row)
        .onDuplicateKeyUpdate({ set: row as never })
    }

    // ---- 下架判定 ----
    if (removedTourIds.length) {
      for (let i = 0; i < removedTourIds.length; i += 200) {
        const part = removedTourIds.slice(i, i + 200)
        await tx.update(tours).set({ removedAt: now }).where(inArray(tours.tourCode, part))
      }
    }
    if (removedDepartureIds.length) {
      for (let i = 0; i < removedDepartureIds.length; i += 200) {
        const part = removedDepartureIds.slice(i, i + 200)
        await tx.update(tourDepartures).set({ removedAt: now }).where(inArray(tourDepartures.id, part))
      }
    }

    // ---- 快取標籤失效 ----
    const tags = ['tour-list', 'home', 'sitemap', 'destination-list', ...changedCodes.map(c => `tour:${c}`)]
    await bumpCacheTags(tx, tags)
  })

  return {
    readCount: input.products.length + input.departures.length,
    inserted,
    updated,
    removed: removedTourIds.length,
    departures: { inserted: departureInserted, updated: departureUpdated, removed: removedDepartureIds.length },
    changedCodes
  }
}

/** 目前的在架團數（用於工作台 / 同步中心統計） */
export async function countActiveTours(): Promise<number> {
  const rows = await getDb().select({ code: tours.tourCode }).from(tours).where(isNull(tours.removedAt))
  return rows.length
}
