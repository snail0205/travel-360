/**
 * 前台產品 / 團期只讀（方案 §8.3 新鮮度、§10.1 公開接口）。
 *
 * 只輸出「已上架且未下架」的產品（is_visible=true 且 removed_at 為 null）；
 * 帶 ?preview=1 的登入管理員可繞過 is_visible 過濾。
 *
 * 新鮮度保護（A7）：讀 sync_sources.last_success_at 對比 stale_threshold_minutes，
 * 過期（stale=true）時不輸出成團狀態與具體價格，前端改展示中性文案
 * 「請向門店查詢 / 價格以確認時為準」。
 *
 * 價格一律以「元」整數輸出（分 / 100），不在此做任何加總 / 稅率運算（§12 A14）。
 */

import { and, asc, desc, eq, gte, inArray, isNotNull, isNull, sql } from 'drizzle-orm'
import { getDb } from '../db/client'
import { media, taxonomies, tourDepartures, tourMarketing, tourMarketingTags, tours } from '../db/schema'
import { readFreshness } from '../services/sync/freshness'
import { asString, resolveAsset } from './resolve'

/** 價格展示口徑（system_settings.price_display_mode） */
export type PriceDisplayMode = 'pending_confirm' | 'confirmed_only'

/**
 * 取單個團期可對外展示的價格（分）。
 * - confirmed_only：只認來源確認的對外展示價 display_price_cents
 * - pending_confirm：可退回成人價 adult_cents，作為待確認的參考價
 */
function displayCentsFor(row: { displayPriceCents: number | null; adultCents: number | null }, mode: PriceDisplayMode): number | null {
  if (row.displayPriceCents != null) return row.displayPriceCents
  return mode === 'pending_confirm' ? row.adultCents : null
}

function todayString(): string {
  return new Date().toISOString().slice(0, 10)
}

function centsToYuan(value: number | null | undefined): number | null {
  if (value === null || value === undefined) return null
  const n = Number(value)
  return Number.isFinite(n) ? Math.round(n / 100) : null
}

function iso(value: Date | string | null | undefined): string | null {
  if (!value) return null
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value.toISOString()
  return value
}

export interface PublicTourCard {
  code: string
  title: string
  subtitle: string
  imageUrl: string
  days: number
  /** 未來團期最低展示價（元）；過期或缺價為 null */
  price: number | null
  departureSchedule: string
  categoryKey: string | null
  /** 目的地展示名（來自 portal.destination，可能為空字串） */
  destination: string
  badge: string
  isFeatured: boolean
  tags: string[]
  nearestDepartDate: string | null
  /** 最近團期成團狀態文案；過期時為 null */
  departStatusLabel: string | null
  /** 產品資料最後更新時間（來源或投影），供 sitemap lastmod 使用 */
  updatedAt: string | null
}

export interface PublicTourListResult {
  fresh: boolean
  stale: boolean
  lastSuccessAt: string | null
  total: number
  items: PublicTourCard[]
}

export interface PublicTourTag {
  key: string
  name: string
}

export interface PublicDepartureRow {
  departDate: string
  currency: string | null
  adultPrice: number | null
  childPrice: number | null
  infantPrice: number | null
  displayPrice: number | null
  displayPriceNote: string | null
  /** displayPrice 是否來自來源確認的對外展示價（display_price_cents）；結構化資料只在 true 時輸出價格 */
  priceConfirmed: boolean
  minPax: number | null
  bookedPax: number | null
  statusLabel: string | null
}

export interface PublicTourDetail {
  fresh: boolean
  stale: boolean
  lastSuccessAt: string | null
  code: string
  title: string
  subtitle: string
  imageUrl: string
  gallery: string[]
  days: number
  categoryKey: string | null
  badge: string
  isFeatured: boolean
  tags: PublicTourTag[]
  portal: Record<string, unknown>
  seoTitle: string
  seoDesc: string
  ogImage: string
  departures: PublicDepartureRow[]
}

interface MarketingLite {
  titleOverride: string
  subtitle: string
  isFeatured: boolean
  badge: string
  seoTitle: string
  seoDesc: string
  ogMediaId: string | null
}

async function loadMarketing(codes: string[]): Promise<Map<string, MarketingLite>> {
  const out = new Map<string, MarketingLite>()
  if (!codes.length) return out
  const rows = await getDb()
    .select({
      tourCode: tourMarketing.tourCode,
      titleOverride: tourMarketing.titleOverride,
      subtitle: tourMarketing.subtitle,
      isFeatured: tourMarketing.isFeatured,
      badge: tourMarketing.badge,
      seoTitle: tourMarketing.seoTitle,
      seoDesc: tourMarketing.seoDesc,
      ogMediaId: tourMarketing.ogMediaId
    })
    .from(tourMarketing)
    .where(inArray(tourMarketing.tourCode, codes))
  for (const row of rows) {
    out.set(row.tourCode, {
      titleOverride: asString(row.titleOverride),
      subtitle: asString(row.subtitle),
      isFeatured: row.isFeatured === true,
      badge: asString(row.badge),
      seoTitle: asString(row.seoTitle),
      seoDesc: asString(row.seoDesc),
      ogMediaId: row.ogMediaId ?? null
    })
  }
  return out
}

/** 服務標籤（service_tag，僅啟用）按團號分組 */
async function loadServiceTags(codes: string[]): Promise<Map<string, string[]>> {
  const out = new Map<string, string[]>()
  if (!codes.length) return out
  const rows = await getDb()
    .select({ tourCode: tourMarketingTags.tourCode, name: taxonomies.name, sort: taxonomies.sort })
    .from(tourMarketingTags)
    .innerJoin(taxonomies, eq(taxonomies.id, tourMarketingTags.tagId))
    .where(and(inArray(tourMarketingTags.tourCode, codes), eq(taxonomies.type, 'service_tag'), eq(taxonomies.enabled, true)))
    .orderBy(asc(taxonomies.sort))
  for (const row of rows) {
    const list = out.get(row.tourCode) ?? []
    list.push(row.name)
    out.set(row.tourCode, list)
  }
  return out
}

interface DepartureAgg {
  minPrice: number | null
  nearestDate: string | null
  nearestStatus: string | null
}

/** 未來團期的最低價與最近出發（成團狀態） */
async function loadDepartureAgg(codes: string[], mode: PriceDisplayMode): Promise<Map<string, DepartureAgg>> {
  const out = new Map<string, DepartureAgg>()
  if (!codes.length) return out
  const rows = await getDb()
    .select({
      tourCode: tourDepartures.tourCode,
      departDate: tourDepartures.departDate,
      displayPriceCents: tourDepartures.displayPriceCents,
      adultCents: tourDepartures.adultCents,
      statusCode: tourDepartures.statusCode,
      statusLabel: tourDepartures.statusLabel
    })
    .from(tourDepartures)
    .where(
      and(
        inArray(tourDepartures.tourCode, codes),
        isNull(tourDepartures.removedAt),
        gte(tourDepartures.departDate, todayString())
      )
    )
    .orderBy(asc(tourDepartures.tourCode), asc(tourDepartures.departDate))

  for (const row of rows) {
    let agg = out.get(row.tourCode)
    if (!agg) {
      agg = { minPrice: null, nearestDate: row.departDate, nearestStatus: asString(row.statusLabel) || row.statusCode }
      out.set(row.tourCode, agg)
    }
    const yuan = centsToYuan(displayCentsFor(row, mode))
    if (yuan !== null && (agg.minPrice === null || yuan < agg.minPrice)) agg.minPrice = yuan
  }
  return out
}

async function codesForTag(tagKey: string): Promise<string[] | null> {
  const db = getDb()
  const tagRows = await db
    .select({ id: taxonomies.id })
    .from(taxonomies)
    .where(and(eq(taxonomies.type, 'service_tag'), eq(taxonomies.key, tagKey), eq(taxonomies.enabled, true)))
  const ids = tagRows.map(r => r.id)
  if (!ids.length) return []
  const links = await db
    .select({ tourCode: tourMarketingTags.tourCode })
    .from(tourMarketingTags)
    .where(inArray(tourMarketingTags.tagId, ids))
  return [...new Set(links.map(l => l.tourCode))]
}

export interface PublicTourListParams {
  cat?: string
  tag?: string
  featured?: boolean
  limit?: number
  preview?: boolean
}

export async function readPublicTourList(params: PublicTourListParams = {}): Promise<PublicTourListResult | null> {
  const db = getDb()
  const limit = Math.min(100, Math.max(1, params.limit ?? 24))
  const freshness = await readFreshness()
  const stale = freshness.stale

  const conds = [isNull(tours.removedAt)]
  if (!params.preview) conds.push(eq(tours.isVisible, true))
  if (params.cat) conds.push(eq(tours.categoryKey, params.cat))

  if (params.tag) {
    const codes = await codesForTag(params.tag)
    if (!codes || !codes.length) return { fresh: freshness.fresh, stale, lastSuccessAt: freshness.lastSuccessAt, total: 0, items: [] }
    conds.push(inArray(tours.tourCode, codes))
  }
  if (params.featured) {
    const rows = await db
      .select({ tourCode: tourMarketing.tourCode })
      .from(tourMarketing)
      .where(eq(tourMarketing.isFeatured, true))
    const codes = rows.map(r => r.tourCode)
    if (!codes.length) return { fresh: freshness.fresh, stale, lastSuccessAt: freshness.lastSuccessAt, total: 0, items: [] }
    conds.push(inArray(tours.tourCode, codes))
  }

  const baseRows = await db
    .select()
    .from(tours)
    .where(and(...conds))
    .orderBy(desc(sql`coalesce(${tours.sourceUpdatedAt}, ${tours.syncedAt}, ${tours.firstSeenAt})`), asc(tours.tourCode))

  if (!baseRows.length) return null

  const total = baseRows.length
  const rows = baseRows.slice(0, limit)
  const codes = rows.map(r => r.tourCode)
  const [marketing, tags, agg] = await Promise.all([
    loadMarketing(codes),
    loadServiceTags(codes),
    loadDepartureAgg(codes, freshness.priceDisplayMode)
  ])

  const items: PublicTourCard[] = rows.map((row) => {
    const m = marketing.get(row.tourCode)
    const portal = (row.portal ?? {}) as Record<string, unknown>
    const a = agg.get(row.tourCode)
    return {
      code: row.tourCode,
      title: m?.titleOverride || row.name,
      subtitle: m?.subtitle ?? '',
      imageUrl: resolveAsset(portal.image),
      days: typeof portal.days === 'number' && Number.isFinite(portal.days) ? portal.days : 0,
      price: stale ? null : a?.minPrice ?? null,
      departureSchedule: asString(portal.departure),
      categoryKey: row.categoryKey,
      destination: asString(portal.destination),
      badge: m?.badge ?? '',
      isFeatured: m?.isFeatured ?? false,
      tags: tags.get(row.tourCode) ?? [],
      nearestDepartDate: a?.nearestDate ?? null,
      departStatusLabel: stale ? null : a?.nearestStatus ?? null,
      updatedAt: iso(row.sourceUpdatedAt ?? row.syncedAt ?? row.firstSeenAt)
    }
  })

  return { fresh: freshness.fresh, stale, lastSuccessAt: freshness.lastSuccessAt, total, items }
}

export async function readPublicTourDetail(code: string, preview = false): Promise<PublicTourDetail | null> {
  const db = getDb()
  const conds = [eq(tours.tourCode, code), isNull(tours.removedAt)]
  if (!preview) conds.push(eq(tours.isVisible, true))

  const tourRows = await db.select().from(tours).where(and(...conds)).limit(1)
  const tour = tourRows[0]
  if (!tour) return null

  const freshness = await readFreshness()
  const stale = freshness.stale

  const [marketing, tagRows, depRows] = await Promise.all([
    loadMarketing([code]),
    db
      .select({ key: taxonomies.key, name: taxonomies.name })
      .from(tourMarketingTags)
      .innerJoin(taxonomies, eq(taxonomies.id, tourMarketingTags.tagId))
      .where(and(eq(tourMarketingTags.tourCode, code), eq(taxonomies.type, 'service_tag'), eq(taxonomies.enabled, true)))
      .orderBy(asc(taxonomies.sort)),
    db
      .select()
      .from(tourDepartures)
      .where(
        and(
          eq(tourDepartures.tourCode, code),
          isNull(tourDepartures.removedAt),
          gte(tourDepartures.departDate, todayString())
        )
      )
      .orderBy(asc(tourDepartures.departDate))
  ])

  const m = marketing.get(code)
  let ogImage = ''
  if (m?.ogMediaId) {
    const rows = await db.select({ storageKey: media.storageKey }).from(media).where(eq(media.id, m.ogMediaId)).limit(1)
    ogImage = resolveAsset(rows[0]?.storageKey)
  }

  const portal = (tour.portal ?? {}) as Record<string, unknown>
  const galleryRaw = Array.isArray(portal.gallery) ? portal.gallery : []
  const gallery = galleryRaw.map(resolveAsset).filter(Boolean)

  const mode = freshness.priceDisplayMode
  // confirmed_only 口徑下不輸出源系統未確認的成人／兒童／嬰兒價
  const exposeSourcePrices = !stale && mode === 'pending_confirm'

  const departures: PublicDepartureRow[] = depRows.map(row => ({
    departDate: row.departDate,
    currency: row.currency,
    adultPrice: exposeSourcePrices ? centsToYuan(row.adultCents) : null,
    childPrice: exposeSourcePrices ? centsToYuan(row.childCents) : null,
    infantPrice: exposeSourcePrices ? centsToYuan(row.infantCents) : null,
    displayPrice: stale ? null : centsToYuan(displayCentsFor(row, mode)),
    displayPriceNote: row.displayPriceNote,
    priceConfirmed: !stale && row.displayPriceCents != null,
    minPax: row.minPax,
    bookedPax: row.bookedPax,
    statusLabel: stale ? null : asString(row.statusLabel) || row.statusCode
  }))

  return {
    fresh: freshness.fresh,
    stale,
    lastSuccessAt: freshness.lastSuccessAt,
    code: tour.tourCode,
    title: m?.titleOverride || tour.name,
    subtitle: m?.subtitle ?? '',
    imageUrl: resolveAsset(portal.image),
    gallery,
    days: typeof portal.days === 'number' && Number.isFinite(portal.days) ? portal.days : 0,
    categoryKey: tour.categoryKey,
    badge: m?.badge ?? '',
    isFeatured: m?.isFeatured ?? false,
    tags: tagRows.map(t => ({ key: t.key, name: t.name })),
    portal,
    seoTitle: m?.seoTitle ?? '',
    seoDesc: m?.seoDesc ?? '',
    ogImage,
    departures
  }
}

/** 供首頁等處取「未來團期最低價」的公用查詢（單個團號） */
export async function minFuturePriceCents(tourCode: string): Promise<number | null> {
  const rows = await getDb()
    .select({ cents: tourDepartures.displayPriceCents })
    .from(tourDepartures)
    .where(
      and(
        eq(tourDepartures.tourCode, tourCode),
        isNull(tourDepartures.removedAt),
        isNotNull(tourDepartures.displayPriceCents),
        gte(tourDepartures.departDate, todayString())
      )
    )
    .orderBy(asc(tourDepartures.displayPriceCents))
    .limit(1)
  return rows[0]?.cents ?? null
}
