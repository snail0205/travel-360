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
import { getDb } from '../db/client'
import { operationLogs } from '../db/schema'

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
