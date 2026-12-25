/**
 * 缓存标签版本号（cache_tags 表）：发布/撤回/同步时在事务内 +1，
 * 前台公开接口的缓存 key 带上对应标签的版本号，从而实现「精准失效」。
 *
 * 为什么不用 Redis：单实例部署，进程内 Map 缓存标签版本（TTL 5 秒）+ 数据库兜底即可，
 * 与母公司技术栈保持一致。
 *
 * 关键约定：
 * - bumpCacheTags 必须在业务事务里调用（与 published 快照同生共死）
 * - bump 之后清空本地版本缓存，让同一进程的下一次读立刻拿到新版本
 */

import { eq, inArray, sql } from 'drizzle-orm'
import { getDb, type Db } from '../db/client'
import { cacheTags } from '../db/schema'

/** 事务对象类型：从 db.transaction 的回调参数推导，避免手写泛型 */
export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0]

const TTL_MS = 5000
const memory = new Map<string, { version: number; at: number }>()

/** 在事务内把若干标签版本号 +1（不存在则插入 version=1） */
export async function bumpCacheTags(tx: Tx, tags: string[]): Promise<string[]> {
  const unique = [...new Set(tags.filter(Boolean))]
  if (!unique.length) return []

  const now = new Date()
  await tx
    .insert(cacheTags)
    .values(unique.map(tag => ({ tag, version: 1, updatedAt: now })))
    .onDuplicateKeyUpdate({
      set: { version: sql`${cacheTags.version} + 1`, updatedAt: now }
    })

  // 本进程内的缓存立即作废；多实例部署时其他实例最多等 TTL（5 秒）
  for (const tag of unique) memory.delete(tag)
  return unique
}

/** 读某个标签的当前版本号（进程内缓存 5 秒，查不到视为 0） */
export async function getCacheTagVersion(tag: string): Promise<number> {
  const cached = memory.get(tag)
  if (cached && Date.now() - cached.at < TTL_MS) return cached.version

  const rows = await getDb()
    .select({ version: cacheTags.version })
    .from(cacheTags)
    .where(eq(cacheTags.tag, tag))
    .limit(1)
  const version = rows[0]?.version ?? 0
  memory.set(tag, { version, at: Date.now() })
  return version
}

/** 批量读多个标签版本（用于拼缓存 key，例如 `${v('home')}:${v('global')}`） */
export async function getCacheTagVersions(tags: string[]): Promise<Record<string, number>> {
  const unique = [...new Set(tags)]
  const result: Record<string, number> = {}
  const missing: string[] = []

  const now = Date.now()
  for (const tag of unique) {
    const cached = memory.get(tag)
    if (cached && now - cached.at < TTL_MS) result[tag] = cached.version
    else missing.push(tag)
  }

  if (missing.length) {
    const rows = await getDb()
      .select({ tag: cacheTags.tag, version: cacheTags.version })
      .from(cacheTags)
      .where(inArray(cacheTags.tag, missing))
    const found = new Map(rows.map(r => [r.tag, r.version]))
    for (const tag of missing) {
      const version = found.get(tag) ?? 0
      result[tag] = version
      memory.set(tag, { version, at: now })
    }
  }

  return result
}

/** 手动清空进程内缓存（测试 / 排障用） */
export function clearCacheTagMemory(tag?: string): void {
  if (tag) memory.delete(tag)
  else memory.clear()
}
