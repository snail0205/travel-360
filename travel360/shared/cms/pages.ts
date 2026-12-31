/**
 * 頁面（pages）文檔型別：後台區塊編輯器、前台倉儲、種子腳本共用的單一權威定義。
 *
 * 2026 改版：六種結構化模板（about / legal / content / contact / campaign / faq-page）已退役，
 * 統一改為 Gutenberg 風格的區塊文檔 —— 頁面 = 標題區 + 區塊陣列（見 shared/cms/page-blocks.ts）。
 * 舊結構化文檔由 shared/cms/page-migrate.ts 一次性轉換，前台只認 blocks 模板。
 *
 * 固定頁面（about-us / privacy / terms）在 CMS 尚未初始化 / 未發佈時回退內建文案，
 * 故文檔型別必須保持「完整」——每個欄位都有明確型別，避免模板讀空值報錯。
 */

import {
  createBlock,
  normalizeBlocks,
  type PageBlock,
  type PageSeo
} from './page-blocks'

export type { PageBlock, PageSeo } from './page-blocks'

/** 目前唯一的頁面模板（保留欄位以便日後擴充） */
export type PageTemplate = 'blocks'

/** 固定的頁面 code → 對外路徑（新增頁面時可自訂，但這三個是既有站點路徑） */
export const PAGE_CODES = ['about-us', 'privacy', 'terms'] as const
export type PageCode = (typeof PAGE_CODES)[number]

export const PAGE_TEMPLATES: { value: PageTemplate; label: string; hint: string }[] = [
  {
    value: 'blocks',
    label: '區塊編輯器（blocks）',
    hint: '以 Gutenberg 風格區塊自由排版：段落 / 標題 / 列表 / 圖片 / 引言 / 按鈕 / 分隔線 / 間距'
  }
]

export interface BlocksPageDoc {
  code: string
  slug: string
  template: 'blocks'
  /** 頁面標題（同時作為首屏大標） */
  title: string
  /** 首屏副標（可空） */
  subtitle: string
  /** 首屏背景圖（可空；留空時首屏為純色底） */
  heroImage: string
  heroImageAlt: string
  seo: PageSeo
  blocks: PageBlock[]
}

/** 目前唯一的頁面文檔型別 */
export type PageDoc = BlocksPageDoc

/** 新建頁面的空白骨架（後台「新增頁面」用） */
export function createPageDoc(code: string, slug: string): BlocksPageDoc {
  return {
    code,
    slug,
    template: 'blocks',
    title: '',
    subtitle: '',
    heroImage: '',
    heroImageAlt: '',
    seo: { title: '', description: '' },
    blocks: [createBlock('heading'), createBlock('paragraph')]
  }
}

function str(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

/**
 * 正規化頁面文檔：補齊缺欄位、清理區塊陣列。
 * 後台載入草稿、發佈校驗、前台倉儲都呼叫同一支，避免舊資料缺欄位導致模板報錯。
 */
export function normalizePageDoc(raw: unknown, fallbackCode = '', fallbackSlug = ''): BlocksPageDoc {
  const input = (raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}) as Record<string, unknown>
  const seo = (input.seo && typeof input.seo === 'object' ? input.seo : {}) as Record<string, unknown>
  return {
    code: str(input.code) || fallbackCode,
    slug: str(input.slug) || fallbackSlug,
    template: 'blocks',
    title: str(input.title),
    subtitle: str(input.subtitle),
    heroImage: str(input.heroImage),
    heroImageAlt: str(input.heroImageAlt),
    seo: { title: str(seo.title), description: str(seo.description) },
    blocks: normalizeBlocks(input.blocks)
  }
}

/** 模板顯示名稱（列表 / 頁頭用） */
export function pageTemplateLabel(template: string): string {
  return PAGE_TEMPLATES.find(t => t.value === template)?.label || template || '—'
}
