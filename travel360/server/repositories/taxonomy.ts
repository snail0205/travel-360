/**
 * 分類字典與映射維護（方案 §7.3）：taxonomies + product_type_mappings。
 *
 * - taxonomies：網站分類（website_category）、服務標籤（service_tag）、目的地標籤（destination_tag）、
 *   攻略標籤（guide_tag）；後台可維護，未啟用的標籤不進前台。
 * - product_type_mappings：把老系統的產品類型（source_value）人工映射到網站分類 key；
 *   未映射的產品在後台標「未映射」，不進前台分類列表。
 *
 * 這兩張表屬於「字典 / 系統配置」，非內容實體，不進 draft/published 雙快照，改動即時生效。
 */

import { and, asc, eq, sql } from 'drizzle-orm'
import { getDb } from '../db/client'
import { productTypeMappings, taxonomies, tourMarketingTags, tours } from '../db/schema'
import { CmsError } from '../services/errors'
import { writeAuditLog } from '../services/audit'

export const TAXONOMY_TYPES = ['website_category', 'service_tag', 'destination_tag', 'guide_tag'] as const
export type TaxonomyType = (typeof TAXONOMY_TYPES)[number]

export const TAXONOMY_TYPE_LABELS: Record<TaxonomyType, string> = {
  website_category: '網站分類',
  service_tag: '服務標籤',
  destination_tag: '目的地標籤',
  guide_tag: '攻略標籤'
}

export function isTaxonomyType(value: string): value is TaxonomyType {
  return (TAXONOMY_TYPES as readonly string[]).includes(value)
}

export interface TaxonomyRow {
  id: string
  type: string
  key: string
  name: string
  nameEn: string | null
  sort: number
  enabled: boolean
  /** 被多少個旅行團引用（僅服務 / 目的地標籤會 > 0） */
  tourCount: number
}

export async function listTaxonomies(type?: string): Promise<TaxonomyRow[]> {
  const db = getDb()
  const conds = []
  if (type) {
    if (!isTaxonomyType(type)) throw new CmsError(400, 'INVALID_TYPE', '未知的標籤類型')
    conds.push(eq(taxonomies.type, type))
  }

  const [rows, usage] = await Promise.all([
    db
      .select()
      .from(taxonomies)
      .where(conds.length ? and(...conds) : undefined)
      .orderBy(asc(taxonomies.type), asc(taxonomies.sort), asc(taxonomies.name)),
    db
      .select({ tagId: tourMarketingTags.tagId, n: sql<number>`count(*)` })
      .from(tourMarketingTags)
      .groupBy(tourMarketingTags.tagId)
  ])
  const usageMap = new Map(usage.map(u => [u.tagId, Number(u.n)]))

  return rows.map(row => ({
    id: row.id,
    type: row.type,
    key: row.key,
    name: row.name,
    nameEn: row.nameEn,
    sort: row.sort,
    enabled: row.enabled,
    tourCount: usageMap.get(row.id) ?? 0
  }))
}

export interface TaxonomyInput {
  type?: string
  key: string
  name: string
  nameEn?: string | null
  sort?: number
  enabled?: boolean
}

const KEY_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

function normalizeKey(key: string): string {
  const k = key.trim().toLowerCase()
  if (!KEY_RE.test(k)) {
    throw new CmsError(400, 'INVALID_KEY', '標籤 key 只能使用小寫字母、數字與連字號', [
      { level: 'error', field: 'key', message: '只能使用小寫字母、數字與連字號（-）' }
    ])
  }
  return k
}

export async function createTaxonomy(input: TaxonomyInput, userId: string): Promise<TaxonomyRow> {
  const type = input.type ?? ''
  if (!isTaxonomyType(type)) throw new CmsError(400, 'INVALID_TYPE', '請選擇有效的標籤類型')
  const key = normalizeKey(input.key)
  const name = input.name.trim()
  if (!name) throw new CmsError(400, 'INVALID_NAME', '名稱不能為空', [
    { level: 'error', field: 'name', message: '名稱不能為空' }
  ])

  const db = getDb()
  const dup = await db
    .select({ id: taxonomies.id })
    .from(taxonomies)
    .where(and(eq(taxonomies.type, type), eq(taxonomies.key, key)))
    .limit(1)
  if (dup[0]) throw new CmsError(409, 'DUPLICATE_KEY', '同一類型下 key 已存在', [
    { level: 'error', field: 'key', message: `「${key}」已存在` }
  ])

  const id = crypto.randomUUID()
  const now = new Date()
  await db.insert(taxonomies).values({
    id,
    type,
    key,
    name: name.slice(0, 128),
    nameEn: input.nameEn?.trim() || null,
    sort: Number.isFinite(input.sort) ? Math.trunc(input.sort as number) : 0,
    enabled: input.enabled !== false,
    createdAt: now,
    updatedAt: now
  })
  await writeAuditLog({ userId, action: 'taxonomy.create', domain: 'taxonomy', entityId: id, after: { type, key, name } })

  const rows = await listTaxonomies(type)
  return rows.find(r => r.id === id)!
}

export async function updateTaxonomy(id: string, input: Partial<TaxonomyInput>, userId: string): Promise<TaxonomyRow> {
  const db = getDb()
  const existing = await db.select().from(taxonomies).where(eq(taxonomies.id, id)).limit(1)
  const row = existing[0]
  if (!row) throw new CmsError(404, 'NOT_FOUND', '標籤不存在')

  const set: Partial<typeof taxonomies.$inferInsert> = { updatedAt: new Date() }
  if (input.key !== undefined) set.key = normalizeKey(input.key)
  if (input.name !== undefined) {
    const name = input.name.trim()
    if (!name) throw new CmsError(400, 'INVALID_NAME', '名稱不能為空', [
      { level: 'error', field: 'name', message: '名稱不能為空' }
    ])
    set.name = name.slice(0, 128)
  }
  if (input.nameEn !== undefined) set.nameEn = input.nameEn?.trim() || null
  if (input.sort !== undefined && Number.isFinite(input.sort)) set.sort = Math.trunc(input.sort)
  if (input.enabled !== undefined) set.enabled = input.enabled

  if (set.key && set.key !== row.key) {
    const dup = await db
      .select({ id: taxonomies.id })
      .from(taxonomies)
      .where(and(eq(taxonomies.type, row.type), eq(taxonomies.key, set.key)))
      .limit(1)
    if (dup[0] && dup[0].id !== id) throw new CmsError(409, 'DUPLICATE_KEY', '同一類型下 key 已存在', [
      { level: 'error', field: 'key', message: `「${set.key}」已存在` }
    ])
  }

  await db.update(taxonomies).set(set).where(eq(taxonomies.id, id))
  await writeAuditLog({ userId, action: 'taxonomy.update', domain: 'taxonomy', entityId: id, before: { key: row.key, name: row.name, enabled: row.enabled }, after: set })

  const rows = await listTaxonomies(row.type)
  return rows.find(r => r.id === id)!
}

export async function deleteTaxonomy(id: string, userId: string): Promise<{ id: string }> {
  const db = getDb()
  const existing = await db.select().from(taxonomies).where(eq(taxonomies.id, id)).limit(1)
  const row = existing[0]
  if (!row) throw new CmsError(404, 'NOT_FOUND', '標籤不存在')

  const used = await db
    .select({ n: sql<number>`count(*)` })
    .from(tourMarketingTags)
    .where(eq(tourMarketingTags.tagId, id))
  if (Number(used[0]?.n ?? 0) > 0) {
    throw new CmsError(409, 'TAG_IN_USE', '此標籤仍被旅行團引用，請先解除引用或改為停用')
  }

  await db.delete(taxonomies).where(eq(taxonomies.id, id))
  await writeAuditLog({ userId, action: 'taxonomy.delete', domain: 'taxonomy', entityId: id, before: { type: row.type, key: row.key, name: row.name } })
  return { id }
}

// ---------------------------------------------------------------------------
// 產品類型 → 網站分類 映射
// ---------------------------------------------------------------------------

export interface MappingRow {
  id: number
  sourceValue: string
  websiteCategoryKey: string
  websiteCategoryName: string | null
  enabled: boolean
  note: string | null
  /** 命中此來源類型的產品數（tours.product_type = source_value） */
  tourCount: number
}

export async function listProductTypeMappings(): Promise<{ items: MappingRow[]; categories: { key: string; name: string }[] }> {
  const db = getDb()
  const [rows, cats, counts] = await Promise.all([
    db.select().from(productTypeMappings).orderBy(asc(productTypeMappings.sourceValue)),
    db
      .select({ key: taxonomies.key, name: taxonomies.name })
      .from(taxonomies)
      .where(and(eq(taxonomies.type, 'website_category'), eq(taxonomies.enabled, true)))
      .orderBy(asc(taxonomies.sort)),
    db
      .select({ productType: tours.productType, n: sql<number>`count(*)` })
      .from(tours)
      .groupBy(tours.productType)
  ])
  const catName = new Map(cats.map(c => [c.key, c.name]))
  const countMap = new Map(counts.map(c => [c.productType ?? '', Number(c.n)]))

  return {
    items: rows.map(row => ({
      id: row.id,
      sourceValue: row.sourceValue,
      websiteCategoryKey: row.websiteCategoryKey,
      websiteCategoryName: catName.get(row.websiteCategoryKey) ?? null,
      enabled: row.enabled,
      note: row.note,
      tourCount: countMap.get(row.sourceValue) ?? 0
    })),
    categories: cats
  }
}

async function assertCategory(key: string): Promise<void> {
  const rows = await getDb()
    .select({ id: taxonomies.id })
    .from(taxonomies)
    .where(and(eq(taxonomies.type, 'website_category'), eq(taxonomies.key, key)))
    .limit(1)
  if (!rows[0]) {
    throw new CmsError(400, 'INVALID_CATEGORY', '網站分類不存在', [
      { level: 'error', field: 'websiteCategoryKey', message: `找不到網站分類「${key}」` }
    ])
  }
}

export interface MappingInput {
  sourceValue: string
  websiteCategoryKey: string
  enabled?: boolean
  note?: string | null
}

export async function createProductTypeMapping(input: MappingInput, userId: string): Promise<MappingRow> {
  const sourceValue = input.sourceValue.trim()
  if (!sourceValue) throw new CmsError(400, 'INVALID_SOURCE', '來源產品類型不能為空', [
    { level: 'error', field: 'sourceValue', message: '來源產品類型不能為空' }
  ])
  await assertCategory(input.websiteCategoryKey)

  const db = getDb()
  const dup = await db
    .select({ id: productTypeMappings.id })
    .from(productTypeMappings)
    .where(eq(productTypeMappings.sourceValue, sourceValue))
    .limit(1)
  if (dup[0]) throw new CmsError(409, 'DUPLICATE_SOURCE', '該來源類型已有映射', [
    { level: 'error', field: 'sourceValue', message: `「${sourceValue}」已存在映射` }
  ])

  const now = new Date()
  await db.insert(productTypeMappings).values({
    sourceValue,
    websiteCategoryKey: input.websiteCategoryKey,
    enabled: input.enabled !== false,
    note: input.note?.trim() || null,
    updatedBy: userId,
    updatedAt: now
  })
  await writeAuditLog({ userId, action: 'mapping.create', domain: 'mapping', entityId: sourceValue, after: input })

  const list = await listProductTypeMappings()
  return list.items.find(r => r.sourceValue === sourceValue)!
}

export async function updateProductTypeMapping(id: number, input: Partial<MappingInput>, userId: string): Promise<MappingRow> {
  const db = getDb()
  const existing = await db.select().from(productTypeMappings).where(eq(productTypeMappings.id, id)).limit(1)
  const row = existing[0]
  if (!row) throw new CmsError(404, 'NOT_FOUND', '映射不存在')

  const set: Partial<typeof productTypeMappings.$inferInsert> = { updatedAt: new Date(), updatedBy: userId }
  if (input.sourceValue !== undefined) {
    const sv = input.sourceValue.trim()
    if (!sv) throw new CmsError(400, 'INVALID_SOURCE', '來源產品類型不能為空', [
      { level: 'error', field: 'sourceValue', message: '來源產品類型不能為空' }
    ])
    set.sourceValue = sv
  }
  if (input.websiteCategoryKey !== undefined) {
    await assertCategory(input.websiteCategoryKey)
    set.websiteCategoryKey = input.websiteCategoryKey
  }
  if (input.enabled !== undefined) set.enabled = input.enabled
  if (input.note !== undefined) set.note = input.note?.trim() || null

  await db.update(productTypeMappings).set(set).where(eq(productTypeMappings.id, id))
  await writeAuditLog({ userId, action: 'mapping.update', domain: 'mapping', entityId: String(id), before: { sourceValue: row.sourceValue, websiteCategoryKey: row.websiteCategoryKey, enabled: row.enabled }, after: set })

  const list = await listProductTypeMappings()
  return list.items.find(r => r.id === id)!
}

export async function deleteProductTypeMapping(id: number, userId: string): Promise<{ id: number }> {
  const db = getDb()
  const existing = await db.select().from(productTypeMappings).where(eq(productTypeMappings.id, id)).limit(1)
  const row = existing[0]
  if (!row) throw new CmsError(404, 'NOT_FOUND', '映射不存在')

  await db.delete(productTypeMappings).where(eq(productTypeMappings.id, id))
  await writeAuditLog({ userId, action: 'mapping.delete', domain: 'mapping', entityId: String(id), before: { sourceValue: row.sourceValue } })
  return { id }
}
