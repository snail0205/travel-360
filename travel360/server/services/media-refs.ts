/**
 * 媒体引用记录（media_refs）。
 *
 * 作用：
 * 1. 删除素材前检查是否被引用（有引用禁止硬删）
 * 2. 后台「查看引用位置」列出被哪些内容、哪个字段用到
 *
 * 何时重建：内容草稿保存 / 发布 / 撤回时，在同一个事务里调用 rebuildMediaRefs，
 * 把「草稿 + 已发布快照」里出现的媒体 id 合并去重后重写该实体的引用行。
 * 两份都算引用：只要还有一份在用，素材就不能删。
 *
 * 约定：内容文档里媒体的写法是 `{ mediaId: '<uuid>', alt: '...' }`，
 * 或字段名以 MediaId 结尾（如 ogMediaId）、以 MediaIds 结尾的数组。
 * 直接存 `legacy:/images/...` 路径的旧图不进 media_refs（不参与素材库删除保护）。
 */

import { and, eq, inArray } from 'drizzle-orm'
import { media, mediaRefs } from '../db/schema'
import type { Tx } from './cache-tags'

export interface MediaRefHit {
  mediaId: string
  field: string
}

/** 递归扫描文档，找出所有媒体 id 引用（field 为字段路径，超长截到 64 字符） */
export function extractMediaRefs(doc: unknown): MediaRefHit[] {
  const out: MediaRefHit[] = []
  const seen = new Set<string>()

  const push = (mediaId: string, field: string) => {
    const key = `${mediaId}|${field}`
    if (seen.has(key)) return
    seen.add(key)
    out.push({ mediaId, field: field.slice(0, 64) || '$' })
  }

  const walk = (value: unknown, path: string) => {
    if (Array.isArray(value)) {
      value.forEach((item, index) => walk(item, `${path}[${index}]`))
      return
    }
    if (!value || typeof value !== 'object') return
    const obj = value as Record<string, unknown>

    for (const [key, val] of Object.entries(obj)) {
      const childPath = path ? `${path}.${key}` : key

      if (key === 'mediaId' && typeof val === 'string' && val) {
        push(val, path || 'mediaId')
        continue
      }
      if (key.endsWith('MediaId') && typeof val === 'string' && val) {
        push(val, childPath)
        continue
      }
      if (key.endsWith('MediaIds') && Array.isArray(val)) {
        val.forEach((id, index) => {
          if (typeof id === 'string' && id) push(id, `${childPath}[${index}]`)
        })
        continue
      }
      walk(val, childPath)
    }
  }

  walk(doc, '')
  return out
}

/**
 * 重写某个实体的媒体引用。docs 通常传 [draft, published]，两者取并集。
 * 必须在调用方事务内执行（保证与内容写入同生共死）。
 */
export async function rebuildMediaRefs(
  tx: Tx,
  domain: string,
  entityId: string,
  docs: unknown[]
): Promise<void> {
  await tx.delete(mediaRefs).where(and(eq(mediaRefs.domain, domain), eq(mediaRefs.entityId, entityId)))

  const hits = new Map<string, MediaRefHit>()
  for (const doc of docs) {
    if (!doc) continue
    for (const hit of extractMediaRefs(doc)) {
      hits.set(`${hit.mediaId}|${hit.field}`, hit)
    }
  }
  if (!hits.size) return

  // 只登记真实存在于 media 表的 id，避免脏数据卡住引用表
  const ids = [...new Set([...hits.values()].map(h => h.mediaId))]
  const existing = await tx.select({ id: media.id }).from(media).where(inArray(media.id, ids))
  const valid = new Set(existing.map(r => r.id))

  const rows = [...hits.values()]
    .filter(h => valid.has(h.mediaId))
    .map(h => ({ mediaId: h.mediaId, domain, entityId, field: h.field }))
  if (rows.length) await tx.insert(mediaRefs).values(rows)
}
