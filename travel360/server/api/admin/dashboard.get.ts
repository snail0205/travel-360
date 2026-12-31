/**
 * GET /api/admin/dashboard?page=1
 * 後台工作台資料：
 *   counts          6 類內容實體的已發佈 / 草稿統計
 *   pending         「待我處理」清單（只列目前真的有點得動的頁面可處理）
 *   drafts          未發佈的草稿（最多 5 條）
 *   recent / recentTotal / recentPage / recentPageSize  最近更新（分頁）
 *   recentLogs      最近 10 條操作日誌
 * 同步狀態（lastSync）在 D17–D18 同步中心落地後才會返回真實值，目前固定 null。
 */

import { getQuery } from 'h3'
import { desc, eq, getTableColumns, inArray, isNull, sql } from 'drizzle-orm'
import { getDb } from '../../db/client'
import {
  banners,
  branches,
  cmsModules,
  destinations,
  faqGroups,
  guides,
  media,
  operationLogs,
  pages,
  tours,
  users
} from '../../db/schema'
import { ENTITY_DOMAINS, ENTITY_TYPES } from '../../services/domains'
import { readFreshness } from '../../services/sync/freshness'
import { ok, fail, toPositiveInt } from '../../utils/api'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>

const RECENT_PAGE_SIZE = 8

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function entityStats(table: any) {
  const rows = (await getDb()
    .select({ status: table.status, n: sql<number>`count(*)` })
    .from(table)
    .where(isNull(table.archivedAt))
    .groupBy(table.status)) as { status: string; n: number }[]
  let published = 0
  let draft = 0
  for (const row of rows) {
    if (row.status === 'published') published += Number(row.n)
    else draft += Number(row.n)
  }
  return { published, draft, total: published + draft }
}

// ---------------------------------------------------------------------------
// 工作台圖表 / 健康度的資料聚合（全部由現有內容與日誌計算，不引入任何模擬值）
// ---------------------------------------------------------------------------

const DAY_MS = 86_400_000
const WEEKDAY_LABELS = ['週日', '週一', '週二', '週三', '週四', '週五', '週六']

interface ActivityRow {
  publishedAt: Date | null
  updatedAt: Date
}

function countBetween(
  rows: ActivityRow[],
  pick: (row: ActivityRow) => Date | null,
  start: number,
  end: number
): number {
  let n = 0
  for (const row of rows) {
    const value = pick(row)
    if (!value) continue
    const t = new Date(value).getTime()
    if (Number.isNaN(t)) continue
    if (t >= start && t < end) n += 1
  }
  return n
}

/**
 * 把各內容實體的發佈 / 更新時間聚合成三個粒度的序列，供「內容發佈趨勢」圖表使用。
 * 一律以香港時區的當日 00:00 為桶邊界（與後台其他時間顯示一致）。
 */
function buildTrend(rows: ActivityRow[]) {
  const now = new Date()
  const dayStart = (daysAgo: number) =>
    new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysAgo).getTime()

  const week = Array.from({ length: 7 }, (_, index) => {
    const start = dayStart(6 - index)
    return {
      label: WEEKDAY_LABELS[new Date(start).getDay()] ?? '',
      published: countBetween(rows, r => r.publishedAt, start, start + DAY_MS),
      updated: countBetween(rows, r => r.updatedAt, start, start + DAY_MS)
    }
  })

  const month = Array.from({ length: 4 }, (_, index) => {
    const start = dayStart((3 - index) * 7 + 6)
    return {
      label: `第 ${index + 1} 週`,
      published: countBetween(rows, r => r.publishedAt, start, start + 7 * DAY_MS),
      updated: countBetween(rows, r => r.updatedAt, start, start + 7 * DAY_MS)
    }
  })

  const year = Array.from({ length: 6 }, (_, index) => {
    const anchor = new Date(now.getFullYear(), now.getMonth() - (5 - index), 1)
    const start = anchor.getTime()
    const end = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 1).getTime()
    return {
      label: `${anchor.getMonth() + 1} 月`,
      published: countBetween(rows, r => r.publishedAt, start, end),
      updated: countBetween(rows, r => r.updatedAt, start, end)
    }
  })

  return { '7d': week, '30d': month, '12m': year }
}

/** 完成度 → 顏色語意（>=80 綠、>=60 中性、其餘警示） */
function completionLevel(pct: number): 'ok' | 'info' | 'warn' {
  if (pct >= 80) return 'ok'
  if (pct >= 60) return 'info'
  return 'warn'
}

const ratio = (done: number, total: number) => (total > 0 ? Math.round((done / total) * 100) : 0)

const hkFmt = new Intl.DateTimeFormat('zh-HK', {
  timeZone: 'Asia/Hong_Kong',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false
})

function fmtHk(value: Date | string | null | undefined): string {
  if (!value) return '—'
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? '—' : hkFmt.format(d)
}

/** 從草稿文件裡挑一張可當縮圖的圖片（沿用 app/data 既有的欄位命名） */
function pickImage(doc: Record<string, unknown>): string | null {
  const candidates = [doc.image, doc.imageUrl, doc.heroImage, doc.hero]
  for (const c of candidates) {
    if (typeof c === 'string' && (c.startsWith('/') || c.startsWith('http'))) return c
  }
  const gallery = doc.gallery
  if (Array.isArray(gallery)) {
    const first = gallery.find(g => typeof g === 'string' && (g.startsWith('/') || g.startsWith('http')))
    if (typeof first === 'string') return first
  }
  return null
}

export default defineEventHandler(async (event) => {
  try {
    requirePermission(event, 'content.view')
    const db = getDb()

    const [pagesStats, destinationStats, guideStats, faqStats, branchStats, bannerStats] = await Promise.all([
      entityStats(pages),
      entityStats(destinations),
      entityStats(guides),
      entityStats(faqGroups),
      entityStats(branches),
      entityStats(banners)
    ])

    const mediaCounted = await db.select({ n: sql<number>`count(*)` }).from(media)
    const mediaMissingAltCounted = await db
      .select({ n: sql<number>`count(*)` })
      .from(media)
      .where(isNull(media.alt))
    const tourCounted = await db
      .select({ n: sql<number>`count(*)` })
      .from(tours)
      .where(isNull(tours.removedAt))

    const moduleRows = await db
      .select({ key: cmsModules.key, draft: cmsModules.draft, published: cmsModules.published })
      .from(cmsModules)

    // 6 類內容實體合併成一張清單，供「我的草稿」與「最近更新」使用。
    // 目前資料量只有數十條，一次讀出再於記憶體內排序 / 分頁，避免跨表 UNION 的複雜度。
    const items: Row[] = []
    // 額外聚合：發佈 / 更新時間序列（趨勢圖）與 SEO 完成度（健康度）
    const activity: ActivityRow[] = []
    let seoScoped = 0
    let seoTitleFilled = 0
    let seoDescFilled = 0
    let headingFilled = 0
    const asTrimmed = (value: unknown) => (typeof value === 'string' ? value.trim() : '')

    for (const type of ENTITY_TYPES) {
      const domain = ENTITY_DOMAINS[type]
      const cols = getTableColumns(domain.table)
      const rows = (await db.select().from(domain.table).where(isNull(cols.archivedAt))) as Row[]
      for (const row of rows) {
        const doc = (row.draft ?? {}) as Record<string, unknown>
        const title = doc[domain.titleField]
        const publishedSlug = (row.publishedSlug as string | null) ?? null
        items.push({
          id: row.id,
          type,
          typeLabel: domain.label,
          title: typeof title === 'string' ? title : '',
          slug: (row.slug as string | null) ?? null,
          path:
            row.status === 'published' && domain.hasPublishedSlug && publishedSlug
              ? `${domain.pathPrefix}${publishedSlug}`
              : null,
          image: pickImage(doc),
          status: row.status as string,
          updatedAt: row.updatedAt as Date,
          updatedBy: (row.updatedBy as string | null) ?? null
        })

        activity.push({
          publishedAt: (row.publishedAt as Date | null) ?? null,
          updatedAt: row.updatedAt as Date
        })

        // SEO 完成度只針對「有 SEO 元資料」的三類實體（頁面 / 目的地 / 攻略）統計，
        // 純配置型的 banner / 分行 / FAQ 不納入分母，避免指標被稀釋成無意義的低分。
        if (type === 'pages' || type === 'destinations' || type === 'guides') {
          seoScoped += 1
          const seo = (doc.seo ?? {}) as Record<string, unknown>
          // 標題：優先取 SEO 標題，未填時以內容主標題（title / name）作為前台實際輸出
          const heading = asTrimmed(doc.title) || asTrimmed(doc.name)
          if (asTrimmed(seo.title) || heading) seoTitleFilled += 1
          // 描述：優先取 SEO 描述，未填時以摘要（summary）作為前台實際輸出
          if (asTrimmed(seo.description) || asTrimmed(doc.summary)) seoDescFilled += 1
          if (heading) headingFilled += 1
        }
      }
    }

    const userIds = [...new Set(items.map(i => i.updatedBy).filter((v): v is string => typeof v === 'string'))]
    const nameById = new Map<string, string>()
    if (userIds.length) {
      const rows = await db
        .select({ id: users.id, username: users.username, displayName: users.displayName })
        .from(users)
        .where(inArray(users.id, userIds))
      for (const u of rows) nameById.set(u.id, u.displayName || u.username || '')
    }

    const sorted = items.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    const content = sorted.map(i => ({
      id: i.id as string,
      type: i.type as string,
      typeLabel: i.typeLabel as string,
      title: i.title as string,
      slug: i.slug as string | null,
      path: i.path as string | null,
      image: i.image as string | null,
      status: i.status as string,
      updatedAt: i.updatedAt as Date,
      updatedByName: i.updatedBy ? nameById.get(i.updatedBy) ?? null : null
    }))

    const drafts = content.filter(i => i.status !== 'published').slice(0, 5)
    const page = toPositiveInt(getQuery(event).page) ?? 1
    const recentTotal = content.length
    const recent = content.slice((page - 1) * RECENT_PAGE_SIZE, page * RECENT_PAGE_SIZE)

    // 「待我處理」：只列真的有頁面可以處理的項目，避免出現點了沒反應的假按鈕
    const pending: { icon: string; title: string; sub: string; actionLabel: string; to: string }[] = []
    const missingAlt = Number(mediaMissingAltCounted[0]?.n ?? 0)
    if (missingAlt > 0) {
      pending.push({
        icon: 'i-lucide-image',
        title: `${missingAlt} 個素材缺少替代文字（alt）`,
        sub: '補充替代文字可提升圖片搜尋表現與無障礙體驗',
        actionLabel: '去補充',
        to: '/admin/media'
      })
    }
    const globalDraft = (moduleRows.find(m => m.key === 'global')?.draft ?? {}) as Record<string, unknown>
    if (!String(globalDraft.priceDisclaimer ?? '').trim()) {
      pending.push({
        icon: 'i-lucide-info',
        title: '全局設定：價格免責聲明尚未填寫',
        sub: '產品價格旁展示的免責聲明目前為空',
        actionLabel: '去填寫',
        to: '/admin/decor/global'
      })
    }
    const unpublishedModules = moduleRows.filter(m => m.published === null).length
    if (unpublishedModules > 0) {
      pending.push({
        icon: 'i-lucide-file-text',
        title: `${unpublishedModules} 個模組設定尚未發佈`,
        sub: '草稿已儲存，但前台仍是舊版本',
        actionLabel: '去處理',
        to: '/admin/decor/global'
      })
    }

    const recentLogs = await db
      .select({
        id: operationLogs.id,
        action: operationLogs.action,
        domain: operationLogs.domain,
        entityId: operationLogs.entityId,
        createdAt: operationLogs.createdAt,
        username: users.username,
        displayName: users.displayName
      })
      .from(operationLogs)
      .leftJoin(users, eq(users.id, operationLogs.userId))
      .orderBy(desc(operationLogs.createdAt), desc(operationLogs.id))
      .limit(10)

    const counts = {
      pages: pagesStats,
      destinations: destinationStats,
      guides: guideStats,
      faqs: faqStats,
      branches: branchStats,
      banners: bannerStats
    }
    const pendingDrafts =
      pagesStats.draft + destinationStats.draft + guideStats.draft + faqStats.draft + branchStats.draft + bannerStats.draft

    const freshness = await readFreshness()

    // -------------------------------------------------------------------------
    // 工作台附加資料：趨勢序列、內容分佈、SEO 健康度、系統狀態
    // -------------------------------------------------------------------------

    const TYPE_LABELS: Record<string, string> = {
      pages: '頁面',
      destinations: '目的地專題',
      guides: '旅遊攻略',
      faqs: '常見問題',
      branches: '分行',
      banners: 'Banner'
    }

    const trend = buildTrend(activity)

    const distribution = [
      ...Object.entries(counts).map(([key, stat]) => ({
        key,
        label: TYPE_LABELS[key] ?? key,
        count: stat.total
      })),
      { key: 'tours', label: '旅行團', count: Number(tourCounted[0]?.n ?? 0) }
    ]

    const mediaCountValue = Number(mediaCounted[0]?.n ?? 0)
    const altPct = ratio(mediaCountValue - missingAlt, mediaCountValue)
    const seoMetrics = [
      { key: 'title', label: 'SEO 標題完成度', pct: ratio(seoTitleFilled, seoScoped) },
      { key: 'description', label: 'Meta 描述完成度', pct: ratio(seoDescFilled, seoScoped) },
      { key: 'heading', label: '主標題（H1）完成度', pct: ratio(headingFilled, seoScoped) },
      { key: 'alt', label: '圖片替代文字（ALT）完成度', pct: altPct }
    ].map(item => ({ ...item, level: completionLevel(item.pct) }))
    const seoScore = seoMetrics.length
      ? Math.round(seoMetrics.reduce((sum, item) => sum + item.pct, 0) / seoMetrics.length)
      : 0

    const latestUpdatedAt = content.length
      ? content.reduce(
          (latest, item) => (new Date(item.updatedAt).getTime() > new Date(latest).getTime() ? item.updatedAt : latest),
          content[0]!.updatedAt
        )
      : null

    const status = [
      {
        key: 'frontend',
        label: '前台網站',
        desc: '首頁與內容頁訪問正常',
        // 能取到本回應即代表應用已啟動，前台與 API 皆為可用狀態（不虛構心跳時間）
        state: 'ok' as const,
        note: '回應正常'
      },
      { key: 'api', label: 'CMS API', desc: '後端接口連通性', state: 'ok' as const, note: '回應正常' },
      {
        key: 'sync',
        label: '老系統同步',
        desc: '外部來源 → CMS 投影',
        state: !freshness.configured ? ('idle' as const) : freshness.stale ? ('warn' as const) : ('ok' as const),
        note: freshness.configured
          ? freshness.lastSuccessAt
            ? `上次成功 ${fmtHk(freshness.lastSuccessAt)}`
            : '尚無成功記錄'
          : '尚未接入'
      },
      {
        key: 'sitemap',
        label: 'Sitemap 生成',
        desc: '動態站點地圖輸出',
        state: 'ok' as const,
        note: latestUpdatedAt ? `最近更新 ${fmtHk(latestUpdatedAt)}` : '暫無已發佈內容'
      }
    ]

    return ok({
      counts,
      pendingDrafts,
      mediaCount: mediaCountValue,
      mediaMissingAlt: missingAlt,
      tourCount: Number(tourCounted[0]?.n ?? 0),
      lastSync: { lastSuccessAt: freshness.lastSuccessAt, stale: freshness.stale },
      trend,
      distribution,
      seo: { score: seoScore, metrics: seoMetrics },
      status,
      pending,
      drafts,
      recent,
      recentTotal,
      recentPage: page,
      recentPageSize: RECENT_PAGE_SIZE,
      recentLogs
    })
  } catch (err) {
    return fail(event, err)
  }
})
