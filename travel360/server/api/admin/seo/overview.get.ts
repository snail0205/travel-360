/**
 * GET /api/admin/seo/overview
 * SEO / GEO 工作台的即時體檢資料：全部由資料庫既有內容計算，不引入模擬數字。
 *
 * 輸出：
 *   metrics      收錄頁數、元資料完整度、GEO 可引用摘要覆蓋率、問題分級統計
 *   issues       由真實內容掃描出的問題清單（含受影響 URL 與修復建議）
 *   schemaTypes  4 類內容模型的 Schema 欄位完整度
 *   counts       sitemap 條目數、啟用中的 301 規則數、llms.txt 條目數
 *   defaults     由全局設定與系統自動生成內容推導的初始值（供工作台首次初始化）
 */

import { eq, isNull, sql } from 'drizzle-orm'
import { getDb } from '../../../db/client'
import {
  branches,
  destinations,
  faqGroups,
  guides,
  media,
  pages,
  redirects,
  tourMarketing,
  tours
} from '../../../db/schema'
import { getSiteUrl } from '../../../utils/site'
import { resolveAsset } from '../../../repositories/resolve'
import { readModuleDoc } from '../../../repositories/module'
import { buildLlmsTxt, buildSitemapXml } from '../../../utils/agent-content'
import { buildRobotsText, createSeoConfig } from '../../../../shared/cms/seo'
import { ok, fail } from '../../../utils/api'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>

interface AuditIssue {
  id: string
  severity: 'critical' | 'warning' | 'geo'
  title: string
  type: string
  count: number
  urls: string[]
  reason: string
  fix: string
}

const str = (value: unknown): string => (typeof value === 'string' ? value.trim() : '')

const asDoc = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {}

const asSeo = (doc: Record<string, unknown>): Record<string, unknown> => asDoc(doc.seo)

const nonEmpty = (value: string): boolean => value.length > 0

function pickImage(doc: Record<string, unknown>): string {
  const candidates = [doc.image, doc.imageUrl, doc.heroImage]
  for (const c of candidates) {
    if (typeof c === 'string' && c.trim()) return c.trim()
  }
  const hero = asDoc(doc.hero)
  if (typeof hero.image === 'string' && hero.image.trim()) return hero.image.trim()
  return ''
}

export default defineEventHandler(async (event) => {
  try {
    requirePermission(event, 'content.view')
    const db = getDb()
    const siteUrl = getSiteUrl(event)
    const now = new Date()
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)

    const [pageRows, destRows, guideRows, faqRows, branchRows, mediaRows, tourRows, marketingRows, redirectRows, globalDoc] =
      await Promise.all([
        db
          .select({
            status: pages.status,
            draft: pages.draft,
            slug: pages.slug,
            publishedSlug: pages.publishedSlug,
            publishedAt: pages.publishedAt
          })
          .from(pages)
          .where(isNull(pages.archivedAt)),
        db
          .select({
            status: destinations.status,
            draft: destinations.draft,
            slug: destinations.slug,
            publishedSlug: destinations.publishedSlug,
            publishedAt: destinations.publishedAt
          })
          .from(destinations)
          .where(isNull(destinations.archivedAt)),
        db
          .select({
            status: guides.status,
            draft: guides.draft,
            slug: guides.slug,
            publishedSlug: guides.publishedSlug,
            publishedAt: guides.publishedAt
          })
          .from(guides)
          .where(isNull(guides.archivedAt)),
        db
          .select({ status: faqGroups.status, draft: faqGroups.draft, code: faqGroups.code })
          .from(faqGroups)
          .where(isNull(faqGroups.archivedAt)),
        db
          .select({ status: branches.status, draft: branches.draft, code: branches.code })
          .from(branches)
          .where(isNull(branches.archivedAt)),
        db
          .select({
            storageKey: media.storageKey,
            originalName: media.originalName,
            alt: media.alt,
            isDecorative: media.isDecorative,
            status: media.status
          })
          .from(media),
        db
          .select({
            tourCode: tours.tourCode,
            name: tours.name,
            portal: tours.portal,
            portalComplete: tours.portalComplete,
            isVisible: tours.isVisible
          })
          .from(tours)
          .where(isNull(tours.removedAt)),
        db
          .select({
            tourCode: tourMarketing.tourCode,
            titleOverride: tourMarketing.titleOverride,
            subtitle: tourMarketing.subtitle,
            seoTitle: tourMarketing.seoTitle,
            seoDesc: tourMarketing.seoDesc
          })
          .from(tourMarketing),
        db
          .select({ n: sql<number>`count(*)` })
          .from(redirects)
          .where(eq(redirects.enabled, true)),
        readModuleDoc('global', true)
      ])

    interface ContentEntry {
      type: 'pages' | 'destinations' | 'guides'
      typeLabel: string
      title: string
      desc: string
      url: string
      published: boolean
      publishedAt: Date | null
      hasImage: boolean
    }

    const pageEntries: ContentEntry[] = (pageRows as Row[]).map(row => {
      const doc = asDoc(row.draft)
      const seo = asSeo(doc)
      return {
        type: 'pages',
        typeLabel: '頁面',
        title: str(seo.title) || str(doc.title),
        desc: str(seo.description),
        url: `/${row.publishedSlug || row.slug || doc.slug || ''}`,
        published: row.status === 'published',
        publishedAt: (row.publishedAt as Date | null) ?? null,
        hasImage: nonEmpty(pickImage(doc))
      }
    })

    const destEntries: ContentEntry[] = (destRows as Row[]).map(row => {
      const doc = asDoc(row.draft)
      const seo = asSeo(doc)
      return {
        type: 'destinations',
        typeLabel: '目的地專題',
        title: str(seo.title) || str(doc.name),
        desc: str(seo.description) || str(doc.summary),
        url: `/destination/${row.publishedSlug || row.slug || doc.slug || ''}`,
        published: row.status === 'published',
        publishedAt: (row.publishedAt as Date | null) ?? null,
        hasImage: nonEmpty(pickImage(doc))
      }
    })

    const guideEntries: ContentEntry[] = (guideRows as Row[]).map(row => {
      const doc = asDoc(row.draft)
      const seo = asSeo(doc)
      return {
        type: 'guides',
        typeLabel: '旅遊攻略',
        title: str(seo.title) || str(doc.title),
        desc: str(seo.description) || str(doc.summary),
        url: `/guide/${row.publishedSlug || row.slug || doc.slug || ''}`,
        published: row.status === 'published',
        publishedAt: (row.publishedAt as Date | null) ?? null,
        hasImage: nonEmpty(pickImage(doc))
      }
    })

    const contentEntries = [...pageEntries, ...destEntries, ...guideEntries]

    // 產品（只讀投影）：Meta 描述來源為營銷 seoDesc / subtitle 或門戶 subtitle
    const marketingByCode = new Map<string, Row>()
    for (const m of marketingRows as Row[]) marketingByCode.set(String(m.tourCode), m)

    const visibleTours = (tourRows as Row[]).filter(t => t.isVisible === true)
    const tourEntries = visibleTours.map(t => {
      const portal = asDoc(t.portal)
      const marketing = marketingByCode.get(String(t.tourCode)) || {}
      const desc = str(marketing.seoDesc) || str(marketing.subtitle) || str(portal.subtitle)
      const title = str(marketing.seoTitle) || str(marketing.titleOverride) || str(t.name)
      return {
        code: String(t.tourCode),
        title,
        desc,
        url: `/tour/${t.tourCode}`,
        hasImage: nonEmpty(str(portal.image)),
        portalComplete: t.portalComplete === true
      }
    })

    // FAQ 分組：是否有可引用（非空）答案
    const faqChecks = (faqRows as Row[]).map(row => {
      const doc = asDoc(row.draft)
      const items = Array.isArray(doc.items) ? (doc.items as unknown[]) : []
      const hasAnswer = items.some(item => {
        const row = asDoc(item)
        if (row.enabled === false) return false
        const answers = Array.isArray(row.a) ? row.a : []
        return nonEmpty(str(row.q)) && answers.some(a => nonEmpty(str(a)))
      })
      return {
        code: str(doc.code) || String(row.code || ''),
        label: str(doc.category) || str(doc.code) || String(row.code || ''),
        hasAnswer,
        published: row.status === 'published'
      }
    })

    // 分行：地址 / 電話完整度（供 LocalBusiness schema 檢查）
    const branchIncomplete = (branchRows as Row[]).filter(row => {
      const doc = asDoc(row.draft)
      return !nonEmpty(str(doc.address)) || !nonEmpty(str(doc.phone))
    })

    // -----------------------------------------------------------------------
    // KPI 與覆蓋率
    // -----------------------------------------------------------------------

    const publishedContent = contentEntries.filter(e => e.published)
    const indexed = publishedContent.length + visibleTours.length
    const indexedThisMonth = contentEntries.filter(
      e => e.published && e.publishedAt && new Date(e.publishedAt).getTime() >= monthStart.getTime()
    ).length

    const metaTotal = contentEntries.length
    const metaFilled = contentEntries.filter(e => nonEmpty(e.title) && nonEmpty(e.desc)).length
    const metaPct = metaTotal > 0 ? Math.round((metaFilled / metaTotal) * 1000) / 10 : 0

    const geoTotal = guideEntries.length + faqChecks.length
    const geoFilled =
      guideEntries.filter(e => nonEmpty(e.desc)).length + faqChecks.filter(f => f.hasAnswer).length
    const geoPct = geoTotal > 0 ? Math.round((geoFilled / geoTotal) * 1000) / 10 : 0

    const [sitemapXml, llmsDefault] = await Promise.all([buildSitemapXml(siteUrl), buildLlmsTxt(siteUrl)])
    const sitemapEntries = (sitemapXml.match(/<loc>/g) || []).length
    const llmsEntries = llmsDefault.split(/\r?\n/).filter(line => /^-\s*\[/.test(line.trim())).length

    // -----------------------------------------------------------------------
    // 問題掃描（全部來自真實內容；0 項的問題不列入）
    // -----------------------------------------------------------------------

    const issues: AuditIssue[] = []

    // 1. 內容頁缺 Meta 描述（頁面 / 目的地 / 攻略）
    const missingDesc = contentEntries.filter(e => !nonEmpty(e.desc))
    if (missingDesc.length) {
      issues.push({
        id: 'content-meta-desc',
        severity: 'critical',
        title: '內容頁缺少 Meta Description',
        type: '內容頁',
        count: missingDesc.length,
        urls: missingDesc.slice(0, 8).map(e => e.url),
        reason: '缺少獨立 Meta 描述時，搜尋引擎會自行截取頁面文字，降低點擊率與摘要品質。',
        fix: '在「內容與實體規則」補齊模板，並於頁面 / 目的地 / 攻略編輯器的 SEO 欄位填寫描述或摘要。'
      })
    }

    // 2. 旅遊產品缺 Meta 描述
    const missingTourDesc = tourEntries.filter(t => !nonEmpty(t.desc))
    if (missingTourDesc.length) {
      issues.push({
        id: 'tour-meta-desc',
        severity: 'critical',
        title: '旅遊產品頁缺少 Meta Description',
        type: '旅遊產品',
        count: missingTourDesc.length,
        urls: missingTourDesc.slice(0, 8).map(t => t.url),
        reason: '產品頁沒有獨立描述會直接沿用頁面文字，熱門線路的搜尋摘要吸引力下降。',
        fix: '在「內容與實體規則 → 旅遊產品」啟用描述模板，並於行程編輯器補充產品賣點副標。'
      })
    }

    // 3. 重複 SEO 標題
    const titleGroups = new Map<string, ContentEntry[]>()
    for (const entry of contentEntries) {
      if (!nonEmpty(entry.title)) continue
      const key = entry.title.toLowerCase()
      const list = titleGroups.get(key) ?? []
      list.push(entry)
      titleGroups.set(key, list)
    }
    const duplicateEntries = [...titleGroups.values()].filter(list => list.length > 1).flat()
    if (duplicateEntries.length) {
      issues.push({
        id: 'duplicate-title',
        severity: 'critical',
        title: '內容頁重複 SEO 標題',
        type: '內容頁',
        count: duplicateEntries.length,
        urls: duplicateEntries.slice(0, 8).map(e => e.url),
        reason: '多個頁面使用相同 SEO 標題會造成內部關鍵字競爭，搜尋引擎難以判斷主頁。',
        fix: '為重複頁面設定不同的 SEO 標題，或將舊版內容以 301 重定向到最新頁面。'
      })
    }

    // 4. 媒體庫圖片缺少 Alt
    const mediaMissingAlt = (mediaRows as Row[]).filter(
      row => row.status !== 'disabled' && row.isDecorative !== true && !nonEmpty(str(row.alt))
    )
    if (mediaMissingAlt.length) {
      issues.push({
        id: 'media-alt',
        severity: 'warning',
        title: '媒體庫圖片缺少替代文字（Alt）',
        type: '媒體庫',
        count: mediaMissingAlt.length,
        urls: mediaMissingAlt.slice(0, 8).map(row => resolveAsset(row.storageKey) || str(row.originalName)),
        reason: '缺少 Alt 屬性不利於圖片搜尋、讀屏與 AI 圖文理解。',
        fix: '前往媒體庫為圖片補上包含目的地或場景關鍵字的替代文字。'
      })
    }

    // 5. 攻略缺少可引用摘要（GEO）
    const guideNoSummary = guideEntries.filter(e => !nonEmpty(e.desc))
    if (guideNoSummary.length) {
      issues.push({
        id: 'guide-summary',
        severity: 'geo',
        title: '旅遊攻略缺少可引用摘要',
        type: '旅遊攻略',
        count: guideNoSummary.length,
        urls: guideNoSummary.slice(0, 8).map(e => e.url),
        reason: '缺乏摘要句時，AI 搜尋（AI Overview / Perplexity）較難抽取可引用結論。',
        fix: '在攻略編輯器填寫摘要（summary），或於「內容與實體規則 → 旅遊攻略」設定 AI Citation Snippet。'
      })
    }

    // 6. FAQ 缺少可引用答案（GEO）
    const faqNoAnswer = faqChecks.filter(f => !f.hasAnswer)
    if (faqNoAnswer.length) {
      issues.push({
        id: 'faq-answer',
        severity: 'geo',
        title: '常見問題缺少可引用答案',
        type: '常見問題',
        count: faqNoAnswer.length,
        urls: faqNoAnswer.slice(0, 8).map(f => `/faq#${f.code}`),
        reason: '問題沒有非空答案時，無法輸出 FAQPage 結構化資料與 AI 引用摘要。',
        fix: '在「常見問題」補齊答案內容，並於「內容與實體規則 → 常見問題」啟用引用摘要模板。'
      })
    }

    // -----------------------------------------------------------------------
    // Schema 實體欄位完整度
    // -----------------------------------------------------------------------

    const guideMissingImage = guideEntries.filter(e => !e.hasImage).length
    const tourIncomplete = tourEntries.filter(t => !t.portalComplete || !t.hasImage).length

    const schemaTypes = [
      {
        key: 'guides',
        label: '旅遊攻略',
        schema: 'Article',
        fields: 'headline, dateModified, author, image',
        status: guideMissingImage === 0 ? '完整' : `${guideMissingImage} 項缺封面`,
        ok: guideMissingImage === 0
      },
      {
        key: 'products',
        label: '旅遊產品 / 高鐵團',
        schema: 'TouristTrip + Offer',
        fields: 'name, itinerary, offers.price / priceCurrency',
        status: tourIncomplete === 0 ? '完整' : `${tourIncomplete} 個產品資料未完整`,
        ok: tourIncomplete === 0
      },
      {
        key: 'faqs',
        label: '常見問題',
        schema: 'FAQPage',
        fields: 'mainEntity.Question, acceptedAnswer',
        status: faqNoAnswer.length === 0 ? '完整' : `${faqNoAnswer.length} 組缺少答案`,
        ok: faqNoAnswer.length === 0
      },
      {
        key: 'branches',
        label: '香港分行頁面',
        schema: 'LocalBusiness',
        fields: 'address, telephone, openingHours',
        status: branchIncomplete.length === 0 ? '完整' : `${branchIncomplete.length} 間資料未完整`,
        ok: branchIncomplete.length === 0
      }
    ]

    // -----------------------------------------------------------------------
    // 首次初始化預設值（由全局設定與系統生成物推導）
    // -----------------------------------------------------------------------

    const global = asDoc(globalDoc)
    const brand = asDoc(global.brand)
    const seoDefaults = asDoc(global.seoDefaults)
    const contacts = Array.isArray(global.contacts) ? global.contacts.map(asDoc) : []
    const phoneContact =
      contacts.find(c => c.enabled !== false && c.type === 'phone') ||
      contacts.find(c => c.enabled !== false) ||
      {}
    const defaultPhone = str(phoneContact.label) || str(phoneContact.number)
    const defaultOgImage = str(seoDefaults.ogImage)

    const ogTotal = contentEntries.length + tourEntries.length
    const ogCovered =
      defaultOgImage && /^(https?:\/\/|\/)/i.test(defaultOgImage)
        ? ogTotal
        : contentEntries.filter(e => e.hasImage).length + tourEntries.filter(t => t.hasImage).length

    const robotsDefault = buildRobotsText(createSeoConfig().crawling.bots, siteUrl)

    return ok({
      siteUrl,
      generatedAt: now.toISOString(),
      metrics: {
        indexed,
        indexedThisMonth,
        metaTotal,
        metaFilled,
        metaPct,
        geoTotal,
        geoFilled,
        geoPct
      },
      counts: {
        sitemapEntries,
        redirects: Number(redirectRows[0]?.n ?? 0),
        llmsEntries
      },
      coverage: {
        ogTotal,
        ogCovered,
        ogPct: ogTotal > 0 ? Math.round((ogCovered / ogTotal) * 1000) / 10 : 0
      },
      schemaTypes,
      issues,
      defaults: {
        siteName: str(brand.name),
        homeTitle: str(seoDefaults.title),
        homeDescription: str(seoDefaults.description),
        orgName: str(brand.name),
        orgLicense: str(brand.licenceNo),
        orgPhone: defaultPhone,
        ogImage: defaultOgImage,
        verification: str(seoDefaults.verification),
        llmsDefault,
        robotsDefault
      }
    })
  } catch (err) {
    return fail(event, err)
  }
})
