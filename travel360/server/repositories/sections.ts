/**
 * 區塊解析層：把後台保存的區塊清單解析成前台可直接渲染的資料，供首頁裝修（module:home）使用。
 *
 * 規則：
 *   - 區塊本身只保留 id / type / name / title / subtitle / anchor / device，
 *     型別相關內容放在 data 裡，由前台按 type 取用。
 *   - 引用的實體（banner / 團號 / 目的地 / 攻略 / FAQ 分組）一律只認已發佈 / 已上架，
 *     查不到即整個區塊不輸出（避免出現空殼或假連結）。
 *
 * 與 app/components/CmsSections.vue 及後台 SectionList.vue 的區塊類型一一對應。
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
import { asArray, asNumber, asString, loadLinkIndex, resolveAsset, resolveLink } from './resolve'
import type { LinkIndex } from './resolve'
import {
  SECTION_TYPES,
  DESTINATIONS_MAX_CARDS,
  faqGroupIdsOf,
  type ResolvedBannerItem,
  type ResolvedDestinationCard,
  type ResolvedFaqGroup,
  type ResolvedFaqItem,
  type ResolvedGuideCard,
  type ResolvedPromoItem,
  type ResolvedReviewItem,
  type ResolvedSection,
  type ResolvedServiceItem,
  type ResolvedShortTour,
  type ResolvedWhyUsItem
} from '../../shared/cms/sections'

export type {
  ResolvedBannerItem,
  ResolvedDestinationCard,
  ResolvedFaqGroup,
  ResolvedGuideCard,
  ResolvedHome,
  ResolvedHomeBlock,
  ResolvedPromoItem,
  ResolvedReviewItem,
  ResolvedSection,
  ResolvedServiceItem,
  ResolvedShortTour,
  ResolvedWhyUsItem
} from '../../shared/cms/sections'

const SECTION_TYPE_SET = new Set(SECTION_TYPES.map(t => t.type))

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

/**
 * 取某個位置的可用 Banner。
 *
 * preview=true（僅登入管理員的預覽／預覽解析）時讀「草稿」快照，且不要求已發佈，
 * 讓後台改完 Banner 草稿就能在畫布看到；其餘有效條件（position、enabled、
 * 未封存、生效期、sort）照舊。公開請求一律只讀已發佈。
 */
async function loadBannerItems(
  position: string,
  index: LinkIndex,
  preview = false
): Promise<ResolvedBannerItem[]> {
  const now = new Date()
  const conds = [
    eq(banners.position, position),
    eq(banners.enabled, true),
    isNull(banners.archivedAt),
    or(isNull(banners.startAt), lte(banners.startAt, now)),
    or(isNull(banners.endAt), gte(banners.endAt, now))
  ]
  if (!preview) conds.push(eq(banners.status, 'published'))

  const rows = await getDb()
    .select({ id: banners.id, doc: preview ? banners.draft : banners.published })
    .from(banners)
    .where(and(...conds))
    .orderBy(asc(banners.sort))

  return rows
    .map(row => {
      const doc = (row.doc ?? {}) as Record<string, unknown>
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

/**
 * 依分組 id 清單載入已發佈的 FAQ 分組（依傳入順序輸出，即後台勾選順序）。
 * limit 為所有分組的問題總數上限；截斷後為空的分組不輸出。
 */
async function loadFaqGroups(groupIds: string[], limit: number): Promise<ResolvedFaqGroup[]> {
  if (!groupIds.length) return []
  const rows = await getDb()
    .select()
    .from(faqGroups)
    .where(and(inArray(faqGroups.id, groupIds), eq(faqGroups.status, 'published')))
  const byId = new Map(rows.map(r => [r.id, r]))

  const groups: ResolvedFaqGroup[] = []
  let remaining = limit
  for (const id of groupIds) {
    if (remaining < 1) break
    const row = byId.get(id)
    if (!row) continue

    const doc = docOf(row)
    const items: ResolvedFaqItem[] = asArray(doc.items)
      .filter(item => item.enabled !== false)
      .map(item => ({
        q: asString(item.q),
        a: Array.isArray(item.a) ? item.a.map(v => String(v)) : asString(item.a) ? [asString(item.a)] : []
      }))
      .filter(item => item.q)
      .slice(0, remaining)

    if (!items.length) continue
    remaining -= items.length
    groups.push({ id: row.id, category: asString(doc.category), items })
  }
  return groups
}

// ---------------------------------------------------------------------------
// 區塊資料解析
// ---------------------------------------------------------------------------

/** 回傳 null 表示該區塊不輸出（引用全數失效或內容為空） */
async function resolveSectionData(
  type: string,
  block: Record<string, unknown>,
  index: LinkIndex,
  options: ResolveOptions
): Promise<Record<string, unknown> | null> {
  const config = asConfig(block)

  switch (type) {
    case 'banner': {
      const [pc, mobile] = await Promise.all([
        loadBannerItems('home_pc', index, options.preview),
        loadBannerItems('home_mobile', index, options.preview)
      ])
      // 空陣列仍輸出：由前台決定是否回退預設首圖
      return { pc, mobile }
    }

    case 'tour-list': {
      const list = await loadShortTours(block)
      if (!list.length) return null
      return {
        mode: asString(config.mode) || 'auto',
        cities: asStringList(config.cities),
        defaultTag: asString(config.defaultTag),
        moreText: asString(config.moreText) || '查看更多',
        moreLink: resolveLink(config.moreLink as never, index),
        tours: list
      }
    }

    case 'destinations': {
      // 不論後台設定多少，一律封頂 6 張（PC 3×2 / 行動端滑動列表）
      const limit = clampLimit(config.limit, DESTINATIONS_MAX_CARDS, DESTINATIONS_MAX_CARDS)
      const list = await loadDestinationCards(asStringList(config.destinationIds), limit)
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
      const groups = await loadFaqGroups(faqGroupIdsOf(config), clampLimit(config.limit, 20, 60))
      if (!groups.length) return null
      return { groups, moreLink: resolveLink(config.moreLink as never, index) }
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

/** 解析選項：preview 僅供登入管理員的預覽（引用來源讀草稿，見 loadBannerItems） */
export interface ResolveOptions {
  preview?: boolean
}

/**
 * 解析一組區塊清單。僅輸出已啟用且解析有資料的區塊；一次請求共用一份連結索引。
 */
export async function resolveSections(
  rawBlocks: unknown,
  options: ResolveOptions = {}
): Promise<ResolvedSection[]> {
  const raw = asArray(rawBlocks).filter(block => block.enabled !== false)
  if (!raw.length) return []

  const index = await loadLinkIndex()
  const blocks: ResolvedSection[] = []

  for (const item of raw) {
    const type = asString(item.type)
    if (!SECTION_TYPE_SET.has(type)) continue

    const data = await resolveSectionData(type, item, index, options)
    if (!data) continue

    blocks.push({
      id: asString(item.id),
      type,
      name: asString(item.name),
      title: asString(item.title),
      subtitle: asString(item.subtitle),
      anchor: asString(item.anchor),
      device: asString(item.device) || 'all',
      data
    })
  }

  return blocks
}
