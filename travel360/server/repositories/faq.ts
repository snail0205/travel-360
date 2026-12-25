/**
 * FAQ（faq_groups）前台讀取。
 *
 * 前台只讀「已發佈」快照（status='published' 的 published 文檔）；帶 ?preview=1 的登入
 * 管理員改讀 draft。庫裡沒有任何可用分組時返回 null，由前台回退到內建問答
 * （app/data/faqs.ts），確保 /faq 等頁面任何時候都有內容可渲染。
 *
 * 規則（方案 §7.6）：
 *   - 分組按 sort 升序、code 升序輸出
 *   - 分組層級 enabled=false → 整組不輸出（所有引用位置都不顯示）
 *   - 題目層級 enabled=false → 該題不輸出
 *   - scope 精確匹配：all 只給 /faq、rail 只給高鐵頁、tour 只給產品詳情頁
 */

import { and, asc, eq, isNull } from 'drizzle-orm'
import { getDb } from '../db/client'
import { faqGroups } from '../db/schema'

export interface ResolvedFaqItem {
  q: string
  a: string[]
}

export interface ResolvedFaqGroup {
  id: string
  code: string
  category: string
  scope: string
  items: ResolvedFaqItem[]
}

function asString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

/** 把後台可能存成字串或陣列的答案統一為 string[] */
function toAnswerLines(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.filter((v): v is string => typeof v === 'string').map(v => v.trim()).filter(Boolean)
  }
  if (typeof value === 'string') {
    return value.split('\n').map(v => v.trim()).filter(Boolean)
  }
  return []
}

export async function readFaqGroups(scope?: string, useDraft = false): Promise<ResolvedFaqGroup[] | null> {
  const conditions = [isNull(faqGroups.archivedAt)]
  if (!useDraft) conditions.push(eq(faqGroups.status, 'published'))
  if (scope) conditions.push(eq(faqGroups.scope, scope))

  const rows = await getDb()
    .select()
    .from(faqGroups)
    .where(and(...conditions))
    .orderBy(asc(faqGroups.sort), asc(faqGroups.code))

  if (!rows.length) return null

  const groups: ResolvedFaqGroup[] = []
  for (const row of rows) {
    const source = useDraft ? row.draft : row.published
    if (!source || typeof source !== 'object' || Array.isArray(source)) continue
    const doc = source as Record<string, unknown>
    if (doc.enabled === false) continue

    const rawItems = Array.isArray(doc.items) ? doc.items : []
    const items = rawItems
      .map((raw, index) => {
        const item = (raw ?? {}) as Record<string, unknown>
        const sort = typeof item.sort === 'number' && Number.isFinite(item.sort) ? item.sort : index
        return {
          sort,
          index,
          enabled: item.enabled !== false,
          q: asString(item.q),
          a: toAnswerLines(item.a)
        }
      })
      .filter(item => item.enabled && item.q && item.a.length > 0)
      .sort((a, b) => a.sort - b.sort || a.index - b.index)
      .map(({ q, a }) => ({ q, a }))

    if (!items.length) continue

    groups.push({
      id: row.id,
      code: row.code,
      category: asString(doc.category),
      scope: row.scope,
      items
    })
  }

  return groups.length ? groups : null
}
