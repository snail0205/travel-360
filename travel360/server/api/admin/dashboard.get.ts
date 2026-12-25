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

    return ok({
      counts,
      pendingDrafts,
      mediaCount: Number(mediaCounted[0]?.n ?? 0),
      mediaMissingAlt: missingAlt,
      tourCount: Number(tourCounted[0]?.n ?? 0),
      lastSync: null as { lastSuccessAt: string | null; stale: boolean } | null,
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
