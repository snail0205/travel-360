/**
 * 审计日志（operation_logs 表）。
 *
 * 约定：
 * - 写审计失败绝不阻断业务请求，只打印错误（宁可少一条日志，不能让发布/登录挂掉）
 * - summary_before / summary_after 存「关键字段快照」而不是整份文档，避免日志表膨胀
 * - action 用 `域名.动作` 格式，如 auth.login / content.publish / sync.trigger
 */

import type { H3Event } from 'h3'
import { getHeader } from 'h3'
import { and, desc, eq, gte, lt, sql, type SQL } from 'drizzle-orm'
import { getDb } from '../db/client'
import { operationLogs, users } from '../db/schema'
import { CmsError } from './errors'

export interface AuditEntry {
  userId?: string | null
  ip?: string | null
  /** 如 auth.login / auth.logout / auth.login_failed */
  action: string
  /** 如 auth / page / guide / destination / home / sync / user */
  domain?: string | null
  entityId?: string | null
  before?: unknown
  after?: unknown
}

export async function writeAuditLog(entry: AuditEntry): Promise<void> {
  try {
    await getDb()
      .insert(operationLogs)
      .values({
        userId: entry.userId ?? null,
        ip: entry.ip ?? null,
        action: entry.action,
        domain: entry.domain ?? null,
        entityId: entry.entityId ?? null,
        summaryBefore: entry.before ?? null,
        summaryAfter: entry.after ?? null
      })
  } catch (err) {
    console.error('[audit] 写入操作日志失败:', err)
  }
}

/** 取客户端 IP：优先 X-Forwarded-For 第一段（反代后面也能拿到真实 IP） */
export function getClientIp(event: H3Event): string {
  const forwarded = getHeader(event, 'x-forwarded-for')
  if (forwarded) return forwarded.split(',')[0]!.trim().slice(0, 64)
  return (event.node.req.socket.remoteAddress || '').replace('::ffff:', '').slice(0, 64)
}

// ---------------------------------------------------------------------------
// 查詢（操作日誌頁）
// ---------------------------------------------------------------------------

const HK_OFFSET = '+08:00'
const DAY_MS = 24 * 60 * 60 * 1000

function assertDate(value: string, field: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new CmsError(400, 'INVALID_DATE', `${field} 日期格式需為 YYYY-MM-DD`, [
      { level: 'error', field, message: '日期格式需為 YYYY-MM-DD' }
    ])
  }
  const time = new Date(`${value}T00:00:00${HK_OFFSET}`).getTime()
  if (Number.isNaN(time)) {
    throw new CmsError(400, 'INVALID_DATE', `${field} 不是有效日期`, [
      { level: 'error', field, message: '不是有效日期' }
    ])
  }
  return time
}

export interface LogListInput {
  userId?: string
  action?: string
  /** 開始日期（香港時間 YYYY-MM-DD，含當天） */
  from?: string
  /** 結束日期（香港時間 YYYY-MM-DD，含當天） */
  to?: string
  page?: number
  pageSize?: number
}

export interface LogListItem {
  id: number
  createdAt: Date
  userId: string | null
  username: string | null
  displayName: string | null
  ip: string | null
  action: string
  domain: string | null
  entityId: string | null
  before: unknown
  after: unknown
}

export async function listLogs(input: LogListInput = {}) {
  const db = getDb()
  const conds: SQL[] = []
  if (input.userId) conds.push(eq(operationLogs.userId, input.userId))
  if (input.action) conds.push(eq(operationLogs.action, input.action))
  if (input.from) conds.push(gte(operationLogs.createdAt, new Date(assertDate(input.from, 'from'))))
  if (input.to) {
    // 「結束日期」含當天：用次日 00:00（香港時間）做開區間上界
    conds.push(lt(operationLogs.createdAt, new Date(assertDate(input.to, 'to') + DAY_MS)))
  }
  const where = conds.length ? and(...conds) : undefined

  const page = Math.max(1, input.page ?? 1)
  const pageSize = Math.min(100, Math.max(1, input.pageSize ?? 20))

  const items = (await db
    .select({
      id: operationLogs.id,
      createdAt: operationLogs.createdAt,
      userId: operationLogs.userId,
      username: users.username,
      displayName: users.displayName,
      ip: operationLogs.ip,
      action: operationLogs.action,
      domain: operationLogs.domain,
      entityId: operationLogs.entityId,
      before: operationLogs.summaryBefore,
      after: operationLogs.summaryAfter
    })
    .from(operationLogs)
    .leftJoin(users, eq(operationLogs.userId, users.id))
    .where(where)
    .orderBy(desc(operationLogs.createdAt), desc(operationLogs.id))
    .limit(pageSize)
    .offset((page - 1) * pageSize)) as LogListItem[]

  const counted = await db.select({ n: sql<number>`count(*)` }).from(operationLogs).where(where)
  const total = Number(counted[0]?.n ?? 0)

  // 篩選下拉選項：實際出現過的動作 + 全部帳號（僅 id/username/displayName，不涉及敏感欄位）
  const actionRows = await db
    .select({ action: operationLogs.action })
    .from(operationLogs)
    .groupBy(operationLogs.action)
    .orderBy(operationLogs.action)
  const actions = actionRows.map(row => row.action)

  const operators = await db
    .select({ id: users.id, username: users.username, displayName: users.displayName })
    .from(users)
    .orderBy(users.username)

  return { items, total, page, pageSize, actions, operators }
}
