/**
 * 分行（branches）前台讀取。
 *
 * 前台只讀「已發佈」快照；帶 ?preview=1 的登入管理員改讀 draft。
 * 庫裡沒有可用的分行時返回 null，由前台回退到內建分行（app/data/branches.ts）。
 *
 * 規則（方案 §7.6）：
 *   - 按 sort 升序、code 升序輸出
 *   - enabled=false 的分行不輸出
 *   - tel: 連結由 shared/cms/branches 的 branchTelHref 統一生成（8 位香港號碼校驗）
 */

import { and, asc, eq, isNull } from 'drizzle-orm'
import { getDb } from '../db/client'
import { branches } from '../db/schema'
import { branchTelHref } from '../../shared/cms/branches'

export interface ResolvedBranch {
  id: string
  code: string
  name: string
  image: string
  imageAlt: string
  address: string
  /** 電話顯示文案 */
  phone: string
  /** 可直接用於 href 的 tel: 連結；號碼不合法時為空字串 */
  tel: string
  fax: string
  area: string
  flagship: boolean
  mapUrl: string
}

function asString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

export async function readBranches(useDraft = false): Promise<ResolvedBranch[] | null> {
  const conditions = [isNull(branches.archivedAt)]
  if (!useDraft) conditions.push(eq(branches.status, 'published'))

  const rows = await getDb()
    .select()
    .from(branches)
    .where(and(...conditions))
    .orderBy(asc(branches.sort), asc(branches.code))

  if (!rows.length) return null

  const list: ResolvedBranch[] = []
  for (const row of rows) {
    const source = useDraft ? row.draft : row.published
    if (!source || typeof source !== 'object' || Array.isArray(source)) continue
    const doc = source as Record<string, unknown>
    if (doc.enabled === false) continue

    const name = asString(doc.name)
    if (!name) continue

    list.push({
      id: row.id,
      code: row.code,
      name,
      image: asString(doc.image),
      imageAlt: asString(doc.imageAlt),
      address: asString(doc.address),
      phone: asString(doc.phone),
      tel: branchTelHref(doc),
      fax: asString(doc.fax),
      area: asString(doc.area),
      flagship: doc.flagship === true,
      mapUrl: asString(doc.mapUrl)
    })
  }

  return list.length ? list : null
}
