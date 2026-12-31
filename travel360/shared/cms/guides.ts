/**
 * 旅遊攻略（guides）文檔型別：後台區塊編輯器、前台倉儲、種子腳本共用。
 *
 * 欄位與 app/data/tours.ts 的 Guide 同構（方案 §7.5）：
 *   slug, title, imageUrl, summary, tags[], publishedDate, featured, sort, seo,
 *   lead[], sections[{ heading, blocks[] }], faqs[], relatedTourIds[], spots[],
 *   itinerary[{ day, text }], reviews?[]
 *
 * 正文採「章節 → 區塊」的博客結構，區塊型別：p / ul / img / table / source。
 * 圖片欄位在文檔裡存路徑字串（新上傳素材為 storageKey，舊圖為 legacy:/images/…），
 * 前台倉儲層統一用 resolveAsset 還原成可訪問 URL。
 *
 * 前台在 CMS 尚未初始化 / 未發佈時回退到 app/data/tours.ts 的內建攻略。
 */

export type GuideBlock =
  | { type: 'p'; text: string }
  | { type: 'ul'; items: string[] }
  | { type: 'img'; url: string; caption: string }
  | { type: 'table'; headers: string[]; rows: string[][] }
  | { type: 'source'; text: string }

export type GuideBlockType = GuideBlock['type']

export const GUIDE_BLOCK_TYPES: { value: GuideBlockType; label: string }[] = [
  { value: 'p', label: '段落' },
  { value: 'ul', label: '要點列表' },
  { value: 'img', label: '圖片' },
  { value: 'table', label: '表格' },
  { value: 'source', label: '資料來源' }
]

export function isGuideBlockType(value: string): value is GuideBlockType {
  return (GUIDE_BLOCK_TYPES as { value: string }[]).some(t => t.value === value)
}

export interface GuideSection {
  heading: string
  blocks: GuideBlock[]
}

export interface GuideFaq {
  q: string
  a: string
}

export interface GuideReview {
  name: string
  rating: number
  date: string
  /** 參加過的行程名稱 */
  tour?: string
  text: string
}

export interface GuideSeo {
  title: string | null
  description: string | null
}

export interface GuideDoc {
  /** 對外路徑 /guide/<slug>；發布時同步到 published_slug（變更自動 301） */
  slug: string
  title: string
  imageUrl: string
  summary: string
  tags: string[]
  /** 只用日期，格式 YYYY-MM-DD */
  publishedDate: string
  featured: boolean
  sort: number
  seo: GuideSeo
  lead: string[]
  sections: GuideSection[]
  faqs: GuideFaq[]
  /** 文中提到的關聯團號（用於側欄推薦與「行程規劃」標題） */
  relatedTourIds: string[]
  /** 攻略自帶的行程規劃景點 */
  spots: string[]
  itinerary: { day: number; text: string }[]
  reviews: GuideReview[]
}

/** 建立空白區塊（後台「新增區塊」用） */
export function createGuideBlock(type: GuideBlockType): GuideBlock {
  switch (type) {
    case 'ul':
      return { type: 'ul', items: [''] }
    case 'img':
      return { type: 'img', url: '', caption: '' }
    case 'table':
      return { type: 'table', headers: ['', ''], rows: [['', '']] }
    case 'source':
      return { type: 'source', text: '' }
    default:
      return { type: 'p', text: '' }
  }
}

/** 新建攻略的空白骨架（後台「新增攻略」用） */
export function createGuideDoc(slug: string): GuideDoc {
  return {
    slug,
    title: '',
    imageUrl: '',
    summary: '',
    tags: [],
    publishedDate: new Date().toISOString().slice(0, 10),
    featured: false,
    sort: 0,
    seo: { title: null, description: null },
    lead: [],
    sections: [],
    faqs: [],
    relatedTourIds: [],
    spots: [],
    itinerary: [],
    reviews: []
  }
}

function asString(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function toStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value.filter((v): v is string => typeof v === 'string')
}

function normalizeBlock(raw: unknown): GuideBlock | null {
  const row = (raw ?? {}) as Record<string, unknown>
  const type = asString(row.type)
  if (type === 'ul') {
    return { type: 'ul', items: toStringList(row.items) }
  }
  if (type === 'img') {
    return { type: 'img', url: asString(row.url), caption: asString(row.caption) }
  }
  if (type === 'table') {
    const headers = toStringList(row.headers)
    const rawRows = Array.isArray(row.rows) ? row.rows : []
    const rows = rawRows.map(r => toStringList(r))
    return { type: 'table', headers, rows }
  }
  if (type === 'source') {
    return { type: 'source', text: asString(row.text) }
  }
  if (type === 'p') {
    return { type: 'p', text: asString(row.text) }
  }
  return null
}

/**
 * 把庫裡的草稿 / 已發布文檔補齊為完整 GuideDoc（後台編輯器與前台倉儲共用）。
 * 舊 seed 資料缺少 featured / sort / seo / reviews 等，此處統一補預設值。
 */
export function normalizeGuideDoc(raw: unknown, fallbackSlug: string): GuideDoc {
  const base = createGuideDoc(fallbackSlug)
  const doc = (raw ?? {}) as Record<string, unknown>

  const rawSections = Array.isArray(doc.sections) ? doc.sections : []
  const sections: GuideSection[] = rawSections.map((item) => {
    const row = (item ?? {}) as Record<string, unknown>
    const rawBlocks = Array.isArray(row.blocks) ? row.blocks : []
    const blocks = rawBlocks.map(normalizeBlock).filter((b): b is GuideBlock => b !== null)
    return { heading: asString(row.heading), blocks }
  })

  const rawFaqs = Array.isArray(doc.faqs) ? doc.faqs : []
  const faqs: GuideFaq[] = rawFaqs.map((item) => {
    const row = (item ?? {}) as Record<string, unknown>
    return { q: asString(row.q), a: asString(row.a) }
  })

  const rawItinerary = Array.isArray(doc.itinerary) ? doc.itinerary : []
  const itinerary = rawItinerary.map((item) => {
    const row = (item ?? {}) as Record<string, unknown>
    const day = typeof row.day === 'number' && Number.isFinite(row.day) ? row.day : 0
    return { day, text: asString(row.text) }
  })

  const rawReviews = Array.isArray(doc.reviews) ? doc.reviews : []
  const reviews: GuideReview[] = rawReviews.map((item) => {
    const row = (item ?? {}) as Record<string, unknown>
    const rating = typeof row.rating === 'number' && Number.isFinite(row.rating) ? row.rating : 5
    const review: GuideReview = {
      name: asString(row.name),
      rating,
      date: asString(row.date),
      text: asString(row.text)
    }
    const tour = asString(row.tour)
    if (tour) review.tour = tour
    return review
  })

  const rawSeo = (doc.seo ?? {}) as Record<string, unknown>
  const seo: GuideSeo = {
    title: typeof rawSeo.title === 'string' ? rawSeo.title : null,
    description: typeof rawSeo.description === 'string' ? rawSeo.description : null
  }

  const sort = typeof doc.sort === 'number' && Number.isFinite(doc.sort) ? doc.sort : base.sort
  const slug = asString(doc.slug).trim() || fallbackSlug

  return {
    slug,
    title: asString(doc.title),
    imageUrl: asString(doc.imageUrl),
    summary: asString(doc.summary),
    tags: toStringList(doc.tags),
    publishedDate: asString(doc.publishedDate),
    featured: doc.featured === true,
    sort,
    seo,
    lead: toStringList(doc.lead),
    sections,
    faqs,
    relatedTourIds: toStringList(doc.relatedTourIds),
    spots: toStringList(doc.spots),
    itinerary,
    reviews
  }
}
