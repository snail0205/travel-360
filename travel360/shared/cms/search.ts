/**
 * 站內搜索配置（模組 key='search'）文檔型別：後台編輯器、服務端倉儲、公開接口共用。
 *
 * 需求文檔 §12 第 6 項 P1「站內搜索配置」：由運營在後台設定前台站內搜索的行為，
 * 配置整份走模組 pipeline（草稿 → 發佈 → 版本 → 審計），前台只讀已發佈版本。
 *
 * 欄位說明：
 *   enabled      是否啟用站內搜索（關閉後公開接口不再返回結果）
 *   placeholder  搜索框佔位文案（供前台展示）
 *   pageSize     每頁結果數（1–50）
 *   scopes       搜索範圍：每個內容類型是否納入、以及排序權重（越大越靠前）
 *   hotKeywords  熱門搜索詞（供前台展示）
 *   synonyms     同義詞/別名映射：命中 term 時，一併用 expansions 擴展檢索
 */

export const SEARCH_SCOPE_TYPES = ['tours', 'destinations', 'guides', 'faq', 'pages', 'branches'] as const
export type SearchScopeType = (typeof SEARCH_SCOPE_TYPES)[number]

export function isSearchScopeType(value: string): value is SearchScopeType {
  return (SEARCH_SCOPE_TYPES as readonly string[]).includes(value)
}

export const SEARCH_SCOPE_LABELS: Record<SearchScopeType, string> = {
  tours: '旅行團',
  destinations: '目的地專題',
  guides: '旅遊攻略',
  faq: '常見問題',
  pages: '頁面',
  branches: '分行'
}

/** 各範圍默認權重：旅行團最靠前，分行最靠後 */
export const SEARCH_SCOPE_DEFAULT_WEIGHT: Record<SearchScopeType, number> = {
  tours: 60,
  destinations: 50,
  guides: 40,
  faq: 30,
  pages: 20,
  branches: 10
}

export const SEARCH_PAGE_SIZE_MIN = 1
export const SEARCH_PAGE_SIZE_MAX = 50
export const SEARCH_DEFAULT_PAGE_SIZE = 10

/** 單次查詢最多展開的檢索詞數量（原始關鍵詞 + 同義詞擴展） */
export const SEARCH_MAX_TERMS = 8

export interface SearchScopeConfig {
  type: SearchScopeType
  label: string
  enabled: boolean
  weight: number
}

export interface SearchSynonym {
  term: string
  expansions: string[]
}

export interface SearchConfigDoc {
  enabled: boolean
  placeholder: string
  pageSize: number
  scopes: SearchScopeConfig[]
  hotKeywords: string[]
  synonyms: SearchSynonym[]
}

function asString(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function toStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value.filter((v): v is string => typeof v === 'string' && v.trim().length > 0).map(v => v.trim())
}

function clampPageSize(value: unknown): number {
  const n = typeof value === 'number' && Number.isFinite(value) ? Math.round(value) : SEARCH_DEFAULT_PAGE_SIZE
  return Math.min(SEARCH_PAGE_SIZE_MAX, Math.max(SEARCH_PAGE_SIZE_MIN, n))
}

/** 新建搜索配置的空白骨架 / 默認值 */
export function createSearchConfigDoc(): SearchConfigDoc {
  return {
    enabled: true,
    placeholder: '搜尋行程、目的地、攻略…',
    pageSize: SEARCH_DEFAULT_PAGE_SIZE,
    scopes: SEARCH_SCOPE_TYPES.map(type => ({
      type,
      label: SEARCH_SCOPE_LABELS[type],
      enabled: true,
      weight: SEARCH_SCOPE_DEFAULT_WEIGHT[type]
    })),
    hotKeywords: [],
    synonyms: []
  }
}

/**
 * 把庫裡的草稿/已發布文檔補齊為完整 SearchConfigDoc（後台編輯器與前台倉儲共用）。
 * 舊資料或缺欄位一律回退默認值；scopes 以 SEARCH_SCOPE_TYPES 的順序為準（新增範圍自動補齊）。
 */
export function normalizeSearchConfig(raw: unknown): SearchConfigDoc {
  const base = createSearchConfigDoc()
  const doc = (raw ?? {}) as Record<string, unknown>

  const rawScopes = Array.isArray(doc.scopes) ? doc.scopes : []
  const byType = new Map<string, Record<string, unknown>>()
  for (const item of rawScopes) {
    if (item && typeof item === 'object' && !Array.isArray(item)) {
      const row = item as Record<string, unknown>
      const type = asString(row.type)
      if (isSearchScopeType(type)) byType.set(type, row)
    }
  }
  const scopes: SearchScopeConfig[] = SEARCH_SCOPE_TYPES.map((type) => {
    const row = byType.get(type)
    const weight = row && typeof row.weight === 'number' && Number.isFinite(row.weight)
      ? Math.round(row.weight)
      : SEARCH_SCOPE_DEFAULT_WEIGHT[type]
    return {
      type,
      label: SEARCH_SCOPE_LABELS[type],
      enabled: row ? row.enabled !== false : true,
      weight
    }
  })

  const rawSynonyms = Array.isArray(doc.synonyms) ? doc.synonyms : []
  const synonyms: SearchSynonym[] = rawSynonyms
    .map((item) => {
      const row = (item ?? {}) as Record<string, unknown>
      return { term: asString(row.term).trim(), expansions: toStringList(row.expansions) }
    })
    .filter(s => s.term.length > 0)

  return {
    enabled: doc.enabled !== false,
    placeholder: asString(doc.placeholder) || base.placeholder,
    pageSize: clampPageSize(doc.pageSize),
    scopes,
    hotKeywords: toStringList(doc.hotKeywords),
    synonyms
  }
}

/**
 * 由關鍵詞 + 同義詞映射展開檢索詞集合。
 * 規則：原始關鍵詞必保留；某條同義詞的 term 出現在關鍵詞中時，把它的 expansions 併入。
 * 結果去重並限制在 SEARCH_MAX_TERMS 條以內。
 */
export function expandSearchTerms(q: string, synonyms: SearchSynonym[]): string[] {
  const base = (q || '').trim()
  if (!base) return []
  const out = new Set<string>([base])
  const lower = base.toLowerCase()
  for (const syn of synonyms) {
    const term = (syn.term || '').trim()
    if (!term) continue
    if (lower.includes(term.toLowerCase())) {
      for (const raw of syn.expansions) {
        const value = (raw || '').trim()
        if (value) out.add(value)
      }
    }
    if (out.size >= SEARCH_MAX_TERMS) break
  }
  return [...out].slice(0, SEARCH_MAX_TERMS)
}
