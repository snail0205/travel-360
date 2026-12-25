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
  pages: 0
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
    const doc = { title: s.title, image: s.image, link: null }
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
      logo: '/images/travel-360-logo.webp'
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
// 6.6 页面（pages）：關於我們（about）+ 隱私政策 / 用戶協議（legal）
// ---------------------------------------------------------------------------

async function seedPages() {
  const sources = [
    { code: 'about-us', template: 'about', doc: aboutPage },
    { code: 'privacy', template: 'legal', doc: privacyPage },
    { code: 'terms', template: 'legal', doc: termsPage }
  ]

  const rows = sources.map(({ code, template, doc }) => ({
    id: seedUuid(`page:${code}`),
    code,
    slug: doc.slug,
    publishedSlug: doc.slug,
    template,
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
}

main()
  .catch((err) => {
    console.error('[seed-content] 失败:', err)
    process.exitCode = 1
  })
  .finally(async () => {
    await closeDb()
  })
