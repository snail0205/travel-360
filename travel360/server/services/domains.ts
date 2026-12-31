/**
 * 内容实体与模块的「领域登记表」。
 *
 * 6 类内容实体（pages / destinations / guides / faq-groups / branches / banners）
 * 共用同一套 draft / published / version 列，差异只在：
 *   1. 索引列（从 draft 文档同步到独立列，供列表筛选与排序）
 *   2. slug 与对外路径前缀（用于自动 301）
 *   3. 发布时要失效的缓存标签
 *
 * 新增一个内容类型时，只需要在 ENTITY_DOMAINS 里加一项 + 对应的表，
 * 保存/发布/撤回/API 全部自动可用。
 *
 * 注意：table 为动态表引用，drizzle 无法把「运行时才确定的表」安全泛化类型，
 * 所以用 any 并在 publish.ts 内部做窄化；表对象只来自本文件的白名单常量，
 * 不接受任何用户输入拼表名。
 */

import { banners, branches, destinations, faqGroups, guides, pages } from '../db/schema'
import { sanitizeRichText } from './richtext'

export const ENTITY_TYPES = ['pages', 'destinations', 'guides', 'faq-groups', 'branches', 'banners'] as const
export type EntityType = (typeof ENTITY_TYPES)[number]

export function isEntityType(value: string): value is EntityType {
  return (ENTITY_TYPES as readonly string[]).includes(value)
}

export interface EntityDomain {
  type: EntityType
  label: string
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  table: any
  /** 是否有 slug / published_slug 列（pages、destinations、guides） */
  hasPublishedSlug: boolean
  /** 对外访问路径前缀，用于 slug 变更时自动生成 301 */
  pathPrefix: string
  /** 列表展示用的标题字段（draft 文档内的 key） */
  titleField: string
  /** 新建草稿时必须由 draft 提供的索引列 */
  requiredIndex: string[]
  /** 从草稿文档提取要同步到独立列的字段；文档里没出现的字段不返回（不覆盖现有列值） */
  indexColumns(doc: Record<string, unknown>): Record<string, unknown>
  /**
   * 保存 / 发布前的文档规范化（可选）。用于统一写入受控富文本等需要清洗的字段；
   * 由 services/publish.ts 在 create / save / publish 三处统一调用，返回值即最终落库文档。
   */
  normalizeDraft?(doc: Record<string, unknown>): Record<string, unknown>
  /** 发布 / 撤回时要失效的缓存标签 */
  cacheTags(id: string, doc: Record<string, unknown>): string[]
}

const asString = (v: unknown): string | undefined => {
  if (typeof v !== 'string') return undefined
  const s = v.trim()
  return s ? s : undefined
}
const asNumber = (v: unknown): number | undefined =>
  typeof v === 'number' && Number.isFinite(v) ? v : undefined
const asBoolean = (v: unknown): boolean | undefined => (typeof v === 'boolean' ? v : undefined)
const asDate = (v: unknown): Date | null | undefined => {
  if (v === null || v === '') return null
  if (typeof v !== 'string' && typeof v !== 'number') return undefined
  const d = new Date(v)
  return Number.isNaN(d.getTime()) ? undefined : d
}

export const ENTITY_DOMAINS: Record<EntityType, EntityDomain> = {
  pages: {
    type: 'pages',
    label: '頁面',
    table: pages,
    hasPublishedSlug: true,
    pathPrefix: '/',
    titleField: 'title',
    requiredIndex: ['code', 'slug', 'template'],
    indexColumns(doc) {
      const out: Record<string, unknown> = {}
      const code = asString(doc.code)
      if (code) out.code = code
      const slug = asString(doc.slug)
      if (slug) out.slug = slug
      const template = asString(doc.template)
      if (template) out.template = template
      return out
    },
    normalizeDraft(doc) {
      // 區塊文檔的富文本欄位（paragraph / quote 的 html）統一在入庫前做白名單清洗
      const out: Record<string, unknown> = { ...doc }
      if (Array.isArray(doc.blocks)) {
        out.blocks = doc.blocks.map((item) => {
          if (!item || typeof item !== 'object' || Array.isArray(item)) return item
          const row = item as Record<string, unknown>
          if (row.type !== 'paragraph' && row.type !== 'quote') return row
          return { ...row, html: sanitizeRichText(row.html) }
        })
      }
      return out
    },
    cacheTags(id, doc) {
      // page-code 供前台按 code 讀取的接口拼快取 key（無需先查出 id）；
      // page-list 供前台動態路由按 slug 讀取的接口失效（新增頁面前無法得知 code）
      const code = asString(doc.code)
      return [`page:${id}`, ...(code ? [`page-code:${code}`] : []), 'page-list', 'menu', 'footer', 'sitemap']
    }
  },
  destinations: {
    type: 'destinations',
    label: '目的地專題',
    table: destinations,
    hasPublishedSlug: true,
    pathPrefix: '/destination/',
    titleField: 'name',
    requiredIndex: ['slug'],
    indexColumns(doc) {
      const out: Record<string, unknown> = {}
      const slug = asString(doc.slug)
      if (slug) out.slug = slug
      const category = asString(doc.category)
      if (category) out.category = category
      const sort = asNumber(doc.sort)
      if (sort !== undefined) out.sort = sort
      return out
    },
    cacheTags(id) {
      return [`destination:${id}`, 'destination-list', 'sitemap']
    }
  },
  guides: {
    type: 'guides',
    label: '旅遊攻略',
    table: guides,
    hasPublishedSlug: true,
    pathPrefix: '/guide/',
    titleField: 'title',
    requiredIndex: ['slug'],
    indexColumns(doc) {
      const out: Record<string, unknown> = {}
      const slug = asString(doc.slug)
      if (slug) out.slug = slug
      // 日期列只接受 YYYY-MM-DD 字符串（schema 里 date 用的是 mode: 'string'）
      if (typeof doc.publishedDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(doc.publishedDate)) {
        out.publishedDate = doc.publishedDate
      }
      const sort = asNumber(doc.sort)
      if (sort !== undefined) out.sort = sort
      return out
    },
    cacheTags(id) {
      // 攻略变了也会影响产品详情的「相关攻略」卡片，所以带上 tours
      return [`guide:${id}`, 'guide-list', 'sitemap', 'tours']
    }
  },
  'faq-groups': {
    type: 'faq-groups',
    label: 'FAQ 分組',
    table: faqGroups,
    hasPublishedSlug: false,
    pathPrefix: '',
    titleField: 'category',
    requiredIndex: ['code'],
    indexColumns(doc) {
      const out: Record<string, unknown> = {}
      const code = asString(doc.code)
      if (code) out.code = code
      const scope = asString(doc.scope)
      if (scope) out.scope = scope
      const sort = asNumber(doc.sort)
      if (sort !== undefined) out.sort = sort
      return out
    },
    cacheTags() {
      return ['faq']
    }
  },
  branches: {
    type: 'branches',
    label: '分行',
    table: branches,
    hasPublishedSlug: false,
    pathPrefix: '',
    titleField: 'name',
    requiredIndex: ['code'],
    indexColumns(doc) {
      const out: Record<string, unknown> = {}
      const code = asString(doc.code)
      if (code) out.code = code
      const sort = asNumber(doc.sort)
      if (sort !== undefined) out.sort = sort
      return out
    },
    cacheTags() {
      return ['branch', 'about', 'sitemap']
    }
  },
  banners: {
    type: 'banners',
    label: 'Banner',
    table: banners,
    hasPublishedSlug: false,
    pathPrefix: '',
    titleField: 'title',
    requiredIndex: ['position'],
    indexColumns(doc) {
      const out: Record<string, unknown> = {}
      const position = asString(doc.position)
      if (position) out.position = position
      const sort = asNumber(doc.sort)
      if (sort !== undefined) out.sort = sort
      const enabled = asBoolean(doc.enabled)
      if (enabled !== undefined) out.enabled = enabled
      const startAt = asDate(doc.startAt)
      if (startAt !== undefined) out.startAt = startAt
      const endAt = asDate(doc.endAt)
      if (endAt !== undefined) out.endAt = endAt
      return out
    },
    cacheTags(_id, doc) {
      const position = asString(doc.position) ?? 'unknown'
      return [`banners:${position}`, 'home']
    }
  }
}

// ---------------------------------------------------------------------------
// 模块配置（global / nav / footer / home），整份草稿 / 发布
// ---------------------------------------------------------------------------

export const MODULE_KEYS = ['global', 'nav', 'footer', 'home', 'search', 'seo'] as const
export type ModuleKey = (typeof MODULE_KEYS)[number]

export function isModuleKey(value: string): value is ModuleKey {
  return (MODULE_KEYS as readonly string[]).includes(value)
}

export const MODULE_LABELS: Record<ModuleKey, string> = {
  global: '全局設定',
  nav: '導航菜單',
  footer: '頁腳',
  home: '首頁裝修',
  search: '站內搜索',
  seo: 'SEO / GEO 設定'
}

/** 模块发布/撤回时失效的缓存标签（nav 用 menu，footer 用 footer 等，与方案 §6.3 一致） */
export const MODULE_CACHE_TAGS: Record<ModuleKey, string[]> = {
  global: ['global'],
  nav: ['menu'],
  footer: ['footer'],
  home: ['home', 'sitemap'],
  search: ['search'],
  seo: ['seo']
}
