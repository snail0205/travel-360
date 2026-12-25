/**
 * 前台倉儲層的「引用解析」公用邏輯。
 *
 * 1. resolveAsset：把文檔裡的圖片欄位還原成可訪問 URL
 *    - 'legacy:/images/x.webp'  → '/images/x.webp'（舊站靜態資源，seed 登記為 legacy）
 *    - '/images/x.webp' / 'https://…' / 'data:…' → 原樣返回
 *    - '2026/12/uuid.webp'      → '/media/2026/12/uuid.webp'（新上傳素材的 storageKey）
 *
 * 2. loadLinkIndex + resolveLink：把 { type, target } 連結引用解析成前台路徑。
 *    站內引用（page / destination / guide / tour / category）以自然鍵查庫，
 *    只認「已發佈 / 已上架未下架」的目標；查不到即視為連結失效（返回 null，調用方丟棄）。
 *
 * 設計說明：不復用 services/media.ts 的 mediaUrl，避免把 sharp 等重依賴拖進前台讀路徑。
 */

import { and, eq, isNotNull, isNull } from 'drizzle-orm'
import { getDb } from '../db/client'
import { destinations, guides, pages, taxonomies, tours } from '../db/schema'

export interface LinkRef {
  type?: unknown
  target?: unknown
}

/** 文檔欄位安全取值（模組草稿由後台編輯，型別不可信） */
export function asString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

export function asNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function asArray(value: unknown): Record<string, any>[] {
  return Array.isArray(value) ? value.filter(v => v && typeof v === 'object' && !Array.isArray(v)) : []
}

export function resolveAsset(value: unknown): string {
  if (typeof value !== 'string') return ''
  const s = value.trim()
  if (!s) return ''
  if (s.startsWith('legacy:')) return s.slice('legacy:'.length)
  if (s.startsWith('/') || s.startsWith('data:') || /^https?:\/\//i.test(s)) return s
  return `/media/${s}`
}

/** 一次請求內建立的自然鍵索引，避免逐條連結各查一次庫 */
export interface LinkIndex {
  /** 頁面 code → 已發佈 slug */
  pages: Map<string, string>
  /** 目的地 slug → 已發佈 slug */
  destinations: Map<string, string>
  /** 攻略 slug → 已發佈 slug */
  guides: Map<string, string>
  /** 可用團號（isVisible 且未下架） */
  tours: Set<string>
  /** 已啟用的網站分類 key */
  categories: Set<string>
}

export async function loadLinkIndex(): Promise<LinkIndex> {
  const db = getDb()
  const [pageRows, destRows, guideRows, tourRows, categoryRows] = await Promise.all([
    db
      .select({ code: pages.code, slug: pages.publishedSlug })
      .from(pages)
      .where(and(eq(pages.status, 'published'), isNotNull(pages.publishedSlug))),
    db
      .select({ slug: destinations.slug, publishedSlug: destinations.publishedSlug })
      .from(destinations)
      .where(and(eq(destinations.status, 'published'), isNotNull(destinations.publishedSlug))),
    db
      .select({ slug: guides.slug, publishedSlug: guides.publishedSlug })
      .from(guides)
      .where(and(eq(guides.status, 'published'), isNotNull(guides.publishedSlug))),
    db
      .select({ code: tours.tourCode })
      .from(tours)
      .where(and(eq(tours.isVisible, true), isNull(tours.removedAt))),
    db
      .select({ key: taxonomies.key })
      .from(taxonomies)
      .where(and(eq(taxonomies.type, 'website_category'), eq(taxonomies.enabled, true)))
  ])

  return {
    pages: new Map(pageRows.filter(r => r.slug).map(r => [r.code, r.slug as string])),
    destinations: new Map(destRows.filter(r => r.publishedSlug).map(r => [r.slug, r.publishedSlug as string])),
    guides: new Map(guideRows.filter(r => r.publishedSlug).map(r => [r.slug, r.publishedSlug as string])),
    tours: new Set(tourRows.map(r => r.code)),
    categories: new Set(categoryRows.map(r => r.key))
  }
}

export function resolveLink(ref: LinkRef | undefined | null, index: LinkIndex): string | null {
  const type = typeof ref?.type === 'string' ? ref.type : 'custom'
  const target = typeof ref?.target === 'string' ? ref.target.trim() : ''
  if (!target) return null

  switch (type) {
    case 'custom':
    case 'external':
      return target
    case 'anchor':
      return target.startsWith('#') ? target : `#${target}`
    case 'page': {
      const slug = index.pages.get(target)
      return slug ? `/${slug}` : null
    }
    case 'category':
      return index.categories.has(target) ? `/category?cat=${encodeURIComponent(target)}` : null
    case 'destination': {
      const slug = index.destinations.get(target)
      return slug ? `/destination/${slug}` : null
    }
    case 'guide': {
      const slug = index.guides.get(target)
      return slug ? `/guide/${slug}` : null
    }
    case 'tour':
      return index.tours.has(target) ? `/tour/${target}` : null
    default:
      return null
  }
}
