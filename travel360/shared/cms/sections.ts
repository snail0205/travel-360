/**
 * 通用「頁面區塊（Section）」模型：後台編輯器、前台倉儲與前台渲染共用的單一權威定義。
 *
 * 首頁裝修（module:home）的區塊模型收斂在這裡，供編輯器、服務端解析與前台渲染共用：
 *   - SECTION_TYPES：後台可新增的區塊類型與預設名稱 / 裝置（與前台組件一一對應）
 *   - Section：編輯器與文檔中保存的區塊結構
 *   - defaultSectionConfig / newSectionId / makeSection / normalizeSections：共用工具
 *   - Resolved* 型別：服務端解析後、前台直接渲染的資料形狀
 *
 * 純型別 + 純函式，不含任何服務端 / 瀏覽器依賴，故 app 與 server 皆可匯入。
 */

// ---------------------------------------------------------------------------
// 區塊類型（後台可新增）
// ---------------------------------------------------------------------------

export interface SectionTypeMeta {
  type: string
  label: string
  name: string
  device: 'all' | 'pc' | 'h5'
}

export const SECTION_TYPES: SectionTypeMeta[] = [
  { type: 'banner', label: '輪播 Banner', name: '輪播', device: 'all' },
  { type: 'tour-list', label: '旅行團列表', name: '旅行團推薦', device: 'all' },
  { type: 'destinations', label: '熱門目的地', name: '熱門目的地', device: 'all' },
  { type: 'guides', label: '旅遊攻略', name: '旅遊攻略', device: 'all' },
  { type: 'why-us', label: '為什麼選擇我們', name: '為什麼選擇我們', device: 'all' },
  { type: 'reviews', label: '用戶評價', name: '用戶評價', device: 'all' },
  { type: 'faq', label: '常見問題', name: '常見問題', device: 'all' },
  { type: 'mobile-service-grid', label: '手機服務宮格', name: '手機服務宮格', device: 'h5' },
  { type: 'mobile-promo', label: '手機推廣位', name: '手機推廣位', device: 'h5' }
]

export type SectionType = (typeof SECTION_TYPES)[number]['type']

export const SECTION_DEVICES = [
  { value: 'all', label: 'PC + 手機' },
  { value: 'pc', label: '僅 PC' },
  { value: 'h5', label: '僅手機' }
]

// ---------------------------------------------------------------------------
// 區塊結構與工具
// ---------------------------------------------------------------------------

export interface Section {
  id: string
  type: string
  name: string
  title: string
  subtitle: string
  anchor: string
  enabled: boolean
  device: string
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  config: Record<string, any>
}

/**
 * 首頁「熱門目的地」區塊的卡片上限。
 * PC 以 3×2 網格呈現、行動端為橫向滑動列表，兩者最多都只顯示 6 張。
 */
export const DESTINATIONS_MAX_CARDS = 6

/** 各類型區塊的預設 config（後台新增區塊 / 補齊舊資料時使用） */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function defaultSectionConfig(type: string): Record<string, any> {
  switch (type) {
    case 'tour-list':
      return {
        mode: 'auto',
        category: '',
        tags: [],
        cities: [],
        defaultTag: '',
        limit: 8,
        moreText: '查看全部',
        moreLink: { type: 'category', target: '' },
        tourIds: []
      }
    case 'destinations':
      return { destinationIds: [], limit: DESTINATIONS_MAX_CARDS }
    case 'guides':
      return { mode: 'latest', limit: 3, guideIds: [] }
    case 'why-us':
      return { image: '', columns: [{ side: 'left', items: [] }, { side: 'right', items: [] }] }
    case 'reviews':
      return { items: [] }
    case 'faq':
      return { groupIds: [], limit: 20, moreLink: { type: 'page', target: 'faq' } }
    case 'mobile-service-grid':
      return { items: [] }
    case 'mobile-promo':
      return { items: [] }
    default:
      return {}
  }
}

export function newSectionId(type: string): string {
  return `${type.replace(/-/g, '_')}-${Date.now()}-${Math.floor(Math.random() * 1000)}`
}

export function sectionTypeMeta(type: string): SectionTypeMeta | undefined {
  return SECTION_TYPES.find(t => t.type === type)
}

export function sectionTypeLabel(type: string): string {
  return sectionTypeMeta(type)?.label || type
}

/**
 * 取 FAQ 區塊選定的分組 id 清單（可多選，依介面順序顯示）。
 * 舊資料只存單一 groupId，這裡一併兼容；空值與重複值都過濾掉。
 */
export function faqGroupIdsOf(config: unknown): string[] {
  const c = (config && typeof config === 'object' ? config : {}) as Record<string, unknown>
  const raw = Array.isArray(c.groupIds) ? c.groupIds : [c.groupId]
  const ids = raw.filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
  return [...new Set(ids.map(id => id.trim()))]
}

export function makeSection(type: string, name?: string): Section {
  const meta = sectionTypeMeta(type)
  return {
    id: newSectionId(type),
    type,
    name: name || meta?.name || type,
    title: '',
    subtitle: '',
    anchor: '',
    enabled: true,
    device: meta?.device || 'all',
    config: defaultSectionConfig(type)
  }
}

/** 用預設結構補齊草稿，避免舊資料缺欄位導致模板報錯 */
export function normalizeSections(raw: unknown): Section[] {
  const blocks = Array.isArray(raw) ? raw : []
  return blocks
    .filter(b => b && typeof b === 'object' && !Array.isArray(b))
    .map((b, index) => {
      const row = b as Partial<Section>
      const type = String(row.type || '')
      return {
        id: row.id || newSectionId(type || `block${index}`),
        type,
        name: row.name || sectionTypeMeta(type)?.name || type,
        title: row.title || '',
        subtitle: row.subtitle || '',
        anchor: row.anchor || '',
        enabled: row.enabled !== false,
        device: row.device || 'all',
        config: { ...defaultSectionConfig(type), ...(row.config && typeof row.config === 'object' ? row.config : {}) }
      }
    })
}

// ---------------------------------------------------------------------------
// 解析後的資料形狀（前台直接渲染 / API 回應）
// ---------------------------------------------------------------------------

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

export interface ResolvedSection {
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

export interface ResolvedSections {
  blocks: ResolvedSection[]
}

/** 舊稱（首頁裝修沿用）：解析後的首頁內容 = 一組區塊 */
export type ResolvedHomeBlock = ResolvedSection
export type ResolvedHome = ResolvedSections
