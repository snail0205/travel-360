/**
 * 定時發佈（需求文檔 §6.4 P1）。
 *
 * 語義：運營為某個內容實體 / 模組配置指定一個未來的時間點，到點由外部 cron
 * 呼叫 `/api/internal/cron/publish` 自動「發佈當前草稿」（等同在那一刻手動點發佈）。
 * 到點執行時仍會走完整的一套發佈前校驗；校驗不通過則記為 failed，前台內容不變。
 *
 * 每個對象同時只保留一條 pending 記錄：重新預約會先取消舊的待執行記錄。
 * 為避免多個 cron 實例重複發佈，執行時用 status pending → processing 的原子更新佔位。
 */

import { and, asc, eq, lte } from 'drizzle-orm'
import { getDb } from '../db/client'
import { scheduledPublishes } from '../db/schema'
import { isEntityType, isModuleKey, type EntityType, type ModuleKey } from './domains'
import { getEntity, getModule, publishEntity, publishModule } from './publish'
import { CmsError } from './errors'
import { writeAuditLog } from './audit'

/** 預約對象的領域：6 類內容實體類型，或 'module'（模組配置） */
export type ScheduleDomain = EntityType | 'module'

export function isScheduleDomain(value: string): value is ScheduleDomain {
  return value === 'module' || isEntityType(value)
}

export type ScheduleItem = typeof scheduledPublishes.$inferSelect

function domainLabels(domain: ScheduleDomain): { schedule: string; cancel: string } {
  return domain === 'module'
    ? { schedule: 'module.schedule', cancel: 'module.schedule_cancel' }
    : { schedule: 'content.schedule', cancel: 'content.schedule_cancel' }
}

/** 校驗並解析預約時間：必須是合法時間且晚於現在 */
function parseFutureTime(value: unknown): Date {
  if (typeof value !== 'string' || !value.trim()) {
    throw new CmsError(400, 'INVALID_SCHEDULE_TIME', '請選擇預約發佈時間')
  }
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) {
    throw new CmsError(400, 'INVALID_SCHEDULE_TIME', '預約發佈時間格式不正確')
  }
  if (d.getTime() <= Date.now()) {
    throw new CmsError(400, 'SCHEDULE_TIME_PAST', '預約發佈時間必須晚於現在')
  }
  return d
}

/** 目標對象是否存在 / 可被發佈（不存在或已歸檔直接報錯，避免留下永遠失敗的預約） */
async function assertTargetPublishable(domain: ScheduleDomain, entityId: string): Promise<void> {
  if (domain === 'module') {
    if (!isModuleKey(entityId)) throw new CmsError(404, 'UNKNOWN_MODULE', '未知的模組')
    const row = await getModule(entityId)
    if (!row) throw new CmsError(404, 'NOT_FOUND', '模組尚未初始化，請先保存草稿')
    return
  }
  const row = await getEntity(domain, entityId)
  if (!row) throw new CmsError(404, 'NOT_FOUND', '內容不存在')
  if (row.archivedAt) throw new CmsError(400, 'ARCHIVED', '已歸檔的內容不能預約發佈')
}

/** 讀取對象當前待執行的預約（沒有則返回 null） */
export async function getScheduledPublish(input: {
  domain: ScheduleDomain
  entityId: string
}): Promise<ScheduleItem | null> {
  const rows = (await getDb()
    .select()
    .from(scheduledPublishes)
    .where(
      and(
        eq(scheduledPublishes.domain, input.domain),
        eq(scheduledPublishes.entityId, input.entityId),
        eq(scheduledPublishes.status, 'pending')
      )
    )
    .limit(1)) as ScheduleItem[]
  return rows[0] ?? null
}

/** 設定 / 重新設定預約發佈（同一對象只保留一條 pending 記錄） */
export async function setScheduledPublish(input: {
  domain: ScheduleDomain
  entityId: string
  scheduledAt: unknown
  userId: string
}): Promise<ScheduleItem> {
  const scheduledAt = parseFutureTime(input.scheduledAt)
  await assertTargetPublishable(input.domain, input.entityId)

  const db = getDb()
  const now = new Date()
  await db
    .update(scheduledPublishes)
    .set({ status: 'cancelled', updatedAt: now })
    .where(
      and(
        eq(scheduledPublishes.domain, input.domain),
        eq(scheduledPublishes.entityId, input.entityId),
        eq(scheduledPublishes.status, 'pending')
      )
    )
  await db.insert(scheduledPublishes).values({
    domain: input.domain,
    entityId: input.entityId,
    scheduledAt,
    status: 'pending',
    operatorId: input.userId,
    createdAt: now,
    updatedAt: now
  })

  const created = await getScheduledPublish({ domain: input.domain, entityId: input.entityId })
  const labels = domainLabels(input.domain)
  await writeAuditLog({
    userId: input.userId,
    action: labels.schedule,
    domain: input.domain,
    entityId: input.entityId,
    after: { scheduledAt: scheduledAt.toISOString() }
  })
  return created as ScheduleItem
}

/** 取消待執行的預約；沒有待執行記錄時返回 { cancelled: false } */
export async function cancelScheduledPublish(input: {
  domain: ScheduleDomain
  entityId: string
  userId: string
}): Promise<{ cancelled: boolean }> {
  const db = getDb()
  const [result] = (await db
    .update(scheduledPublishes)
    .set({ status: 'cancelled', updatedAt: new Date() })
    .where(
      and(
        eq(scheduledPublishes.domain, input.domain),
        eq(scheduledPublishes.entityId, input.entityId),
        eq(scheduledPublishes.status, 'pending')
      )
    )) as unknown as { affectedRows: number }[]
  const cancelled = !!result && result.affectedRows > 0
  if (cancelled) {
    const labels = domainLabels(input.domain)
    await writeAuditLog({
      userId: input.userId,
      action: labels.cancel,
      domain: input.domain,
      entityId: input.entityId
    })
  }
  return { cancelled }
}

export interface DueRunResult {
  id: number
  domain: string
  entityId: string
  ok: boolean
  version?: number
  error?: string
}

/**
 * 執行所有到期的預約發佈（由外部 cron 呼叫）。
 * 逐條以 status pending → processing 佔位後再發佈，避免並發重複；失敗記 failed 不影響其他條目。
 */
export async function runDueScheduledPublishes(now: Date = new Date()): Promise<DueRunResult[]> {
  const db = getDb()
  const due = (await db
    .select()
    .from(scheduledPublishes)
    .where(and(eq(scheduledPublishes.status, 'pending'), lte(scheduledPublishes.scheduledAt, now)))
    .orderBy(asc(scheduledPublishes.scheduledAt))) as ScheduleItem[]

  const results: DueRunResult[] = []
  for (const row of due) {
    const [claim] = (await db
      .update(scheduledPublishes)
      .set({ status: 'processing', updatedAt: new Date() })
      .where(and(eq(scheduledPublishes.id, row.id), eq(scheduledPublishes.status, 'pending')))) as unknown as {
      affectedRows: number
    }[]
    if (!claim || claim.affectedRows === 0) continue

    try {
      let version = 0
      if (row.domain === 'module') {
        const r = await publishModule({ key: row.entityId as ModuleKey, userId: row.operatorId })
        version = r.version
      } else {
        const r = await publishEntity({ type: row.domain as EntityType, id: row.entityId, userId: row.operatorId })
        version = r.version
      }
      await db
        .update(scheduledPublishes)
        .set({ status: 'published', publishedVersion: version, errorMessage: null, updatedAt: new Date() })
        .where(eq(scheduledPublishes.id, row.id))
      results.push({ id: row.id, domain: row.domain, entityId: row.entityId, ok: true, version })
    } catch (err) {
      const message = err instanceof CmsError ? err.message : '自動發佈失敗'
      await db
        .update(scheduledPublishes)
        .set({ status: 'failed', errorMessage: message.slice(0, 500), updatedAt: new Date() })
        .where(eq(scheduledPublishes.id, row.id))
      results.push({ id: row.id, domain: row.domain, entityId: row.entityId, ok: false, error: message })
    }
  }
  return results
}
