import { createHash } from 'node:crypto'
import type { H3Event } from 'h3'
import {
  catalogTours,
  categories,
  getGuideById,
  getTourById,
  guideAuthor,
  guides,
  tours
} from '~/data/tours'
import type { Guide, ItineraryDay, TourDetail, TourOverview } from '~/data/tours'
import { faqGroups } from '~/data/faqs'
import { destinations, destinationCategoryNames, getDestinationTours } from '~/data/destinations'
import type { Destination, DestinationCategory } from '~/data/destinations'
import { readGuideBySlug, readGuideList } from '../repositories/guide'
import type { ResolvedGuide } from '../repositories/guide'
import { readDestinationBySlug, readDestinationList } from '../repositories/destination'
import type { ResolvedDestination } from '../repositories/destination'
import { readFaqGroups } from '../repositories/faq'
import { listPublishedPages } from '../repositories/page'
import { readGlobal } from '../repositories/global'
import { readPublicTourDetail, readPublicTourList } from '../repositories/tours-public'
import type { PublicTourCard, PublicTourDetail } from '../repositories/tours-public'
import { listTaxonomies } from '../repositories/taxonomy'
import {
  AGENT_SKILL_NAME,
  AGENT_SKILL_PATH,
  SITE_NAME,
  SITE_RELEASE_DATE,
  SITE_VERSION
} from './site'

/**
 * SEO / GEO 產物（sitemap、llms、agents、SKILL、release、Markdown 鏡像）的共用內容建構。
 *
 * 依方案 §9.2 / §9.3：一律以「已發佈的倉儲資料」為權威來源，庫未初始化或連線失敗時
 * 回退到 app/data/* 內建資料，確保任何時候都有可用輸出。
 * 聯絡方式（WhatsApp / 熱線）與產品、目的地、FAQ、分類皆於此讀取，不再寫死。
 */

const FALLBACK_WHATSAPP = '85267374688'
const FALLBACK_HOTLINE = '21277577'

const SITE_DESCRIPTION =
  '旅遊360（灃順集團）為香港旅行社，提供中國長線、廣東短線、亞洲系列旅行團，以及高鐵團、景點門票與簽證代辦服務，支援 WhatsApp 即時報名查詢。'

/** 站內分類名稱（fallback / 名稱對照；實際以倉儲 website_category 為準） */
const CATEGORY_LABEL: Record<string, string> = {
  guangdong: '廣東短線',
  'china-long': '中國長線',
  asia: '亞洲系列',
  'long-haul': '精選長線',
  ticket: '景點門票',
  visa: '簽證服務'
}

function categoryNameFromKey(key: string | null | undefined): string {
  if (!key) return ''
  return CATEGORY_LABEL[key] ?? key
}

/* ============================ 通用工具 ============================ */

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

/** 粗略估算 Markdown 的 token 數量（CJK 約每 2 字元 1 token） */
function estimateTokens(markdown: string): number {
  return Math.ceil(markdown.length / 2)
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
}

/** 價格顯示：有價則 HK$N 起，過期 / 缺價改中性文案（A7） */
function priceLine(price: number | null): string {
  return price != null ? `參考價格：HK$${price} 起` : '參考價格：請向門店查詢（以確認時為準）'
}

/* ============================ 倉儲讀取（CMS 優先，內建回退） ============================ */

interface AgentContacts {
  whatsapp: string
  hotline: string
}

/** 聯絡方式（WhatsApp / 報名熱線）讀 global；未初始化時用內建 */
async function loadContacts(): Promise<AgentContacts> {
  try {
    const global = await readGlobal(false)
    if (global) {
      let whatsapp = ''
      let hotline = ''
      for (const contact of global.contacts) {
        const digits = contact.number.replace(/\D/g, '')
        if (!digits) continue
        if (!whatsapp && contact.type === 'whatsapp') whatsapp = digits
        if (!hotline && contact.type === 'phone') hotline = digits
      }
      return { whatsapp: whatsapp || FALLBACK_WHATSAPP, hotline: hotline || FALLBACK_HOTLINE }
    }
  } catch {
    // 庫未初始化 / 連線失敗 → 回退內建
  }
  return { whatsapp: FALLBACK_WHATSAPP, hotline: FALLBACK_HOTLINE }
}

interface AgentCategory {
  id: string
  name: string
  desc: string
  count: number
}

/** 產品分類讀 website_category 詞表；未初始化時回退內建目錄分類 */
async function loadCategories(): Promise<AgentCategory[]> {
  try {
    const rows = await listTaxonomies('website_category')
    const enabled = rows.filter(row => row.enabled)
    if (enabled.length) {
      return enabled.map(row => ({ id: row.key, name: row.name, desc: '', count: row.tourCount }))
    }
  } catch {
    // 回退內建
  }
  return categories.map(category => ({ id: category.id, name: category.name, desc: category.desc, count: category.count }))
}

interface AgentTourCard {
  code: string
  title: string
  days: number
  price: number | null
  departureSchedule: string
  categoryKey: string | null
  categoryName: string
  destination: string
  updatedAt: string | null
}

function toAgentCard(item: PublicTourCard, cats: AgentCategory[]): AgentTourCard {
  return {
    code: item.code,
    title: item.title,
    days: item.days,
    price: item.price,
    departureSchedule: item.departureSchedule,
    categoryKey: item.categoryKey,
    categoryName: cats.find(c => c.id === item.categoryKey)?.name ?? categoryNameFromKey(item.categoryKey),
    destination: item.destination,
    updatedAt: item.updatedAt
  }
}

/** 內建回退卡片（本地 tours ∪ 目錄 catalogTours，去重，與舊 getTourIds 同集合） */
function builtinTourCards(): AgentTourCard[] {
  const seen = new Set<string>()
  const out: AgentTourCard[] = []
  for (const tour of tours) {
    if (seen.has(tour.id)) continue
    seen.add(tour.id)
    const days = Number(tour.duration.match(/\d+/)?.[0] ?? 0)
    out.push({
      code: tour.id,
      title: tour.title,
      days,
      price: tour.price,
      departureSchedule: tour.departure,
      categoryKey: tour.category,
      categoryName: categoryNameFromKey(tour.category),
      destination: '',
      updatedAt: null
    })
  }
  for (const tour of catalogTours) {
    if (seen.has(tour.id)) continue
    seen.add(tour.id)
    out.push({
      code: tour.id,
      title: tour.title,
      days: tour.days,
      price: tour.price,
      departureSchedule: tour.departureSchedule,
      categoryKey: tour.category,
      categoryName: tour.categoryName,
      destination: tour.destination,
      updatedAt: null
    })
  }
  return out
}

/** 已上架產品卡片（僅可見、未下架）；未初始化時回退內建目錄 */
async function loadTourCards(): Promise<AgentTourCard[]> {
  try {
    const cms = await readPublicTourList({ limit: 100 })
    if (cms && cms.items.length) {
      const cats = await loadCategories()
      return cms.items.map(item => toAgentCard(item, cats))
    }
  } catch {
    // 回退內建
  }
  return builtinTourCards()
}

/** 詳情頁資料：CMS 優先，內建補齊行銷 / 行程內容，價格過期時為 null（A7） */
export type AgentTourDetail = Omit<TourDetail, 'price' | 'dates' | 'reviews'> & { price: number | null }

function buildAgentDetail(code: string, cms: PublicTourDetail | null, base: TourDetail | undefined): AgentTourDetail | null {
  if (!cms && !base) return null

  const portal = (cms?.portal ?? {}) as Record<string, unknown>

  const prices = cms
    ? cms.departures.map(row => row.displayPrice ?? row.adultPrice).filter((value): value is number => value != null)
    : []
  const price = cms ? (prices.length ? Math.min(...prices) : null) : base?.price ?? null

  const baseDays = Number(base?.duration.match(/\d+/)?.[0] ?? 0)
  const days = cms?.days || baseDays || (typeof portal.days === 'number' ? portal.days : 0)

  const tags = cms?.tags.length ? cms.tags.map(tag => tag.name) : base?.tags ?? asStringArray(portal.tags)

  return {
    id: code,
    code,
    title: cms?.title || base?.title || '',
    subtitle: cms?.subtitle || base?.subtitle || '',
    image: cms?.imageUrl || base?.image || '',
    duration: base?.duration || `${days}天`,
    category: base?.category ?? cms?.categoryKey ?? '',
    price,
    originalPrice: base?.originalPrice,
    tags,
    highlight: base?.highlight ?? '',
    departure: base?.departure ?? asString3(portal.departure),
    rating: base?.rating ?? 0,
    sold: base?.sold ?? 0,
    gallery: cms?.gallery.length ? cms.gallery : base?.gallery ?? asStringArray(portal.gallery),
    highlights: base?.highlights ?? asStringArray(portal.highlights),
    meetingPoint: base?.meetingPoint ?? '',
    overview: base?.overview ?? (portal.overview as TourOverview) ?? { image: '', features: [] },
    itinerary: base?.itinerary ?? ((portal.itinerary as ItineraryDay[]) ?? []),
    inclusions: base?.inclusions ?? asStringArray(portal.inclusions),
    exclusions: base?.exclusions ?? asStringArray(portal.exclusions),
    notes: base?.notes ?? asStringArray(portal.notes)
  }
}

function asString3(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

async function loadTourDetail(code: string): Promise<AgentTourDetail | null> {
  let cms: PublicTourDetail | null = null
  try {
    cms = await readPublicTourDetail(code)
  } catch {
    cms = null
  }
  return buildAgentDetail(code, cms, getTourById(code))
}

interface AgentDestinationTour {
  id: string
  title: string
  days: number
  price: number | null
  departureSchedule: string
}

interface AgentDestination {
  slug: string
  name: string
  nameEn: string
  category: DestinationCategory
  summary: string
  facts: { label: string; value: string }[]
  intro: string[]
  highlights: { title: string; desc: string }[]
  bestTime: string
  transport: string[]
  faqs: { q: string; a: string }[]
  keywords: string[]
  tours: AgentDestinationTour[]
}

interface AgentDestinationListItem {
  slug: string
  name: string
  tagline: string
  category: DestinationCategory
}

function fromResolvedDestination(destination: ResolvedDestination): AgentDestination {
  return {
    slug: destination.slug,
    name: destination.name,
    nameEn: destination.nameEn,
    category: destination.category,
    summary: destination.summary,
    facts: destination.facts,
    intro: destination.intro,
    highlights: destination.highlights,
    bestTime: destination.bestTime,
    transport: destination.transport,
    faqs: destination.faqs,
    keywords: destination.keywords,
    tours: destination.tours.map(tour => ({
      id: tour.id,
      title: tour.title,
      days: tour.days,
      price: tour.price,
      departureSchedule: tour.departureSchedule
    }))
  }
}

function fromBuiltinDestination(destination: Destination): AgentDestination {
  return {
    slug: destination.slug,
    name: destination.name,
    nameEn: destination.nameEn,
    category: destination.category,
    summary: destination.summary,
    facts: destination.facts,
    intro: destination.intro,
    highlights: destination.highlights,
    bestTime: destination.bestTime,
    transport: destination.transport,
    faqs: destination.faqs,
    keywords: destination.keywords,
    tours: getDestinationTours(destination).map(tour => ({
      id: tour.id,
      title: tour.title,
      days: tour.days,
      price: tour.price,
      departureSchedule: tour.departureSchedule
    }))
  }
}

/** 已發佈目的地列表（含關聯產品）；未初始化時回退內建 */
async function loadDestinationDetails(): Promise<AgentDestination[]> {
  try {
    const list = await readDestinationList(false)
    if (list && list.length) {
      const out: AgentDestination[] = []
      for (const item of list) {
        const full = await readDestinationBySlug(item.slug, false)
        if (full) out.push(fromResolvedDestination(full))
      }
      if (out.length) return out
    }
  } catch {
    // 回退內建
  }
  return destinations.map(fromBuiltinDestination)
}

async function loadDestinationListItems(): Promise<AgentDestinationListItem[]> {
  try {
    const list = await readDestinationList(false)
    if (list && list.length) {
      return list.map(item => ({ slug: item.slug, name: item.name, tagline: item.tagline, category: item.category }))
    }
  } catch {
    // 回退內建
  }
  return destinations.map(item => ({ slug: item.slug, name: item.name, tagline: item.tagline, category: item.category }))
}

async function loadDestinationDetail(slug: string): Promise<AgentDestination | null> {
  try {
    const full = await readDestinationBySlug(slug, false)
    if (full) return fromResolvedDestination(full)
  } catch {
    // 回退內建
  }
  const builtin = destinations.find(item => item.slug === slug)
  return builtin ? fromBuiltinDestination(builtin) : null
}

interface AgentFaqGroup {
  category: string
  items: { q: string; a: string[] }[]
}

async function loadFaqs(): Promise<AgentFaqGroup[]> {
  try {
    const cms = await readFaqGroups()
    if (cms && cms.length) {
      return cms.map(group => ({ category: group.category, items: group.items.map(item => ({ q: item.q, a: item.a })) }))
    }
  } catch {
    // 回退內建
  }
  return faqGroups.map(group => ({ category: group.category, items: group.items.map(item => ({ q: item.q, a: item.a })) }))
}

/* ============================ Sitemap ============================ */

export interface SitemapEntry {
  loc: string
  lastmod?: string
  changefreq?: string
  priority?: string
}

export async function getSitemapEntries(siteUrl: string): Promise<SitemapEntry[]> {
  const entries: SitemapEntry[] = [
    { loc: `${siteUrl}/`, changefreq: 'daily', priority: '1.0' },
    { loc: `${siteUrl}/category`, changefreq: 'daily', priority: '0.9' },
    { loc: `${siteUrl}/high-speed-rail`, changefreq: 'weekly', priority: '0.8' },
    { loc: `${siteUrl}/category?cat=guangdong`, changefreq: 'weekly', priority: '0.8' },
    { loc: `${siteUrl}/category?cat=china-long`, changefreq: 'weekly', priority: '0.8' },
    { loc: `${siteUrl}/category?cat=asia`, changefreq: 'weekly', priority: '0.8' },
    { loc: `${siteUrl}/faq`, changefreq: 'monthly', priority: '0.6' },
    { loc: `${siteUrl}/branches`, changefreq: 'monthly', priority: '0.6' },
    { loc: `${siteUrl}/about-us`, changefreq: 'monthly', priority: '0.6' },
    { loc: `${siteUrl}/terms`, changefreq: 'yearly', priority: '0.3' },
    { loc: `${siteUrl}/privacy`, changefreq: 'yearly', priority: '0.3' }
  ]

  for (const card of await loadTourCards()) {
    entries.push({
      loc: `${siteUrl}/tour/${card.code}`,
      lastmod: card.updatedAt ? card.updatedAt.slice(0, 10) : undefined,
      changefreq: 'weekly',
      priority: '0.8'
    })
  }

  // 後台「頁面管理」新增並發佈的自訂單頁（排除上方已列出的 about-us / terms / privacy）
  const listed = new Set(entries.map(entry => entry.loc))
  for (const page of await loadPublishedPages()) {
    const loc = `${siteUrl}/${page.slug}`
    if (listed.has(loc)) continue
    listed.add(loc)
    entries.push({
      loc,
      lastmod: page.updatedAt ? page.updatedAt.toISOString().slice(0, 10) : undefined,
      changefreq: 'monthly',
      priority: '0.6'
    })
  }

  return entries
}

/** 已發佈頁面清單（自訂單頁 sitemap 用）；未初始化時回傳空陣列 */
async function loadPublishedPages() {
  try {
    return await listPublishedPages()
  } catch {
    return []
  }
}

/** 攻略 sitemap 條目讀已發佈攻略（回退內建），lastmod 取發佈日期 */
async function getGuideSitemapEntries(siteUrl: string): Promise<SitemapEntry[]> {
  const cards = await loadGuideCards()
  return cards.map(card => ({
    loc: `${siteUrl}/guide/${card.slug}`,
    lastmod: card.publishedDate || undefined,
    changefreq: 'monthly',
    priority: '0.7'
  }))
}

/** 目的地 sitemap 條目讀已發佈目的地（回退內建） */
async function getDestinationSitemapEntries(siteUrl: string): Promise<SitemapEntry[]> {
  const entries: SitemapEntry[] = [
    { loc: `${siteUrl}/destination`, changefreq: 'weekly', priority: '0.8' }
  ]
  for (const destination of await loadDestinationListItems()) {
    entries.push({
      loc: `${siteUrl}/destination/${destination.slug}`,
      changefreq: 'monthly',
      priority: '0.7'
    })
  }
  return entries
}

export async function buildSitemapXml(siteUrl: string): Promise<string> {
  const entries = [
    ...(await getSitemapEntries(siteUrl)),
    ...(await getGuideSitemapEntries(siteUrl)),
    ...(await getDestinationSitemapEntries(siteUrl))
  ]
  const lines: string[] = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
  ]
  for (const entry of entries) {
    lines.push('  <url>')
    lines.push(`    <loc>${escapeXml(entry.loc)}</loc>`)
    if (entry.lastmod) lines.push(`    <lastmod>${entry.lastmod}</lastmod>`)
    if (entry.changefreq) lines.push(`    <changefreq>${entry.changefreq}</changefreq>`)
    if (entry.priority) lines.push(`    <priority>${entry.priority}</priority>`)
    lines.push('  </url>')
  }
  lines.push('</urlset>')
  return lines.join('\n')
}

/* ============================ llms.txt / llms-full.txt ============================ */

function tourMarkdown(tour: AgentTourDetail, siteUrl: string, whatsapp: string): string {
  const lines: string[] = []
  lines.push(`# ${tour.title}`)
  lines.push('')
  lines.push(`> ${tour.subtitle}`)
  lines.push('')
  lines.push(`- 團號：${tour.code}`)
  lines.push(`- 行程天數：${tour.duration}`)
  lines.push(`- ${priceLine(tour.price)}`)
  lines.push(`- 出發安排：${tour.departure}`)
  lines.push(`- 分類：${categoryNameFromKey(tour.category)}`)
  lines.push(`- 產品連結：${siteUrl}/tour/${tour.id}`)
  lines.push(`- WhatsApp 報名：https://api.whatsapp.com/send/?phone=${whatsapp}&text=${encodeURIComponent(`你好，我想報名「${tour.title}」（團號：${tour.code}）`)}`)
  lines.push('')

  if (tour.highlights.length) {
    lines.push('## 行程賣點')
    lines.push('')
    for (const item of tour.highlights) lines.push(`- ${item}`)
    lines.push('')
  }

  if (tour.overview.features.length) {
    lines.push('## 行程概覽')
    lines.push('')
    for (const feature of tour.overview.features) {
      lines.push(`### ${feature.title}`)
      lines.push('')
      for (const point of feature.points) lines.push(`- ${point}`)
      lines.push('')
    }
  }

  if (tour.itinerary.length) {
    lines.push('## 每日行程')
    lines.push('')
    for (const day of tour.itinerary) {
      lines.push(`### 第 ${day.day} 天：${day.title}`)
      lines.push('')
      lines.push(`- 路線：${day.route.join(' → ')}`)
      lines.push(`- 餐食：早餐 ${day.meals.breakfast} / 午餐 ${day.meals.lunch} / 晚餐 ${day.meals.dinner}`)
      lines.push(`- 住宿：${day.hotel}`)
      if (day.content) {
        lines.push('')
        lines.push(day.content)
      }
      lines.push('')
    }
  }

  if (tour.inclusions.length) {
    lines.push('## 費用包含')
    lines.push('')
    for (const item of tour.inclusions) lines.push(`- ${item}`)
    lines.push('')
  }

  if (tour.exclusions.length) {
    lines.push('## 費用不包含')
    lines.push('')
    for (const item of tour.exclusions) lines.push(`- ${item}`)
    lines.push('')
  }

  if (tour.notes.length) {
    lines.push('## 預訂須知')
    lines.push('')
    for (const item of tour.notes) lines.push(`- ${item}`)
    lines.push('')
  }

  return lines.join('\n')
}

function guideMarkdown(guide: Guide): string {
  const lines: string[] = []
  lines.push(`# ${guide.title}`)
  lines.push('')
  lines.push(`> ${guide.summary}`)
  lines.push('')
  lines.push(`- 作者：${guideAuthor.name}`)
  lines.push(`- 發佈日期：${guide.publishedAt}`)
  lines.push(`- 標籤：${guide.tags.map(tag => `#${tag}`).join(' ')}`)
  lines.push('')

  if (guide.lead.length) {
    lines.push('## 前言')
    lines.push('')
    for (const paragraph of guide.lead) {
      lines.push(paragraph)
      lines.push('')
    }
  }

  for (const section of guide.sections) {
    lines.push(`## ${section.heading}`)
    lines.push('')
    for (const block of section.blocks) {
      if (block.type === 'p') {
        lines.push(block.text)
        lines.push('')
      } else if (block.type === 'ul') {
        for (const item of block.items) lines.push(`- ${item}`)
        lines.push('')
      } else if (block.type === 'img') {
        lines.push(`![${block.caption}](${block.url})`)
        lines.push('')
      } else if (block.type === 'table') {
        lines.push(`| ${block.headers.join(' | ')} |`)
        lines.push(`| ${block.headers.map(() => '---').join(' | ')} |`)
        for (const row of block.rows) lines.push(`| ${row.join(' | ')} |`)
        lines.push('')
      } else if (block.type === 'source') {
        lines.push(`> 資料來源：${block.text}`)
        lines.push('')
      }
    }
  }

  if (guide.spots?.length) {
    lines.push('## 行程規劃')
    lines.push('')
    for (const spot of guide.spots) lines.push(`- ${spot}`)
    lines.push('')
  }

  if (guide.itinerary?.length) {
    lines.push('## 建議行程')
    lines.push('')
    for (const day of guide.itinerary) lines.push(`- 第 ${day.day} 天：${day.text}`)
    lines.push('')
  }

  if (guide.faqs.length) {
    lines.push('## 常見問題')
    lines.push('')
    for (const faq of guide.faqs) {
      lines.push(`### ${faq.q}`)
      lines.push('')
      lines.push(faq.a)
      lines.push('')
    }
  }

  return lines.join('\n')
}

/* ---------- 攻略讀取（sitemap / llms / 鏡像共用：CMS 已發佈優先，回退內建） ---------- */

/** 攻略連結卡（列表類鏡像只需這些欄位） */
interface GuideLinkCard {
  slug: string
  title: string
  summary: string
  publishedDate: string
  tags: string[]
}

/** 讀攻略連結卡：庫未初始化或無已發佈攻略時回退內建資料 */
async function loadGuideCards(): Promise<GuideLinkCard[]> {
  try {
    const cms = await readGuideList(false)
    if (cms && cms.length) {
      return cms.map(g => ({
        slug: g.slug,
        title: g.title,
        summary: g.summary,
        publishedDate: g.publishedDate,
        tags: g.tags
      }))
    }
  } catch {
    // 庫未初始化 / 連線失敗 → 回退內建
  }
  return guides.map(g => ({
    slug: g.id,
    title: g.title,
    summary: g.summary,
    publishedDate: g.publishedAt,
    tags: g.tags
  }))
}

/** 由已解析的 CMS 攻略產生 Markdown 鏡像，與前台 /guide/<slug> 同源（方案 §7.5） */
function guideMarkdownFromResolved(guide: ResolvedGuide, siteUrl: string): string {
  const lines: string[] = []
  lines.push(`# ${guide.title}`)
  lines.push('')
  if (guide.summary) {
    lines.push(`> ${guide.summary}`)
    lines.push('')
  }
  lines.push(`- 作者：${guideAuthor.name}`)
  if (guide.publishedDate) lines.push(`- 發佈日期：${guide.publishedDate}`)
  if (guide.tags.length) lines.push(`- 標籤：${guide.tags.map(tag => `#${tag}`).join(' ')}`)
  lines.push(`- 攻略連結：${siteUrl}/guide/${guide.slug}`)
  lines.push('')

  if (guide.lead.length) {
    lines.push('## 前言')
    lines.push('')
    for (const paragraph of guide.lead) {
      lines.push(paragraph)
      lines.push('')
    }
  }

  for (const section of guide.sections) {
    lines.push(`## ${section.heading}`)
    lines.push('')
    for (const block of section.blocks) {
      if (block.type === 'p') {
        lines.push(block.text)
        lines.push('')
      } else if (block.type === 'ul') {
        for (const item of block.items) lines.push(`- ${item}`)
        lines.push('')
      } else if (block.type === 'img') {
        lines.push(`![${block.caption}](${block.url})`)
        lines.push('')
      } else if (block.type === 'table') {
        lines.push(`| ${block.headers.join(' | ')} |`)
        lines.push(`| ${block.headers.map(() => '---').join(' | ')} |`)
        for (const row of block.rows) lines.push(`| ${row.join(' | ')} |`)
        lines.push('')
      } else if (block.type === 'source') {
        lines.push(`> 資料來源：${block.text}`)
        lines.push('')
      }
    }
  }

  if (guide.spots.length) {
    lines.push('## 行程規劃')
    lines.push('')
    for (const spot of guide.spots) lines.push(`- ${spot}`)
    lines.push('')
  }

  if (guide.itinerary.length) {
    lines.push('## 建議行程')
    lines.push('')
    for (const day of guide.itinerary) lines.push(`- 第 ${day.day} 天：${day.text}`)
    lines.push('')
  }

  if (guide.faqs.length) {
    lines.push('## 常見問題')
    lines.push('')
    for (const faq of guide.faqs) {
      lines.push(`### ${faq.q}`)
      lines.push('')
      lines.push(faq.a)
      lines.push('')
    }
  }

  if (guide.relatedTours.length) {
    lines.push('## 相關行程')
    lines.push('')
    for (const tour of guide.relatedTours) {
      const meta: string[] = []
      if (tour.days) meta.push(`${tour.days} 天`)
      if (tour.price) meta.push(`HK$${tour.price} 起`)
      if (tour.departureSchedule) meta.push(tour.departureSchedule)
      lines.push(`- [${tour.title}](${siteUrl}/tour/${tour.id})${meta.length ? `：${meta.join(' · ')}` : ''}`)
    }
    lines.push('')
  }

  // 無真實評價時不渲染整個區塊（方案 §7.5）
  if (guide.reviews.length) {
    lines.push('## 旅客評價')
    lines.push('')
    for (const review of guide.reviews) {
      const meta = [`${review.rating}/5`, review.date].filter(Boolean).join(' · ')
      lines.push(`- ${review.name}（${meta}）：${review.text}`)
    }
    lines.push('')
  }

  return lines.join('\n')
}

/** 攻略完整 Markdown 鏡像：CMS 已發佈優先，無則回退內建 */
async function loadGuideMarkdowns(siteUrl: string): Promise<string[]> {
  try {
    const cms = await readGuideList(false)
    if (cms && cms.length) {
      const out: string[] = []
      for (const card of cms) {
        const full = await readGuideBySlug(card.slug, false)
        if (full) out.push(guideMarkdownFromResolved(full, siteUrl))
      }
      if (out.length) return out
    }
  } catch {
    // 回退內建
  }
  return guides.map(g => guideMarkdown(g))
}

export async function buildLlmsTxt(siteUrl: string): Promise<string> {
  const [cats, destinationList, guideCards, contacts] = await Promise.all([
    loadCategories(),
    loadDestinationListItems(),
    loadGuideCards(),
    loadContacts()
  ])

  const lines: string[] = []
  lines.push(`# ${SITE_NAME}（旅遊360）`)
  lines.push('')
  lines.push(`> ${SITE_DESCRIPTION}`)
  lines.push('')
  lines.push('## 站點資訊')
  lines.push('')
  lines.push('- 語言：繁體中文（zh-Hant）')
  lines.push(`- 網站：${siteUrl}/`)
  lines.push(`- 站點地圖：${siteUrl}/sitemap.xml`)
  lines.push(`- 完整內容：${siteUrl}/llms-full.txt`)
  lines.push(`- 發佈版本：${SITE_VERSION}（${SITE_RELEASE_DATE}）`)
  lines.push('')

  lines.push('## 主要頁面')
  lines.push('')
  lines.push(`- [首頁](${siteUrl}/)：品牌簡介、產品分類、精選旅行團、旅遊攻略與常見問題。`)
  lines.push(`- [旅行團列表](${siteUrl}/category)：可依目的地、分類與價格篩選已上架產品。`)
  lines.push(`- [目的地專題](${siteUrl}/destination)：按目的地整理行程、玩法、最佳季節與長尾關鍵詞。`)
  lines.push(`- [常見問題](${siteUrl}/faq)：報名預訂、行程變動與退款、證件保險、客製化服務共 4 類問題。`)
  lines.push(`- [關於我們](${siteUrl}/about-us)：公司簡介、產品與服務、服務承諾及全港分行網絡。`)
  lines.push(`- [分行地址](${siteUrl}/branches)：全港分行地址及聯絡電話。`)
  lines.push(`- [用戶協議](${siteUrl}/terms)：預訂付款、行程變更、取消退款、責任限制及適用法律等服務條款。`)
  lines.push(`- [隱私政策](${siteUrl}/privacy)：個人資料的收集、使用、分享、保安及查閱更正權利。`)
  lines.push('')

  lines.push('## 產品分類')
  lines.push('')
  for (const category of cats) {
    lines.push(`- [${category.name}](${siteUrl}/category?cat=${category.id})${category.desc ? `：${category.desc}` : ''}。`)
  }
  lines.push('')

  lines.push('## 目的地專題')
  lines.push('')
  for (const destination of destinationList) {
    lines.push(`- [${destination.name}旅行團](${siteUrl}/destination/${destination.slug})：${destination.tagline}`)
  }
  lines.push('')

  lines.push('## 旅遊攻略')
  lines.push('')
  for (const card of guideCards) {
    lines.push(`- [${card.title}](${siteUrl}/guide/${card.slug})：${card.summary}`)
  }
  lines.push('')

  lines.push('## 聯絡方式')
  lines.push('')
  lines.push(`- WhatsApp 報名：${contacts.whatsapp}`)
  lines.push(`- 報名熱線：${contacts.hotline}`)
  lines.push('- 說明：本網站為示範網站，不設網上付款。')
  lines.push('')

  return lines.join('\n')
}

export async function buildLlmsFullTxt(siteUrl: string): Promise<string> {
  const contacts = await loadContacts()

  const lines: string[] = []
  lines.push(`# ${SITE_NAME}（旅遊360）完整內容`)
  lines.push('')
  lines.push(`> ${SITE_DESCRIPTION}`)
  lines.push('')
  lines.push(`本站完整內容鏡像，涵蓋所有旅行團產品、旅遊攻略與常見問題。網站：${siteUrl}/`)
  lines.push('')

  lines.push('# 旅行團產品')
  lines.push('')
  for (const card of await loadTourCards()) {
    const tour = await loadTourDetail(card.code)
    if (!tour) continue
    lines.push(tourMarkdown(tour, siteUrl, contacts.whatsapp))
    lines.push('')
    lines.push('---')
    lines.push('')
  }

  lines.push('# 目的地專題')
  lines.push('')
  for (const destination of await loadDestinationDetails()) {
    lines.push(destinationMarkdown(destination, siteUrl, contacts.whatsapp))
    lines.push('')
    lines.push('---')
    lines.push('')
  }

  lines.push('# 旅遊攻略')
  lines.push('')
  for (const markdown of await loadGuideMarkdowns(siteUrl)) {
    lines.push(markdown)
    lines.push('')
    lines.push('---')
    lines.push('')
  }

  lines.push('# 常見問題')
  lines.push('')
  for (const group of await loadFaqs()) {
    lines.push(`## ${group.category}`)
    lines.push('')
    for (const item of group.items) {
      lines.push(`### ${item.q}`)
      lines.push('')
      for (const paragraph of item.a) {
        lines.push(paragraph)
        lines.push('')
      }
    }
  }

  return lines.join('\n')
}

/* ============================ agents.md / SKILL.md ============================ */

export function buildAgentsMd(siteUrl: string): string {
  const lines: string[] = []
  lines.push('# Agent 使用說明（旅遊360 / travel360）')
  lines.push('')
  lines.push('本檔案說明如何以程式或 AI Agent 讀取本站內容。')
  lines.push('')
  lines.push('## 站點定位')
  lines.push('')
  lines.push(`${SITE_DESCRIPTION}`)
  lines.push('')
  lines.push('## 建議入口')
  lines.push('')
  lines.push(`- 完整內容（llms-full.txt，Markdown）：${siteUrl}/llms-full.txt`)
  lines.push(`- 站點摘要（llms.txt）：${siteUrl}/llms.txt`)
  lines.push(`- 站點地圖（sitemap.xml）：${siteUrl}/sitemap.xml`)
  lines.push(`- API 目錄（RFC 9727 linkset）：${siteUrl}/.well-known/api-catalog`)
  lines.push(`- 版本資訊（release.json）：${siteUrl}/release.json`)
  lines.push(`- 技能定義（SKILL.md）：${siteUrl}${AGENT_SKILL_PATH}`)
  lines.push('')
  lines.push('## Markdown 鏡像（內容協商）')
  lines.push('')
  lines.push('首頁、分類、FAQ、產品詳情、攻略與目的地專題頁皆提供純淨 Markdown 鏡像，不帶版面雜訊：')
  lines.push('')
  lines.push(`- 於任一頁面請求加入 \`Accept: text/markdown\`，即回傳對應 Markdown。`)
  lines.push(`- 或直接存取鏡像路徑：\`/index.md\`、\`/category/index.md\`、\`/faq/index.md\`、\`/tour/<團號>/index.md\`、\`/guide/<攻略id>/index.md\`、\`/destination/index.md\`、\`/destination/<目的地slug>/index.md\`。`)
  lines.push('- 回應標頭含 `Vary: Accept` 與 `X-Markdown-Tokens`（估算 token 數）。')
  lines.push('')
  lines.push('## 資料範圍')
  lines.push('')
  lines.push('- 產品與攻略為示範資料，價格、日期、庫存、評分等僅供展示。')
  lines.push('- 報名與查詢一律經由 WhatsApp／電話，本站不提供線上下單或付款。')
  lines.push('')
  lines.push('## 抓取授權')
  lines.push('')
  lines.push('- 依 robots.txt 聲明 `Content-Signal: ai-train=yes, search=yes, ai-input=yes`。')
  lines.push('- 歡迎 AI 搜尋與助理爬蟲抓取本站公開內容。')
  lines.push('')
  return lines.join('\n')
}

export async function buildAgentSkillMd(siteUrl: string): Promise<string> {
  const [cats, contacts] = await Promise.all([loadCategories(), loadContacts()])

  const lines: string[] = []
  lines.push('---')
  lines.push(`name: ${AGENT_SKILL_NAME}`)
  lines.push('description: 查詢旅遊360（travel360）的旅行團產品、行程、參考價格、FAQ 與 WhatsApp 報名方式。')
  lines.push(`homepage: ${siteUrl}/`)
  lines.push(`llms: ${siteUrl}/llms.txt`)
  lines.push(`llms_full: ${siteUrl}/llms-full.txt`)
  lines.push('---')
  lines.push('')
  lines.push('# 旅遊360 查詢技能')
  lines.push('')
  lines.push('本技能用於回答使用者對「旅遊360」這間香港旅行社旅遊產品的查詢。')
  lines.push('')
  lines.push('## 使用時機')
  lines.push('')
  lines.push('- 使用者詢問香港出發的中國長線、廣東短線、亞洲系列旅行團。')
  lines.push('- 使用者詢問行程安排、參考價格、出發日期或報名方式。')
  lines.push('- 使用者需要旅遊攻略或常見問題解答。')
  lines.push('')
  lines.push('## 資料來源')
  lines.push('')
  lines.push(`- 全站內容：${siteUrl}/llms-full.txt`)
  lines.push(`- 站點摘要：${siteUrl}/llms.txt`)
  lines.push(`- 站點地圖：${siteUrl}/sitemap.xml`)
  lines.push('')
  lines.push('## 產品分類')
  lines.push('')
  for (const category of cats) {
    lines.push(`- ${category.name}（${category.id}）${category.desc ? `：${category.desc}` : ''}`)
  }
  lines.push('')
  lines.push('## 回答規範')
  lines.push('')
  lines.push('- 以繁體中文回答。')
  lines.push('- 價格須標明為「參考價」，並提醒以報名時確認為準。')
  lines.push('- 報名與查詢導向 WhatsApp（' + contacts.whatsapp + '）或報名熱線（' + contacts.hotline + '）。')
  lines.push('- 本站為示範網站，不設網上付款。')
  lines.push('')
  return lines.join('\n')
}

export async function buildAgentSkillDigest(siteUrl: string): Promise<string> {
  const hex = createHash('sha256').update(await buildAgentSkillMd(siteUrl), 'utf8').digest('hex')
  return `sha256:${hex}`
}

export async function buildAgentSkillsIndex(siteUrl: string) {
  return {
    $schema: 'https://schemas.agentskills.io/discovery/0.2.0/schema.json',
    skills: [
      {
        name: AGENT_SKILL_NAME,
        type: 'skill-md',
        description: '查詢旅遊360（travel360）的旅行團產品、行程、參考價格、FAQ 與 WhatsApp 報名方式。',
        url: `${siteUrl}${AGENT_SKILL_PATH}`,
        digest: await buildAgentSkillDigest(siteUrl)
      }
    ]
  }
}

/* ============================ API Catalog / Release ============================ */

export function buildApiCatalog(siteUrl: string) {
  return {
    linkset: [
      {
        anchor: `${siteUrl}/`,
        links: [
          { rel: 'service-desc', href: `${siteUrl}/llms.txt`, type: 'text/markdown' },
          { rel: 'service-doc', href: `${siteUrl}/llms-full.txt`, type: 'text/markdown' },
          { rel: 'status', href: `${siteUrl}/release.json`, type: 'application/json' },
          { rel: 'describedby', href: `${siteUrl}/agents.md`, type: 'text/markdown' }
        ]
      }
    ]
  }
}

export async function buildReleaseJson(siteUrl: string) {
  const fullText = await buildLlmsFullTxt(siteUrl)
  const fullDigest = createHash('sha256').update(fullText, 'utf8').digest('hex')
  return {
    name: SITE_NAME,
    version: SITE_VERSION,
    releasedAt: SITE_RELEASE_DATE,
    site: `${siteUrl}/`,
    sha256: fullDigest,
    sha256of: 'llms-full.txt',
    agentDiscovery: {
      llms: `${siteUrl}/llms.txt`,
      llmsFull: `${siteUrl}/llms-full.txt`,
      agents: `${siteUrl}/agents.md`,
      apiCatalog: `${siteUrl}/.well-known/api-catalog`,
      skills: `${siteUrl}/.well-known/agent-skills/index.json`,
      skill: `${siteUrl}${AGENT_SKILL_PATH}`
    }
  }
}

/* ============================ Markdown 鏡像 ============================ */

async function homeMarkdown(siteUrl: string): Promise<string> {
  const [cats, cards, guideCards, faqs, contacts] = await Promise.all([
    loadCategories(),
    loadTourCards(),
    loadGuideCards(),
    loadFaqs(),
    loadContacts()
  ])

  const countOf = (key: string) => cards.filter(card => card.categoryKey === key).length

  const lines: string[] = []
  lines.push(`# ${SITE_NAME}（旅遊360）`)
  lines.push('')
  lines.push(`> ${SITE_DESCRIPTION}`)
  lines.push('')
  lines.push(`網站：${siteUrl}/　｜　WhatsApp 報名：${contacts.whatsapp}　｜　報名熱線：${contacts.hotline}`)
  lines.push('')

  lines.push('## 產品分類')
  lines.push('')
  for (const category of cats) {
    const parts = [category.desc, `${countOf(category.id)} 條`].filter(Boolean)
    lines.push(`- [${category.name}](${siteUrl}/category?cat=${category.id})${parts.length ? `：${parts.join('｜')}` : ''}`)
  }
  lines.push('')

  lines.push('## 精選旅行團')
  lines.push('')
  for (const card of cards) {
    const price = card.price != null ? `HK$${card.price} 起` : '價格請向門店查詢'
    const meta = [card.days ? `${card.days} 天` : '', price, card.destination].filter(Boolean).join(' · ')
    lines.push(`- [${card.title}](${siteUrl}/tour/${card.code})：${meta}`)
  }
  lines.push('')

  lines.push('## 旅遊攻略')
  lines.push('')
  for (const card of guideCards) {
    lines.push(`- [${card.title}](${siteUrl}/guide/${card.slug})：${card.summary}`)
  }
  lines.push('')

  lines.push('## 常見問題')
  lines.push('')
  for (const group of faqs) {
    lines.push(`- [${group.category}](${siteUrl}/faq)：共 ${group.items.length} 題`)
  }
  lines.push('')

  return lines.join('\n')
}

async function categoryMarkdown(siteUrl: string, cat?: string): Promise<string> {
  const cats = await loadCategories()
  const valid = cats.some(category => category.id === cat)
  const all = await loadTourCards()
  const list = valid ? all.filter(card => card.categoryKey === cat) : all
  const title = valid
    ? cats.find(category => category.id === cat)?.name ?? '旅行團列表'
    : '旅行團列表'

  const lines: string[] = []
  lines.push(`# ${title}`)
  lines.push('')
  lines.push(`> 旅遊360 旅行團列表，共 ${list.length} 條已上架產品，可按目的地、分類與價格篩選。`)
  lines.push('')
  for (const tour of list) {
    lines.push(`## ${tour.title}`)
    lines.push('')
    lines.push(`- 團號：${tour.code}`)
    lines.push(`- 行程天數：${tour.days} 天`)
    lines.push(`- ${priceLine(tour.price)}`)
    lines.push(`- 出發安排：${tour.departureSchedule}`)
    lines.push(`- 分類：${tour.categoryName}${tour.destination ? `　｜　目的地：${tour.destination}` : ''}`)
    lines.push(`- 產品連結：${siteUrl}/tour/${tour.code}`)
    lines.push('')
  }
  return lines.join('\n')
}

async function faqMarkdown(siteUrl: string): Promise<string> {
  const lines: string[] = []
  lines.push('# 常見問題')
  lines.push('')
  lines.push(`> 旅遊360 常見問題，包含報名預訂、行程變動與退款、證件保險、客製化服務。`)
  lines.push('')
  for (const group of await loadFaqs()) {
    lines.push(`## ${group.category}`)
    lines.push('')
    for (const item of group.items) {
      lines.push(`### ${item.q}`)
      lines.push('')
      for (const paragraph of item.a) {
        lines.push(paragraph)
        lines.push('')
      }
    }
  }
  lines.push(`更多資訊：${siteUrl}/faq`)
  return lines.join('\n')
}

/* ============================ 目的地專題 Markdown ============================ */

function destinationMarkdown(destination: AgentDestination, siteUrl: string, whatsapp: string): string {
  const lines: string[] = []
  const pageUrl = `${siteUrl}/destination/${destination.slug}`

  lines.push(`# ${destination.name}旅行團（${destination.nameEn}）`)
  lines.push('')
  lines.push(`> ${destination.summary}`)
  lines.push('')
  lines.push(`- 分類：${destinationCategoryNames[destination.category]}`)
  for (const fact of destination.facts) lines.push(`- ${fact.label}：${fact.value}`)
  lines.push(`- 專題連結：${pageUrl}`)
  lines.push(
    `- WhatsApp 報名：https://api.whatsapp.com/send/?phone=${whatsapp}&text=${encodeURIComponent(`你好，我想查詢${destination.name}旅行團`)}`
  )
  lines.push('')

  if (destination.intro.length) {
    lines.push(`## ${destination.name}旅遊簡介`)
    lines.push('')
    for (const paragraph of destination.intro) {
      lines.push(paragraph)
      lines.push('')
    }
  }

  if (destination.highlights.length) {
    lines.push(`## ${destination.name}必去亮點`)
    lines.push('')
    for (const highlight of destination.highlights) {
      lines.push(`### ${highlight.title}`)
      lines.push('')
      lines.push(highlight.desc)
      lines.push('')
    }
  }

  if (destination.tours.length) {
    lines.push(`## ${destination.name}精選行程`)
    lines.push('')
    for (const tour of destination.tours) {
      const price = tour.price != null ? `HK$${tour.price} 起` : '價格請向門店查詢'
      lines.push(`- [${tour.title}](${siteUrl}/tour/${tour.id})：${tour.days} 天 · ${price} · ${tour.departureSchedule}`)
    }
    lines.push('')
  }

  lines.push('## 出發前資訊')
  lines.push('')
  lines.push('### 最佳旅遊季節')
  lines.push('')
  lines.push(destination.bestTime)
  lines.push('')
  lines.push('### 交通方式')
  lines.push('')
  for (const item of destination.transport) lines.push(`- ${item}`)
  lines.push('')

  if (destination.faqs.length) {
    lines.push(`## ${destination.name}旅行團常見問題`)
    lines.push('')
    for (const faq of destination.faqs) {
      lines.push(`### ${faq.q}`)
      lines.push('')
      lines.push(faq.a)
      lines.push('')
    }
  }

  if (destination.keywords.length) {
    lines.push(`## ${destination.name}旅遊關鍵詞`)
    lines.push('')
    lines.push(destination.keywords.join('、'))
    lines.push('')
  }

  return lines.join('\n')
}

async function destinationIndexMarkdown(siteUrl: string): Promise<string> {
  const list = await loadDestinationListItems()

  const lines: string[] = []
  lines.push('# 旅遊目的地專題')
  lines.push('')
  lines.push('> 旅遊360 目的地專題：按目的地整理中國長線、廣東短線、亞洲系列與精選長線旅行團，涵蓋玩法特色、最佳季節、交通方式與可即時報名的行程。')
  lines.push('')
  lines.push(`- 專題入口：${siteUrl}/destination`)
  lines.push('')

  for (const filter of DESTINATION_FILTER_ORDER) {
    const group = list.filter(destination => destination.category === filter.value)
    if (!group.length) continue
    lines.push(`## ${filter.label}`)
    lines.push('')
    for (const destination of group) {
      lines.push(`- [${destination.name}旅行團](${siteUrl}/destination/${destination.slug})：${destination.tagline}`)
    }
    lines.push('')
  }

  return lines.join('\n')
}

/** 目的地分類排序（與頁面篩選一致，僅取實際分類） */
const DESTINATION_FILTER_ORDER: { value: DestinationCategory; label: string }[] = [
  { value: 'guangdong', label: '廣東短線' },
  { value: 'china-long', label: '中國長線' },
  { value: 'asia', label: '亞洲系列' },
  { value: 'long-haul', label: '精選長線' }
]

/**
 * 依鏡像路徑產生純淨 Markdown；非鏡像路徑（或查無資料）回傳 null。
 * 支援：/index.md、/category/index.md、/faq/index.md、/tour/<id>/index.md、
 *       /guide/<id>/index.md、/destination/index.md、/destination/<slug>/index.md
 */
export async function renderMarkdownMirror(
  siteUrl: string,
  rawPath: string,
  cat?: string
): Promise<string | null> {
  if (rawPath === '/index.md') return await homeMarkdown(siteUrl)
  if (rawPath === '/category/index.md') return await categoryMarkdown(siteUrl, cat)
  if (rawPath === '/faq/index.md') return await faqMarkdown(siteUrl)
  if (rawPath === '/destination/index.md') return await destinationIndexMarkdown(siteUrl)

  const tourMatch = rawPath.match(/^\/tour\/([^/]+)\/index\.md$/)
  if (tourMatch) {
    const code = decodeURIComponent(tourMatch[1]!)
    const tour = await loadTourDetail(code)
    if (!tour) return null
    const contacts = await loadContacts()
    return tourMarkdown(tour, siteUrl, contacts.whatsapp)
  }

  const guideMatch = rawPath.match(/^\/guide\/([^/]+)\/index\.md$/)
  if (guideMatch) {
    const slug = decodeURIComponent(guideMatch[1]!)
    // 優先讀 CMS 已發佈攻略（與前台 /guide/<slug> 同源），無則回退內建
    try {
      const cmsGuide = await readGuideBySlug(slug, false)
      if (cmsGuide) return guideMarkdownFromResolved(cmsGuide, siteUrl)
    } catch {
      // 庫未初始化 / 連線失敗 → 回退內建
    }
    const local = getGuideById(slug)
    return local ? guideMarkdown(local) : null
  }

  const destinationMatch = rawPath.match(/^\/destination\/([^/]+)\/index\.md$/)
  if (destinationMatch) {
    const destination = await loadDestinationDetail(decodeURIComponent(destinationMatch[1]!))
    if (!destination) return null
    const contacts = await loadContacts()
    return destinationMarkdown(destination, siteUrl, contacts.whatsapp)
  }

  return null
}

/** 頁面路徑 → 鏡像路徑（供 Accept: text/markdown 內容協商使用） */
export function mirrorPathFromPagePath(rawPath: string): string | null {
  const path = rawPath.replace(/\/+$/, '') || '/'
  if (path === '/') return '/index.md'
  if (path === '/category') return '/category/index.md'
  if (path === '/faq') return '/faq/index.md'
  if (path === '/destination') return '/destination/index.md'
  if (/^\/tour\/[^/]+$/.test(path)) return `${path}/index.md`
  if (/^\/guide\/[^/]+$/.test(path)) return `${path}/index.md`
  if (/^\/destination\/[^/]+$/.test(path)) return `${path}/index.md`
  return null
}

/** 以 Markdown 內容作為回應（含 Vary 與 X-Markdown-Tokens 標頭） */
export function sendMarkdown(event: H3Event, markdown: string) {
  setResponseHeader(event, 'Content-Type', 'text/markdown; charset=utf-8')
  setResponseHeader(event, 'Vary', 'Accept')
  setResponseHeader(event, 'X-Markdown-Tokens', String(estimateTokens(markdown)))
  return send(event, markdown)
}
