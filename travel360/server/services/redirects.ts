/**
 * 重定向管理（`redirects` 表）。
 *
 * 用途：
 * - 後台人工維護舊 URL → 新 URL 的 301/302（`origin='manual'`）
 * - 發布管線在 slug 變更時自動寫入（`origin='auto'`，見 publish.ts）
 *
 * 校驗規則（對應 docs/CMS技术方案.md §7.6）：
 * - 源路徑必須以 `/` 開頭、不含 query / hash、不能是系統保留前綴、不能是根路徑
 * - 不能與現有已發佈內容（pages / destinations / guides 的 published_slug）衝突
 * - 源路徑不能已存在另一條記錄、不能等於目標、不能成環（沿鏈最多 5 跳）
 *
 * 前台由 server/middleware/redirects.ts 讀取「已啟用」記錄並回 301/302；
 * 為避免每個請求都查庫，這裡提供 5 秒進程內快取的 getEnabledRedirectMap()。
 */

import { and, desc, eq, like, or, sql } from 'drizzle-orm'
import { getDb } from '../db/client'
import { destinations, guides, pages, redirects } from '../db/schema'
import { CmsError, type CmsFieldIssue } from './errors'
import { writeAuditLog } from './audit'

export const ALLOWED_STATUS_CODES = [301, 302, 307, 308] as const

/** 系統保留前綴：不能作為重定向來源，否則會攔截內部請求 */
const RESERVED_PREFIXES = [
  '/api',
  '/admin',
  '/_nuxt',
  '/_ipx',
  '/__nuxt',
  '/media',
  '/images',
  '/assets',
  '/.well-known'
]

const EXTERNAL_RE = /^https?:\/\//i

export interface RedirectInput {
  sourcePath: string
  targetPath: string
  statusCode?: number
  note?: string
  enabled?: boolean
}

export interface RedirectItem {
  id: number
  sourcePath: string
  targetPath: string
  statusCode: number
  note: string | null
  origin: string
  enabled: boolean
  createdAt: Date
}

export interface RedirectMapEntry {
  targetPath: string
  statusCode: number
}

/** 去掉 query / hash、補前導斜線、去掉尾斜線的請求路徑（中間件與比對共用） */
export function normalizePath(path: string): string {
  let p = (path || '').split('?')[0]!.split('#')[0]!.trim()
  if (!p.startsWith('/')) p = `/${p}`
  p = p.replace(/\/+$/, '')
  return p || '/'
}

function isExternal(value: string): boolean {
  return EXTERNAL_RE.test(value)
}

function isDupError(err: unknown): boolean {
  const e = err as { code?: string; cause?: { code?: string } }
  return e?.code === 'ER_DUP_ENTRY' || e?.cause?.code === 'ER_DUP_ENTRY'
}

// ---------------------------------------------------------------------------
// 校驗
// ---------------------------------------------------------------------------

function checkSource(rawSource: string, source: string, issues: CmsFieldIssue[]): void {
  if (!rawSource) {
    issues.push({ level: 'error', field: 'sourcePath', message: '源路徑不能為空' })
    return
  }
  if (!rawSource.startsWith('/')) {
    issues.push({ level: 'error', field: 'sourcePath', message: '源路徑必須以 / 開頭' })
  }
  if (rawSource.startsWith('//')) {
    issues.push({ level: 'error', field: 'sourcePath', message: '源路徑不能以 // 開頭' })
  }
  if (rawSource.includes('?') || rawSource.includes('#')) {
    issues.push({ level: 'error', field: 'sourcePath', message: '源路徑不能帶 query（?）或锚點（#）' })
  }
  if (/\s/.test(rawSource)) {
    issues.push({ level: 'error', field: 'sourcePath', message: '源路徑不能包含空格' })
  }
  if (source === '/') {
    issues.push({ level: 'error', field: 'sourcePath', message: '不能把首頁（/）設為重定向來源' })
  }
  if (RESERVED_PREFIXES.some(prefix => source === prefix || source.startsWith(`${prefix}/`))) {
    issues.push({ level: 'error', field: 'sourcePath', message: `「${source}」是系統保留路徑，不能作為重定向來源` })
  }
}

function checkTarget(rawTarget: string, target: string, issues: CmsFieldIssue[]): void {
  if (!rawTarget) {
    issues.push({ level: 'error', field: 'targetPath', message: '目標路徑不能為空' })
    return
  }
  if (!target.startsWith('/') && !isExternal(rawTarget)) {
    issues.push({ level: 'error', field: 'targetPath', message: '目標必須以 / 開頭（站內）或以 http://、https:// 開頭（站外）' })
    return
  }
  if (!isExternal(rawTarget) && (rawTarget.includes('?') || rawTarget.includes('#'))) {
    issues.push({ level: 'error', field: 'targetPath', message: '站內目標不能帶 query（?）或锚點（#）' })
  }
}

function checkStatus(code: number | undefined, issues: CmsFieldIssue[]): void {
  if (code === undefined) return
  if (!(ALLOWED_STATUS_CODES as readonly number[]).includes(code)) {
    issues.push({ level: 'error', field: 'statusCode', message: '狀態碼只能是 301 / 302 / 307 / 308' })
  }
}

/** 源路徑是否與某條已發佈內容的對外路徑相同 */
async function conflictsWithPublished(source: string): Promise<string | null> {
  const db = getDb()
  if (source.startsWith('/destination/')) {
    const slug = source.slice('/destination/'.length)
    const rows = await db
      .select({ id: destinations.id })
      .from(destinations)
      .where(and(eq(destinations.publishedSlug, slug), eq(destinations.status, 'published')))
      .limit(1)
    return rows.length ? '目的地專題' : null
  }
  if (source.startsWith('/guide/')) {
    const slug = source.slice('/guide/'.length)
    const rows = await db
      .select({ id: guides.id })
      .from(guides)
      .where(and(eq(guides.publishedSlug, slug), eq(guides.status, 'published')))
      .limit(1)
    return rows.length ? '旅遊攻略' : null
  }
  const slug = source.replace(/^\//, '')
  if (!slug) return null
  const rows = await db
    .select({ id: pages.id })
    .from(pages)
    .where(and(eq(pages.publishedSlug, slug), eq(pages.status, 'published')))
    .limit(1)
  return rows.length ? '頁面' : null
}

/** 從 target 出發沿重定向鏈走訪，若回到 source 則說明會成環 */
async function wouldCycle(source: string, target: string, excludeId?: number): Promise<boolean> {
  if (!target.startsWith('/')) return false
  const rows = await getDb().select().from(redirects).where(eq(redirects.enabled, true))
  const map = new Map<string, string>()
  for (const row of rows) {
    if (excludeId !== undefined && row.id === excludeId) continue
    map.set(normalizePath(row.sourcePath), normalizePath(row.targetPath))
  }
  let cursor = target
  for (let hop = 0; hop < 5; hop++) {
    if (cursor === source) return true
    const next = map.get(cursor)
    if (!next) return false
    cursor = next
  }
  // 5 跳仍未結束：保守視為可能成環
  return map.has(cursor)
}

async function validate(input: RedirectInput, excludeId?: number): Promise<CmsFieldIssue[]> {
  const issues: CmsFieldIssue[] = []
  const rawSource = String(input.sourcePath ?? '').trim()
  const rawTarget = String(input.targetPath ?? '').trim()
  const source = normalizePath(rawSource)
  const target = isExternal(rawTarget) ? rawTarget : normalizePath(rawTarget)

  checkSource(rawSource, source, issues)
  checkTarget(rawTarget, target, issues)
  checkStatus(input.statusCode, issues)

  if (issues.length) return issues

  if (source === target) {
    issues.push({ level: 'error', field: 'targetPath', message: '目標路徑不能與源路徑相同' })
    return issues
  }

  const dup = await getDb()
    .select({ id: redirects.id })
    .from(redirects)
    .where(eq(redirects.sourcePath, source))
    .limit(1)
  if (dup[0] && dup[0].id !== excludeId) {
    issues.push({ level: 'error', field: 'sourcePath', message: '此源路徑已存在另一條重定向' })
    return issues
  }

  const conflict = await conflictsWithPublished(source)
  if (conflict) {
    issues.push({ level: 'error', field: 'sourcePath', message: `此路徑已被現有的${conflict}使用，無需重定向` })
    return issues
  }

  if (await wouldCycle(source, target, excludeId)) {
    issues.push({ level: 'error', field: 'targetPath', message: '此設定會造成重定向循環（最多允許 5 跳）' })
  }

  return issues
}

// ---------------------------------------------------------------------------
// 讀
// ---------------------------------------------------------------------------

export async function listRedirects(input: {
  q?: string
  enabled?: boolean
  page?: number
  pageSize?: number
}): Promise<{ items: RedirectItem[]; total: number; page: number; pageSize: number }> {
  const db = getDb()
  const conds = []
  if (input.q) {
    const kw = `%${input.q.replace(/[\\%_]/g, '\\$&')}%`
    conds.push(or(like(redirects.sourcePath, kw), like(redirects.targetPath, kw)))
  }
  if (typeof input.enabled === 'boolean') conds.push(eq(redirects.enabled, input.enabled))
  const where = conds.length ? and(...conds) : undefined

  const page = Math.max(1, input.page ?? 1)
  const pageSize = Math.min(100, Math.max(1, input.pageSize ?? 50))

  const rows = (await db
    .select()
    .from(redirects)
    .where(where)
    .orderBy(desc(redirects.id))
    .limit(pageSize)
    .offset((page - 1) * pageSize)) as RedirectItem[]
  const counted = (await db.select({ n: sql<number>`count(*)` }).from(redirects).where(where)) as { n: number }[]

  return { items: rows, total: Number(counted[0]?.n ?? 0), page, pageSize }
}

// ---------------------------------------------------------------------------
// 寫
// ---------------------------------------------------------------------------

export async function createRedirect(
  input: RedirectInput,
  userId: string
): Promise<{ id: number; sourcePath: string; targetPath: string }> {
  const issues = await validate(input)
  if (issues.some(i => i.level === 'error')) {
    throw new CmsError(422, 'VALIDATION_FAILED', '重定向校驗未通過', issues)
  }
  const source = normalizePath(input.sourcePath)
  const target = isExternal(input.targetPath) ? input.targetPath.trim() : normalizePath(input.targetPath)

  try {
    const [res] = (await getDb().insert(redirects).values({
      sourcePath: source,
      targetPath: target,
      statusCode: input.statusCode ?? 301,
      note: input.note?.trim() || null,
      origin: 'manual',
      enabled: input.enabled !== false,
      createdBy: userId
    })) as unknown as { insertId: number }[]
    const id = Number(res?.insertId ?? 0)
    clearRedirectCache()
    await writeAuditLog({
      userId,
      action: 'redirect.create',
      domain: 'redirect',
      entityId: String(id),
      after: { sourcePath: source, targetPath: target }
    })
    return { id, sourcePath: source, targetPath: target }
  } catch (err) {
    if (isDupError(err)) throw new CmsError(409, 'DUPLICATE_SOURCE', '此源路徑已存在重定向')
    throw err
  }
}

export async function updateRedirect(
  id: number,
  input: RedirectInput,
  userId: string
): Promise<{ id: number; sourcePath: string; targetPath: string }> {
  const existing = await getDb().select().from(redirects).where(eq(redirects.id, id)).limit(1)
  if (!existing[0]) throw new CmsError(404, 'NOT_FOUND', '重定向不存在')

  const issues = await validate(input, id)
  if (issues.some(i => i.level === 'error')) {
    throw new CmsError(422, 'VALIDATION_FAILED', '重定向校驗未通過', issues)
  }
  const source = normalizePath(input.sourcePath)
  const target = isExternal(input.targetPath) ? input.targetPath.trim() : normalizePath(input.targetPath)

  try {
    await getDb()
      .update(redirects)
      .set({
        sourcePath: source,
        targetPath: target,
        statusCode: input.statusCode ?? existing[0].statusCode,
        note: input.note?.trim() || null,
        enabled: input.enabled !== false
      })
      .where(eq(redirects.id, id))
  } catch (err) {
    if (isDupError(err)) throw new CmsError(409, 'DUPLICATE_SOURCE', '此源路徑已存在重定向')
    throw err
  }

  clearRedirectCache()
  await writeAuditLog({
    userId,
    action: 'redirect.update',
    domain: 'redirect',
    entityId: String(id),
    before: { sourcePath: existing[0].sourcePath, targetPath: existing[0].targetPath },
    after: { sourcePath: source, targetPath: target, enabled: input.enabled !== false }
  })
  return { id, sourcePath: source, targetPath: target }
}

export async function deleteRedirect(id: number, userId: string): Promise<void> {
  const existing = await getDb().select().from(redirects).where(eq(redirects.id, id)).limit(1)
  if (!existing[0]) throw new CmsError(404, 'NOT_FOUND', '重定向不存在')

  await getDb().delete(redirects).where(eq(redirects.id, id))
  clearRedirectCache()
  await writeAuditLog({
    userId,
    action: 'redirect.delete',
    domain: 'redirect',
    entityId: String(id),
    before: { sourcePath: existing[0].sourcePath, targetPath: existing[0].targetPath }
  })
}

// ---------------------------------------------------------------------------
// 前台中間件用的快取映射
// ---------------------------------------------------------------------------

const CACHE_TTL_MS = 5000
let cache: { at: number; map: Map<string, RedirectMapEntry> } | null = null

/** 取「已啟用」的重定向映射（源路徑 → 目標），進程內快取 5 秒 */
export async function getEnabledRedirectMap(): Promise<Map<string, RedirectMapEntry>> {
  if (cache && Date.now() - cache.at < CACHE_TTL_MS) return cache.map

  const rows = await getDb().select().from(redirects).where(eq(redirects.enabled, true))
  const map = new Map<string, RedirectMapEntry>()
  for (const row of rows) {
    map.set(normalizePath(row.sourcePath), { targetPath: row.targetPath, statusCode: row.statusCode })
  }
  cache = { at: Date.now(), map }
  return map
}

/** 手動失效快取（新增 / 修改 / 刪除後調用） */
export function clearRedirectCache(): void {
  cache = null
}
