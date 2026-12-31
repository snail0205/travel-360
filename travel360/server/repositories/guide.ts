/**
 * 旅遊攻略（guides）前台讀取。
 *
 * 前台只讀「已發佈」快照；帶 ?preview=1 的登入管理員改讀 draft。
 * 庫裡沒有可用攻略時返回 null，由前台回退到內建資料（app/data/tours.ts）。
 *
 * 關聯解析（方案 §7.5）：
 *   - relatedTours：doc.relatedTourIds 對應的「已上架且未下架」產品，按填寫順序去重；
 *     價格/團期只取投影（tour_departures 最低價、portal 出發資訊），不在正文寫死數字
 *   - 圖片欄位（封面與正文 img 區塊）統一走 resolveAsset
 */

import { and, asc, desc, eq, inArray, isNotNull, isNull } from 'drizzle-orm'
import { getDb } from '../db/client'
import { guides, tourDepartures, tourMarketing, tours } from '../db/schema'
import { normalizeGuideDoc, type GuideDoc } from '../../shared/cms/guides'
import { asNumber, asString, resolveAsset } from './resolve'

export interface ResolvedGuideTour {
  id: string
  title: string
  imageUrl: string
  days: number
  price: number
  departureSchedule: string
}

export interface ResolvedGuide extends GuideDoc {
  id: string
  relatedTours: ResolvedGuideTour[]
}

export interface ResolvedGuideListItem {
  id: string
  slug: string
  title: string
  summary: string
  imageUrl: string
  tags: string[]
  publishedDate: string
  featured: boolean
}

function docOfRow(row: { draft: unknown; published: unknown }, useDraft: boolean): unknown {
  return useDraft ? row.draft : row.published
}

/** 一次請求內批量解析關聯團號（只認已上架且未下架），按傳入順序去重 */
async function loadRelatedTours(codes: string[]): Promise<ResolvedGuideTour[]> {
  if (!codes.length) return []
  const db = getDb()
  const [tourRows, overrideRows, priceRows] = await Promise.all([
    db
      .select({ tourCode: tours.tourCode, name: tours.name, portal: tours.portal })
      .from(tours)
      .where(and(inArray(tours.tourCode, codes), eq(tours.isVisible, true), isNull(tours.removedAt))),
    db.select({ tourCode: tourMarketing.tourCode, titleOverride: tourMarketing.titleOverride }).from(tourMarketing),
    db
      .select({ tourCode: tourDepartures.tourCode, price: tourDepartures.displayPriceCents })
      .from(tourDepartures)
      .where(and(inArray(tourDepartures.tourCode, codes), isNull(tourDepartures.removedAt), isNotNull(tourDepartures.displayPriceCents)))
  ])

  const overrides = new Map(overrideRows.map(r => [r.tourCode, asString(r.titleOverride)]))
  const minPrice = new Map<string, number>()
  for (const row of priceRows) {
    const value = Number(row.price)
    if (!Number.isFinite(value)) continue
    const current = minPrice.get(row.tourCode)
    if (current === undefined || value < current) minPrice.set(row.tourCode, value)
  }

  const byCode = new Map<string, ResolvedGuideTour>()
  for (const row of tourRows) {
    const portal = (row.portal ?? {}) as Record<string, unknown>
    const cents = minPrice.get(row.tourCode)
    byCode.set(row.tourCode, {
      id: row.tourCode,
      title: overrides.get(row.tourCode) || row.name,
      imageUrl: resolveAsset(portal.image),
      days: asNumber(portal.days) ?? 0,
      price: cents !== undefined ? Math.round(cents / 100) : 0,
      departureSchedule: asString(portal.departure)
    })
  }

  const seen = new Set<string>()
  const out: ResolvedGuideTour[] = []
  for (const code of codes) {
    const tour = byCode.get(code)
    if (!tour || seen.has(code)) continue
    seen.add(code)
    out.push(tour)
  }
  return out
}

/** 正文區塊裡的圖片 url 還原成可訪問路徑 */
function resolveSectionImages(doc: GuideDoc): GuideDoc {
  const sections = doc.sections.map(section => ({
    heading: section.heading,
    blocks: section.blocks.map((block) => {
      if (block.type === 'img') return { ...block, url: resolveAsset(block.url) }
      return block
    })
  }))
  return { ...doc, sections }
}

export async function readGuideList(useDraft = false): Promise<ResolvedGuideListItem[] | null> {
  const conditions = [isNull(guides.archivedAt)]
  if (!useDraft) conditions.push(eq(guides.status, 'published'))

  const rows = await getDb()
    .select()
    .from(guides)
    .where(and(...conditions))
    .orderBy(desc(guides.publishedDate), asc(guides.sort))

  if (!rows.length) return null

  const items: ResolvedGuideListItem[] = []
  for (const row of rows) {
    const doc = normalizeGuideDoc(docOfRow(row, useDraft), row.publishedSlug || row.slug)
    if (!doc.title) continue
    items.push({
      id: row.id,
      slug: (useDraft ? row.slug : row.publishedSlug) || row.slug,
      title: doc.title,
      summary: doc.summary,
      imageUrl: resolveAsset(doc.imageUrl),
      tags: doc.tags,
      publishedDate: doc.publishedDate || (row.publishedDate ?? ''),
      featured: doc.featured
    })
  }

  return items.length ? items : null
}

export async function readGuideBySlug(slug: string, useDraft = false): Promise<ResolvedGuide | null> {
  const conditions = [isNull(guides.archivedAt)]
  if (useDraft) conditions.push(eq(guides.slug, slug))
  else conditions.push(eq(guides.status, 'published'), eq(guides.publishedSlug, slug))

  const rows = await getDb()
    .select()
    .from(guides)
    .where(and(...conditions))
    .limit(1)
  const row = rows[0]
  if (!row) return null

  const doc = normalizeGuideDoc(docOfRow(row, useDraft), row.publishedSlug || row.slug)
  const publicSlug = (useDraft ? row.slug : row.publishedSlug) || row.slug
  const withImages = resolveSectionImages(doc)

  return {
    ...withImages,
    slug: publicSlug,
    imageUrl: resolveAsset(doc.imageUrl),
    id: row.id,
    relatedTours: await loadRelatedTours(doc.relatedTourIds)
  }
}
