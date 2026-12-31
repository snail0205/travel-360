/**
 * 頁面（pages）前台讀取。
 *
 * 前台只讀「已發佈」快照（status='published' 的 published 文檔）；帶 ?preview=1 的登入
 * 管理員改讀 draft。尚未初始化 / 尚未發佈時返回 null，由前台回退到內建文案
 * （app/data/pages.ts），確保頁面任何時候都有內容可渲染。
 *
 * 文檔欄位由後台編輯，型別不可信；這裡只保證「取得到物件」，具體欄位的補齊（含舊模板兼容）
 * 交由前台的 normalizePageDoc 完成。
 */

import { and, asc, eq, isNull, or } from 'drizzle-orm'
import { getDb } from '../db/client'
import { pages } from '../db/schema'
import type { PageDoc } from '../../shared/cms/pages'

export interface ResolvedPage {
  id: string
  code: string
  slug: string
  template: string
  status: string
  publishedAt: Date | null
  /** 庫中的頁面文檔（前台與內建文案合併後消費） */
  doc: PageDoc
}

export async function readPage(code: string, useDraft = false): Promise<ResolvedPage | null> {
  const rows = await getDb()
    .select({
      id: pages.id,
      code: pages.code,
      slug: pages.slug,
      publishedSlug: pages.publishedSlug,
      template: pages.template,
      status: pages.status,
      publishedAt: pages.publishedAt,
      draft: pages.draft,
      published: pages.published
    })
    .from(pages)
    .where(eq(pages.code, code))
    .limit(1)

  const row = rows[0]
  if (!row) return null

  // 非預覽：只有「已發佈」才對外，其餘（草稿 / 已撤回）回退內建文案
  if (!useDraft && row.status !== 'published') return null

  const source = useDraft ? row.draft : row.published
  if (!source || typeof source !== 'object' || Array.isArray(source)) return null

  return {
    id: row.id,
    code: row.code,
    slug: (useDraft ? row.slug : row.publishedSlug) || row.slug,
    template: row.template,
    status: row.status,
    publishedAt: row.publishedAt ?? null,
    doc: source as unknown as PageDoc
  }
}

/**
 * 依對外路徑（slug）讀取頁面：前台通用動態路由 [...] 用。
 * 非預覽時只認「已發佈且 published_slug 命中」；預覽時草稿 slug 與已發佈 slug 皆可命中。
 */
export async function readPageBySlug(slug: string, useDraft = false): Promise<ResolvedPage | null> {
  const condition = useDraft
    ? or(eq(pages.slug, slug), eq(pages.publishedSlug, slug))
    : and(eq(pages.status, 'published'), eq(pages.publishedSlug, slug))

  const rows = await getDb()
    .select({
      id: pages.id,
      code: pages.code,
      slug: pages.slug,
      publishedSlug: pages.publishedSlug,
      template: pages.template,
      status: pages.status,
      publishedAt: pages.publishedAt,
      draft: pages.draft,
      published: pages.published
    })
    .from(pages)
    .where(condition)
    .limit(1)

  const row = rows[0]
  if (!row) return null

  const source = useDraft ? row.draft : row.published
  if (!source || typeof source !== 'object' || Array.isArray(source)) return null

  return {
    id: row.id,
    code: row.code,
    slug: (useDraft ? row.slug : row.publishedSlug) || row.slug,
    template: row.template,
    status: row.status,
    publishedAt: row.publishedAt ?? null,
    doc: source as unknown as PageDoc
  }
}

export interface PublishedPageSlug {
  code: string
  slug: string
  template: string
  updatedAt: Date | null
}

/** 已發佈頁面的對外路徑清單（sitemap 動態輸出用） */
export async function listPublishedPages(): Promise<PublishedPageSlug[]> {
  const rows = await getDb()
    .select({
      code: pages.code,
      slug: pages.slug,
      publishedSlug: pages.publishedSlug,
      template: pages.template,
      updatedAt: pages.updatedAt
    })
    .from(pages)
    .where(and(eq(pages.status, 'published'), isNull(pages.archivedAt)))
    .orderBy(asc(pages.code))

  return rows.map(row => ({
    code: row.code,
    slug: row.publishedSlug || row.slug,
    template: row.template,
    updatedAt: row.updatedAt ?? null
  }))
}
