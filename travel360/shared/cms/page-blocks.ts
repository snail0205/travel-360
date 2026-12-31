/**
 * 頁面區塊模型（Gutenberg 風格）：後台區塊編輯器、前台渲染器、遷移腳本共用的單一權威定義。
 *
 * 設計原則：
 * - 每個區塊都是「純資料 + 穩定 id」，前端只按 type 分派渲染，新增區塊型別不必改資料結構；
 * - 富文本（paragraph / quote）以受控 HTML 字串保存，入庫前經 sanitize-html 白名單清洗；
 * - 區塊陣列順序即頁面順序，空陣列代表頁面只有標題區（hero）。
 */

export interface PageSeo {
  title: string
  description: string
}

export type PageBlockType =
  | 'heading'
  | 'paragraph'
  | 'list'
  | 'quote'
  | 'image'
  | 'buttons'
  | 'separator'
  | 'spacer'

export interface PageBlockBase {
  /** 穩定識別碼：編輯器排序 / diff 用，不參與前台渲染 */
  id: string
  type: PageBlockType
}

/** 標題（h2 / h3） */
export interface HeadingBlock extends PageBlockBase {
  type: 'heading'
  level: 2 | 3
  text: string
}

/** 段落（受控富文本：strong / em / a / br） */
export interface ParagraphBlock extends PageBlockBase {
  type: 'paragraph'
  html: string
}

/** 列表（無序 / 有序），每項為單行純文字 */
export interface ListBlock extends PageBlockBase {
  type: 'list'
  ordered: boolean
  items: string[]
}

/** 引言 + 出處 */
export interface QuoteBlock extends PageBlockBase {
  type: 'quote'
  html: string
  cite: string
}

/** 圖片（含替代文字與圖說） */
export interface ImageBlock extends PageBlockBase {
  type: 'image'
  url: string
  alt: string
  caption: string
}

export interface ButtonItem {
  label: string
  to: string
  /** primary：品牌實心按鈕；secondary：描邊按鈕 */
  variant: 'primary' | 'secondary'
}

/** 按鈕組 */
export interface ButtonsBlock extends PageBlockBase {
  type: 'buttons'
  items: ButtonItem[]
}

/** 分隔線 */
export interface SeparatorBlock extends PageBlockBase {
  type: 'separator'
}

/** 間距 */
export interface SpacerBlock extends PageBlockBase {
  type: 'spacer'
  size: 'sm' | 'md' | 'lg'
}

export type PageBlock =
  | HeadingBlock
  | ParagraphBlock
  | ListBlock
  | QuoteBlock
  | ImageBlock
  | ButtonsBlock
  | SeparatorBlock
  | SpacerBlock

export interface BlockDef {
  type: PageBlockType
  label: string
  icon: string
  hint: string
}

/** 插入器中的區塊清單（順序即顯示順序） */
export const PAGE_BLOCK_DEFS: BlockDef[] = [
  { type: 'paragraph', label: '段落', icon: 'i-lucide-text', hint: '一般內文，支援粗體 / 斜體 / 連結' },
  { type: 'heading', label: '標題', icon: 'i-lucide-heading-2', hint: '章節標題（H2 / H3）' },
  { type: 'list', label: '列表', icon: 'i-lucide-list', hint: '無序或有序清單' },
  { type: 'image', label: '圖片', icon: 'i-lucide-image', hint: '從媒體庫選擇或貼上網址' },
  { type: 'quote', label: '引言', icon: 'i-lucide-quote', hint: '引述文字與出處' },
  { type: 'buttons', label: '按鈕', icon: 'i-lucide-mouse-pointer-click', hint: '引導使用者前往指定頁面' },
  { type: 'separator', label: '分隔線', icon: 'i-lucide-minus', hint: '章節之間的分隔' },
  { type: 'spacer', label: '間距', icon: 'i-lucide-move-vertical', hint: '拉開區塊之間的空白' }
]

export function blockDef(type: PageBlockType): BlockDef | undefined {
  return PAGE_BLOCK_DEFS.find(def => def.type === type)
}

export function blockLabel(type: string): string {
  return blockDef(type as PageBlockType)?.label ?? type
}

let blockSeq = 0

/** 產生區塊 id（時間戳 + 序號 + 隨機尾碼，避免同一毫秒內碰撞） */
export function createBlockId(): string {
  blockSeq += 1
  return `b${Date.now().toString(36)}${blockSeq.toString(36)}${Math.random().toString(36).slice(2, 6)}`
}

/** 依型別建立空白區塊 */
export function createBlock(type: PageBlockType): PageBlock {
  const id = createBlockId()
  switch (type) {
    case 'heading':
      return { id, type, level: 2, text: '' }
    case 'list':
      return { id, type, ordered: false, items: [''] }
    case 'quote':
      return { id, type, html: '', cite: '' }
    case 'image':
      return { id, type, url: '', alt: '', caption: '' }
    case 'buttons':
      return { id, type, items: [{ label: '', to: '', variant: 'primary' }] }
    case 'separator':
      return { id, type }
    case 'spacer':
      return { id, type, size: 'md' }
    default:
      return { id, type: 'paragraph', html: '' }
  }
}

const BLOCK_TYPES: PageBlockType[] = [
  'heading',
  'paragraph',
  'list',
  'quote',
  'image',
  'buttons',
  'separator',
  'spacer'
]

function str(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function strList(value: unknown): string[] {
  return Array.isArray(value) ? value.map(item => str(item)) : []
}

/** 把外部（資料庫 / 舊資料）的單個區塊正規化成合法區塊；無法辨識時回傳 null */
export function normalizeBlock(raw: unknown): PageBlock | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const input = raw as Record<string, unknown>
  const type = str(input.type) as PageBlockType
  if (!BLOCK_TYPES.includes(type)) return null
  const id = str(input.id) || createBlockId()

  switch (type) {
    case 'heading': {
      const level = Number(input.level) === 3 ? 3 : 2
      return { id, type, level, text: str(input.text) }
    }
    case 'paragraph':
      return { id, type, html: str(input.html) }
    case 'list':
      return { id, type, ordered: input.ordered === true, items: strList(input.items) }
    case 'quote':
      return { id, type, html: str(input.html), cite: str(input.cite) }
    case 'image':
      return { id, type, url: str(input.url), alt: str(input.alt), caption: str(input.caption) }
    case 'buttons': {
      const items = Array.isArray(input.items) ? input.items : []
      return {
        id,
        type,
        items: items
          .map(item => {
            const row = (item ?? {}) as Record<string, unknown>
            const variant = str(row.variant) === 'secondary' ? 'secondary' : 'primary'
            return { label: str(row.label), to: str(row.to), variant: variant as ButtonItem['variant'] }
          })
          .filter(item => item.label || item.to)
      }
    }
    case 'spacer': {
      const size = str(input.size)
      const safe = size === 'sm' || size === 'lg' ? size : 'md'
      return { id, type, size: safe }
    }
    default:
      return { id, type }
  }
}

/** 正規化整份區塊陣列（丟棄無法辨識的區塊） */
export function normalizeBlocks(raw: unknown): PageBlock[] {
  if (!Array.isArray(raw)) return []
  return raw.map(normalizeBlock).filter((block): block is PageBlock => block !== null)
}

/** 區塊是否為「空」（用於發佈校驗與編輯器判斷是否顯示佔位） */
export function isBlockEmpty(block: PageBlock): boolean {
  switch (block.type) {
    case 'heading':
      return !block.text.trim()
    case 'paragraph':
    case 'quote':
      return !block.html.replace(/<[^>]*>/g, '').replace(/&nbsp;/gi, ' ').trim()
    case 'list':
      return !block.items.some(item => item.trim())
    case 'image':
      return !block.url.trim()
    case 'buttons':
      return !block.items.some(item => item.label.trim())
    default:
      return false
  }
}

/** 取區塊可搜尋的純文字（列表摘要 / 全文檢索用） */
export function blockPlainText(block: PageBlock): string {
  switch (block.type) {
    case 'heading':
      return block.text
    case 'paragraph':
    case 'quote':
      return block.html.replace(/<[^>]*>/g, ' ')
    case 'list':
      return block.items.join(' ')
    case 'image':
      return [block.alt, block.caption].filter(Boolean).join(' ')
    case 'buttons':
      return block.items.map(item => item.label).join(' ')
    default:
      return ''
  }
}

/** 整頁純文字（SEO 摘要 / 校驗提示用） */
export function blocksPlainText(blocks: PageBlock[]): string {
  return blocks.map(blockPlainText).filter(Boolean).join(' ').replace(/\s+/g, ' ').trim()
}
