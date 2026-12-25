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
import type { CatalogCategory, Guide, TourDetail } from '~/data/tours'
import { faqGroups } from '~/data/faqs'
import { destinations, destinationCategoryNames, getDestinationBySlug, getDestinationTours } from '~/data/destinations'
import type { Destination } from '~/data/destinations'
import {
  AGENT_SKILL_NAME,
  AGENT_SKILL_PATH,
  SITE_NAME,
  SITE_RELEASE_DATE,
  SITE_VERSION
} from './site'

const SITE_DESCRIPTION =
  '旅遊360（灃順集團）為香港旅行社，提供中國長線、廣東短線、亞洲系列旅行團，以及高鐵團、景點門票與簽證代辦服務，支援 WhatsApp 即時報名查詢。'

const WHATSAPP_NUMBER = '85267374688'
const HOTLINE_NUMBER = '21277577'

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

/** 全部可進入詳情頁的團號（本地 tours + 目錄 catalogTours，去重） */
export function getAllTourIds(): string[] {
  const ids = new Set<string>()
  for (const tour of tours) ids.add(tour.id)
  for (const tour of catalogTours) ids.add(tour.id)
  return [...ids]
}

/* ============================ Sitemap ============================ */

export interface SitemapEntry {
  loc: string
  lastmod?: string
  changefreq?: string
  priority?: string
}

export function getSitemapEntries(siteUrl: string): SitemapEntry[] {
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

  for (const id of getAllTourIds()) {
    entries.push({ loc: `${siteUrl}/tour/${id}`, changefreq: 'weekly', priority: '0.8' })
  }

  for (const guide of guides) {
    entries.push({
      loc: `${siteUrl}/guide/${guide.id}`,
      lastmod: guide.publishedAt,
      changefreq: 'monthly',
      priority: '0.7'
    })
  }

  entries.push({ loc: `${siteUrl}/destination`, changefreq: 'weekly', priority: '0.8' })
  for (const destination of destinations) {
    entries.push({
      loc: `${siteUrl}/destination/${destination.slug}`,
      changefreq: 'monthly',
      priority: '0.7'
    })
  }

  return entries
}

export function buildSitemapXml(siteUrl: string): string {
  const lines: string[] = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
  ]
  for (const entry of getSitemapEntries(siteUrl)) {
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

function tourMarkdown(tour: TourDetail, siteUrl: string): string {
  const lines: string[] = []
  lines.push(`# ${tour.title}`)
  lines.push('')
  lines.push(`> ${tour.subtitle}`)
  lines.push('')
  lines.push(`- 團號：${tour.code}`)
  lines.push(`- 行程天數：${tour.duration}`)
  lines.push(`- 參考價格：HK$${tour.price} 起`)
  lines.push(`- 出發安排：${tour.departure}`)
  lines.push(`- 分類：${categories.find(c => c.id === tour.category)?.name ?? tour.category}`)
  lines.push(`- 產品連結：${siteUrl}/tour/${tour.id}`)
  lines.push(`- WhatsApp 報名：https://api.whatsapp.com/send/?phone=${WHATSAPP_NUMBER}&text=${encodeURIComponent(`你好，我想報名「${tour.title}」（團號：${tour.code}）`)}`)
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

export function buildLlmsTxt(siteUrl: string): string {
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
  lines.push(`- [旅行團列表](${siteUrl}/category)：可依目的地、分類與價格篩選 24 條示範產品。`)
  lines.push(`- [目的地專題](${siteUrl}/destination)：按目的地整理行程、玩法、最佳季節與長尾關鍵詞。`)
  lines.push(`- [常見問題](${siteUrl}/faq)：報名預訂、行程變動與退款、證件保險、客製化服務共 4 類問題。`)
  lines.push(`- [關於我們](${siteUrl}/about-us)：公司簡介、產品與服務、服務承諾及全港分行網絡。`)
  lines.push(`- [分行地址](${siteUrl}/branches)：全港 12 間分行地址及聯絡電話。`)
  lines.push(`- [用戶協議](${siteUrl}/terms)：預訂付款、行程變更、取消退款、責任限制及適用法律等服務條款。`)
  lines.push(`- [隱私政策](${siteUrl}/privacy)：個人資料的收集、使用、分享、保安及查閱更正權利。`)
  lines.push('')

  lines.push('## 產品分類')
  lines.push('')
  for (const category of categories) {
    lines.push(`- [${category.name}](${siteUrl}/category?cat=${category.id})：${category.desc}。`)
  }
  lines.push('')

  lines.push('## 目的地專題')
  lines.push('')
  for (const destination of destinations) {
    lines.push(`- [${destination.name}旅行團](${siteUrl}/destination/${destination.slug})：${destination.tagline}`)
  }
  lines.push('')

  lines.push('## 旅遊攻略')
  lines.push('')
  for (const guide of guides) {
    lines.push(`- [${guide.title}](${siteUrl}/guide/${guide.id})：${guide.summary}`)
  }
  lines.push('')

  lines.push('## 聯絡方式')
  lines.push('')
  lines.push(`- WhatsApp 報名：${WHATSAPP_NUMBER}`)
  lines.push(`- 報名熱線：${HOTLINE_NUMBER}`)
  lines.push('- 說明：本網站為示範網站，不設網上付款。')
  lines.push('')

  return lines.join('\n')
}

export function buildLlmsFullTxt(siteUrl: string): string {
  const lines: string[] = []
  lines.push(`# ${SITE_NAME}（旅遊360）完整內容`)
  lines.push('')
  lines.push(`> ${SITE_DESCRIPTION}`)
  lines.push('')
  lines.push(`本站完整內容鏡像，涵蓋所有旅行團產品、旅遊攻略與常見問題。網站：${siteUrl}/`)
  lines.push('')

  lines.push('# 旅行團產品')
  lines.push('')
  for (const id of getAllTourIds()) {
    const tour = getTourById(id)
    if (!tour) continue
    lines.push(tourMarkdown(tour, siteUrl))
    lines.push('')
    lines.push('---')
    lines.push('')
  }

  lines.push('# 目的地專題')
  lines.push('')
  for (const destination of destinations) {
    lines.push(destinationMarkdown(destination, siteUrl))
    lines.push('')
    lines.push('---')
    lines.push('')
  }

  lines.push('# 旅遊攻略')
  lines.push('')
  for (const guide of guides) {
    lines.push(guideMarkdown(guide))
    lines.push('')
    lines.push('---')
    lines.push('')
  }

  lines.push('# 常見問題')
  lines.push('')
  for (const group of faqGroups) {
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

export function buildAgentSkillMd(siteUrl: string): string {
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
  for (const category of categories) {
    lines.push(`- ${category.name}（${category.id}）：${category.desc}`)
  }
  lines.push('')
  lines.push('## 回答規範')
  lines.push('')
  lines.push('- 以繁體中文回答。')
  lines.push('- 價格須標明為「參考價」，並提醒以報名時確認為準。')
  lines.push('- 報名與查詢導向 WhatsApp（' + WHATSAPP_NUMBER + '）或報名熱線（' + HOTLINE_NUMBER + '）。')
  lines.push('- 本站為示範網站，不設網上付款。')
  lines.push('')
  return lines.join('\n')
}

export function buildAgentSkillDigest(siteUrl: string): string {
  const hex = createHash('sha256').update(buildAgentSkillMd(siteUrl), 'utf8').digest('hex')
  return `sha256:${hex}`
}

export function buildAgentSkillsIndex(siteUrl: string) {
  return {
    $schema: 'https://schemas.agentskills.io/discovery/0.2.0/schema.json',
    skills: [
      {
        name: AGENT_SKILL_NAME,
        type: 'skill-md',
        description: '查詢旅遊360（travel360）的旅行團產品、行程、參考價格、FAQ 與 WhatsApp 報名方式。',
        url: `${siteUrl}${AGENT_SKILL_PATH}`,
        digest: buildAgentSkillDigest(siteUrl)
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

export function buildReleaseJson(siteUrl: string) {
  const fullText = buildLlmsFullTxt(siteUrl)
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

const CATEGORY_IDS: CatalogCategory[] = ['guangdong', 'china-long', 'asia']

function homeMarkdown(siteUrl: string): string {
  const lines: string[] = []
  lines.push(`# ${SITE_NAME}（旅遊360）`)
  lines.push('')
  lines.push(`> ${SITE_DESCRIPTION}`)
  lines.push('')
  lines.push(`網站：${siteUrl}/　｜　WhatsApp 報名：${WHATSAPP_NUMBER}　｜　報名熱線：${HOTLINE_NUMBER}`)
  lines.push('')

  lines.push('## 產品分類')
  lines.push('')
  for (const category of categories) {
    lines.push(`- [${category.name}](${siteUrl}/category?cat=${category.id})：${category.desc}（${category.count} 條）`)
  }
  lines.push('')

  lines.push('## 精選旅行團')
  lines.push('')
  for (const tour of catalogTours) {
    lines.push(`- [${tour.title}](${siteUrl}/tour/${tour.id})：${tour.days} 天 · HK$${tour.price} 起 · ${tour.destination}`)
  }
  lines.push('')

  lines.push('## 旅遊攻略')
  lines.push('')
  for (const guide of guides) {
    lines.push(`- [${guide.title}](${siteUrl}/guide/${guide.id})：${guide.summary}`)
  }
  lines.push('')

  lines.push('## 常見問題')
  lines.push('')
  for (const group of faqGroups) {
    lines.push(`- [${group.category}](${siteUrl}/faq)：共 ${group.items.length} 題`)
  }
  lines.push('')

  return lines.join('\n')
}

function categoryMarkdown(siteUrl: string, cat?: string): string {
  const valid = (CATEGORY_IDS as string[]).includes(cat ?? '')
  const list = valid ? catalogTours.filter(tour => tour.category === cat) : catalogTours
  const title = valid
    ? categories.find(category => category.id === cat)?.name ?? '旅行團列表'
    : '旅行團列表'

  const lines: string[] = []
  lines.push(`# ${title}`)
  lines.push('')
  lines.push(`> 旅遊360 旅行團列表，共 ${list.length} 條示範產品，可按目的地、分類與價格篩選。`)
  lines.push('')
  for (const tour of list) {
    lines.push(`## ${tour.title}`)
    lines.push('')
    lines.push(`- 團號：${tour.tourCode}`)
    lines.push(`- 行程天數：${tour.days} 天`)
    lines.push(`- 參考價格：HK$${tour.price} 起`)
    lines.push(`- 出發安排：${tour.departureSchedule}`)
    lines.push(`- 分類：${tour.categoryName}　｜　目的地：${tour.destination}`)
    lines.push(`- 產品連結：${siteUrl}/tour/${tour.id}`)
    lines.push('')
  }
  return lines.join('\n')
}

function faqMarkdown(siteUrl: string): string {
  const lines: string[] = []
  lines.push('# 常見問題')
  lines.push('')
  lines.push(`> 旅遊360 常見問題，包含報名預訂、行程變動與退款、證件保險、客製化服務。`)
  lines.push('')
  for (const group of faqGroups) {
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

function destinationMarkdown(destination: Destination, siteUrl: string): string {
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
    `- WhatsApp 報名：https://api.whatsapp.com/send/?phone=${WHATSAPP_NUMBER}&text=${encodeURIComponent(`你好，我想查詢${destination.name}旅行團`)}`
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

  const tours = getDestinationTours(destination)
  if (tours.length) {
    lines.push(`## ${destination.name}精選行程`)
    lines.push('')
    for (const tour of tours) {
      lines.push(
        `- [${tour.title}](${siteUrl}/tour/${tour.id})：${tour.days} 天 · HK$${tour.price} 起 · ${tour.departureSchedule}`
      )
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

function destinationIndexMarkdown(siteUrl: string): string {
  const lines: string[] = []
  lines.push('# 旅遊目的地專題')
  lines.push('')
  lines.push('> 旅遊360 目的地專題：按目的地整理中國長線、廣東短線、亞洲系列與精選長線旅行團，涵蓋玩法特色、最佳季節、交通方式與可即時報名的行程。')
  lines.push('')
  lines.push(`- 專題入口：${siteUrl}/destination`)
  lines.push('')

  for (const filter of DESTINATION_FILTER_ORDER) {
    const list = destinations.filter(destination => destination.category === filter.value)
    if (!list.length) continue
    lines.push(`## ${filter.label}`)
    lines.push('')
    for (const destination of list) {
      lines.push(`- [${destination.name}旅行團](${siteUrl}/destination/${destination.slug})：${destination.tagline}`)
    }
    lines.push('')
  }

  return lines.join('\n')
}

/** 目的地分類排序（與頁面篩選一致，僅取實際分類） */
const DESTINATION_FILTER_ORDER: { value: Destination['category']; label: string }[] = [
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
export function renderMarkdownMirror(siteUrl: string, rawPath: string, cat?: string): string | null {
  if (rawPath === '/index.md') return homeMarkdown(siteUrl)
  if (rawPath === '/category/index.md') return categoryMarkdown(siteUrl, cat)
  if (rawPath === '/faq/index.md') return faqMarkdown(siteUrl)
  if (rawPath === '/destination/index.md') return destinationIndexMarkdown(siteUrl)

  const tourMatch = rawPath.match(/^\/tour\/([^/]+)\/index\.md$/)
  if (tourMatch) {
    const tour = getTourById(decodeURIComponent(tourMatch[1]!))
    return tour ? tourMarkdown(tour, siteUrl) : null
  }

  const guideMatch = rawPath.match(/^\/guide\/([^/]+)\/index\.md$/)
  if (guideMatch) {
    const guide = getGuideById(decodeURIComponent(guideMatch[1]!))
    return guide ? guideMarkdown(guide) : null
  }

  const destinationMatch = rawPath.match(/^\/destination\/([^/]+)\/index\.md$/)
  if (destinationMatch) {
    const destination = getDestinationBySlug(decodeURIComponent(destinationMatch[1]!))
    return destination ? destinationMarkdown(destination, siteUrl) : null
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
