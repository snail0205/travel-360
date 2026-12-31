/**
 * 旅行團後台讀寫（後台專用，方案 §7.3）。
 *
 * 邊界（方案 §1 / §5.1）：產品價格、團期、稅費、成團狀態、四組狀態碼全部只讀，
 * 後台唯一可寫的是網站側營銷（tour_marketing + tour_marketing_tags）。
 * 任何寫接口都用 zod 白名單，隻讀字段「不接收」（多餘字段直接 400）。
 *
 * 讀取時：
 *   - 網站分類名走 taxonomies(type='website_category')；category_key 為 null 表示「未映射」
 *   - 四組狀態碼經 status_dictionaries 映射成前端展示文案；查不到字典時回退源碼
 *   - 最近出發日期 / 最近一次成團狀態取「今天及以後」的第一個團期
 *   - 未提供字段（null）與空字串區分，由前端決定顯示「源數據未提供」
 */

import { and, asc, desc, eq, gte, inArray, isNotNull, isNull, like, lt, or, sql } from 'drizzle-orm'
import { getDb } from '../db/client'
import {
  media,
  statusDictionaries,
  taxonomies,
  tourDepartures,
  tourMarketing,
  tourMarketingTags,
  tours
} from '../db/schema'
import { CmsError } from '../services/errors'
import { writeAuditLog } from '../services/audit'
import { bumpCacheTags } from '../services/cache-tags'
import { asNumber, asString, resolveAsset } from './resolve'

// ---------------------------------------------------------------------------
// 列表
// ---------------------------------------------------------------------------

export interface TourListParams {
  q?: string
  /** 網站分類 key；特殊值 '__unmapped__' 表示只看未映射 */
  categoryKey?: string
  /** 'true' | 'false' */
  visible?: string
  /** 'true' | 'false'，只看首頁推薦 */
  featured?: string
  /** updated（默認）| name | recommend */
  sort?: string
  page?: number
  pageSize?: number
}

export interface TourListRow {
  tourCode: string
  productNo: string | null
  /** 對外展示標題：有覆蓋用覆蓋，否則用來源產品名 */
  name: string
  sourceName: string
  productType: string | null
  productNature: string | null
  categoryKey: string | null
  categoryName: string | null
  productStatusLabel: string | null
  auditStatusLabel: string | null
  saleStatusLabel: string | null
  operateStatusLabel: string | null
  nearestDepartDate: string | null
  nearestDepartStatusLabel: string | null
  lastUpdatedAt: string | null
  isVisible: boolean
  isFeatured: boolean
  recommendWeight: number
  badge: string | null
  /** 是否已做過網站側營銷（有 tour_marketing 記錄） */
  hasMarketing: boolean
}

export interface TourListResult {
  items: TourListRow[]
  total: number
  page: number
  pageSize: number
  /** 供篩選下拉用：已啟用的網站分類（key + name） */
  categories: { key: string; name: string }[]
}

function iso(value: Date | string | null | undefined): string | null {
  if (!value) return null
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value.toISOString()
  return value
}

/** 把 LIKE 的關鍵字轉義，避免使用者輸入的 % _ 被當通配符 */
function likeKeyword(q: string): string {
  return `%${q.replace(/[\\%_]/g, '\\$&')}%`
}

type StatusMaps = Record<string, Map<string, string>>

/** 一次請求內把四組狀態字典讀進來，供列表 / 詳情複用 */
async function loadStatusMaps(): Promise<StatusMaps> {
  const rows = await getDb()
    .select({
      kind: statusDictionaries.kind,
      sourceCode: statusDictionaries.sourceCode,
      frontendLabel: statusDictionaries.frontendLabel,
      sourceLabel: statusDictionaries.sourceLabel
    })
    .from(statusDictionaries)
    .where(eq(statusDictionaries.enabled, true))
  const maps: StatusMaps = {}
  for (const row of rows) {
    const label = asString(row.frontendLabel) || asString(row.sourceLabel)
    if (!label) continue
    ;(maps[row.kind] ??= new Map()).set(row.sourceCode, label)
  }
  return maps
}

function statusLabel(maps: StatusMaps, kind: string, code: string | null): string | null {
  if (!code) return null
  return maps[kind]?.get(code) ?? code
}

/** 今天（UTC 日期字串）；團期是 date 型別、不做時區換算 */
function todayString(): string {
  return new Date().toISOString().slice(0, 10)
}

/** 取一批團號「今天及以後」的首個團期（最近出發 + 成團狀態） */
async function loadNearestDepartures(
  codes: string[]
): Promise<Map<string, { date: string; statusLabel: string | null }>> {
  const out = new Map<string, { date: string; statusLabel: string | null }>()
  if (!codes.length) return out
  const rows = await getDb()
    .select({
      tourCode: tourDepartures.tourCode,
      departDate: tourDepartures.departDate,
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
    if (out.has(row.tourCode)) continue
    out.set(row.tourCode, {
      date: row.departDate,
      statusLabel: asString(row.statusLabel) || row.statusCode
    })
  }
  return out
}

export async function listTours(params: TourListParams): Promise<TourListResult> {
  const db = getDb()
  const conds = [isNull(tours.removedAt)]

  const q = (params.q ?? '').trim()
  if (q) {
    const kw = likeKeyword(q)
    conds.push(
      or(
        like(tours.tourCode, kw),
        like(tours.productNo, kw),
        like(tours.name, kw)
      ) as ReturnType<typeof eq>
    )
  }
  if (params.categoryKey === '__unmapped__') {
    conds.push(isNull(tours.categoryKey))
  } else if (params.categoryKey) {
    conds.push(eq(tours.categoryKey, params.categoryKey))
  }
  if (params.visible === 'true' || params.visible === 'false') {
    conds.push(eq(tours.isVisible, params.visible === 'true'))
  }
  if (params.featured === 'true') {
    conds.push(eq(tourMarketing.isFeatured, true))
  }

  const where = and(...conds)

  const orderBy = (() => {
    if (params.sort === 'name') return [asc(tours.name)]
    if (params.sort === 'recommend') {
      return [desc(tourMarketing.recommendWeight), asc(tourMarketing.sort), asc(tours.tourCode)]
    }
    return [sql`coalesce(${tours.sourceUpdatedAt}, ${tours.syncedAt}, ${tours.firstSeenAt}) desc`]
  })()

  const page = Math.max(1, params.page ?? 1)
  const pageSize = Math.min(100, Math.max(1, params.pageSize ?? 20))

  const [rows, counted, categoryRows] = await Promise.all([
    db
      .select({
        tourCode: tours.tourCode,
        productNo: tours.productNo,
        sourceName: tours.name,
        productType: tours.productType,
        productNature: tours.productNature,
        productStatusCode: tours.productStatusCode,
        auditStatusCode: tours.auditStatusCode,
        saleStatusCode: tours.saleStatusCode,
        operateStatusCode: tours.operateStatusCode,
        categoryKey: tours.categoryKey,
        isVisible: tours.isVisible,
        sourceUpdatedAt: tours.sourceUpdatedAt,
        syncedAt: tours.syncedAt,
        firstSeenAt: tours.firstSeenAt,
        marketingTourCode: tourMarketing.tourCode,
        titleOverride: tourMarketing.titleOverride,
        isFeatured: tourMarketing.isFeatured,
        recommendWeight: tourMarketing.recommendWeight,
        sort: tourMarketing.sort,
        badge: tourMarketing.badge
      })
      .from(tours)
      .leftJoin(tourMarketing, eq(tourMarketing.tourCode, tours.tourCode))
      .where(where)
      .orderBy(...orderBy)
      .limit(pageSize)
      .offset((page - 1) * pageSize),
    db
      .select({ n: sql<number>`count(*)` })
      .from(tours)
      .leftJoin(tourMarketing, eq(tourMarketing.tourCode, tours.tourCode))
      .where(where),
    db
      .select({ key: taxonomies.key, name: taxonomies.name })
      .from(taxonomies)
      .where(and(eq(taxonomies.type, 'website_category'), eq(taxonomies.enabled, true)))
      .orderBy(asc(taxonomies.sort))
  ])

  const total = Number(counted[0]?.n ?? 0)
  const codes = rows.map(r => r.tourCode)
  const [statusMaps, nearest] = await Promise.all([loadStatusMaps(), loadNearestDepartures(codes)])
  const categoryName = new Map(categoryRows.map(r => [r.key, r.name]))

  const items: TourListRow[] = rows.map((row) => {
    const override = asString(row.titleOverride)
    const near = nearest.get(row.tourCode)
    return {
      tourCode: row.tourCode,
      productNo: row.productNo,
      name: override || row.sourceName,
      sourceName: row.sourceName,
      productType: row.productType,
      productNature: row.productNature,
      categoryKey: row.categoryKey,
      categoryName: row.categoryKey ? categoryName.get(row.categoryKey) ?? null : null,
      productStatusLabel: statusLabel(statusMaps, 'product_status', row.productStatusCode),
      auditStatusLabel: statusLabel(statusMaps, 'audit_status', row.auditStatusCode),
      saleStatusLabel: statusLabel(statusMaps, 'sale_status', row.saleStatusCode),
      operateStatusLabel: statusLabel(statusMaps, 'operate_status', row.operateStatusCode),
      nearestDepartDate: near?.date ?? null,
      nearestDepartStatusLabel: near?.statusLabel ?? null,
      lastUpdatedAt: iso(row.sourceUpdatedAt) ?? iso(row.syncedAt) ?? iso(row.firstSeenAt),
      isVisible: row.isVisible,
      isFeatured: row.isFeatured === true,
      recommendWeight: Number(row.recommendWeight ?? 0),
      badge: row.badge,
      hasMarketing: row.marketingTourCode !== null
    }
  })

  return {
    items,
    total,
    page,
    pageSize,
    categories: categoryRows.map(r => ({ key: r.key, name: r.name }))
  }
}

// ---------------------------------------------------------------------------
// 產品選擇器（首頁 Page Builder「更換產品」用）
// ---------------------------------------------------------------------------

export interface TourPickerItem {
  tourCode: string
  /** 對外展示標題：marketing.titleOverride 優先，否則來源產品名 */
  title: string
  imageUrl: string
  days: number
  /** 最低展示價（元），口徑與前台 loadShortTours 一致 */
  price: number
  departureSchedule: string
  categoryKey: string | null
  categoryName: string | null
}

export interface TourPickerResult {
  items: TourPickerItem[]
  total: number
  page: number
  pageSize: number
  categories: { key: string; name: string }[]
}

/**
 * 只列出「可上架且有封面圖」的產品：isVisible、未下架、portal.image 非空。
 * 回傳欄位與 ResolvedShortTour 對齊，選中後可直接寫入畫布而不必重新解析。
 */
export async function listPickerTours(params: {
  q?: string
  categoryKey?: string
  page?: number
  pageSize?: number
}): Promise<TourPickerResult> {
  const db = getDb()
  const conds = [
    isNull(tours.removedAt),
    eq(tours.isVisible, true),
    sql`json_unquote(json_extract(${tours.portal}, '$.image')) <> ''`
  ]

  const q = (params.q ?? '').trim()
  if (q) {
    const kw = likeKeyword(q)
    conds.push(
      or(like(tours.tourCode, kw), like(tours.productNo, kw), like(tours.name, kw)) as ReturnType<typeof eq>
    )
  }
  if (params.categoryKey) conds.push(eq(tours.categoryKey, params.categoryKey))

  const where = and(...conds)
  const page = Math.max(1, params.page ?? 1)
  const pageSize = Math.min(48, Math.max(1, params.pageSize ?? 12))

  const [rows, counted, categoryRows] = await Promise.all([
    db
      .select({
        tourCode: tours.tourCode,
        name: tours.name,
        portal: tours.portal,
        categoryKey: tours.categoryKey,
        titleOverride: tourMarketing.titleOverride
      })
      .from(tours)
      .leftJoin(tourMarketing, eq(tourMarketing.tourCode, tours.tourCode))
      .where(where)
      .orderBy(
        sql`coalesce(${tourMarketing.isFeatured}, 0) desc`,
        sql`coalesce(${tourMarketing.recommendWeight}, 0) desc`,
        sql`coalesce(${tourMarketing.sort}, 0) asc`,
        asc(tours.tourCode)
      )
      .limit(pageSize)
      .offset((page - 1) * pageSize),
    db
      .select({ n: sql<number>`count(*)` })
      .from(tours)
      .where(where),
    db
      .select({ key: taxonomies.key, name: taxonomies.name })
      .from(taxonomies)
      .where(and(eq(taxonomies.type, 'website_category'), eq(taxonomies.enabled, true)))
      .orderBy(asc(taxonomies.sort))
  ])

  const codes = rows.map(r => r.tourCode)
  const priceRows = codes.length
    ? await db
        .select({ tourCode: tourDepartures.tourCode, price: tourDepartures.displayPriceCents })
        .from(tourDepartures)
        .where(
          and(
            inArray(tourDepartures.tourCode, codes),
            isNull(tourDepartures.removedAt),
            isNotNull(tourDepartures.displayPriceCents)
          )
        )
    : []

  const minPrice = new Map<string, number>()
  for (const p of priceRows) {
    const value = p.price as number
    const current = minPrice.get(p.tourCode)
    if (current === undefined || value < current) minPrice.set(p.tourCode, value)
  }

  const categoryName = new Map(categoryRows.map(r => [r.key, r.name]))

  const items: TourPickerItem[] = rows
    .map(row => {
      const portal = (row.portal ?? {}) as Record<string, unknown>
      const cents = minPrice.get(row.tourCode)
      return {
        tourCode: row.tourCode,
        title: asString(row.titleOverride) || row.name,
        imageUrl: resolveAsset(portal.image),
        days: asNumber(portal.days) ?? 0,
        price: cents !== undefined ? Math.round(cents / 100) : 0,
        departureSchedule: asString(portal.departure),
        categoryKey: row.categoryKey,
        categoryName: row.categoryKey ? categoryName.get(row.categoryKey) ?? null : null
      }
    })
    .filter(item => item.imageUrl)

  return {
    items,
    total: Number(counted[0]?.n ?? 0),
    page,
    pageSize,
    categories: categoryRows.map(r => ({ key: r.key, name: r.name }))
  }
}

// ---------------------------------------------------------------------------
// 詳情
// ---------------------------------------------------------------------------

export interface TourDepartureRow {
  id: number
  departDate: string
  currency: string | null
  adultCents: number | null
  childCents: number | null
  infantCents: number | null
  displayPriceCents: number | null
  displayPriceNote: string | null
  minPax: number | null
  bookedPax: number | null
  statusCode: string | null
  statusLabel: string | null
  sourceUpdatedAt: string | null
  syncedAt: string | null
}

export interface TourTag {
  id: string
  type: string
  key: string
  name: string
}

export interface TourMarketingDto {
  tourCode: string
  titleOverride: string
  subtitle: string
  isFeatured: boolean
  recommendWeight: number
  sort: number
  badge: string
  seoTitle: string
  seoDesc: string
  ogMediaId: string | null
  ogMediaUrl: string
  contentSource: Record<string, string>
  relatedGuideIds: string[]
  tagIds: string[]
  updatedAt: string | null
}

export interface TourDetail {
  base: {
    tourCode: string
    productNo: string | null
    name: string
    sourceName: string
    productType: string | null
    productNature: string | null
    productStatusCode: string | null
    auditStatusCode: string | null
    saleStatusCode: string | null
    operateStatusCode: string | null
    productStatusLabel: string | null
    auditStatusLabel: string | null
    saleStatusLabel: string | null
    operateStatusLabel: string | null
    categoryKey: string | null
    categoryName: string | null
    isVisible: boolean
    portalComplete: boolean
    source: string
    sourceUpdatedAt: string | null
    firstSeenAt: string | null
    syncedAt: string | null
    removedAt: string | null
  }
  portal: Record<string, unknown>
  tags: TourTag[]
  marketing: TourMarketingDto
  departures: TourDepartureRow[]
}

export type DepartureScope = 'future' | 'history' | 'all'

function asStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string' && v.length > 0) : []
}

function asStringRecord(value: unknown): Record<string, string> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  const out: Record<string, string> = {}
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (typeof v === 'string') out[k] = v
  }
  return out
}

export async function getTourDetail(
  tourCode: string,
  scope: DepartureScope = 'future'
): Promise<TourDetail> {
  const db = getDb()
  const tourRows = await db.select().from(tours).where(eq(tours.tourCode, tourCode)).limit(1)
  const tour = tourRows[0]
  if (!tour) throw new CmsError(404, 'NOT_FOUND', '找不到該旅行團')

  const depConds = [eq(tourDepartures.tourCode, tourCode), isNull(tourDepartures.removedAt)]
  if (scope === 'future') depConds.push(gte(tourDepartures.departDate, todayString()))
  else if (scope === 'history') depConds.push(lt(tourDepartures.departDate, todayString()))

  const [marketingRows, tagRows, depRows, statusMaps, categoryRows] = await Promise.all([
    db.select().from(tourMarketing).where(eq(tourMarketing.tourCode, tourCode)).limit(1),
    db
      .select({
        id: taxonomies.id,
        type: taxonomies.type,
        key: taxonomies.key,
        name: taxonomies.name
      })
      .from(tourMarketingTags)
      .innerJoin(taxonomies, eq(taxonomies.id, tourMarketingTags.tagId))
      .where(eq(tourMarketingTags.tourCode, tourCode))
      .orderBy(asc(taxonomies.type), asc(taxonomies.sort)),
    db
      .select()
      .from(tourDepartures)
      .where(and(...depConds))
      .orderBy(scope === 'history' ? desc(tourDepartures.departDate) : asc(tourDepartures.departDate)),
    loadStatusMaps(),
    tour.categoryKey
      ? db
          .select({ name: taxonomies.name })
          .from(taxonomies)
          .where(and(eq(taxonomies.type, 'website_category'), eq(taxonomies.key, tour.categoryKey)))
          .limit(1)
      : Promise.resolve([] as { name: string }[])
  ])

  const marketingRow = marketingRows[0]
  let ogMediaUrl = ''
  if (marketingRow?.ogMediaId) {
    const mRows = await db
      .select({ storageKey: media.storageKey })
      .from(media)
      .where(eq(media.id, marketingRow.ogMediaId))
      .limit(1)
    ogMediaUrl = resolveAsset(mRows[0]?.storageKey)
  }

  const override = asString(marketingRow?.titleOverride)

  const marketing: TourMarketingDto = {
    tourCode,
    titleOverride: override,
    subtitle: asString(marketingRow?.subtitle),
    isFeatured: marketingRow?.isFeatured === true,
    recommendWeight: Number(marketingRow?.recommendWeight ?? 0),
    sort: Number(marketingRow?.sort ?? 0),
    badge: asString(marketingRow?.badge),
    seoTitle: asString(marketingRow?.seoTitle),
    seoDesc: asString(marketingRow?.seoDesc),
    ogMediaId: marketingRow?.ogMediaId ?? null,
    ogMediaUrl,
    contentSource: asStringRecord(marketingRow?.contentSource),
    relatedGuideIds: asStringArray(marketingRow?.relatedGuideIds),
    tagIds: tagRows.map(t => t.id),
    updatedAt: iso(marketingRow?.updatedAt)
  }

  return {
    base: {
      tourCode: tour.tourCode,
      productNo: tour.productNo,
      name: override || tour.name,
      sourceName: tour.name,
      productType: tour.productType,
      productNature: tour.productNature,
      productStatusCode: tour.productStatusCode,
      auditStatusCode: tour.auditStatusCode,
      saleStatusCode: tour.saleStatusCode,
      operateStatusCode: tour.operateStatusCode,
      productStatusLabel: statusLabel(statusMaps, 'product_status', tour.productStatusCode),
      auditStatusLabel: statusLabel(statusMaps, 'audit_status', tour.auditStatusCode),
      saleStatusLabel: statusLabel(statusMaps, 'sale_status', tour.saleStatusCode),
      operateStatusLabel: statusLabel(statusMaps, 'operate_status', tour.operateStatusCode),
      categoryKey: tour.categoryKey,
      categoryName: categoryRows[0]?.name ?? null,
      isVisible: tour.isVisible,
      portalComplete: tour.portalComplete,
      source: tour.source,
      sourceUpdatedAt: iso(tour.sourceUpdatedAt),
      firstSeenAt: iso(tour.firstSeenAt),
      syncedAt: iso(tour.syncedAt),
      removedAt: iso(tour.removedAt)
    },
    portal: (tour.portal ?? {}) as Record<string, unknown>,
    tags: tagRows,
    marketing,
    departures: depRows.map(row => ({
      id: row.id,
      departDate: row.departDate,
      currency: row.currency,
      adultCents: row.adultCents,
      childCents: row.childCents,
      infantCents: row.infantCents,
      displayPriceCents: row.displayPriceCents,
      displayPriceNote: row.displayPriceNote,
      minPax: row.minPax,
      bookedPax: row.bookedPax,
      statusCode: row.statusCode,
      statusLabel: asString(row.statusLabel) || row.statusCode,
      sourceUpdatedAt: iso(row.sourceUpdatedAt),
      syncedAt: iso(row.syncedAt)
    }))
  }
}

// ---------------------------------------------------------------------------
// 網站營銷（唯一可寫）：保存 tour_marketing + 替換 tour_marketing_tags
// ---------------------------------------------------------------------------

export interface MarketingInput {
  titleOverride?: string
  subtitle?: string
  isFeatured?: boolean
  recommendWeight?: number
  sort?: number
  badge?: string
  seoTitle?: string
  seoDesc?: string
  ogMediaId?: string | null
  contentSource?: Record<string, string>
  relatedGuideIds?: string[]
  tagIds?: string[]
}

/** 空字串一律存 null（與來源 NULL 區分；展示端把 null 當「未填」） */
function nullable(v: string | undefined): string | null {
  if (v === undefined) return null
  const s = v.trim()
  return s ? s : null
}

export async function saveTourMarketing(
  tourCode: string,
  input: MarketingInput,
  userId: string
): Promise<TourMarketingDto> {
  const db = getDb()
  const exists = await db.select({ code: tours.tourCode }).from(tours).where(eq(tours.tourCode, tourCode)).limit(1)
  if (!exists[0]) throw new CmsError(404, 'NOT_FOUND', '找不到該旅行團')

  // 標籤只接受 taxonomies 裡真實存在的 id（允許停用中的標籤保留，避免停用後就存不回去）
  const tagIds = [...new Set(input.tagIds ?? [])]
  if (tagIds.length) {
    const found = await db.select({ id: taxonomies.id }).from(taxonomies).where(inArray(taxonomies.id, tagIds))
    const valid = new Set(found.map(r => r.id))
    const invalid = tagIds.filter(id => !valid.has(id))
    if (invalid.length) {
      throw new CmsError(400, 'INVALID_TAGS', '有標籤不存在', [
        { level: 'error', field: 'tagIds', message: `無效標籤：${invalid.join('、')}` }
      ])
    }
  }

  if (input.ogMediaId) {
    const m = await db.select({ id: media.id }).from(media).where(eq(media.id, input.ogMediaId)).limit(1)
    if (!m[0]) throw new CmsError(400, 'INVALID_MEDIA', '分享圖素材不存在', [
      { level: 'error', field: 'ogMediaId', message: '選擇的素材不存在' }
    ])
  }

  const now = new Date()
  const row = {
    tourCode,
    titleOverride: nullable(input.titleOverride),
    subtitle: nullable(input.subtitle),
    isFeatured: input.isFeatured === true,
    recommendWeight: Number.isFinite(input.recommendWeight) ? Math.trunc(input.recommendWeight as number) : 0,
    sort: Number.isFinite(input.sort) ? Math.trunc(input.sort as number) : 0,
    badge: nullable(input.badge),
    seoTitle: nullable(input.seoTitle),
    seoDesc: nullable(input.seoDesc),
    ogMediaId: input.ogMediaId ?? null,
    contentSource: input.contentSource ?? {},
    relatedGuideIds: input.relatedGuideIds ?? [],
    updatedBy: userId,
    updatedAt: now
  }

  await db.transaction(async (tx) => {
    await tx
      .insert(tourMarketing)
      .values(row)
      .onDuplicateKeyUpdate({
        set: {
          titleOverride: row.titleOverride,
          subtitle: row.subtitle,
          isFeatured: row.isFeatured,
          recommendWeight: row.recommendWeight,
          sort: row.sort,
          badge: row.badge,
          seoTitle: row.seoTitle,
          seoDesc: row.seoDesc,
          ogMediaId: row.ogMediaId,
          contentSource: row.contentSource,
          relatedGuideIds: row.relatedGuideIds,
          updatedBy: row.updatedBy,
          updatedAt: row.updatedAt
        }
      })
    await tx.delete(tourMarketingTags).where(eq(tourMarketingTags.tourCode, tourCode))
    if (tagIds.length) {
      await tx.insert(tourMarketingTags).values(tagIds.map(tagId => ({ tourCode, tagId })))
    }
    await bumpCacheTags(tx, ['tours'])
  })

  await writeAuditLog({
    userId,
    action: 'tour.marketing',
    domain: 'tour',
    entityId: tourCode,
    after: {
      titleOverride: row.titleOverride,
      isFeatured: row.isFeatured,
      recommendWeight: row.recommendWeight,
      sort: row.sort,
      badge: row.badge,
      tagIds
    }
  })

  const detail = await getTourDetail(tourCode, 'future')
  return detail.marketing
}
