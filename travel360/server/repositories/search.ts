/**
 * 站內搜索（需求文檔 §12 P1）讀取與執行。
 *
 * - 配置落在 cms_modules.key='search'（整份草稿 / 發佈），前台只讀已發佈版本；
 *   帶 ?preview=1 的登入管理員改讀草稿。尚未初始化時回退默認配置（見 shared/cms/search.ts）。
 * - 執行搜索：按配置「已啟用的範圍 + 權重」順序，逐個內容類型做關鍵字 LIKE 查詢，
 *   合併後按權重分頁。關鍵詞會先經同義詞映射展開（expandSearchTerms）。
 * - 只輸出「已發佈且未歸檔」的內容（tours 另按 is_visible 過濾），與前台可見性一致。
 *
 * 說明：本查詢針對站內內容體量（數十至數百條）設計，直接在 JSON 字段上做 LIKE；
 * 每範圍取數上限 = pageSize × 3（封頂 60），故 total 為「合併後命中數」的實際值。
 */

import { and, asc, desc, eq, getTableColumns, inArray, isNull, or, sql, type SQL } from 'drizzle-orm'
import { getDb } from '../db/client'
import { branches, destinations, faqGroups, guides, pages, tourMarketing, tours } from '../db/schema'
import {
  expandSearchTerms,
  normalizeSearchConfig,
  SEARCH_DEFAULT_PAGE_SIZE,
  SEARCH_PAGE_SIZE_MAX,
  SEARCH_PAGE_SIZE_MIN,
  type SearchConfigDoc,
  type SearchScopeType
} from '../../shared/cms/search'
import { asString } from './resolve'
import { readModuleDoc } from './module'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>

export interface SearchResultItem {
  type: SearchScopeType
  title: string
  excerpt: string
  path: string
  /** 對外標識（團號 / slug / code），供前台去重或埋點使用 */
  code: string | null
}

export interface SearchResult {
  enabled: boolean
  placeholder: string
  hotKeywords: string[]
  /** 已啟用的範圍（供前台展示篩選入口） */
  scopes: { type: SearchScopeType; label: string; enabled: boolean }[]
  q: string
  page: number
  pageSize: number
  total: number
  items: SearchResultItem[]
}

/** 讀取站內搜索配置（已發佈；preview=true 讀草稿），未初始化時回退默認配置 */
export async function readSearchConfig(preview = false): Promise<SearchConfigDoc> {
  const doc = await readModuleDoc('search', preview)
  return normalizeSearchConfig(doc)
}

/** LIKE 通配轉義：轉義 \ % _ 後再包前後 % */
function likePattern(term: string): string {
  return `%${term.replace(/[\\%_]/g, '\\$&')}%`
}

function clampPageSize(value: number | undefined, fallback: number): number {
  const n = typeof value === 'number' && Number.isFinite(value) ? Math.round(value) : fallback
  return Math.min(SEARCH_PAGE_SIZE_MAX, Math.max(SEARCH_PAGE_SIZE_MIN, n))
}

// ---------------------------------------------------------------------------
// 內容實體範圍（6 類裡除 tours 外的 5 類共用一套查詢）
// ---------------------------------------------------------------------------

interface EntityScopeSpec {
  type: SearchScopeType
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  table: any
  /** 命中即算匹配的 JSON 字段路徑（相對 draft/published 文檔） */
  jsonFields: string[]
  /** 命中即算匹配的獨立列（如 pages.code / branches.code） */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  plainFields?: any[]
  /** 需要特殊匹配邏輯（如 FAQ 的 items 陣列）時追加的自訂條件 */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  extraTermCond?: (docCol: any, term: string) => SQL
  map: (row: Row, preview: boolean) => SearchResultItem
}

function docOf(row: Row, preview: boolean): Record<string, unknown> {
  return ((preview ? row.draft : row.published) ?? {}) as Record<string, unknown>
}

const ENTITY_SCOPES: EntityScopeSpec[] = [
  {
    type: 'destinations',
    table: destinations,
    jsonFields: ['$.name', '$.summary', '$.tagline', '$.keywords'],
    map: (row, preview) => {
      const doc = docOf(row, preview)
      const slug = (row.publishedSlug ?? row.slug) as string | null
      return {
        type: 'destinations',
        title: asString(doc.name) || slug || '',
        excerpt: asString(doc.summary) || asString(doc.tagline),
        path: slug ? `/destination/${slug}` : '/destination',
        code: slug
      }
    }
  },
  {
    type: 'guides',
    table: guides,
    jsonFields: ['$.title', '$.summary', '$.keywords'],
    map: (row, preview) => {
      const doc = docOf(row, preview)
      const slug = (row.publishedSlug ?? row.slug) as string | null
      return {
        type: 'guides',
        title: asString(doc.title) || slug || '',
        excerpt: asString(doc.summary),
        path: slug ? `/guide/${slug}` : '/guide',
        code: slug
      }
    }
  },
  {
    type: 'faq',
    table: faqGroups,
    jsonFields: ['$.category'],
    extraTermCond: (docCol, term) =>
      sql`CAST(JSON_EXTRACT(${docCol}, '$.items') AS CHAR) LIKE ${likePattern(term)}`,
    map: (row, preview) => {
      const doc = docOf(row, preview)
      return {
        type: 'faq',
        title: asString(doc.category) || '常見問題',
        excerpt: '',
        path: '/faq',
        code: (row.code as string | null) ?? null
      }
    }
  },
  {
    type: 'pages',
    table: pages,
    jsonFields: ['$.title'],
    plainFields: [pages.code],
    map: (row, preview) => {
      const doc = docOf(row, preview)
      const slug = (row.publishedSlug ?? row.slug) as string | null
      return {
        type: 'pages',
        title: asString(doc.title) || slug || '',
        excerpt: '',
        path: slug ? `/${slug}` : '/',
        code: (row.code as string | null) ?? null
      }
    }
  },
  {
    type: 'branches',
    table: branches,
    jsonFields: ['$.name', '$.address'],
    plainFields: [branches.code],
    map: (row, preview) => {
      const doc = docOf(row, preview)
      return {
        type: 'branches',
        title: asString(doc.name) || (row.code as string) || '',
        excerpt: asString(doc.address),
        path: '/branches',
        code: (row.code as string | null) ?? null
      }
    }
  }
]

async function searchEntityScope(
  spec: EntityScopeSpec,
  terms: string[],
  limit: number,
  preview: boolean
): Promise<SearchResultItem[]> {
  const cols = getTableColumns(spec.table)
  const docCol = preview ? cols.draft : cols.published

  const conds: SQL[] = [isNull(cols.archivedAt)]
  if (!preview) conds.push(eq(cols.status, 'published'))

  const termConds: SQL[] = []
  for (const term of terms) {
    const pattern = likePattern(term)
    for (const path of spec.jsonFields) {
      termConds.push(sql`JSON_UNQUOTE(JSON_EXTRACT(${docCol}, ${path})) LIKE ${pattern}`)
    }
    for (const col of spec.plainFields ?? []) {
      termConds.push(sql`${col} LIKE ${pattern}`)
    }
    if (spec.extraTermCond) termConds.push(spec.extraTermCond(docCol, term))
  }
  if (!termConds.length) return []

  const orderBy = cols.sort ? asc(cols.sort) : desc(cols.updatedAt)
  const rows = (await getDb()
    .select()
    .from(spec.table)
    .where(and(...conds, or(...termConds)))
    .orderBy(orderBy)
    .limit(limit)) as Row[]

  return rows.map(row => spec.map(row, preview))
}

// ---------------------------------------------------------------------------
// 旅行團範圍（tours 為只讀投影，標題可能被 tour_marketing.titleOverride 覆蓋）
// ---------------------------------------------------------------------------

async function loadTourTitles(codes: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>()
  if (!codes.length) return out
  const rows = await getDb()
    .select({ code: tourMarketing.tourCode, titleOverride: tourMarketing.titleOverride })
    .from(tourMarketing)
    .where(inArray(tourMarketing.tourCode, codes))
  for (const row of rows) {
    const title = asString(row.titleOverride)
    if (title) out.set(row.code, title)
  }
  return out
}

async function searchTours(terms: string[], limit: number, preview: boolean): Promise<SearchResultItem[]> {
  const conds: SQL[] = [isNull(tours.removedAt)]
  if (!preview) conds.push(eq(tours.isVisible, true))

  const termConds: SQL[] = []
  for (const term of terms) {
    const pattern = likePattern(term)
    termConds.push(sql`${tours.name} LIKE ${pattern}`)
    termConds.push(sql`${tours.tourCode} LIKE ${pattern}`)
    termConds.push(sql`${tours.productNo} LIKE ${pattern}`)
  }
  if (!termConds.length) return []

  const rows = await getDb()
    .select({
      code: tours.tourCode,
      name: tours.name,
      productNo: tours.productNo,
      categoryKey: tours.categoryKey,
      portal: tours.portal
    })
    .from(tours)
    .where(and(...conds, or(...termConds)))
    .orderBy(desc(sql`coalesce(${tours.sourceUpdatedAt}, ${tours.syncedAt}, ${tours.firstSeenAt})`), asc(tours.tourCode))
    .limit(limit)

  const marketing = await loadTourTitles(rows.map(r => r.code))
  return rows.map((row) => {
    const portal = (row.portal ?? {}) as Record<string, unknown>
    const excerpt = [asString(portal.destination), asString(portal.departure), row.productNo ?? '']
      .filter(Boolean)
      .join(' · ')
    return {
      type: 'tours' as const,
      title: marketing.get(row.code) || row.name || row.code,
      excerpt,
      path: `/tour/${row.code}`,
      code: row.code
    }
  })
}

// ---------------------------------------------------------------------------
// 主入口
// ---------------------------------------------------------------------------

export interface SearchInput {
  q: string
  type?: SearchScopeType
  page?: number
  pageSize?: number
  preview?: boolean
}

export async function searchSite(input: SearchInput): Promise<SearchResult> {
  const preview = input.preview === true
  const config = await readSearchConfig(preview)
  const q = (input.q || '').trim()
  const pageSize = clampPageSize(input.pageSize, config.pageSize || SEARCH_DEFAULT_PAGE_SIZE)
  const page = Math.max(1, Math.floor(input.page ?? 1))

  const base: SearchResult = {
    enabled: config.enabled,
    placeholder: config.placeholder,
    hotKeywords: config.hotKeywords,
    scopes: config.scopes.map(s => ({ type: s.type, label: s.label, enabled: s.enabled })),
    q,
    page,
    pageSize,
    total: 0,
    items: []
  }

  if (!config.enabled || !q) return base

  const activeScopes = config.scopes
    .filter(s => s.enabled && (!input.type || s.type === input.type))
    .slice()
    .sort((a, b) => b.weight - a.weight)
  if (!activeScopes.length) return base

  const terms = expandSearchTerms(q, config.synonyms)
  // 每範圍取數上限：保證合併分頁時不會因為單範圍命中太少而漏掉其他範圍
  const perScopeLimit = Math.min(60, Math.max(pageSize * 3, pageSize))

  const perScope = await Promise.all(
    activeScopes.map((scope) => {
      if (scope.type === 'tours') return searchTours(terms, perScopeLimit, preview)
      const spec = ENTITY_SCOPES.find(s => s.type === scope.type)
      return spec ? searchEntityScope(spec, terms, perScopeLimit, preview) : Promise.resolve([])
    })
  )

  // 已按權重降序處理範圍，直接拼接即為最終排序
  const merged = perScope.flat()
  const total = merged.length
  const start = (page - 1) * pageSize
  return { ...base, total, items: merged.slice(start, start + pageSize) }
}
