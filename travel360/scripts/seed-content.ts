/**
 * 首次内容初始化（幂等）：把 app/data 的演示数据灌进 CMS 表。
 *
 * 覆盖范围（D2 数据文件部分）：
 *   faqs.ts         → faq_groups（通用 / 高鐵 / 產品詳情 三组分 scope）
 *   branches.ts     → branches（12 間分行，電話與圖像沿用內建資料）
 *   destinations.ts → destinations（19 条，含图片路径原样保留）
 *   tours.ts        → tours + tour_departures（37 个团，source='seed'）
 *                     guides（6 篇）、banners / railPromos、categories + services + 目的地标签
 *                     演示图片登记为 media(source='legacy')
 *
 * 幂等策略：
 *   - 所有主键 / 自然键由 seedUuid('业务键') 确定性生成，重复执行只补缺失行，绝不覆盖已存在记录；
 *     也就是说：跑过一次之后，运营在后台改过的内容不会因为重跑 seed 被还原。
 *   - tours 按 tour_code 判断、departures 按 (tour_code, depart_date) 判断。
 *
 * 用法：npm run seed:content
 */

import 'dotenv/config'
import { createHash } from 'node:crypto'
import { eq } from 'drizzle-orm'
import { getDb, closeDb } from '../server/db/client'
import {
  banners,
  branches as branchesTable,
  cmsModules,
  destinations as destinationsTable,
  faqGroups,
  guides as guidesTable,
  media,
  pages as pagesTable,
  productTypeMappings,
  statusDictionaries,
  syncSources,
  systemSettings,
  taxonomies,
  tourDepartures,
  tourMarketingTags,
  tours as toursTable
} from '../server/db/schema'
import { faqGroups as generalFaqGroups, railFaqGroups, tourFaqGroups } from '../app/data/faqs'
import { destinations } from '../app/data/destinations'
import { aboutPage, privacyPage, termsPage } from '../app/data/pages'
import { branches as branchSeeds } from '../app/data/branches'
import {
  banners as legacyBanners,
  catalogTours,
  categories,
  guides,
  getTourById,
  railPromos,
  tours as legacyTours
} from '../app/data/tours'

const db = getDb()
const now = new Date()

/** 确定性 UUID（v5 风格）：同一个业务键永远得到同一个 id，用于幂等 seed */
function seedUuid(key: string): string {
  const hex = createHash('sha256').update(`t360-seed:${key}`).digest('hex')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`
}

function chunk<T>(list: T[], size: number): T[][] {
  const out: T[][] = []
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size))
  return out
}

/** 服务标签中文 → 英文 key（后台 / URL 里用 key，展示用中文 name） */
const SERVICE_TAG_KEYS: Record<string, string> = {
  溫泉: 'onsen',
  純玩: 'pure-play',
  美食: 'gourmet',
  高鐵: 'rail',
  直航: 'direct-flight',
  五星酒店: 'five-star-hotel',
  自然風光: 'nature'
}

const stats = {
  faqGroups: 0,
  branches: 0,
  destinations: 0,
  guides: 0,
  banners: 0,
  taxonomies: 0,
  tours: 0,
  departures: 0,
  tourTags: 0,
  media: 0,
  modules: 0,
  pages: 0,
  statusDicts: 0,
  typeMappings: 0,
  settings: 0,
  syncSources: 0
}

// ---------------------------------------------------------------------------
// 1. 分类与标签（taxonomies）
// ---------------------------------------------------------------------------

async function seedTaxonomies() {
  const websiteCategoryRows = categories.map((c, i) => ({
    id: seedUuid(`taxonomy:website_category:${c.id}`),
    type: 'website_category',
    key: c.id,
    name: c.name,
    nameEn: null,
    sort: i,
    enabled: true,
    createdAt: now,
    updatedAt: now
  }))

  const serviceNames = [...new Set(catalogTours.flatMap(t => t.services))]
  const serviceTagRows = serviceNames.map((name, i) => {
    const key = SERVICE_TAG_KEYS[name] ?? `service-${i + 1}`
    return {
      id: seedUuid(`taxonomy:service_tag:${key}`),
      type: 'service_tag',
      key,
      name,
      nameEn: null,
      sort: i,
      enabled: true,
      createdAt: now,
      updatedAt: now
    }
  })

  const destinationTagRows = destinations.map((d, i) => ({
    id: seedUuid(`taxonomy:destination_tag:${d.slug}`),
    type: 'destination_tag',
    key: d.slug,
    name: d.name,
    nameEn: d.nameEn,
    sort: i,
    enabled: true,
    createdAt: now,
    updatedAt: now
  }))

  const rows = [...websiteCategoryRows, ...serviceTagRows, ...destinationTagRows]
  const existing = new Set((await db.select({ id: taxonomies.id }).from(taxonomies)).map(r => r.id))
  const missing = rows.filter(r => !existing.has(r.id))
  for (const part of chunk(missing, 50)) await db.insert(taxonomies).values(part)
  stats.taxonomies = missing.length

  return { serviceNames }
}

// ---------------------------------------------------------------------------
// 2. 目的地（destinations）：draft / published 用同一份文档，直接对外
// ---------------------------------------------------------------------------

async function seedDestinations() {
  const rows = destinations.map((d, index) => {
    const doc = {
      slug: d.slug,
      name: d.name,
      nameEn: d.nameEn,
      category: d.category,
      catalogDestination: d.catalogDestination ?? null,
      extraTourIds: d.extraTourIds ?? [],
      /** 与这项目的自动关联标签（taxonomies.key） */
      destinationTags: [d.slug],
      image: d.image,
      hero: d.hero ?? null,
      gallery: d.gallery ?? [],
      tagline: d.tagline,
      summary: d.summary,
      keywords: d.keywords,
      intro: d.intro,
      facts: d.facts,
      highlights: d.highlights,
      bestTime: d.bestTime,
      transport: d.transport,
      faqs: d.faqs,
      guideIds: d.guideIds ?? [],
      featured: d.featured ?? false
    }
    return {
      id: seedUuid(`destination:${d.slug}`),
      slug: d.slug,
      publishedSlug: d.slug,
      category: d.category,
      sort: index,
      draft: doc,
      published: doc,
      version: 1,
      status: 'published',
      publishedAt: now,
      createdAt: now,
      updatedAt: now
    }
  })

  const existing = new Set(
    (await db.select({ id: destinationsTable.id }).from(destinationsTable)).map(r => r.id)
  )
  const missing = rows.filter(r => !existing.has(r.id))
  for (const part of chunk(missing, 20)) await db.insert(destinationsTable).values(part)
  stats.destinations = missing.length
}

// ---------------------------------------------------------------------------
// 3. FAQ 分组（faq_groups）：以分组为发布单元，题目嵌在 draft.items 内
// ---------------------------------------------------------------------------

async function seedFaqGroups() {
  const sources = [
    ...generalFaqGroups.map((g, i) => ({ code: `general-${i + 1}`, scope: 'all', sort: i, group: g })),
    ...railFaqGroups.map((g, i) => ({ code: `rail-${i + 1}`, scope: 'rail', sort: i, group: g })),
    ...tourFaqGroups.map((g, i) => ({ code: `tour-${i + 1}`, scope: 'tour', sort: i, group: g }))
  ]

  const rows = sources.map(s => {
    const doc = {
      code: s.code,
      category: s.group.category,
      scope: s.scope,
      sort: s.sort,
      enabled: true,
      items: s.group.items.map((item, idx) => ({
        q: item.q,
        a: item.a,
        sort: idx,
        enabled: true
      }))
    }
    return {
      id: seedUuid(`faq_group:${s.code}`),
      code: s.code,
      scope: s.scope,
      sort: s.sort,
      draft: doc,
      published: doc,
      version: 1,
      status: 'published',
      publishedAt: now,
      createdAt: now,
      updatedAt: now
    }
  })

  const existing = new Set((await db.select({ id: faqGroups.id }).from(faqGroups)).map(r => r.id))
  const missing = rows.filter(r => !existing.has(r.id))
  if (missing.length) await db.insert(faqGroups).values(missing)
  stats.faqGroups = missing.length
}

// ---------------------------------------------------------------------------
// 3.5 分行（branches）：把原本硬編碼在 branches.vue 的 12 間分行灌入
// ---------------------------------------------------------------------------

async function seedBranches() {
  const rows = branchSeeds.map(b => {
    const doc = { ...b }
    return {
      id: seedUuid(`branch:${b.code}`),
      code: b.code,
      sort: b.sort,
      draft: doc,
      published: doc,
      version: 1,
      status: 'published',
      publishedAt: now,
      createdAt: now,
      updatedAt: now
    }
  })

  const existing = new Set((await db.select({ id: branchesTable.id }).from(branchesTable)).map(r => r.id))
  const missing = rows.filter(r => !existing.has(r.id))
  if (missing.length) await db.insert(branchesTable).values(missing)
  stats.branches = missing.length
}

// ---------------------------------------------------------------------------
// 4. 攻略（guides）
// ---------------------------------------------------------------------------

async function seedGuides() {
  const rows = guides.map((g, index) => {
    const doc = {
      slug: g.id,
      title: g.title,
      imageUrl: g.imageUrl,
      summary: g.summary,
      tags: g.tags,
      publishedDate: g.publishedAt,
      lead: g.lead,
      sections: g.sections,
      faqs: g.faqs,
      relatedTourIds: g.relatedTourIds ?? [],
      spots: g.spots ?? [],
      itinerary: g.itinerary ?? [],
      reviews: g.reviews ?? [],
      featured: false,
      seo: { title: null, description: null }
    }
    return {
      id: seedUuid(`guide:${g.id}`),
      slug: g.id,
      publishedSlug: g.id,
      publishedDate: g.publishedAt,
      sort: index,
      draft: doc,
      published: doc,
      version: 1,
      status: 'published',
      publishedAt: now,
      createdAt: now,
      updatedAt: now
    }
  })

  const existing = new Set((await db.select({ id: guidesTable.id }).from(guidesTable)).map(r => r.id))
  const missing = rows.filter(r => !existing.has(r.id))
  for (const part of chunk(missing, 10)) await db.insert(guidesTable).values(part)
  stats.guides = missing.length
}

// ---------------------------------------------------------------------------
// 5. Banner（banners）：首页轮播（home_pc）+ 高铁页推广（rail_promo）
// ---------------------------------------------------------------------------

async function seedBanners() {
  const sources = [
    ...legacyBanners.map((b, i) => ({ position: 'home_pc', sort: i, title: b.title, image: b.image })),
    ...railPromos.map((p, i) => ({ position: 'rail_promo', sort: i, title: p.title, image: p.image }))
  ]

  const rows = sources.map(s => {
    // 快照即完整文檔：索引欄位（position / sort / enabled / startAt / endAt）也要進快照，
    // 否則後台編輯器讀到缺欄位的草稿會顯示錯誤的預設值
    const doc = {
      position: s.position,
      sort: s.sort,
      enabled: true,
      startAt: null,
      endAt: null,
      title: s.title,
      image: s.image,
      link: null
    }
    return {
      id: seedUuid(`banner:${s.position}:${s.image}`),
      position: s.position,
      sort: s.sort,
      enabled: true,
      startAt: null,
      endAt: null,
      draft: doc,
      published: doc,
      version: 1,
      status: 'published',
      publishedAt: now,
      createdAt: now,
      updatedAt: now
    }
  })

  const existing = new Set((await db.select({ id: banners.id }).from(banners)).map(r => r.id))
  const missing = rows.filter(r => !existing.has(r.id))
  if (missing.length) await db.insert(banners).values(missing)
  stats.banners = missing.length
}

// ---------------------------------------------------------------------------
// 6. 旅行团投影（tours / tour_departures / tour_marketing_tags / media）
// ---------------------------------------------------------------------------

interface SeedTour {
  id: string
  category: string
  title: string
  /** 来自产品目录（catalogTours）时可拿到规范的目的地名称与服务标签 */
  destinationLabel: string | null
  services: string[]
}

async function seedTours() {
  // 目的地标签识别：标签名 → 目的地 slug（来源：catalogDestination 的值 + 目的地名称拆词）
  const labelToSlug = new Map<string, string>()
  const extraTourToSlug = new Map<string, string>()
  for (const d of destinations) {
    const labels = new Set<string>()
    const catalog = d.catalogDestination
    if (catalog) (Array.isArray(catalog) ? catalog : [catalog]).forEach(l => labels.add(l))
    for (const token of d.name.split(/[（）()·\s]/).filter(Boolean)) labels.add(token)
    for (const l of labels) if (!labelToSlug.has(l)) labelToSlug.set(l, d.slug)
    for (const id of d.extraTourIds ?? []) extraTourToSlug.set(id, d.slug)
  }

  const seedTours: SeedTour[] = [
    ...legacyTours.map(t => ({
      id: t.id,
      category: t.category,
      title: t.title,
      destinationLabel: null,
      services: [] as string[]
    })),
    ...catalogTours.map(t => ({
      id: t.id,
      category: t.category,
      title: t.title,
      destinationLabel: t.destination,
      services: t.services
    }))
  ]

  const existingTourCodes = new Set(
    (await db.select({ tourCode: toursTable.tourCode }).from(toursTable)).map(r => r.tourCode)
  )
  const existingDepartureKeys = new Set(
    (await db.select({ tourCode: tourDepartures.tourCode, departDate: tourDepartures.departDate })
      .from(tourDepartures)).map(r => `${r.tourCode}|${r.departDate}`)
  )
  const existingTagKeys = new Set(
    (await db.select({ tourCode: tourMarketingTags.tourCode, tagId: tourMarketingTags.tagId })
      .from(tourMarketingTags)).map(r => `${r.tourCode}|${r.tagId}`)
  )

  const tourRows: (typeof toursTable.$inferInsert)[] = []
  const departureRows: (typeof tourDepartures.$inferInsert)[] = []
  const tagRows: (typeof tourMarketingTags.$inferInsert)[] = []
  const imagePaths = new Set<string>()
  const addImage = (p?: string | null) => {
    if (p && p.startsWith('/images/')) imagePaths.add(p)
  }

  for (const t of seedTours) {
    const detail = getTourById(t.id)
    if (!detail) {
      console.warn(`[seed] 跳过未知团号 ${t.id}`)
      continue
    }

    // 目的地：catalogTours 直接取 destination 字段；旧版 demo 团按标题关键字匹配
    let destinationSlug: string | null = null
    let destinationLabel = t.destinationLabel
    if (destinationLabel) {
      destinationSlug = labelToSlug.get(destinationLabel) ?? null
    }
    if (extraTourToSlug.has(t.id)) destinationSlug = extraTourToSlug.get(t.id)!
    if (!destinationSlug) {
      const sortedLabels = [...labelToSlug.keys()].sort((a, b) => b.length - a.length)
      const matched = sortedLabels.find(label => t.title.includes(label))
      if (matched) {
        destinationSlug = labelToSlug.get(matched) ?? null
        destinationLabel = destinationLabel ?? matched
      }
    }

    const days = Number(detail.duration.match(/\d+/)?.[0] ?? 0)
    const portal = {
      image: detail.image,
      gallery: detail.gallery,
      subtitle: detail.subtitle,
      tags: detail.tags,
      highlight: detail.highlight,
      departure: detail.departure,
      duration: detail.duration,
      days,
      destination: destinationLabel,
      meetingPoint: detail.meetingPoint,
      highlights: detail.highlights,
      overview: detail.overview,
      itinerary: detail.itinerary,
      inclusions: detail.inclusions,
      exclusions: detail.exclusions,
      notes: detail.notes
    }

    if (!existingTourCodes.has(t.id)) {
      tourRows.push({
        tourCode: t.id,
        productNo: null,
        name: t.title,
        productType: null,
        productNature: null,
        productStatusCode: null,
        auditStatusCode: null,
        saleStatusCode: null,
        operateStatusCode: null,
        categoryKey: t.category,
        portal,
        portalComplete: true,
        isVisible: true,
        source: 'seed',
        sourceUpdatedAt: null,
        syncedAt: null,
        removedAt: null,
        raw: null
      })
    }

    // 团期：演示数据里每个团固定 6 个日期（见 app/data/tours.ts 的 datePlan）
    for (const d of detail.dates) {
      const key = `${t.id}|${d.date}`
      if (existingDepartureKeys.has(key)) continue
      departureRows.push({
        tourCode: t.id,
        departDate: d.date,
        currency: 'HKD',
        adultCents: Math.round(d.price * 100),
        childCents: null,
        infantCents: null,
        displayPriceCents: Math.round(d.price * 100),
        displayPriceNote: null,
        minPax: null,
        bookedPax: null,
        statusCode: d.available ? 'SEED_AVAILABLE' : 'SEED_FULL',
        statusLabel: d.available ? '可報名' : '滿額',
        sourceUpdatedAt: null,
        syncedAt: null,
        removedAt: null
      })
      existingDepartureKeys.add(key)
    }

    // 标签：目的地标签 + 服务标签（只给目录团，旧版 demo 团的 tags 不是服务词表）
    const tagIds: string[] = []
    if (destinationSlug) {
      tagIds.push(seedUuid(`taxonomy:destination_tag:${destinationSlug}`))
    }
    for (const service of t.services) {
      const key = SERVICE_TAG_KEYS[service]
      if (key) tagIds.push(seedUuid(`taxonomy:service_tag:${key}`))
    }
    for (const tagId of tagIds) {
      const key = `${t.id}|${tagId}`
      if (existingTagKeys.has(key)) continue
      tagRows.push({ tourCode: t.id, tagId })
      existingTagKeys.add(key)
    }

    // 媒体登记：封面 / 图集 / 行程图
    addImage(detail.image)
    for (const g of detail.gallery) addImage(g)
    for (const day of detail.itinerary) addImage(day.image)
  }

  for (const part of chunk(tourRows, 10)) await db.insert(toursTable).values(part)
  for (const part of chunk(departureRows, 100)) await db.insert(tourDepartures).values(part)
  if (tagRows.length) await db.insert(tourMarketingTags).values(tagRows)
  stats.tours = tourRows.length
  stats.departures = departureRows.length
  stats.tourTags = tagRows.length

  return imagePaths
}

// ---------------------------------------------------------------------------
// 6.5 全局设置模块（cms_modules.key='global'）：从现有硬编码/静态常量抽取
// ---------------------------------------------------------------------------

async function seedGlobalModule() {
  const existing = await db.select({ key: cmsModules.key }).from(cmsModules).where(eq(cmsModules.key, 'global')).limit(1)
  if (existing[0]) return

  const doc = {
    brand: {
      name: '旅遊360',
      legalName: '灃順集團',
      email: 'info@t360.com.hk',
      copyright: '© 2026 旅遊360 灃順集團 版權所有',
      logo: '/images/travel-360-logo.webp',
      logoAlt: '旅遊360 Travel 360 · 灃順集團',
      footerLogo: '/images/travel-360-logo.webp',
      footerLogoAlt: '旅遊360 Travel 360 · 灃順集團',
      licenceNo: '354516',
      favicon: '/favicon.ico'
    },
    contacts: [
      {
        id: 'whatsapp',
        name: 'WhatsApp 報名',
        type: 'whatsapp',
        label: '852 6737 4688',
        number: '85267374688',
        greeting: '你好，我要諮詢',
        icon: '/images/whatsapp-link.webp',
        sort: 0,
        enabled: true
      },
      {
        id: 'hotline',
        name: '報名熱線',
        type: 'phone',
        label: '2127 7577',
        number: '21277577',
        greeting: '',
        icon: null,
        sort: 1,
        enabled: true
      }
    ],
    social: [
      { id: 'facebook', name: 'Facebook', url: 'https://www.facebook.com/trave360', icon: '/images/facebook-icon.webp', sort: 0, enabled: true },
      { id: 'youtube', name: 'YouTube', url: 'https://www.youtube.com/@360Travel-e1q', icon: '/images/youtube-icon.webp', sort: 1, enabled: true },
      { id: 'instagram', name: 'Instagram', url: 'https://www.instagram.com/fusongroup360', icon: '/images/instagram-icon.webp', sort: 2, enabled: true },
      // 旧站 WeChat 只有 '#': 按约定停用，不渲染占位链接
      { id: 'wechat', name: 'WeChat', url: '', icon: '/images/wechat-icon.webp', sort: 3, enabled: false }
    ],
    seoDefaults: {
      title: '旅遊360 | 灃順集團 - 專業旅行社',
      description: '旅遊360 灃順集團提供各地旅行團、私人包團、商務考察、世界研學、高鐵團、廣東短線、景點門票及簽證服務。'
    },
    // 价格免责声明：待业务方确认最终文案后由运营在后台填写
    priceDisclaimer: '',
    guideAuthor: {
      name: 'Benjamincanac',
      bio: '香港資深旅遊達人，鍾意旅遊，同大家分享實用出行攻略。',
      since: '2024-05-27',
      posts: 1085
    }
  }

  await db.insert(cmsModules).values({
    key: 'global',
    draft: doc,
    published: doc,
    version: 1,
    publishedAt: now,
    updatedAt: now
  })
  stats.modules = 1
}

// ---------------------------------------------------------------------------
// 6.6 页面（pages）：頁面已統一為區塊文檔（template = 'blocks'）
// ---------------------------------------------------------------------------

async function seedPages() {
  const sources = [
    { code: 'about-us', doc: aboutPage },
    { code: 'privacy', doc: privacyPage },
    { code: 'terms', doc: termsPage }
  ]

  const rows = sources.map(({ code, doc }) => ({
    id: seedUuid(`page:${code}`),
    code,
    slug: doc.slug,
    publishedSlug: doc.slug,
    template: 'blocks',
    draft: doc,
    published: doc,
    version: 1,
    status: 'published',
    publishedAt: now,
    createdAt: now,
    updatedAt: now
  }))

  const existing = new Set((await db.select({ id: pagesTable.id }).from(pagesTable)).map(r => r.id))
  const missing = rows.filter(r => !existing.has(r.id))
  if (missing.length) await db.insert(pagesTable).values(missing)
  stats.pages = missing.length
}

// ---------------------------------------------------------------------------
// 7. 媒体：把现有 /images/** 路径登记为 media(source='legacy')，供素材库与引用检查使用
// ---------------------------------------------------------------------------

function guessMime(path: string): string {
  const ext = path.toLowerCase().split('.').pop() || ''
  if (ext === 'webp') return 'image/webp'
  if (ext === 'png') return 'image/png'
  if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg'
  return 'application/octet-stream'
}

async function seedMedia(paths: Set<string>) {
  for (const d of destinations) {
    if (d.image?.startsWith('/images/')) paths.add(d.image)
    if (d.hero?.startsWith('/images/')) paths.add(d.hero)
    for (const g of d.gallery ?? []) if (g.startsWith('/images/')) paths.add(g)
  }
  for (const g of guides) {
    if (g.imageUrl?.startsWith('/images/')) paths.add(g.imageUrl)
    for (const s of g.sections) {
      for (const b of s.blocks) {
        if (b.type === 'img' && b.url.startsWith('/images/')) paths.add(b.url)
      }
    }
  }
  for (const b of legacyBanners) if (b.image.startsWith('/images/')) paths.add(b.image)
  for (const p of railPromos) if (p.image.startsWith('/images/')) paths.add(p.image)

  // 注意：库表排序规则 utf8mb4_0900_ai_ci 对大小写不敏感，
  // 而路径里存在 Shichahai.webp / shichahai.webp 这类仅大小写不同的写法，必须按小写去重
  const seen = new Set(
    (await db.select({ storageKey: media.storageKey }).from(media)).map(r => r.storageKey.toLowerCase())
  )
  const rows: (typeof media.$inferInsert)[] = []
  for (const path of paths) {
    const storageKey = `legacy:${path}`
    if (seen.has(storageKey.toLowerCase())) continue
    seen.add(storageKey.toLowerCase())
    rows.push({
      id: seedUuid(`media:${path}`),
      originalName: path.split('/').pop() || path,
      storageKey,
      mime: guessMime(path),
      size: null,
      width: null,
      height: null,
      alt: null,
      title: null,
      isDecorative: false,
      source: 'legacy',
      status: 'active',
      uploadedBy: null,
      createdAt: now
    })
  }
  for (const part of chunk(rows, 100)) await db.insert(media).values(part)
  stats.media = rows.length
}

// ---------------------------------------------------------------------------
// 8. 同步子系統預設資料（方案 §8.4）
//    status_dictionaries / product_type_mappings / system_settings / sync_sources
//    全部冪等：僅補缺失行，不覆蓋運營已在後台改過的設定。
// ---------------------------------------------------------------------------

interface DictSeed {
  kind: string
  code: string
  sourceLabel: string
  frontendLabel: string
  isVisible: boolean
}

const STATUS_DICT_SEEDS: DictSeed[] = [
  // 產品狀態
  { kind: 'product_status', code: 'ON_SALE', sourceLabel: '在售', frontendLabel: '在售', isVisible: true },
  { kind: 'product_status', code: 'OFF_SALE', sourceLabel: '停售', frontendLabel: '停售', isVisible: false },
  { kind: 'product_status', code: 'PENDING', sourceLabel: '待售', frontendLabel: '待售', isVisible: false },
  // 審核狀態
  { kind: 'audit_status', code: 'APPROVED', sourceLabel: '已審核', frontendLabel: '已審核', isVisible: true },
  { kind: 'audit_status', code: 'PENDING', sourceLabel: '待審核', frontendLabel: '待審核', isVisible: false },
  { kind: 'audit_status', code: 'REJECTED', sourceLabel: '已駁回', frontendLabel: '已駁回', isVisible: false },
  // 銷售狀態
  { kind: 'sale_status', code: 'SELLING', sourceLabel: '銷售中', frontendLabel: '銷售中', isVisible: true },
  { kind: 'sale_status', code: 'SOLD_OUT', sourceLabel: '售罄', frontendLabel: '售罄', isVisible: false },
  { kind: 'sale_status', code: 'CLOSED', sourceLabel: '已截止', frontendLabel: '已截止', isVisible: false },
  // 運營狀態
  { kind: 'operate_status', code: 'NORMAL', sourceLabel: '正常', frontendLabel: '正常', isVisible: true },
  { kind: 'operate_status', code: 'SUSPENDED', sourceLabel: '暫停', frontendLabel: '暫停', isVisible: false },
  { kind: 'operate_status', code: 'CANCELLED', sourceLabel: '已取消', frontendLabel: '已取消', isVisible: false },
  // 團期狀態
  { kind: 'departure_status', code: 'AVAILABLE', sourceLabel: '可報名', frontendLabel: '可報名', isVisible: true },
  { kind: 'departure_status', code: 'GUARANTEED', sourceLabel: '已成團', frontendLabel: '已成團', isVisible: true },
  { kind: 'departure_status', code: 'FULL', sourceLabel: '滿額', frontendLabel: '滿額', isVisible: false },
  { kind: 'departure_status', code: 'CLOSED', sourceLabel: '已截止', frontendLabel: '已截止', isVisible: false }
]

async function seedStatusDictionaries() {
  const existing = new Set(
    (await db.select({ kind: statusDictionaries.kind, code: statusDictionaries.sourceCode }).from(statusDictionaries))
      .map(r => `${r.kind}|${r.code}`)
  )
  const rows = STATUS_DICT_SEEDS
    .filter(d => !existing.has(`${d.kind}|${d.code}`))
    .map(d => ({
      kind: d.kind,
      sourceCode: d.code,
      sourceLabel: d.sourceLabel,
      frontendLabel: d.frontendLabel,
      isVisible: d.isVisible,
      enabled: true,
      createdAt: now,
      updatedAt: now
    }))
  if (rows.length) await db.insert(statusDictionaries).values(rows)
  stats.statusDicts = rows.length
}

/** 來源產品類型 → 網站分類 key 的預設映射（真實來源值可於後台增刪） */
const TYPE_MAPPING_SEEDS = [
  { sourceValue: 'GROUP_TOUR', websiteCategoryKey: 'china-long', note: '團體團' },
  { sourceValue: 'FREE_TOUR', websiteCategoryKey: 'asia', note: '自由行' },
  { sourceValue: 'TICKET', websiteCategoryKey: 'ticket', note: '景點門票' },
  { sourceValue: 'VISA', websiteCategoryKey: 'visa', note: '簽證服務' }
]

async function seedProductTypeMappings() {
  const existing = new Set(
    (await db.select({ v: productTypeMappings.sourceValue }).from(productTypeMappings)).map(r => r.v)
  )
  const rows = TYPE_MAPPING_SEEDS
    .filter(m => !existing.has(m.sourceValue))
    .map(m => ({
      sourceValue: m.sourceValue,
      websiteCategoryKey: m.websiteCategoryKey,
      enabled: true,
      note: m.note,
      updatedAt: now
    }))
  if (rows.length) await db.insert(productTypeMappings).values(rows)
  stats.typeMappings = rows.length
}

interface SettingSeed {
  key: string
  value: unknown
}

const SETTING_SEEDS: SettingSeed[] = [
  { key: 'sync_alert_url', value: '' },
  { key: 'price_display_mode', value: 'pending_confirm' },
  { key: 'tour_visibility_rules', value: { requireCategory: true, requirePortalComplete: false } },
  { key: 'sync_guardrails', value: { maxDropRatio: 0.3, minAbsolute: 20 } }
]

async function seedSystemSettings() {
  const existing = new Set(
    (await db.select({ key: systemSettings.key }).from(systemSettings)).map(r => r.key)
  )
  const rows = SETTING_SEEDS
    .filter(s => !existing.has(s.key))
    .map(s => ({ key: s.key, value: s.value as never, updatedAt: now }))
  if (rows.length) await db.insert(systemSettings).values(rows)
  stats.settings = rows.length
}

const SYNC_SOURCE_SEEDS = [
  {
    id: seedUuid('sync_source:legacy-mysql'),
    name: '老系統（MySQL 只讀）',
    type: 'mysql',
    config: {} as Record<string, unknown>,
    frequencyMinutes: 60,
    staleThresholdMinutes: 120,
    enabled: true
  },
  {
    id: seedUuid('sync_source:csv-fallback'),
    name: 'CSV 兜底導入',
    type: 'csv',
    config: {} as Record<string, unknown>,
    frequencyMinutes: null as number | null,
    staleThresholdMinutes: 1440,
    enabled: true
  },
  {
    // 母公司只讀接口開通後，在「來源配置」填 baseUrl / tokenEnv 等並啟用即可（預設停用）
    id: seedUuid('sync_source:legacy-api'),
    name: '老系統（API 增量）',
    type: 'api',
    config: {} as Record<string, unknown>,
    frequencyMinutes: 30,
    staleThresholdMinutes: 120,
    enabled: false
  }
]

async function seedSyncSources() {
  const existing = new Set(
    (await db.select({ id: syncSources.id }).from(syncSources)).map(r => r.id)
  )
  const rows = SYNC_SOURCE_SEEDS
    .filter(s => !existing.has(s.id))
    .map(s => ({
      id: s.id,
      name: s.name,
      type: s.type,
      config: s.config as never,
      frequencyMinutes: s.frequencyMinutes,
      staleThresholdMinutes: s.staleThresholdMinutes,
      enabled: s.enabled,
      createdAt: now,
      updatedAt: now
    }))
  if (rows.length) await db.insert(syncSources).values(rows)
  stats.syncSources = rows.length
}

async function seedSyncDefaults() {
  await seedStatusDictionaries()
  await seedProductTypeMappings()
  await seedSystemSettings()
  await seedSyncSources()
}

// ---------------------------------------------------------------------------

async function main() {
  await seedTaxonomies()
  await seedDestinations()
  await seedFaqGroups()
  await seedBranches()
  await seedGuides()
  await seedBanners()
  const imagePaths = await seedTours()
  await seedGlobalModule()
  await seedPages()
  await seedMedia(imagePaths)
  await seedSyncDefaults()

  console.log('[seed-content] 完成（仅统计本次新增行数，已存在的行跳过）:')
  console.log(`  taxonomies: ${stats.taxonomies}`)
  console.log(`  destinations: ${stats.destinations}`)
  console.log(`  faq_groups: ${stats.faqGroups}`)
  console.log(`  branches: ${stats.branches}`)
  console.log(`  guides: ${stats.guides}`)
  console.log(`  banners: ${stats.banners}`)
  console.log(`  tours: ${stats.tours}`)
  console.log(`  tour_departures: ${stats.departures}`)
  console.log(`  tour_marketing_tags: ${stats.tourTags}`)
  console.log(`  modules(global): ${stats.modules}`)
  console.log(`  pages: ${stats.pages}`)
  console.log(`  media(legacy): ${stats.media}`)
  console.log(`  status_dictionaries: ${stats.statusDicts}`)
  console.log(`  product_type_mappings: ${stats.typeMappings}`)
  console.log(`  system_settings: ${stats.settings}`)
  console.log(`  sync_sources: ${stats.syncSources}`)
}

main()
  .catch((err) => {
    console.error('[seed-content] 失败:', err)
    process.exitCode = 1
  })
  .finally(async () => {
    await closeDb()
  })
