/**
 * 内容草稿 / 发布 / 撤回（6 类内容实体 + 4 个模块配置共用一套流程）。
 *
 * 核心规则（对应 docs/CMS技术方案.md §6）：
 * - 保存草稿：必须带当前 version 做乐观锁（WHERE id=? AND version=?），
 *   affectedRows=0 → 404 或 409 VERSION_CONFLICT；成功后 version+1。
 * - 发布：单事务内完成「校验 → 写 published 快照 → 写 publish_revisions →
 *   自动 301 → 缓存标签 +1」；对「已发布且草稿未变」的重复调用幂等返回。
 * - 撤回：status 改回 draft，保留 published 快照（前台按 status='published' 过滤），
 *   写一条 action='retract' 的 revision，并失效缓存标签。
 * - 模块（global/nav/footer/home）：没有 status 列，撤回 = published 置空。
 */

import { randomUUID } from 'node:crypto'
import { and, desc, eq, getTableColumns, isNull, ne, or, sql } from 'drizzle-orm'
import { getDb } from '../db/client'
import { cmsModules, mediaRefs, publishRevisions, redirects } from '../db/schema'
import { bumpCacheTags, type Tx } from './cache-tags'
import { ENTITY_DOMAINS, MODULE_LABELS, MODULE_CACHE_TAGS, type EntityType, type ModuleKey } from './domains'
import { CmsError } from './errors'
import { hasBlockingErrors, validateContent, type ValidationIssue } from './validation'
import { writeAuditLog } from './audit'
import { rebuildMediaRefs } from './media-refs'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>

function assertPlainObject(value: unknown, label = '草稿內容'): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new CmsError(400, 'INVALID_DRAFT', `${label}必須是 JSON 物件`)
  }
  return value as Record<string, unknown>
}

/** 稳定序列化：对象 key 排序后比较，用于判断草稿与已发布快照是否一致 */
function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null'
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`
  const obj = value as Record<string, unknown>
  return `{${Object.keys(obj)
    .sort()
    .map(k => `${JSON.stringify(k)}:${stableStringify(obj[k])}`)
    .join(',')}}`
}

function deepEqual(a: unknown, b: unknown): boolean {
  return stableStringify(a) === stableStringify(b)
}

function isDuplicateError(err: unknown): boolean {
  const e = err as { code?: string; cause?: { code?: string } }
  return e?.code === 'ER_DUP_ENTRY' || e?.cause?.code === 'ER_DUP_ENTRY'
}

/** 领域文档规范化：统一在新建 / 保存 / 发布前调用（目前用于 pages 的受控富文本清洗） */
function normalizeForDomain(type: EntityType, doc: Record<string, unknown>): Record<string, unknown> {
  const fn = ENTITY_DOMAINS[type].normalizeDraft
  return fn ? fn(doc) : doc
}

// ---------------------------------------------------------------------------
// 读
// ---------------------------------------------------------------------------

export async function getEntity(type: EntityType, id: string): Promise<Row | null> {
  const table = ENTITY_DOMAINS[type].table
  const cols = getTableColumns(table)
  const rows = (await getDb().select().from(table).where(eq(cols.id, id)).limit(1)) as Row[]
  return rows[0] ?? null
}

export interface EntityListInput {
  type: EntityType
  status?: string
  q?: string
  page?: number
  pageSize?: number
}

export async function listEntities(input: EntityListInput) {
  const domain = ENTITY_DOMAINS[input.type]
  const table = domain.table
  const cols = getTableColumns(table)

  const conds: Row[] = [isNull(cols.archivedAt)]
  if (input.status) conds.push(eq(cols.status, input.status))
  if (input.q) {
    // 标题字段在 draft JSON 里，用 JSON_UNQUOTE 取出来做 LIKE（数据量小，可接受）；
    // 标题字段来自 ENTITY_DOMAINS 常量，不是用户输入，无注入风险
    const kw = `%${input.q.replace(/[\\%_]/g, '\\$&')}%`
    conds.push(
      sql`(JSON_UNQUOTE(JSON_EXTRACT(${cols.draft}, ${'$.' + domain.titleField})) LIKE ${kw}
        OR JSON_UNQUOTE(JSON_EXTRACT(${cols.draft}, '$.slug')) LIKE ${kw})`
    )
  }
  const where = and(...conds)

  const page = Math.max(1, input.page ?? 1)
  const pageSize = Math.min(100, Math.max(1, input.pageSize ?? 20))

  const db = getDb()
  const rows = (await db
    .select()
    .from(table)
    .where(where)
    .orderBy(desc(cols.updatedAt))
    .limit(pageSize)
    .offset((page - 1) * pageSize)) as Row[]
  const counted = (await db.select({ n: sql<number>`count(*)` }).from(table).where(where)) as { n: number }[]
  const total = Number(counted[0]?.n ?? 0)

  const items = rows.map(row => {
    const doc = (row.draft ?? {}) as Record<string, unknown>
    const title = doc[domain.titleField]
    const publishedSlug = (row.publishedSlug as string | null) ?? null
    return {
      id: row.id as string,
      status: row.status as string,
      version: row.version as number,
      title: typeof title === 'string' ? title : '',
      slug: (row.slug as string | null) ?? null,
      publishedSlug,
      // 前台可訪問路徑：只有「已發佈 + 該類型有對外 slug」才有值，方便後台直接連到前台頁面
      path:
        row.status === 'published' && domain.hasPublishedSlug && publishedSlug
          ? `${domain.pathPrefix}${publishedSlug}`
          : null,
      code: (row.code as string | null) ?? null,
      // 模板（僅 pages 有此索引列，其他類型為 undefined → null）
      template: (row.template as string | null) ?? null,
      // 顯示位置（僅 faq-groups 有此索引列，其他類型為 undefined → null）
      scope: (row.scope as string | null) ?? null,
      createdAt: row.createdAt as Date,
      updatedAt: row.updatedAt as Date,
      publishedAt: (row.publishedAt as Date | null) ?? null
    }
  })

  return { items, total, page, pageSize }
}

// ---------------------------------------------------------------------------
// 草稿：新建 / 保存
// ---------------------------------------------------------------------------

async function assertSlugAvailable(type: EntityType, excludeId: string | null, slug: string): Promise<void> {
  const domain = ENTITY_DOMAINS[type]
  if (!domain.hasPublishedSlug) return
  const table = domain.table
  const cols = getTableColumns(table)
  const conds: Row[] = [
    isNull(cols.archivedAt),
    or(eq(cols.slug, slug), eq(cols.publishedSlug, slug))
  ]
  if (excludeId) conds.push(ne(cols.id, excludeId))
  const rows = (await getDb().select({ id: cols.id }).from(table).where(and(...conds)).limit(1)) as { id: string }[]
  if (rows.length) {
    throw new CmsError(409, 'SLUG_TAKEN', `slug「${slug}」已被其他內容使用`, [
      { level: 'error', field: 'slug', message: `slug「${slug}」已被其他內容使用` }
    ])
  }
}

export async function createEntityDraft(input: {
  type: EntityType
  draft: unknown
  userId: string
}): Promise<{ id: string; version: number }> {
  const domain = ENTITY_DOMAINS[input.type]
  const doc = normalizeForDomain(input.type, assertPlainObject(input.draft))
  const index = domain.indexColumns(doc)

  const missing = domain.requiredIndex.filter(key => index[key] === undefined || index[key] === '')
  if (missing.length) {
    throw new CmsError(400, 'MISSING_FIELD', `缺少必填欄位：${missing.join('、')}`)
  }
  if (typeof index.slug === 'string') {
    await assertSlugAvailable(input.type, null, index.slug)
  }

  const id = randomUUID()
  const now = new Date()
  const table = domain.table
  try {
    await getDb().transaction(async (tx) => {
      await tx.insert(table).values({
        id,
        ...index,
        draft: doc,
        version: 1,
        status: 'draft',
        createdAt: now,
        createdBy: input.userId,
        updatedAt: now,
        updatedBy: input.userId
      })
      await rebuildMediaRefs(tx, input.type, id, [doc])
    })
  } catch (err) {
    // 唯一索引冲突：pages.code / faq_groups.code / branches.code
    if (isDuplicateError(err)) {
      throw new CmsError(409, 'DUPLICATE_KEY', '已存在相同代碼的記錄')
    }
    throw err
  }

  await writeAuditLog({
    userId: input.userId,
    action: 'content.create',
    domain: input.type,
    entityId: id
  })
  return { id, version: 1 }
}

export async function saveEntityDraft(input: {
  type: EntityType
  id: string
  version: number
  draft: unknown
  userId: string
}): Promise<{ id: string; version: number; updatedAt: Date }> {
  const domain = ENTITY_DOMAINS[input.type]
  const doc = normalizeForDomain(input.type, assertPlainObject(input.draft))

  if (typeof doc.slug === 'string' && doc.slug) {
    await assertSlugAvailable(input.type, input.id, doc.slug)
  }

  const index = domain.indexColumns(doc)
  const table = domain.table
  const cols = getTableColumns(table)
  const now = new Date()

  const saved = await getDb().transaction(async (tx) => {
    const [result] = (await tx
      .update(table)
      .set({
        draft: doc,
        ...index,
        version: sql`${cols.version} + 1`,
        updatedAt: now,
        updatedBy: input.userId
      })
      .where(and(eq(cols.id, input.id), eq(cols.version, input.version)))) as Row[]
    if (!result || result.affectedRows === 0) return false

    // 媒体引用 = 草稿 + 已发布快照的并集（已发布内容仍引用着的素材同样受保护）
    const rows = (await tx
      .select({ published: cols.published })
      .from(table)
      .where(eq(cols.id, input.id))
      .limit(1)) as { published: unknown }[]
    await rebuildMediaRefs(tx, input.type, input.id, [doc, rows[0]?.published])
    return true
  })

  if (!saved) {
    const existing = await getEntity(input.type, input.id)
    if (!existing) throw new CmsError(404, 'NOT_FOUND', '內容不存在')
    throw new CmsError(409, 'VERSION_CONFLICT', '他人已更新，請刷新後重新編輯')
  }

  await writeAuditLog({
    userId: input.userId,
    action: 'content.save_draft',
    domain: input.type,
    entityId: input.id,
    after: { version: input.version + 1 }
  })
  return { id: input.id, version: input.version + 1, updatedAt: now }
}

// ---------------------------------------------------------------------------
// 发布 / 撤回（实体）
// ---------------------------------------------------------------------------

export interface PublishResult {
  id: string
  status: 'published'
  version: number
  publishedAt: Date | null
  invalidatedTags: string[]
  unchanged: boolean
  warnings: ValidationIssue[]
  redirect?: { from: string; to: string } | null
}

/** 自动 301：slug 变更时写入 redirects，并做「压平跳转链」与「占用新路径的旧重定向停用」 */
async function upsertAutoRedirect(tx: Tx, from: string, to: string): Promise<{ from: string; to: string }> {
  const now = new Date()
  // 1) 新路径现在变成有效内容路径：把以它为来源的旧重定向停用
  await tx
    .update(redirects)
    .set({ enabled: false, note: '自動停用：該路徑已成為有效內容' })
    .where(and(eq(redirects.sourcePath, to), eq(redirects.enabled, true)))
  // 2) 压平指向旧路径的既有重定向（A→B、B→C 变成 A→C），避免多跳
  await tx
    .update(redirects)
    .set({ targetPath: to })
    .where(and(eq(redirects.targetPath, from), eq(redirects.enabled, true)))
  // 3) upsert from → to
  const existing = await tx
    .select({ id: redirects.id })
    .from(redirects)
    .where(eq(redirects.sourcePath, from))
    .limit(1)
  if (existing[0]) {
    await tx
      .update(redirects)
      .set({ targetPath: to, statusCode: 301, origin: 'auto', enabled: true, note: 'slug 變更自動生成' })
      .where(eq(redirects.id, existing[0].id))
  } else {
    await tx.insert(redirects).values({
      sourcePath: from,
      targetPath: to,
      statusCode: 301,
      origin: 'auto',
      enabled: true,
      note: 'slug 變更自動生成',
      createdBy: null,
      createdAt: now
    })
  }
  return { from, to }
}

export async function publishEntity(input: {
  type: EntityType
  id: string
  userId: string
}): Promise<PublishResult> {
  const domain = ENTITY_DOMAINS[input.type]
  const table = domain.table
  const cols = getTableColumns(table)
  const db = getDb()

  const result = await db.transaction(async (tx) => {
    const rows = (await tx.select().from(table).where(eq(cols.id, input.id)).limit(1)) as Row[]
    const row = rows[0]
    if (!row) throw new CmsError(404, 'NOT_FOUND', '內容不存在')
    if (row.archivedAt) throw new CmsError(400, 'ARCHIVED', '已歸檔的內容不能發佈')

    const doc = normalizeForDomain(input.type, assertPlainObject(row.draft, '草稿'))
    const previousPublishedSlug = (row.publishedSlug as string | null) ?? null

    // 幂等：已经发布过且草稿与已发布快照完全一致 → 直接返回，不新增 revision、不重复失效
    if (row.status === 'published' && deepEqual(row.published, doc)) {
      return {
        id: row.id as string,
        status: 'published' as const,
        version: row.version as number,
        publishedAt: (row.publishedAt as Date | null) ?? null,
        invalidatedTags: [],
        unchanged: true,
        warnings: [],
        redirect: null
      }
    }

    // 校验
    const issues = await validateContent(input.type, doc)
    let newSlug: string | null = null
    if (domain.hasPublishedSlug) {
      newSlug = typeof doc.slug === 'string' && doc.slug ? doc.slug : ((row.slug as string | undefined) ?? null)
      if (!newSlug) {
        issues.push({ level: 'error', field: 'slug', message: '缺少 slug' })
      } else {
        const dup = (await tx
          .select({ id: cols.id })
          .from(table)
          .where(and(eq(cols.publishedSlug, newSlug), ne(cols.id, row.id), isNull(cols.archivedAt)))
          .limit(1)) as { id: string }[]
        if (dup.length) {
          issues.push({ level: 'error', field: 'slug', message: `slug「${newSlug}」已被其他已發佈內容使用` })
        }
      }
    }
    if (hasBlockingErrors(issues)) {
      throw new CmsError(422, 'VALIDATION_FAILED', '發佈前校驗未通過，請修正後再試', issues)
    }

    const now = new Date()
    const index = domain.indexColumns(doc)
    const updateSet: Row = {
      published: doc,
      status: 'published',
      publishedAt: now,
      publishedBy: input.userId,
      updatedAt: now,
      updatedBy: input.userId,
      ...index
    }
    if (domain.hasPublishedSlug) updateSet.publishedSlug = newSlug
    await tx.update(table).set(updateSet).where(eq(cols.id, row.id))
    await rebuildMediaRefs(tx, input.type, row.id as string, [doc])

    await tx.insert(publishRevisions).values({
      domain: input.type,
      entityId: row.id as string,
      version: row.version as number,
      action: 'publish',
      snapshot: doc,
      operatorId: input.userId,
      createdAt: now
    })

    let redirect: { from: string; to: string } | null = null
    if (domain.hasPublishedSlug && previousPublishedSlug && newSlug && previousPublishedSlug !== newSlug) {
      redirect = await upsertAutoRedirect(
        tx,
        `${domain.pathPrefix}${previousPublishedSlug}`,
        `${domain.pathPrefix}${newSlug}`
      )
    }

    const invalidatedTags = await bumpCacheTags(tx, domain.cacheTags(row.id as string, doc))

    return {
      id: row.id as string,
      status: 'published' as const,
      version: row.version as number,
      publishedAt: now,
      invalidatedTags,
      unchanged: false,
      warnings: issues.filter(i => i.level === 'warning'),
      redirect
    }
  })

  if (!result.unchanged) {
    await writeAuditLog({
      userId: input.userId,
      action: 'content.publish',
      domain: input.type,
      entityId: input.id,
      after: { version: result.version, redirect: result.redirect ?? null }
    })
  }
  return result
}

export async function retractEntity(input: {
  type: EntityType
  id: string
  userId: string
}): Promise<{ id: string; status: 'draft'; version: number; unchanged: boolean; invalidatedTags: string[] }> {
  const domain = ENTITY_DOMAINS[input.type]
  const table = domain.table
  const cols = getTableColumns(table)
  const db = getDb()

  const result = await db.transaction(async (tx) => {
    const rows = (await tx.select().from(table).where(eq(cols.id, input.id)).limit(1)) as Row[]
    const row = rows[0]
    if (!row) throw new CmsError(404, 'NOT_FOUND', '內容不存在')

    // 已是草稿状态：幂等返回
    if (row.status !== 'published') {
      return {
        id: row.id as string,
        status: 'draft' as const,
        version: row.version as number,
        unchanged: true,
        invalidatedTags: [] as string[]
      }
    }

    const now = new Date()
    // 保留 published 快照与 published_slug（方便再次发布与追踪），只把状态改回 draft
    await tx
      .update(table)
      .set({ status: 'draft', updatedAt: now, updatedBy: input.userId })
      .where(eq(cols.id, row.id))
    await rebuildMediaRefs(tx, input.type, row.id as string, [row.draft, row.published])

    await tx.insert(publishRevisions).values({
      domain: input.type,
      entityId: row.id as string,
      version: row.version as number,
      action: 'retract',
      snapshot: row.published ?? null,
      operatorId: input.userId,
      createdAt: now
    })

    const invalidatedTags = await bumpCacheTags(tx, domain.cacheTags(row.id as string, (row.draft ?? {}) as Record<string, unknown>))
    return {
      id: row.id as string,
      status: 'draft' as const,
      version: row.version as number,
      unchanged: false,
      invalidatedTags
    }
  })

  if (!result.unchanged) {
    await writeAuditLog({
      userId: input.userId,
      action: 'content.retract',
      domain: input.type,
      entityId: input.id
    })
  }
  return result
}

/**
 * 删除内容草稿/记录（硬删除）。
 * 内容实体暂不提供归档界面，删除用于清理误建的草稿或已撤回的内容；
 * 删除后清理其媒体引用并失效缓存标签。发布快照记录（publish_revisions）保留作审计。
 */
export async function deleteEntity(input: {
  type: EntityType
  id: string
  userId: string
}): Promise<{ id: string; deleted: true; invalidatedTags: string[] }> {
  const domain = ENTITY_DOMAINS[input.type]
  const table = domain.table
  const cols = getTableColumns(table)
  const db = getDb()

  const invalidatedTags = await db.transaction(async (tx) => {
    const rows = (await tx.select().from(table).where(eq(cols.id, input.id)).limit(1)) as Row[]
    const row = rows[0]
    if (!row) throw new CmsError(404, 'NOT_FOUND', '內容不存在')

    await tx.delete(table).where(eq(cols.id, input.id))
    await tx.delete(mediaRefs).where(and(eq(mediaRefs.domain, input.type), eq(mediaRefs.entityId, input.id)))

    const doc = (row.draft ?? {}) as Record<string, unknown>
    return bumpCacheTags(tx, domain.cacheTags(input.id, doc))
  })

  await writeAuditLog({
    userId: input.userId,
    action: 'content.delete',
    domain: input.type,
    entityId: input.id
  })
  return { id: input.id, deleted: true, invalidatedTags }
}

// ---------------------------------------------------------------------------
// 模块配置（global / nav / footer / home）：整份草稿 / 发布
// ---------------------------------------------------------------------------

export interface ModuleRow {
  key: string
  draft: unknown
  published: unknown
  version: number
  publishedAt: Date | null
  publishedBy: string | null
  updatedAt: Date
  updatedBy: string | null
}

export async function getModule(key: ModuleKey): Promise<ModuleRow | null> {
  const rows = await getDb().select().from(cmsModules).where(eq(cmsModules.key, key)).limit(1)
  return (rows[0] as ModuleRow | undefined) ?? null
}

/**
 * 保存模块草稿。
 * 约定：模块行首次保存时传 version=0（表示「还没创建」），会直接建行；
 * 之后的保存必须带当前 version，冲突返回 409。
 */
export async function saveModuleDraft(input: {
  key: ModuleKey
  version: number
  draft: unknown
  userId: string
}): Promise<{ key: string; version: number; updatedAt: Date }> {
  const doc = assertPlainObject(input.draft, `${MODULE_LABELS[input.key]}草稿`)
  const now = new Date()
  const db = getDb()

  if (input.version === 0) {
    const existing = await getModule(input.key)
    if (existing) throw new CmsError(409, 'VERSION_CONFLICT', '他人已更新，請刷新後重新編輯')
    try {
      await db.transaction(async (tx) => {
        await tx.insert(cmsModules).values({
          key: input.key,
          draft: doc,
          version: 1,
          updatedAt: now,
          updatedBy: input.userId
        })
        await rebuildMediaRefs(tx, 'module', input.key, [doc])
      })
    } catch (err) {
      if (isDuplicateError(err)) throw new CmsError(409, 'VERSION_CONFLICT', '他人已更新，請刷新後重新編輯')
      throw err
    }
    await writeAuditLog({ userId: input.userId, action: 'module.create', domain: 'module', entityId: input.key })
    return { key: input.key, version: 1, updatedAt: now }
  }

  const saved = await db.transaction(async (tx) => {
    const [result] = (await tx
      .update(cmsModules)
      .set({
        draft: doc,
        version: sql`${cmsModules.version} + 1`,
        updatedAt: now,
        updatedBy: input.userId
      })
      .where(and(eq(cmsModules.key, input.key), eq(cmsModules.version, input.version)))) as Row[]
    if (!result || result.affectedRows === 0) return false

    const rows = await tx
      .select({ published: cmsModules.published })
      .from(cmsModules)
      .where(eq(cmsModules.key, input.key))
      .limit(1)
    await rebuildMediaRefs(tx, 'module', input.key, [doc, rows[0]?.published])
    return true
  })

  if (!saved) {
    const existing = await getModule(input.key)
    if (!existing) throw new CmsError(404, 'NOT_FOUND', '模組尚未初始化')
    throw new CmsError(409, 'VERSION_CONFLICT', '他人已更新，請刷新後重新編輯')
  }

  await writeAuditLog({
    userId: input.userId,
    action: 'module.save_draft',
    domain: 'module',
    entityId: input.key,
    after: { version: input.version + 1 }
  })
  return { key: input.key, version: input.version + 1, updatedAt: now }
}

export async function publishModule(input: {
  key: ModuleKey
  userId: string
}): Promise<{
  key: string
  version: number
  publishedAt: Date | null
  invalidatedTags: string[]
  unchanged: boolean
  warnings: ValidationIssue[]
}> {
  const db = getDb()
  const result = await db.transaction(async (tx) => {
    const rows = await tx.select().from(cmsModules).where(eq(cmsModules.key, input.key)).limit(1)
    const row = rows[0]
    if (!row) throw new CmsError(404, 'NOT_FOUND', '模組尚未初始化，請先保存草稿')

    const doc = assertPlainObject(row.draft, `${MODULE_LABELS[input.key]}草稿`)

    if (row.published !== null && deepEqual(row.published, doc)) {
      return {
        key: input.key,
        version: row.version,
        publishedAt: row.publishedAt,
        invalidatedTags: [] as string[],
        unchanged: true,
        warnings: [] as ValidationIssue[]
      }
    }

    const issues = await validateContent(`module:${input.key}`, doc)
    if (hasBlockingErrors(issues)) {
      throw new CmsError(422, 'VALIDATION_FAILED', '發佈前校驗未通過，請修正後再試', issues)
    }

    const now = new Date()
    await tx
      .update(cmsModules)
      .set({ published: doc, publishedAt: now, publishedBy: input.userId, updatedAt: now, updatedBy: input.userId })
      .where(eq(cmsModules.key, input.key))
    await rebuildMediaRefs(tx, 'module', input.key, [doc])

    await tx.insert(publishRevisions).values({
      domain: 'module',
      entityId: input.key,
      version: row.version,
      action: 'publish',
      snapshot: doc,
      operatorId: input.userId,
      createdAt: now
    })

    const invalidatedTags = await bumpCacheTags(tx, MODULE_CACHE_TAGS[input.key])
    return {
      key: input.key,
      version: row.version,
      publishedAt: now,
      invalidatedTags,
      unchanged: false,
      warnings: issues.filter(i => i.level === 'warning')
    }
  })

  if (!result.unchanged) {
    await writeAuditLog({
      userId: input.userId,
      action: 'module.publish',
      domain: 'module',
      entityId: input.key
    })
  }
  return result
}

export async function retractModule(input: {
  key: ModuleKey
  userId: string
}): Promise<{ key: string; published: null; unchanged: boolean; invalidatedTags: string[] }> {
  const db = getDb()
  const result = await db.transaction(async (tx) => {
    const rows = await tx.select().from(cmsModules).where(eq(cmsModules.key, input.key)).limit(1)
    const row = rows[0]
    if (!row) throw new CmsError(404, 'NOT_FOUND', '模組尚未初始化')
    if (row.published === null) {
      return { key: input.key, published: null, unchanged: true, invalidatedTags: [] as string[] }
    }

    const now = new Date()
    await tx
      .update(cmsModules)
      .set({ published: null, publishedAt: null, publishedBy: null, updatedAt: now, updatedBy: input.userId })
      .where(eq(cmsModules.key, input.key))
    await rebuildMediaRefs(tx, 'module', input.key, [row.draft, row.published])

    await tx.insert(publishRevisions).values({
      domain: 'module',
      entityId: input.key,
      version: row.version,
      action: 'retract',
      snapshot: row.published ?? null,
      operatorId: input.userId,
      createdAt: now
    })

    const invalidatedTags = await bumpCacheTags(tx, MODULE_CACHE_TAGS[input.key])
    return { key: input.key, published: null, unchanged: false, invalidatedTags }
  })

  if (!result.unchanged) {
    await writeAuditLog({
      userId: input.userId,
      action: 'module.retract',
      domain: 'module',
      entityId: input.key
    })
  }
  return result
}
