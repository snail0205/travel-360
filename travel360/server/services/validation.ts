/**
 * 发布前校验（骨架 + 各领域基础规则）。
 *
 * 设计（对应 docs/CMS技术方案.md §6.2）：
 * - 校验器按 domain 注册：`registerValidator('destinations', fn)`
 * - 返回 `{ level: 'error' | 'warning', field, message }[]`
 * - 存在 error 时拒绝发布（接口返回 422 + issues），warning 只提示不阻断
 *
 * 当前内置的「基础规则」只覆盖不依赖数据库就能判断的部分：
 * 必填字段、slug 格式与保留路由、Banner 时间区间等。
 * 需要查库的规则（引用对象是否已发布、团号是否可见等）在 D7 之后按模块用 registerValidator 追加。
 */

import { and, eq, gte, inArray, isNull, lte, or } from 'drizzle-orm'
import type { EntityType } from './domains'
import { getDb } from '../db/client'
import { banners, destinations, faqGroups, guides, tours } from '../db/schema'
import { isRichTextEmpty } from './richtext'
import { PAGE_CODES } from '../../shared/cms/pages'
import { isFaqScope } from '../../shared/cms/faqs'
import { branchPhoneDigits, isValidHkPhone } from '../../shared/cms/branches'
import { isDestinationCategory } from '../../shared/cms/destinations'
import { SECTION_TYPES, SECTION_DEVICES, faqGroupIdsOf } from '../../shared/cms/sections'

export interface ValidationIssue {
  level: 'error' | 'warning'
  field: string
  message: string
}

export type Validator = (
  doc: Record<string, unknown>,
  ctx: { domain: string }
) => ValidationIssue[] | Promise<ValidationIssue[]>

const validators = new Map<string, Validator[]>()

/** 注册某个 domain 的校验器（D7 之后各模块自行追加更细的规则） */
export function registerValidator(domain: string, fn: Validator): void {
  const list = validators.get(domain) ?? []
  list.push(fn)
  validators.set(domain, list)
}

/** 系统占用的路径，不能用作 slug */
const RESERVED_SLUGS = new Set([
  'admin', 'api', 'media', 'images', 'assets', '_nuxt', '_ipx', 'well-known',
  'tour', 'tours', 'guide', 'guides', 'destination', 'destinations', 'category',
  'faq', 'branches', 'about-us', 'privacy', 'terms', 'high-speed-rail', 'rail',
  'sitemap.xml', 'robots.txt', 'llms.txt', 'llms-full.txt', 'agents.md', 'release.json'
])

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

function nonEmptyString(v: unknown): v is string {
  return typeof v === 'string' && v.trim().length > 0
}

/** 素材庫上傳後的 storageKey（resolveAsset 會補成 /media/…） */
const UPLOAD_KEY_RE = /^\d{4}\/\d{2}\/[A-Za-z0-9-]+\.[A-Za-z0-9]+$/
/** 透過 /media/** 路由取用上傳檔案時的完整路徑 */
const MEDIA_URL_RE = /^\/media\/\d{4}\/\d{2}\/[A-Za-z0-9-]+\.[A-Za-z0-9]+$/

/**
 * 圖片引用是否指得到實際檔案。
 *
 * 前台用 resolveAsset 解析：/media/** 只服務上傳素材的 uuid 鍵（server/routes/media),
 * 中文檔名或裸檔名（foo.jpg）會被拼成 /media/foo.jpg 而 404；
 * 站內靜態（/images/**）只認 ASCII 檔名，中文會被 percent-encode 而找不到實體檔案。
 */
function isUsableImageRef(value: string): boolean {
  const v = value.trim()
  if (/^https?:\/\//i.test(v) || /^data:image\//i.test(v)) return true
  if (UPLOAD_KEY_RE.test(v)) return true
  if (v.startsWith('/media/')) return MEDIA_URL_RE.test(v)
  return /^\/[\x21-\x7E]+$/.test(v)
}

/**
 * 基础规则：slug 格式 + 保留路由（只在文档里出现 slug 字段时校验）。
 * exemptReserved：pages 實體的對外路徑（about-us/privacy/terms）本身即為保留路徑，
 * 故 pages 只做格式校驗，跳過保留路徑衝突檢查。
 */
function validateSlug(doc: Record<string, unknown>, issues: ValidationIssue[], exemptReserved = false): void {
  if (!('slug' in doc)) return
  const slug = doc.slug
  if (!nonEmptyString(slug)) {
    issues.push({ level: 'error', field: 'slug', message: 'slug 不能為空' })
    return
  }
  if (!SLUG_RE.test(slug)) {
    issues.push({ level: 'error', field: 'slug', message: 'slug 只能使用小寫字母、數字與連字號（-）' })
  } else if (!exemptReserved && RESERVED_SLUGS.has(slug)) {
    issues.push({ level: 'error', field: 'slug', message: `「${slug}」是系統保留路徑，不能用作 slug` })
  }
}

/** 頁面區塊（模板 blocks）：逐塊校驗必填內容，空區塊不阻斷但至少需要一個有內容的區塊 */
function validatePageBlocks(raw: unknown, issues: ValidationIssue[]): void {
  const blocks = Array.isArray(raw) ? raw : []
  if (!blocks.length) {
    issues.push({ level: 'error', field: 'blocks', message: '至少需要一個內容區塊' })
    return
  }
  let filled = 0
  blocks.forEach((item, index) => {
    const block = (item ?? {}) as Record<string, unknown>
    const field = `blocks[${index}]`
    const type = String(block.type ?? '')
    switch (type) {
      case 'heading':
        if (!nonEmptyString(block.text)) {
          issues.push({ level: 'error', field: `${field}.text`, message: '標題內容不能為空' })
        } else filled += 1
        break
      case 'paragraph':
      case 'quote':
        if (isRichTextEmpty(block.html)) {
          issues.push({ level: 'error', field: `${field}.html`, message: '文字內容不能為空' })
        } else filled += 1
        break
      case 'list': {
        const items = Array.isArray(block.items) ? block.items : []
        if (!items.some(v => nonEmptyString(v))) {
          issues.push({ level: 'error', field: `${field}.items`, message: '列表至少需要一項內容' })
        } else filled += 1
        break
      }
      case 'image':
        if (!nonEmptyString(block.url)) {
          issues.push({ level: 'error', field: `${field}.url`, message: '圖片必須從素材庫選擇或填寫路徑' })
        } else filled += 1
        break
      case 'buttons': {
        const items = Array.isArray(block.items) ? block.items : []
        const usable = items.filter((row) => {
          const r = (row ?? {}) as Record<string, unknown>
          return nonEmptyString(r.label) && nonEmptyString(r.to)
        })
        if (!usable.length) {
          issues.push({ level: 'error', field: `${field}.items`, message: '按鈕組至少需要一個有文字與連結的按鈕' })
        } else filled += 1
        break
      }
      case 'separator':
        filled += 1
        break
      case 'spacer':
        filled += 1
        break
      default:
        issues.push({ level: 'error', field: `${field}.type`, message: `未知的區塊類型「${type || '空'}」` })
    }
  })
  if (filled === 0) {
    issues.push({ level: 'warning', field: 'blocks', message: '頁面目前沒有有效內容，前台只會顯示標題區' })
  }
}

const BASE_VALIDATORS: Record<EntityType, (doc: Record<string, unknown>, issues: ValidationIssue[]) => void> = {
  pages(doc, issues) {
    if (!nonEmptyString(doc.title)) issues.push({ level: 'error', field: 'title', message: '標題不能為空' })
    if (!nonEmptyString(doc.code)) issues.push({ level: 'error', field: 'code', message: '缺少頁面代碼（code）' })
    if (String(doc.template ?? '') !== 'blocks') {
      issues.push({ level: 'error', field: 'template', message: '頁面模板已統一為區塊編輯器（blocks）' })
      return
    }
    validatePageBlocks(doc.blocks, issues)
  },
  destinations(doc, issues) {
    if (!nonEmptyString(doc.name)) issues.push({ level: 'error', field: 'name', message: '目的地名稱不能為空' })
    if (!nonEmptyString(doc.image)) issues.push({ level: 'error', field: 'image', message: '封面圖不能為空' })
    if (!nonEmptyString(doc.category) || !isDestinationCategory(doc.category)) {
      issues.push({ level: 'error', field: 'category', message: '分類必須是 guangdong / china-long / asia / long-haul' })
    }
    // 没有任何关联团号时只警告：允许先发布专题页，等产品上架后再补
    const extra = Array.isArray(doc.extraTourIds) ? doc.extraTourIds.length : 0
    const catalog = doc.catalogDestination
    const catalogCount = Array.isArray(catalog) ? catalog.length : catalog ? 1 : 0
    if (!extra && !catalogCount) {
      issues.push({ level: 'warning', field: 'extraTourIds', message: '尚未關聯任何旅行團，前台行程列表會是空的' })
    }
  },
  guides(doc, issues) {
    if (!nonEmptyString(doc.title)) issues.push({ level: 'error', field: 'title', message: '標題不能為空' })
    if (!nonEmptyString(doc.summary)) issues.push({ level: 'error', field: 'summary', message: '摘要不能為空' })
    if (!nonEmptyString(doc.imageUrl)) issues.push({ level: 'error', field: 'imageUrl', message: '封面圖不能為空' })
    if (typeof doc.publishedDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(doc.publishedDate)) {
      issues.push({ level: 'error', field: 'publishedDate', message: '發佈日期必須填寫，格式為 YYYY-MM-DD' })
    }
    if (!Array.isArray(doc.sections) || doc.sections.length === 0) {
      issues.push({ level: 'error', field: 'sections', message: '至少需要一個章節' })
      return
    }
    // 章節 → 區塊結構校驗（方案 §7.5）：區塊型別合法、必填內容不缺、表格每行列數一致
    doc.sections.forEach((rawSection, si) => {
      const section = (rawSection ?? {}) as Record<string, unknown>
      if (!nonEmptyString(section.heading)) {
        issues.push({ level: 'error', field: `sections[${si}].heading`, message: '章節標題不能為空' })
      }
      const blocks = Array.isArray(section.blocks) ? section.blocks : []
      if (!blocks.length) {
        issues.push({ level: 'error', field: `sections[${si}].blocks`, message: '章節至少需要一個內容區塊' })
      }
      blocks.forEach((rawBlock, bi) => {
        const block = (rawBlock ?? {}) as Record<string, unknown>
        const field = `sections[${si}].blocks[${bi}]`
        const type = String(block.type ?? '')
        if (!['p', 'ul', 'img', 'table', 'source'].includes(type)) {
          issues.push({ level: 'error', field: `${field}.type`, message: `未知的區塊型別「${type || '空'}」` })
          return
        }
        if (type === 'p' && !nonEmptyString(block.text)) {
          issues.push({ level: 'error', field: `${field}.text`, message: '段落內容不能為空' })
        } else if (type === 'ul') {
          const items = Array.isArray(block.items) ? block.items : []
          if (!items.some(v => nonEmptyString(v))) {
            issues.push({ level: 'error', field: `${field}.items`, message: '要點列表至少需要一項內容' })
          }
        } else if (type === 'img') {
          if (!nonEmptyString(block.url)) {
            issues.push({ level: 'error', field: `${field}.url`, message: '圖片必須從素材庫選擇或填寫路徑' })
          }
        } else if (type === 'source') {
          if (!nonEmptyString(block.text)) {
            issues.push({ level: 'error', field: `${field}.text`, message: '資料來源不能為空' })
          }
        } else if (type === 'table') {
          const headers = Array.isArray(block.headers) ? block.headers : []
          if (!headers.length || !headers.every(h => nonEmptyString(h))) {
            issues.push({ level: 'error', field: `${field}.headers`, message: '表格表頭不能為空' })
          }
          const rows = Array.isArray(block.rows) ? block.rows : []
          rows.forEach((row, ri) => {
            if (!Array.isArray(row) || row.length !== headers.length) {
              issues.push({
                level: 'error',
                field: `${field}.rows[${ri}]`,
                message: `表格第 ${ri + 1} 行的列數必須與表頭一致（${headers.length} 列）`
              })
            }
          })
        }
      })
    })
  },
  'faq-groups'(doc, issues) {
    if (nonEmptyString(doc.scope) && !isFaqScope(doc.scope)) {
      issues.push({ level: 'error', field: 'scope', message: '顯示位置必須是 all / rail / tour / custom' })
    }
    const items = doc.items
    if (!Array.isArray(items) || items.length === 0) {
      issues.push({ level: 'error', field: 'items', message: '至少需要一條問答' })
      return
    }
    const enabledCount = items.filter((item) => {
      const row = (item ?? {}) as Record<string, unknown>
      return row.enabled !== false
    }).length
    if (enabledCount === 0) {
      issues.push({ level: 'error', field: 'items', message: '至少需要一條啟用的問答' })
      return
    }
    items.forEach((item, index) => {
      const row = item as Record<string, unknown>
      // 停用的題目不阻斷發佈（前台不顯示）
      if (row.enabled === false) return
      if (!nonEmptyString(row.q)) issues.push({ level: 'error', field: `items[${index}].q`, message: '問題不能為空' })
      const a = row.a
      const hasAnswer = typeof a === 'string' ? a.trim().length > 0 : Array.isArray(a) && a.some(v => nonEmptyString(v))
      if (!hasAnswer) issues.push({ level: 'error', field: `items[${index}].a`, message: '答案不能為空' })
    })
  },
  branches(doc, issues) {
    if (!nonEmptyString(doc.name)) issues.push({ level: 'error', field: 'name', message: '分行名稱不能為空' })
    if (!nonEmptyString(doc.address)) issues.push({ level: 'error', field: 'address', message: '地址不能為空' })
    if (!nonEmptyString(doc.image)) issues.push({ level: 'error', field: 'image', message: '分行圖片不能為空' })
    if (!nonEmptyString(doc.phone)) {
      issues.push({ level: 'error', field: 'phone', message: '電話不能為空' })
    } else {
      const digits = branchPhoneDigits(doc)
      if (!isValidHkPhone(digits)) {
        issues.push({ level: 'error', field: 'phone', message: '電話必須為 8 位香港號碼（可帶 852 前綴）' })
      }
    }
    if (nonEmptyString(doc.mapUrl) && !/^https?:\/\//i.test(doc.mapUrl.trim())) {
      issues.push({ level: 'error', field: 'mapUrl', message: '地圖連結必須以 http:// 或 https:// 開頭' })
    }
  },
  banners(doc, issues) {
    if (!nonEmptyString(doc.title)) issues.push({ level: 'error', field: 'title', message: '標題不能為空' })
    if (!nonEmptyString(doc.image)) {
      issues.push({ level: 'error', field: 'image', message: '圖片不能為空' })
    } else if (!isUsableImageRef(doc.image.trim())) {
      issues.push({
        level: 'error',
        field: 'image',
        message: '圖片路徑無效：請從素材庫選擇圖片，或填 /images/… 站內路徑（檔名僅限英文數字）；中文檔名或裸檔名無法取到檔案'
      })
    }
    const start = typeof doc.startAt === 'string' && doc.startAt ? new Date(doc.startAt) : null
    const end = typeof doc.endAt === 'string' && doc.endAt ? new Date(doc.endAt) : null
    if (start && Number.isNaN(start.getTime())) issues.push({ level: 'error', field: 'startAt', message: '開始時間格式不正確' })
    if (end && Number.isNaN(end.getTime())) issues.push({ level: 'error', field: 'endAt', message: '結束時間格式不正確' })
    if (start && end && !Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime()) && start >= end) {
      issues.push({ level: 'error', field: 'endAt', message: '結束時間必須晚於開始時間' })
    }
  }
}

/** 模块（global / nav / footer / home）基础规则：global 的字段校验见下，其余由后续模块注册 */
const MODULE_BASE: Validator = (doc, ctx) => {
  const issues: ValidationIssue[] = []
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) {
    issues.push({ level: 'error', field: '', message: `${ctx.domain} 的內容必須是物件` })
  }
  return issues
}

/** 全局设置（module:global）基础校验：品牌名必填、联系方式号码必填、启用的社交链接必须是 http(s) */
function validateGlobal(doc: Record<string, unknown>, issues: ValidationIssue[]): void {
  const brand = (doc.brand ?? {}) as Record<string, unknown>
  if (!nonEmptyString(brand.name)) {
    issues.push({ level: 'error', field: 'brand.name', message: '品牌名稱不能為空' })
  }

  // Logo 的替代文字（alt）必填（需求文檔 §7.2）：只要設定了圖片路徑，就必須有 alt
  const brandLogo = typeof brand.logo === 'string' ? brand.logo.trim() : ''
  const brandLogoAlt = typeof brand.logoAlt === 'string' ? brand.logoAlt.trim() : ''
  if (brandLogo && !brandLogoAlt) {
    issues.push({ level: 'error', field: 'brand.logoAlt', message: '已設定桌面版 Logo 時必須填寫替代文字（alt）' })
  }
  const footerLogo = typeof brand.footerLogo === 'string' ? brand.footerLogo.trim() : ''
  const footerLogoAlt = typeof brand.footerLogoAlt === 'string' ? brand.footerLogoAlt.trim() : ''
  if (footerLogo && !footerLogoAlt) {
    issues.push({ level: 'error', field: 'brand.footerLogoAlt', message: '已設定頁腳版 Logo 時必須填寫替代文字（alt）' })
  }

  if (Array.isArray(doc.contacts)) {
    doc.contacts.forEach((item, index) => {
      const row = item as Record<string, unknown>
      const enabled = row.enabled !== false
      if (!enabled) return
      if (!nonEmptyString(row.label)) {
        issues.push({ level: 'error', field: `contacts[${index}].label`, message: '顯示文案不能為空' })
      }
      if (!nonEmptyString(row.number)) {
        issues.push({ level: 'error', field: `contacts[${index}].number`, message: '號碼不能為空' })
      }
    })
  }

  if (Array.isArray(doc.social)) {
    doc.social.forEach((item, index) => {
      const row = item as Record<string, unknown>
      const enabled = row.enabled !== false
      if (!enabled) return
      const url = typeof row.url === 'string' ? row.url.trim() : ''
      if (!url) {
        issues.push({ level: 'error', field: `social[${index}].url`, message: '已啟用的社交連結必須填寫網址' })
      } else if (!/^https?:\/\//i.test(url)) {
        issues.push({ level: 'error', field: `social[${index}].url`, message: '社交連結必須以 http:// 或 https:// 開頭' })
      }
    })
  }

  // 默認分享圖（seoDefaults.ogImage）僅接受 http(s) 或站內路徑（/ 開頭），
  // 拒絕 javascript: / data: 等可被注入的協議（需求文檔 §6.2）。
  const seo = (doc.seoDefaults ?? {}) as Record<string, unknown>
  const ogImage = typeof seo.ogImage === 'string' ? seo.ogImage.trim() : ''
  if (ogImage && !/^(https?:\/\/|\/)/i.test(ogImage)) {
    issues.push({ level: 'error', field: 'seoDefaults.ogImage', message: '默認分享圖必須以 http://、https:// 或 / 開頭' })
  }
}

/** 導航連結通用校驗：啟用的項目必須有標題與連結目標 */
function validateLinkRow(
  row: Record<string, unknown>,
  fieldPrefix: string,
  labelField: string,
  issues: ValidationIssue[]
): void {
  if (row.enabled === false) return
  if (!nonEmptyString(row[labelField])) {
    issues.push({ level: 'error', field: `${fieldPrefix}.${labelField}`, message: '標題不能為空' })
  }
  const link = (row.link ?? {}) as Record<string, unknown>
  if (!nonEmptyString(link.target)) {
    issues.push({ level: 'error', field: `${fieldPrefix}.link.target`, message: '連結目標不能為空' })
  }
}

/** 導航菜單（module:nav）：兩級結構，連結對象 { type, target } */
function validateNav(doc: Record<string, unknown>, issues: ValidationIssue[]): void {
  const items = doc.items
  if (!Array.isArray(items)) {
    issues.push({ level: 'error', field: 'items', message: '導航菜單結構不正確' })
    return
  }
  items.forEach((item, index) => {
    const row = item as Record<string, unknown>
    validateLinkRow(row, `items[${index}]`, 'label', issues)
    if (Array.isArray(row.children)) {
      row.children.forEach((child, childIndex) => {
        validateLinkRow(child as Record<string, unknown>, `items[${index}].children[${childIndex}]`, 'label', issues)
      })
    }
  })
}

/** 站內搜索（module:search，需求文檔 §12 P1）：範圍、頁碼大小、同義詞 */
function validateSearch(doc: Record<string, unknown>, issues: ValidationIssue[]): void {
  const scopes = doc.scopes
  if (!Array.isArray(scopes) || scopes.length === 0) {
    issues.push({ level: 'error', field: 'scopes', message: '至少需要一個搜索範圍' })
  } else {
    const enabled = scopes.filter(s => s && typeof s === 'object' && !Array.isArray(s) && (s as Record<string, unknown>).enabled !== false)
    if (enabled.length === 0) {
      issues.push({ level: 'error', field: 'scopes', message: '至少需要啟用一個搜索範圍' })
    }
    scopes.forEach((raw, index) => {
      const row = (raw ?? {}) as Record<string, unknown>
      if (row.weight !== undefined && (typeof row.weight !== 'number' || !Number.isFinite(row.weight))) {
        issues.push({ level: 'error', field: `scopes[${index}].weight`, message: '排序權重必須是數字' })
      }
    })
  }

  const pageSize = doc.pageSize
  if (typeof pageSize !== 'number' || !Number.isFinite(pageSize) || pageSize < 1 || pageSize > 50) {
    issues.push({ level: 'error', field: 'pageSize', message: '每頁結果數必須是 1–50 之間的數字' })
  }

  if (Array.isArray(doc.synonyms)) {
    doc.synonyms.forEach((raw, index) => {
      const row = (raw ?? {}) as Record<string, unknown>
      if (!nonEmptyString(row.term)) {
        issues.push({ level: 'error', field: `synonyms[${index}].term`, message: '同義詞的觸發詞不能為空' })
      }
    })
  }
}

/** SEO / GEO 工作台（module:seo）：只做基礎型別與協議校驗，避免阻止正常配置發佈 */
function validateSeo(doc: Record<string, unknown>, issues: ValidationIssue[]): void {
  const basics = (doc.basics ?? {}) as Record<string, unknown>
  if (typeof basics.titleTemplate === 'string' && !basics.titleTemplate.includes('%%title%%')) {
    issues.push({ level: 'warning', field: 'basics.titleTemplate', message: '標題模板未包含 %%title%%，內頁標題可能無法按預期組合' })
  }

  const schema = (doc.schema ?? {}) as Record<string, unknown>
  const ogImage = typeof schema.ogImage === 'string' ? schema.ogImage.trim() : ''
  if (ogImage && !/^(https?:\/\/|\/)/i.test(ogImage)) {
    issues.push({ level: 'error', field: 'schema.ogImage', message: '默認分享封面必須以 http://、https:// 或 / 開頭' })
  }

  const crawling = (doc.crawling ?? {}) as Record<string, unknown>
  if (Array.isArray(crawling.bots)) {
    crawling.bots.forEach((item, index) => {
      const row = (item ?? {}) as Record<string, unknown>
      if (!['all', 'guides', 'disallow'].includes(String(row.policy))) {
        issues.push({ level: 'error', field: `crawling.bots[${index}].policy`, message: '爬蟲訪問策略不正確' })
      }
    })
  }
}

/** 頁腳（module:footer）：分組 + 連結 */
function validateFooter(doc: Record<string, unknown>, issues: ValidationIssue[]): void {
  const groups = doc.groups
  if (!Array.isArray(groups)) {
    issues.push({ level: 'error', field: 'groups', message: '頁腳結構不正確' })
    return
  }
  groups.forEach((group, index) => {
    const row = group as Record<string, unknown>
    if (row.enabled !== false && !nonEmptyString(row.title)) {
      issues.push({ level: 'error', field: `groups[${index}].title`, message: '分組標題不能為空' })
    }
    if (Array.isArray(row.links)) {
      row.links.forEach((link, linkIndex) => {
        validateLinkRow(link as Record<string, unknown>, `groups[${index}].links[${linkIndex}]`, 'label', issues)
      })
    }
  })
}

// ---------------------------------------------------------------------------
// 首頁區塊（module:home）：區塊 schema + 引用查庫校驗
//
// 區塊類型 / 裝置一律以 shared/cms/sections.ts 為單一權威，避免硬編碼漂移。
// ---------------------------------------------------------------------------

/** 可用的區塊類型集合（與前台組件一一對應） */
const SECTION_TYPE_SET = new Set<string>(SECTION_TYPES.map(t => t.type))
/** 可用的裝置值集合（all / pc / h5） */
const SECTION_DEVICE_SET = new Set<string>(SECTION_DEVICES.map(d => d.value))

function asConfig(block: Record<string, unknown>): Record<string, unknown> {
  const c = block.config
  return c && typeof c === 'object' && !Array.isArray(c) ? (c as Record<string, unknown>) : {}
}

function asStringArray(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.length > 0) : []
}

/** 區塊 config 基礎型別校驗（只檢查結構，不查庫） */
function validateBlockConfig(
  type: string,
  block: Record<string, unknown>,
  field: string,
  issues: ValidationIssue[]
): void {
  const c = asConfig(block)
  const checkNum = (v: unknown, key: string, label: string) => {
    if (v === undefined || v === null) return
    if (typeof v !== 'number' || !Number.isFinite(v) || v < 1) {
      issues.push({ level: 'error', field: `${field}.config.${key}`, message: `${label}必須是不小於 1 的數字` })
    }
  }
  const checkArr = (v: unknown, key: string, label: string) => {
    if (v === undefined || v === null) return
    if (!Array.isArray(v)) issues.push({ level: 'error', field: `${field}.config.${key}`, message: `${label}必須是陣列` })
  }

  if (type === 'tour-list') {
    const mode = String(c.mode ?? 'auto')
    if (!['auto', 'manual'].includes(mode)) {
      issues.push({ level: 'error', field: `${field}.config.mode`, message: '取數方式只能是 auto（自動）或 manual（手動）' })
    }
    checkArr(c.tags, 'tags', '標籤')
    checkArr(c.cities, 'cities', '城市')
    checkArr(c.tourIds, 'tourIds', '手動團號')
    if (mode === 'manual' && asStringArray(c.tourIds).length === 0) {
      issues.push({ level: 'error', field: `${field}.config.tourIds`, message: '手動模式下至少需要一個團號' })
    }
    checkNum(c.limit, 'limit', '顯示數量')
    // 手動模式：解析時會 slice(0, limit)，故 limit 不得小於團號數量，否則尾端卡片會被截掉
    const manualCount = asStringArray(c.tourIds).length
    if (mode === 'manual' && typeof c.limit === 'number' && c.limit < manualCount) {
      issues.push({
        level: 'error',
        field: `${field}.config.limit`,
        message: `手動模式下顯示數量（${c.limit}）不得小於團號數量（${manualCount}）`
      })
    }
  } else if (type === 'destinations') {
    checkArr(c.destinationIds, 'destinationIds', '目的地')
    checkNum(c.limit, 'limit', '顯示數量')
  } else if (type === 'guides') {
    const mode = String(c.mode ?? 'latest')
    if (!['latest', 'manual'].includes(mode)) {
      issues.push({ level: 'error', field: `${field}.config.mode`, message: '取數方式只能是 latest（最新）或 manual（手動）' })
    }
    checkArr(c.guideIds, 'guideIds', '手動攻略')
    if (mode === 'manual' && asStringArray(c.guideIds).length === 0) {
      issues.push({ level: 'error', field: `${field}.config.guideIds`, message: '手動模式下至少需要一篇攻略' })
    }
    checkNum(c.limit, 'limit', '顯示數量')
  } else if (type === 'why-us') {
    checkArr(c.columns, 'columns', '欄位')
  } else if (type === 'reviews') {
    if (!Array.isArray(c.items)) {
      issues.push({ level: 'error', field: `${field}.config.items`, message: '用戶評價必須是陣列' })
      return
    }
    c.items.forEach((item, i) => {
      const row = (item ?? {}) as Record<string, unknown>
      if (!nonEmptyString(row.name)) issues.push({ level: 'error', field: `${field}.config.items[${i}].name`, message: '評價人名不能為空' })
      if (!nonEmptyString(row.text)) issues.push({ level: 'error', field: `${field}.config.items[${i}].text`, message: '評價內容不能為空' })
    })
  } else if (type === 'faq') {
    if (!faqGroupIdsOf(c).length) {
      issues.push({ level: 'error', field: `${field}.config.groupIds`, message: '請選擇要顯示的 FAQ 分組' })
    }
    checkNum(c.limit, 'limit', '顯示數量')
  } else if (type === 'mobile-service-grid') {
    checkArr(c.items, 'items', '宮格項')
  } else if (type === 'mobile-promo') {
    checkArr(c.items, 'items', '推廣項')
  }
}

/** 通用區塊結構校驗（module:home）：類型枚舉、id 唯一、device、config 型別 */
function validateSectionDoc(doc: Record<string, unknown>, issues: ValidationIssue[]): void {
  const blocks = doc.blocks
  if (!Array.isArray(blocks)) {
    issues.push({ level: 'error', field: 'blocks', message: '頁面區塊（blocks）必須是陣列' })
    return
  }
  const seen = new Set<string>()
  blocks.forEach((raw, index) => {
    const block = (raw ?? {}) as Record<string, unknown>
    const field = `blocks[${index}]`
    const type = String(block.type ?? '')
    if (!SECTION_TYPE_SET.has(type)) {
      issues.push({ level: 'error', field: `${field}.type`, message: `未知的區塊類型「${type || '空'}」` })
      return
    }
    if (!nonEmptyString(block.name)) {
      issues.push({ level: 'error', field: `${field}.name`, message: '區塊名稱不能為空' })
    }
    const id = block.id
    if (!nonEmptyString(id)) {
      issues.push({ level: 'error', field: `${field}.id`, message: '區塊缺少 id' })
    } else if (seen.has(id)) {
      issues.push({ level: 'error', field: `${field}.id`, message: `區塊 id「${id}」重複` })
    } else {
      seen.add(id)
    }
    const device = String(block.device ?? 'all')
    if (!SECTION_DEVICE_SET.has(device)) {
      issues.push({ level: 'error', field: `${field}.device`, message: 'device 只能是 all、pc 或 h5' })
    }
    // 停用的區塊不檢查 config
    if (block.enabled === false) return
    validateBlockConfig(type, block, field, issues)
  })
}

/** 通用區塊引用校驗（查庫）：引用對象必須存在且已發佈，手動團號必須可上架 */
const validateSectionRefs: Validator = async (doc) => {
  const issues: ValidationIssue[] = []
  const blocks = Array.isArray(doc.blocks) ? (doc.blocks as Record<string, unknown>[]) : []
  const enabled = blocks.filter(b => b && typeof b === 'object' && b.enabled !== false)
  if (!enabled.length) return issues
  const db = getDb()

  // 目的地引用
  const destIds = enabled.filter(b => b.type === 'destinations').flatMap(b => asStringArray(asConfig(b).destinationIds))
  if (destIds.length) {
    const rows = await db.select({ id: destinations.id, status: destinations.status }).from(destinations).where(inArray(destinations.id, destIds))
    const published = new Set(rows.filter(r => r.status === 'published').map(r => r.id))
    destIds.forEach(id => {
      if (!published.has(id)) issues.push({ level: 'error', field: 'blocks', message: `目的地（${id}）不存在或尚未發佈` })
    })
  }

  // 攻略引用
  const guideIds = enabled.filter(b => b.type === 'guides').flatMap(b => asStringArray(asConfig(b).guideIds))
  if (guideIds.length) {
    const rows = await db.select({ id: guides.id, status: guides.status }).from(guides).where(inArray(guides.id, guideIds))
    const published = new Set(rows.filter(r => r.status === 'published').map(r => r.id))
    guideIds.forEach(id => {
      if (!published.has(id)) issues.push({ level: 'error', field: 'blocks', message: `攻略（${id}）不存在或尚未發佈` })
    })
  }

  // FAQ 分組引用（可多選；舊資料的單一 groupId 由 faqGroupIdsOf 兼容）
  const faqGroupIds = enabled.filter(b => b.type === 'faq').flatMap(b => faqGroupIdsOf(asConfig(b)))
  if (faqGroupIds.length) {
    const rows = await db.select({ id: faqGroups.id, status: faqGroups.status }).from(faqGroups).where(inArray(faqGroups.id, faqGroupIds))
    const published = new Set(rows.filter(r => r.status === 'published').map(r => r.id))
    faqGroupIds.forEach(id => {
      if (!published.has(id)) issues.push({ level: 'error', field: 'blocks', message: `FAQ 分組（${id}）不存在或尚未發佈` })
    })
  }

  // 手動旅行團：團號必須存在、is_visible 且未下架
  const tourCodes = enabled
    .filter(b => b.type === 'tour-list' && String(asConfig(b).mode ?? 'auto') === 'manual')
    .flatMap(b => asStringArray(asConfig(b).tourIds))
  if (tourCodes.length) {
    const rows = await db
      .select({ code: tours.tourCode, isVisible: tours.isVisible, removedAt: tours.removedAt })
      .from(tours)
      .where(inArray(tours.tourCode, tourCodes))
    const usable = new Set(rows.filter(r => r.isVisible && !r.removedAt).map(r => r.code))
    tourCodes.forEach(code => {
      if (!usable.has(code)) issues.push({ level: 'error', field: 'blocks', message: `旅行團「${code}」不可用（不存在、未上架或已下架）` })
    })
  }

  // Banner 位置：存在可用橫幅；全部失效僅警告（前台會回退預設首圖）
  if (enabled.some(b => b.type === 'banner')) {
    const now = new Date()
    const rows = await db
      .select({ id: banners.id })
      .from(banners)
      .where(
        and(
          inArray(banners.position, ['home_pc', 'home_mobile']),
          eq(banners.status, 'published'),
          eq(banners.enabled, true),
          isNull(banners.archivedAt),
          or(isNull(banners.startAt), lte(banners.startAt, now)),
          or(isNull(banners.endAt), gte(banners.endAt, now))
        )
      )
      .limit(1)
    if (!rows.length) {
      issues.push({ level: 'warning', field: 'blocks', message: 'Banner 位置目前沒有可用的橫幅，前台會回退到預設首圖' })
    }
  }

  return issues
}

// 首頁裝修的區塊引用校驗
registerValidator('module:home', validateSectionRefs)

/** 攻略關聯產品校驗（查庫）：關聯團號不可用時僅警告，前台會自動略過該行程 */
const validateGuideRefs: Validator = async (doc) => {
  const issues: ValidationIssue[] = []
  const codes = Array.isArray(doc.relatedTourIds)
    ? doc.relatedTourIds.filter((v): v is string => typeof v === 'string' && v.length > 0)
    : []
  if (!codes.length) return issues
  const rows = await getDb()
    .select({ code: tours.tourCode, isVisible: tours.isVisible, removedAt: tours.removedAt })
    .from(tours)
    .where(inArray(tours.tourCode, codes))
  const usable = new Set(rows.filter(r => r.isVisible && !r.removedAt).map(r => r.code))
  codes.forEach((code) => {
    if (!usable.has(code)) {
      issues.push({
        level: 'warning',
        field: 'relatedTourIds',
        message: `關聯團號「${code}」不可用（不存在、未上架或已下架），前台將略過該行程`
      })
    }
  })
  return issues
}

registerValidator('guides', validateGuideRefs)

/**
 * 执行某个 domain 的全部校验，返回 issues 列表（空数组表示通过）。
 * domain 形如 'destinations' 或 'module:global'。
 */
export async function validateContent(
  domain: string,
  doc: Record<string, unknown>
): Promise<ValidationIssue[]> {
  const issues: ValidationIssue[] = []

  if (domain.startsWith('module:')) {
    issues.push(...(await MODULE_BASE(doc, { domain })))
    if (domain === 'module:global') validateGlobal(doc, issues)
    else if (domain === 'module:nav') validateNav(doc, issues)
    else if (domain === 'module:footer') validateFooter(doc, issues)
    else if (domain === 'module:home') validateSectionDoc(doc, issues)
    else if (domain === 'module:search') validateSearch(doc, issues)
    else if (domain === 'module:seo') validateSeo(doc, issues)
  } else if (domain in BASE_VALIDATORS) {
    // pages 的自有頁面路徑（about-us/privacy/terms）本身即為保留路徑，
    // 這些 code 作 slug 時放行；其餘（自訂頁面亂用 admin/api 等）仍攔截。
    const exemptReserved = domain === 'pages' && (PAGE_CODES as readonly string[]).includes(String(doc.slug))
    validateSlug(doc, issues, exemptReserved)
    BASE_VALIDATORS[domain as EntityType](doc, issues)
  }

  for (const fn of validators.get(domain) ?? []) {
    issues.push(...(await fn(doc, { domain })))
  }
  return issues
}

/** 是否存在阻断发布的 error */
export function hasBlockingErrors(issues: ValidationIssue[]): boolean {
  return issues.some(issue => issue.level === 'error')
}
