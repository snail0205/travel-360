/**
 * 目的地專題（destinations）前台讀取。
 *
 * 前台只讀「已發佈」快照；帶 ?preview=1 的登入管理員改讀 draft。
 * 庫裡沒有可用目的地時返回 null，由前台回退到內建資料（app/data/destinations.ts）。
 *
 * 關聯解析（方案 §7.4）：
 *   - tours：destinationTags 對應的 destination_tag 標籤匹配到的已上架產品 + extraTourIds 手工補充，
 *     過濾 is_visible 且未 removed，按「extraTourIds 順序 → 關聯團號排序」去重；無產品返回空陣列（前台不渲染空行程）
 *   - relatedGuides：doc.guideIds 對應的已發佈攻略（按 guideIds 順序）
 *   - relatedDestinations：同分類的其他已發佈目的地（最多 4 個）
 */

import { and, asc, eq, inArray, isNotNull, isNull, ne, or, type SQL } from 'drizzle-orm'
import { getDb } from '../db/client'
import {
  destinations,
  guides,
  taxonomies,
  tourDepartures,
  tourMarketing,
  tourMarketingTags,
  tours
} from '../db/schema'
import { normalizeDestinationDoc, type DestinationCategory, type DestinationDoc } from '../../shared/cms/destinations'
import { asNumber, asString, resolveAsset } from './resolve'

export interface ResolvedDestinationTour {
  id: string
  title: string
  imageUrl: string
  days: number
  price: number
  departureSchedule: string
}

export interface ResolvedDestinationGuide {
  id: string
  title: string
  summary: string
  imageUrl: string
}

export interface ResolvedDestinationRelated {
  slug: string
  name: string
  nameEn: string
  image: string
}

export interface ResolvedDestination extends DestinationDoc {
  id: string
  tours: ResolvedDestinationTour[]
  relatedGuides: ResolvedDestinationGuide[]
  relatedDestinations: ResolvedDestinationRelated[]
}

export interface ResolvedDestinationListItem {
  id: string
  slug: string
  name: string
  nameEn: string
  category: DestinationCategory
  image: string
  tagline: string
  summary: string
  highlightsCount: number
  tourCount: number
  featured: boolean
}

interface TourCache {
  tours: Map<string, Omit<ResolvedDestinationTour, 'id'>>
  /** destination_tag key → 匹配到的團號（已排序） */
  tagTourCodes: Map<string, string[]>
}

function docOfRow(row: { draft: unknown; published: unknown }, useDraft: boolean): unknown {
  return useDraft ? row.draft : row.published
}

/** 一次請求內批量組好可上架產品與標籤關聯，避免逐個目的地查庫 */
async function loadTourCache(): Promise<TourCache> {
  const db = getDb()
  const [tourRows, overrideRows, priceRows, tagRows, linkRows] = await Promise.all([
    db
      .select({ tourCode: tours.tourCode, name: tours.name, portal: tours.portal })
      .from(tours)
      .where(and(eq(tours.isVisible, true), isNull(tours.removedAt))),
    db.select({ tourCode: tourMarketing.tourCode, titleOverride: tourMarketing.titleOverride }).from(tourMarketing),
    db
      .select({ tourCode: tourDepartures.tourCode, price: tourDepartures.displayPriceCents })
      .from(tourDepartures)
      .where(and(isNull(tourDepartures.removedAt), isNotNull(tourDepartures.displayPriceCents))),
    db
      .select({ id: taxonomies.id, key: taxonomies.key })
      .from(taxonomies)
      .where(and(eq(taxonomies.type, 'destination_tag'), eq(taxonomies.enabled, true))),
    db.select({ tagId: tourMarketingTags.tagId, tourCode: tourMarketingTags.tourCode }).from(tourMarketingTags)
  ])

  const overrides = new Map(overrideRows.map(r => [r.tourCode, asString(r.titleOverride)]))
  const minPrice = new Map<string, number>()
  for (const row of priceRows) {
    const value = Number(row.price)
    if (!Number.isFinite(value)) continue
    const current = minPrice.get(row.tourCode)
    if (current === undefined || value < current) minPrice.set(row.tourCode, value)
  }

  const tourMap = new Map<string, Omit<ResolvedDestinationTour, 'id'>>()
  for (const row of tourRows) {
    const portal = (row.portal ?? {}) as Record<string, unknown>
    const cents = minPrice.get(row.tourCode)
    tourMap.set(row.tourCode, {
      title: overrides.get(row.tourCode) || row.name,
      imageUrl: resolveAsset(portal.image),
      days: asNumber(portal.days) ?? 0,
      price: cents !== undefined ? Math.round(cents / 100) : 0,
      departureSchedule: asString(portal.departure)
    })
  }

  const tagIdToKey = new Map(tagRows.map(r => [r.id, r.key]))
  const tagTourCodes = new Map<string, string[]>()
  for (const link of linkRows) {
    const key = tagIdToKey.get(link.tagId)
    if (!key) continue
    const list = tagTourCodes.get(key) ?? []
    list.push(link.tourCode)
    tagTourCodes.set(key, list)
  }
  for (const list of tagTourCodes.values()) list.sort()

  return { tours: tourMap, tagTourCodes }
}

function resolveTours(doc: DestinationDoc, cache: TourCache, fallbackImage: string): ResolvedDestinationTour[] {
  const seen = new Set<string>()
  const out: ResolvedDestinationTour[] = []

  const push = (code: string) => {
    if (seen.has(code)) return
    const tour = cache.tours.get(code)
    if (!tour) return
    seen.add(code)
    out.push({
      id: code,
      title: tour.title,
      imageUrl: tour.imageUrl || fallbackImage,
      days: tour.days,
      price: tour.price,
      departureSchedule: tour.departureSchedule
    })
  }

  // 1) 手工補充團號（依後台填寫順序）
  for (const code of doc.extraTourIds) push(code)
  // 2) 目的地標籤匹配（依團號排序）
  for (const tag of doc.destinationTags) {
    for (const code of cache.tagTourCodes.get(tag) ?? []) push(code)
  }
  return out
}

async function loadRelatedGuides(ids: string[]): Promise<ResolvedDestinationGuide[]> {
  if (!ids.length) return []
  const rows = await getDb()
    .select({
      slug: guides.slug,
      publishedSlug: guides.publishedSlug,
      published: guides.published
    })
    .from(guides)
    .where(
      and(
        isNull(guides.archivedAt),
        eq(guides.status, 'published'),
        or(inArray(guides.slug, ids), inArray(guides.publishedSlug, ids))
      )
    )

  const bySlug = new Map<string, ResolvedDestinationGuide>()
  for (const row of rows) {
    const source = row.published
    if (!source || typeof source !== 'object' || Array.isArray(source)) continue
    const doc = source as Record<string, unknown>
    const publicSlug = row.publishedSlug || row.slug
    const guide: ResolvedDestinationGuide = {
      id: publicSlug,
      title: asString(doc.title),
      summary: asString(doc.summary),
      imageUrl: resolveAsset(doc.imageUrl)
    }
    bySlug.set(row.slug, guide)
    bySlug.set(publicSlug, guide)
  }

  const seen = new Set<string>()
  const out: ResolvedDestinationGuide[] = []
  for (const id of ids) {
    const guide = bySlug.get(id)
    if (!guide || seen.has(guide.id)) continue
    seen.add(guide.id)
    out.push(guide)
  }
  return out
}

async function loadRelatedDestinations(
  category: DestinationCategory,
  excludeId: string
): Promise<ResolvedDestinationRelated[]> {
  const rows = await getDb()
    .select({
      id: destinations.id,
      slug: destinations.slug,
      publishedSlug: destinations.publishedSlug,
      published: destinations.published
    })
    .from(destinations)
    .where(
      and(
        isNull(destinations.archivedAt),
        eq(destinations.status, 'published'),
        eq(destinations.category, category),
        ne(destinations.id, excludeId)
      )
    )
    .orderBy(asc(destinations.sort), asc(destinations.slug))
    .limit(4)

  return rows
    .map(row => {
      const source = row.published
      const doc = source && typeof source === 'object' && !Array.isArray(source) ? (source as Record<string, unknown>) : {}
      return {
        slug: row.publishedSlug || row.slug,
        name: asString(doc.name),
        nameEn: asString(doc.nameEn),
        image: resolveAsset(doc.image)
      }
    })
    .filter(item => item.name)
}

export async function readDestinationList(useDraft = false): Promise<ResolvedDestinationListItem[] | null> {
  const conditions: (SQL | undefined)[] = [isNull(destinations.archivedAt)]
  if (!useDraft) conditions.push(eq(destinations.status, 'published'))

  const rows = await getDb()
    .select()
    .from(destinations)
    .where(and(...conditions))
    .orderBy(asc(destinations.sort), asc(destinations.slug))

  if (!rows.length) return null

  const cache = await loadTourCache()
  const items: ResolvedDestinationListItem[] = []

  for (const row of rows) {
    const doc = normalizeDestinationDoc(docOfRow(row, useDraft), row.publishedSlug || row.slug)
    if (!doc.name) continue
    const publicSlug = (useDraft ? row.slug : row.publishedSlug) || row.slug
    const tours = resolveTours(doc, cache, resolveAsset(doc.image))
    items.push({
      id: row.id,
      slug: publicSlug,
      name: doc.name,
      nameEn: doc.nameEn,
      category: doc.category,
      image: resolveAsset(doc.image),
      tagline: doc.tagline,
      summary: doc.summary,
      highlightsCount: doc.highlights.length,
      tourCount: tours.length,
      featured: doc.featured
    })
  }

  return items.length ? items : null
}

export async function readDestinationBySlug(slug: string, useDraft = false): Promise<ResolvedDestination | null> {
  const conditions: (SQL | undefined)[] = [isNull(destinations.archivedAt)]
  if (useDraft) conditions.push(or(eq(destinations.slug, slug), eq(destinations.publishedSlug, slug)))
  else conditions.push(eq(destinations.status, 'published'), eq(destinations.publishedSlug, slug))

  const rows = await getDb()
    .select()
    .from(destinations)
    .where(and(...conditions))
    .limit(1)
  const row = rows[0]
  if (!row) return null

  const doc = normalizeDestinationDoc(docOfRow(row, useDraft), row.publishedSlug || row.slug)
  const publicSlug = (useDraft ? row.slug : row.publishedSlug) || row.slug
  const image = resolveAsset(doc.image)
  const hero = resolveAsset(doc.hero)

  const [cache, relatedGuides, relatedDestinations] = await Promise.all([
    loadTourCache(),
    loadRelatedGuides(doc.guideIds),
    loadRelatedDestinations(doc.category, row.id)
  ])

  return {
    ...doc,
    slug: publicSlug,
    image,
    hero,
    gallery: doc.gallery.map(resolveAsset).filter(Boolean),
    id: row.id,
    tours: resolveTours(doc, cache, image),
    relatedGuides,
    relatedDestinations
  }
}
