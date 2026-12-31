/**
 * 目的地專題（destinations）文檔型別：後台編輯器、前台倉儲、種子腳本共用。
 *
 * 欄位與 app/data/destinations.ts 的 Destination 同構，另加兩個關聯欄位（方案 §7.4）：
 *   extraTourIds      —— 手工補充團號（前台與目的地標籤匹配到的產品合併去重）
 *   destinationTags   —— 對應 taxonomies(type='destination_tag').key，用於自動關聯產品
 * catalogDestination 為舊資料欄位（目錄 destination 名稱），僅保留兼容，不參與 CMS 關聯解析。
 *
 * 前台在 CMS 尚未初始化 / 未發佈時回退到 app/data/destinations.ts 的內建資料。
 */

export type DestinationCategory = 'guangdong' | 'china-long' | 'asia' | 'long-haul'

export const DESTINATION_CATEGORIES: { value: DestinationCategory; label: string }[] = [
  { value: 'guangdong', label: '廣東短線' },
  { value: 'china-long', label: '中國長線' },
  { value: 'asia', label: '亞洲系列' },
  { value: 'long-haul', label: '精選長線' }
]

export function isDestinationCategory(value: string): value is DestinationCategory {
  return (DESTINATION_CATEGORIES as { value: string }[]).some(c => c.value === value)
}

export function destinationCategoryLabel(value: string): string {
  return DESTINATION_CATEGORIES.find(c => c.value === value)?.label || value || '—'
}

export interface DestinationFactDoc {
  label: string
  value: string
}

export interface DestinationHighlightDoc {
  title: string
  desc: string
}

export interface DestinationFaqDoc {
  q: string
  a: string
}

export interface DestinationDoc {
  /** 對外路徑 /destination/<slug>；發布時同步到 published_slug（變更自動 301） */
  slug: string
  name: string
  nameEn: string
  category: DestinationCategory
  /** 舊資料相容欄位：產品目錄的 destination 名稱，不參與 CMS 關聯解析 */
  catalogDestination?: string | string[] | null
  /** 手工補充團號 */
  extraTourIds: string[]
  /** 自動關聯的產品標籤（taxonomies.type='destination_tag' 的 key） */
  destinationTags: string[]
  image: string
  hero: string
  gallery: string[]
  tagline: string
  summary: string
  keywords: string[]
  intro: string[]
  facts: DestinationFactDoc[]
  highlights: DestinationHighlightDoc[]
  bestTime: string
  transport: string[]
  faqs: DestinationFaqDoc[]
  /** 站內相關攻略 slug */
  guideIds: string[]
  featured: boolean
}

/** 新建目的地的空白骨架（後台「新增目的地」用） */
export function createDestinationDoc(slug: string): DestinationDoc {
  return {
    slug,
    name: '',
    nameEn: '',
    category: 'guangdong',
    catalogDestination: null,
    extraTourIds: [],
    destinationTags: [],
    image: '',
    hero: '',
    gallery: [],
    tagline: '',
    summary: '',
    keywords: [],
    intro: [],
    facts: [],
    highlights: [],
    bestTime: '',
    transport: [],
    faqs: [],
    guideIds: [],
    featured: false
  }
}

function asString(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function toStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value.filter((v): v is string => typeof v === 'string')
}

/**
 * 把庫裡的草稿/已發布文檔補齊為完整 DestinationDoc（後台編輯器與前台倉儲共用）。
 * 舊 seed 資料的 hero 可能是 null、缺少 extraTourIds/destinationTags，此處統一補預設值。
 */
export function normalizeDestinationDoc(raw: unknown, fallbackSlug: string): DestinationDoc {
  const base = createDestinationDoc(fallbackSlug)
  const doc = (raw ?? {}) as Record<string, unknown>

  const categoryRaw = asString(doc.category)
  const category: DestinationCategory = isDestinationCategory(categoryRaw) ? categoryRaw : base.category

  const rawFacts = Array.isArray(doc.facts) ? doc.facts : []
  const facts: DestinationFactDoc[] = rawFacts.map((item) => {
    const row = (item ?? {}) as Record<string, unknown>
    return { label: asString(row.label), value: asString(row.value) }
  })

  const rawHighlights = Array.isArray(doc.highlights) ? doc.highlights : []
  const highlights: DestinationHighlightDoc[] = rawHighlights.map((item) => {
    const row = (item ?? {}) as Record<string, unknown>
    return { title: asString(row.title), desc: asString(row.desc) }
  })

  const rawFaqs = Array.isArray(doc.faqs) ? doc.faqs : []
  const faqs: DestinationFaqDoc[] = rawFaqs.map((item) => {
    const row = (item ?? {}) as Record<string, unknown>
    return { q: asString(row.q), a: asString(row.a) }
  })

  const catalog = doc.catalogDestination
  const catalogDestination = typeof catalog === 'string' || Array.isArray(catalog) ? catalog as string | string[] : null

  const slug = asString(doc.slug).trim() || fallbackSlug

  return {
    slug,
    name: asString(doc.name),
    nameEn: asString(doc.nameEn),
    category,
    catalogDestination,
    extraTourIds: toStringList(doc.extraTourIds),
    destinationTags: toStringList(doc.destinationTags),
    image: asString(doc.image),
    hero: asString(doc.hero),
    gallery: toStringList(doc.gallery),
    tagline: asString(doc.tagline),
    summary: asString(doc.summary),
    keywords: toStringList(doc.keywords),
    intro: toStringList(doc.intro),
    facts,
    highlights,
    bestTime: asString(doc.bestTime),
    transport: toStringList(doc.transport),
    faqs,
    guideIds: toStringList(doc.guideIds),
    featured: doc.featured === true
  }
}
