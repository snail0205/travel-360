/**
 * 模組文檔讀取（global / nav / footer / home）。
 *
 * 前台只讀「已發佈」快照（published）；帶 ?preview=1 的登入管理員改讀 draft。
 * 尚未初始化 / 尚未發佈時返回 null，由調用方決定回退（回退預設版面或返回空）。
 */

import { eq } from 'drizzle-orm'
import { getDb } from '../db/client'
import { cmsModules } from '../db/schema'
import type { ModuleKey } from '../services/domains'

export async function readModuleDoc(
  key: ModuleKey,
  useDraft = false
): Promise<Record<string, unknown> | null> {
  const rows = await getDb()
    .select({ draft: cmsModules.draft, published: cmsModules.published })
    .from(cmsModules)
    .where(eq(cmsModules.key, key))
    .limit(1)

  const row = rows[0]
  if (!row) return null

  const doc = useDraft ? row.draft : row.published
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) return null
  return doc as Record<string, unknown>
}
