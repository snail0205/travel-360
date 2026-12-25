/**
 * 首頁裝修倉儲（module:home）。
 *
 * 讀「已發佈」的 home 模組文檔（?preview=1 時讀 draft），把每個區塊的 config
 * 解析成前台可直接渲染的資料：
 *   - 區塊本身只保留 id / type / name / title / subtitle / anchor / device，
 *     型別相關內容放在 data 裡，由前台按 type 取用。
 *   - 引用的實體（banner / 團號 / 目的地 / 攻略 / FAQ 分組）一律只認已發佈 / 已上架，
 *     查不到即整個區塊不輸出（避免出現空殼或假連結）。
 *
 * 與 app/components/admin/HomeEditor.vue 的 9 類區塊一一對應。
 */

import { and, asc, desc, eq, gte, inArray, isNotNull, isNull, lte, or } from 'drizzle-orm'
import { getDb } from '../db/client'
import {
  banners,
  destinations,
  faqGroups,
  guides,
  taxonomies,
  tourDepartures,
  tourMarketing,
  tourMarketingTags,
  tours
} from '../db/schema'
import { readModuleDoc } from './module'
import { asArray, asNumber, asString, loadLinkIndex, resolveAsset, resolveLink } from './resolve'
import type { LinkIndex } from './resolve'

const HOME_BLOCK_TYPES = new Set([
  'banner',
  'tour-list',
  'destinations',
  'guides',
  'why-us',
  'reviews',
  'faq',
  'mobile-service-grid',
  'mobile-promo'
])

/** 旅行團卡片（與 app/data/tours.ts 的 ShortTour 同構，前台 ShortTourCard 可直接用） */
export interface ResolvedShortTour {
  id: string
  imageUrl: string
  departureSchedule: string
  title: string
  tourCode: string
  days: number
  price: number
}

export interface ResolvedBannerItem {
  id: string
  image: string
  title: string
  to: string | null
}

export interface ResolvedDestinationCard {
  id: string
  slug: string
  name: string
  tagline: string
  image: string
}

export interface ResolvedGuideCard {
  id: string
  slug: string
  title: string
  summary: string
  imageUrl: string
  publishedDate: string | null
}

export interface ResolvedWhyUsItem {
  icon: string
  title: string
  text: string
}

export interface ResolvedReviewItem {
  score: number
  name: string
  avatar: string | null
  date: string
  text: string
}

export interface ResolvedFaqItem {
  q: string
  a: string[]
}

export interface ResolvedFaqGroup {
  id: string
  category: string
  items: ResolvedFaqItem[]
}

export interface ResolvedServiceItem {
  id: string
  label: string
  icon: string
  to: string
  bg: string
  color: string
}

export interface ResolvedPromoItem {
  tourId: string
  title: string
  imageUrl: string
}

export interface ResolvedHomeBlock {
  id: string
  type: string
  name: string
  title: string
  subtitle: string
  anchor: string
  device: string
  /** 依 type 不同而異的已解析資料；前台按 type 取用 */
  data: Record<string, unknown>
}

export interface ResolvedHome {
  blocks: ResolvedHomeBlock[]
}

// ---------------------------------------------------------------------------
// 取值小工具
// ---------------------------------------------------------------------------

function asConfig(block: Record<string, unknown>): Record<string, unknown> {
  const c = block.config
  return c && typeof c === 'object' && !Array.isArray(c) ? (c as Record<string, unknown>) : {}
}

function asStringList(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((v): v is string => typeof v === 'string' && v.trim().length > 0).map(v => v.trim())
    : []
}

function clampLimit(value: unknown, fallback: number, max: number): number {
  const n = asNumber(value)
  if (n === null || n < 1) return fallback
  return Math.min(Math.floor(n), max)
}

function docOf(row: { published: unknown }): Record<string, unknown> {
  return (row.published ?? {}) as Record<string, unknown>
}

// ---------------------------------------------------------------------------
// Banner（banners 表，位置 home_pc / home_mobile）
// ---------------------------------------------------------------------------

async function loadBannerItems(position: string, index: LinkIndex): Promise<ResolvedBannerItem[]> {
  const now = new Date()
  const rows = await getDb()
    .select({ id: banners.id, published: banners.published })
    .from(banners)
    .where(
      and(
        eq(banners.position, position),
        eq(banners.status, 'published'),
        eq(banners.enabled, true),
        isNull(banners.archivedAt),
        or(isNull(banners.startAt), lte(banners.startAt, now)),
        or(isNull(banners.endAt), gte(banners.endAt, now))
      )
    )
    .orderBy(asc(banners.sort))

  return rows
    .map(row => {
      const doc = docOf(row)
      return {
        id: row.id,
        image: resolveAsset(doc.image),
        title: asString(doc.title),
        to: resolveLink(doc.link as never, index)
      }
    })
    .filter(item => item.image)
}

// ---------------------------------------------------------------------------
// 旅行團列表（tours / tour_departures / tour_marketing / tour_marketing_tags）
// ---------------------------------------------------------------------------

/** 依「標籤名稱」找出帶有這些標籤的可用團號（service_tag / destination_tag） */
async function matchTourCodesByTagNames(names: string[]): Promise<Set<string>> {
  const db = getDb()
  const tagRows = await db
    .select({ id: taxonomies.id })
    .from(taxonomies)
    .where(
      and(
        inArray(taxonomies.name, names),
        inArray(taxonomies.type, ['service_tag', 'destination_tag']),
        eq(taxonomies.enabled, true)
      )
    )
  if (!tagRows.length) return new Set()

  const links = await db
    .select({ tourCode: tourMarketingTags.tourCode })
    .from(tourMarketingTags)
    .where(inArray(tourMarketingTags.tagId, tagRows.map(t => t.id)))
  return new Set(links.map(l => l.tourCode))
}

/** 自動取數時的排序：精選優先 → 推薦權重 → 排序值 → 團號 */
async function orderToursByMarketing<T extends { tourCode: string }>(rows: T[]): Promise<T[]> {
  if (rows.length <= 1) return rows
  const marketing = await getDb()
    .select({
      tourCode: tourMarketing.tourCode,
      isFeatured: tourMarketing.isFeatured,
      recommendWeight: tourMarketing.recommendWeight,
      sort: tourMarketing.sort
    })
    .from(tourMarketing)
    .where(inArray(tourMarketing.tourCode, rows.map(r => r.tourCode)))
  const map = new Map(marketing.map(m => [m.tourCode, m]))

  return [...rows].sort((a, b) => {
    const ma = map.get(a.tourCode)
    const mb = map.get(b.tourCode)
    const fa = ma?.isFeatured ? 1 : 0
    const fb = mb?.isFeatured ? 1 : 0
    if (fa !== fb) return fb - fa
    const ra = ma?.recommendWeight ?? 0
    const rb = mb?.recommendWeight ?? 0
    if (ra !== rb) return rb - ra
    const sa = ma?.sort ?? 0
    const sb = mb?.sort ?? 0
    if (sa !== sb) return sa - sb
    return a.tourCode < b.tourCode ? -1 : a.tourCode > b.tourCode ? 1 : 0
  })
}

type TourRow = { tourCode: string; name: string; portal: unknown }

async function loadShortTours(block: Record<string, unknown>): Promise<ResolvedShortTour[]> {
  const db = getDb()
  const config = asConfig(block)
  const limit = clampLimit(config.limit, 8, 24)
  const mode = asString(config.mode) || 'auto'

  let rows: TourRow[] = []

  if (mode === 'manual') {
    const codes = asStringList(config.tourIds)
    if (!codes.length) return []
    const found = await db
      .select({ tourCode: tours.tourCode, name: tours.name, portal: tours.portal })
      .from(tours)
      .where(and(inArray(tours.tourCode, codes), eq(tours.isVisible, true), isNull(tours.removedAt)))
    const byCode = new Map(found.map(r => [r.tourCode, r]))
    rows = codes.map(code => byCode.get(code)).filter((r): r is TourRow => !!r).slice(0, limit)
  } else {
    const conditions = [eq(tours.isVisible, true), isNull(tours.removedAt)]
    const category = asString(config.category)
    if (category) conditions.push(eq(tours.categoryKey, category))

    const tagNames = asStringList(config.tags)
    if (tagNames.length) {
      const matched = await matchTourCodesByTagNames(tagNames)
      if (!matched.size) return []
      conditions.push(inArray(tours.tourCode, [...matched]))
    }

    const found = await db
      .select({ tourCode: tours.tourCode, name: tours.name, portal: tours.portal })
      .from(tours)
      .where(and(...conditions))
    rows = (await orderToursByMarketing(found)).slice(0, limit)
  }

  if (!rows.length) return []
  const codes = rows.map(r => r.tourCode)

  const [marketingRows, priceRows] = await Promise.all([
    db
      .select({ tourCode: tourMarketing.tourCode, titleOverride: tourMarketing.titleOverride })
      .from(tourMarketing)
      .where(inArray(tourMarketing.tourCode, codes)),
    db
      .select({ tourCode: tourDepartures.tourCode, price: tourDepartures.displayPriceCents })
      .from(tourDepartures)
      .where(
        and(
          inArray(tourDepartures.tourCode, codes),
          isNull(tourDepartures.removedAt),
          isNotNull(tourDepartures.displayPriceCents)
        )
      )
  ])

  const titleOverrides = new Map(marketingRows.map(m => [m.tourCode, asString(m.titleOverride)]))
  const minPrice = new Map<string, number>()
  for (const p of priceRows) {
    const value = p.price as number
    const current = minPrice.get(p.tourCode)
    if (current === undefined || value < current) minPrice.set(p.tourCode, value)
  }

  return rows
    .map(row => {
      const portal = (row.portal ?? {}) as Record<string, unknown>
      const cents = minPrice.get(row.tourCode)
      return {
        id: row.tourCode,
        imageUrl: resolveAsset(portal.image),
        departureSchedule: asString(portal.departure),
        title: titleOverrides.get(row.tourCode) || row.name,
        tourCode: row.tourCode,
        days: asNumber(portal.days) ?? 0,
        price: cents !== undefined ? Math.round(cents / 100) : 0
      }
    })
    .filter(tour => tour.imageUrl)
}

// ---------------------------------------------------------------------------
// 熱門目的地（destinations）
// ---------------------------------------------------------------------------

function toDestinationCard(row: {
  id: string
  slug: string
  publishedSlug: string | null
  published: unknown
}): ResolvedDestinationCard {
  const doc = docOf(row)
  return {
    id: row.id,
    slug: row.publishedSlug || row.slug,
    name: asString(doc.name),
    tagline: asString(doc.tagline),
    image: resolveAsset(doc.image)
  }
}

async function loadDestinationCards(ids: string[], limit: number): Promise<ResolvedDestinationCard[]> {
  const db = getDb()

  if (ids.length) {
    const rows = await db
      .select()
      .from(destinations)
      .where(and(inArray(destinations.id, ids), eq(destinations.status, 'published')))
    const byId = new Map(rows.map(r => [r.id, r]))
    return ids
      .map(id => byId.get(id))
      .filter((r): r is NonNullable<typeof r> => !!r)
      .slice(0, limit)
      .map(toDestinationCard)
      .filter(card => card.image)
  }

  const rows = await db
    .select()
    .from(destinations)
    .where(eq(destinations.status, 'published'))
    .orderBy(asc(destinations.sort))
    .limit(limit)
  return rows.map(toDestinationCard).filter(card => card.image)
}

// ---------------------------------------------------------------------------
// 旅遊攻略（guides）
// ---------------------------------------------------------------------------

function toGuideCard(row: {
  id: string
  slug: string
  publishedSlug: string | null
  publishedDate: string | null
  published: unknown
}): ResolvedGuideCard {
  const doc = docOf(row)
  return {
    id: row.id,
    slug: row.publishedSlug || row.slug,
    title: asString(doc.title),
    summary: asString(doc.summary),
    imageUrl: resolveAsset(doc.imageUrl),
    publishedDate: row.publishedDate
  }
}

async function loadGuideCards(mode: string, ids: string[], limit: number): Promise<ResolvedGuideCard[]> {
  const db = getDb()

  if (mode === 'manual') {
    if (!ids.length) return []
    const rows = await db
      .select()
      .from(guides)
      .where(and(inArray(guides.id, ids), eq(guides.status, 'published')))
    const byId = new Map(rows.map(r => [r.id, r]))
    return ids
      .map(id => byId.get(id))
      .filter((r): r is NonNullable<typeof r> => !!r)
      .slice(0, limit)
      .map(toGuideCard)
      .filter(card => card.imageUrl)
  }

  const rows = await db
    .select()
    .from(guides)
    .where(eq(guides.status, 'published'))
    .orderBy(desc(guides.publishedDate), asc(guides.sort))
    .limit(limit)
  return rows.map(toGuideCard).filter(card => card.imageUrl)
}

// ---------------------------------------------------------------------------
// FAQ（faq_groups）
// ---------------------------------------------------------------------------

async function loadFaqGroup(groupId: string, limit: number): Promise<ResolvedFaqGroup | null> {
  if (!groupId) return null
  const rows = await getDb()
    .select()
    .from(faqGroups)
    .where(and(eq(faqGroups.id, groupId), eq(faqGroups.status, 'published')))
    .limit(1)
  const row = rows[0]
  if (!row) return null

  const doc = docOf(row)
  const items: ResolvedFaqItem[] = asArray(doc.items)
    .filter(item => item.enabled !== false)
    .map(item => ({
      q: asString(item.q),
      a: Array.isArray(item.a) ? item.a.map(v => String(v)) : asString(item.a) ? [asString(item.a)] : []
    }))
    .filter(item => item.q)
    .slice(0, limit)

  if (!items.length) return null
  return { id: row.id, category: asString(doc.category), items }
}

// ---------------------------------------------------------------------------
// 區塊資料解析
// ---------------------------------------------------------------------------

/** 回傳 null 表示該區塊不輸出（引用全數失效或內容為空） */
async function resolveBlockData(
  type: string,
  block: Record<string, unknown>,
  index: LinkIndex
): Promise<Record<string, unknown> | null> {
  const config = asConfig(block)

  switch (type) {
    case 'banner': {
      const [pc, mobile] = await Promise.all([
        loadBannerItems('home_pc', index),
        loadBannerItems('home_mobile', index)
      ])
      // 空陣列仍輸出：由前台決定是否回退預設首圖
      return { pc, mobile }
    }

    case 'tour-list': {
      const tours = await loadShortTours(block)
      if (!tours.length) return null
      return {
        mode: asString(config.mode) || 'auto',
        cities: asStringList(config.cities),
        defaultTag: asString(config.defaultTag),
        moreText: asString(config.moreText) || '查看更多',
        moreLink: resolveLink(config.moreLink as never, index),
        tours
      }
    }

    case 'destinations': {
      const list = await loadDestinationCards(asStringList(config.destinationIds), clampLimit(config.limit, 8, 24))
      return list.length ? { list } : null
    }

    case 'guides': {
      const list = await loadGuideCards(
        asString(config.mode) || 'latest',
        asStringList(config.guideIds),
        clampLimit(config.limit, 3, 12)
      )
      return list.length ? { list } : null
    }

    case 'why-us': {
      const columns = asArray(config.columns)
      const itemsOf = (side: string): ResolvedWhyUsItem[] => {
        const column = columns.find(c => c.side === side)
        return asArray(column?.items).map(item => ({
          icon: asString(item.icon),
          title: asString(item.title),
          text: asString(item.text)
        }))
      }
      return { image: resolveAsset(config.image), left: itemsOf('left'), right: itemsOf('right') }
    }

    case 'reviews': {
      const items: ResolvedReviewItem[] = asArray(config.items).map(item => ({
        score: asNumber(item.score) ?? 0,
        name: asString(item.name),
        avatar: item.avatar ? resolveAsset(item.avatar) : null,
        date: asString(item.date),
        text: asString(item.text)
      }))
      return { items }
    }

    case 'faq': {
      const group = await loadFaqGroup(asString(config.groupId), clampLimit(config.limit, 6, 20))
      if (!group) return null
      return { group, moreLink: resolveLink(config.moreLink as never, index) }
    }

    case 'mobile-service-grid': {
      const items: ResolvedServiceItem[] = asArray(config.items).map(item => ({
        id: asString(item.id),
        label: asString(item.label),
        icon: asString(item.icon),
        to: asString(item.to),
        bg: asString(item.bg),
        color: asString(item.color)
      }))
      return { items }
    }

    case 'mobile-promo': {
      const items: ResolvedPromoItem[] = asArray(config.items).map(item => ({
        tourId: asString(item.tourId),
        title: asString(item.title),
        imageUrl: resolveAsset(item.imageUrl)
      }))
      return { items }
    }

    default:
      return null
  }
}

/**
 * 讀取前台首頁裝修。
 * 尚未初始化 / 尚未發佈時返回 null，由前台回退到預設版面。
 */
export async function readHome(useDraft = false): Promise<ResolvedHome | null> {
  const doc = await readModuleDoc('home', useDraft)
  if (!doc) return null

  const rawBlocks = asArray(doc.blocks).filter(block => block.enabled !== false)
  if (!rawBlocks.length) return { blocks: [] }

  const index = await loadLinkIndex()
  const blocks: ResolvedHomeBlock[] = []

  for (const raw of rawBlocks) {
    const type = asString(raw.type)
    if (!HOME_BLOCK_TYPES.has(type)) continue

    const data = await resolveBlockData(type, raw, index)
    if (!data) continue

    blocks.push({
      id: asString(raw.id),
      type,
      name: asString(raw.name),
      title: asString(raw.title),
      subtitle: asString(raw.subtitle),
      anchor: asString(raw.anchor),
      device: asString(raw.device) || 'all',
      data
    })
  }

  return { blocks }
}
