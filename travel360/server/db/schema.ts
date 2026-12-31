import { sql } from 'drizzle-orm'
import {
  bigint,
  boolean,
  char,
  date,
  datetime,
  index,
  int,
  json,
  mysqlTable,
  primaryKey,
  text,
  uniqueIndex,
  varchar
} from 'drizzle-orm/mysql-core'

/**
 * Travel 360 CMS 数据库结构（MySQL 8.4 / utf8mb4_0900_ai_ci）
 *
 * 约定（见 docs/CMS技术方案.md §4）：
 * - 内容实体：char(36) 主键（应用侧 crypto.randomUUID()）+ draft/published 双快照 + version 乐观锁
 * - 时间：datetime(3) 一律存 UTC；日期用 date（不做时区换算）
 * - 金额：int 存分（cents），缺价为 null，不拿 0 冒充
 * - 枚举：varchar + 应用层 zod，不建数据库 enum
 * - 不建外键约束，引用一致性由服务层与发布校验保证
 */

const uuid = (name: string) => char(name, { length: 36 })
const ts = (name: string) => datetime(name, { mode: 'date', fsp: 3 })
const createdAt = () =>
  ts('created_at')
    .notNull()
    .default(sql`CURRENT_TIMESTAMP(3)`)
const updatedAt = () =>
  ts('updated_at')
    .notNull()
    .default(sql`CURRENT_TIMESTAMP(3)`)

/** 内容实体公共列：draft/published 双快照 + 版本 + 审计 */
const contentEntityColumns = {
  draft: json('draft').notNull(),
  published: json('published'),
  version: int('version').notNull().default(1),
  /** draft（草稿/已撤回）| published */
  status: varchar('status', { length: 16 }).notNull().default('draft'),
  publishedAt: ts('published_at'),
  publishedBy: uuid('published_by'),
  createdAt: createdAt(),
  createdBy: uuid('created_by'),
  updatedAt: updatedAt(),
  updatedBy: uuid('updated_by'),
  archivedAt: ts('archived_at')
}

// ---------------------------------------------------------------------------
// 模块配置（整份草稿 / 发布）：global / nav / footer / home
// ---------------------------------------------------------------------------

export const cmsModules = mysqlTable('cms_modules', {
  key: varchar('key', { length: 32 }).primaryKey(),
  draft: json('draft').notNull(),
  published: json('published'),
  version: int('version').notNull().default(1),
  publishedAt: ts('published_at'),
  publishedBy: uuid('published_by'),
  updatedAt: updatedAt(),
  updatedBy: uuid('updated_by')
})

// ---------------------------------------------------------------------------
// 内容实体（单条草稿 / 发布）
// ---------------------------------------------------------------------------

export const pages = mysqlTable(
  'pages',
  {
    id: uuid('id').primaryKey(),
    /** 固定代码：about-us / privacy / terms */
    code: varchar('code', { length: 64 }).notNull(),
    slug: varchar('slug', { length: 191 }).notNull(),
    publishedSlug: varchar('published_slug', { length: 191 }),
    /** about | legal */
    template: varchar('template', { length: 32 }).notNull(),
    ...contentEntityColumns
  },
  (t) => [
    uniqueIndex('pages_code_uniq').on(t.code),
    uniqueIndex('pages_published_slug_uniq').on(t.publishedSlug),
    index('pages_slug_idx').on(t.slug)
  ]
)

export const destinations = mysqlTable(
  'destinations',
  {
    id: uuid('id').primaryKey(),
    slug: varchar('slug', { length: 191 }).notNull(),
    publishedSlug: varchar('published_slug', { length: 191 }),
    /** guangdong | china-long | asia | long-haul */
    category: varchar('category', { length: 32 }),
    sort: int('sort').notNull().default(0),
    ...contentEntityColumns
  },
  (t) => [
    uniqueIndex('destinations_published_slug_uniq').on(t.publishedSlug),
    index('destinations_slug_idx').on(t.slug),
    index('destinations_category_idx').on(t.category)
  ]
)

export const guides = mysqlTable(
  'guides',
  {
    id: uuid('id').primaryKey(),
    slug: varchar('slug', { length: 191 }).notNull(),
    publishedSlug: varchar('published_slug', { length: 191 }),
    /** 只用日期，不做时区换算，统一用字符串 'YYYY-MM-DD' 读写 */
    publishedDate: date('published_date', { mode: 'string' }),
    sort: int('sort').notNull().default(0),
    ...contentEntityColumns
  },
  (t) => [
    uniqueIndex('guides_published_slug_uniq').on(t.publishedSlug),
    index('guides_slug_idx').on(t.slug),
    index('guides_published_date_idx').on(t.publishedDate)
  ]
)

export const faqGroups = mysqlTable(
  'faq_groups',
  {
    id: uuid('id').primaryKey(),
    code: varchar('code', { length: 64 }).notNull(),
    /** all | rail | tour | custom */
    scope: varchar('scope', { length: 16 }).notNull().default('all'),
    sort: int('sort').notNull().default(0),
    ...contentEntityColumns
  },
  (t) => [
    uniqueIndex('faq_groups_code_uniq').on(t.code),
    index('faq_groups_sort_idx').on(t.sort)
  ]
)

export const branches = mysqlTable(
  'branches',
  {
    id: uuid('id').primaryKey(),
    code: varchar('code', { length: 64 }).notNull(),
    sort: int('sort').notNull().default(0),
    ...contentEntityColumns
  },
  (t) => [
    uniqueIndex('branches_code_uniq').on(t.code),
    index('branches_sort_idx').on(t.sort)
  ]
)

export const banners = mysqlTable(
  'banners',
  {
    id: uuid('id').primaryKey(),
    /** home_pc | home_mobile | rail_promo */
    position: varchar('position', { length: 32 }).notNull(),
    sort: int('sort').notNull().default(0),
    enabled: boolean('enabled').notNull().default(true),
    startAt: ts('start_at'),
    endAt: ts('end_at'),
    ...contentEntityColumns
  },
  (t) => [
    index('banners_position_idx').on(t.position, t.sort),
    index('banners_status_idx').on(t.status)
  ]
)

// ---------------------------------------------------------------------------
// 只读产品投影（同步结果，CMS 无写接口）
// ---------------------------------------------------------------------------

export const tours = mysqlTable(
  'tours',
  {
    tourCode: varchar('tour_code', { length: 64 }).primaryKey(),
    productNo: varchar('product_no', { length: 64 }),
    name: varchar('name', { length: 255 }).notNull().default(''),
    productType: varchar('product_type', { length: 64 }),
    productNature: varchar('product_nature', { length: 64 }),
    productStatusCode: varchar('product_status_code', { length: 32 }),
    auditStatusCode: varchar('audit_status_code', { length: 32 }),
    saleStatusCode: varchar('sale_status_code', { length: 32 }),
    operateStatusCode: varchar('operate_status_code', { length: 32 }),
    /** 由 product_type_mappings 映射得到的网站分类 key */
    categoryKey: varchar('category_key', { length: 64 }),
    /** 门户详情：描述、卖点、图片引用、行程、PDF */
    portal: json('portal'),
    portalComplete: boolean('portal_complete').notNull().default(false),
    isVisible: boolean('is_visible').notNull().default(false),
    /** 数据来源：sync（老系统同步）| seed（演示数据导入）| manual */
    source: varchar('source', { length: 16 }).notNull().default('sync'),
    sourceUpdatedAt: ts('source_updated_at'),
    firstSeenAt: ts('first_seen_at').notNull().default(sql`CURRENT_TIMESTAMP(3)`),
    syncedAt: ts('synced_at'),
    removedAt: ts('removed_at'),
    raw: json('raw')
  },
  (t) => [
    index('tours_product_no_idx').on(t.productNo),
    index('tours_category_idx').on(t.categoryKey),
    index('tours_visible_idx').on(t.isVisible),
    index('tours_name_idx').on(t.name)
  ]
)

export const tourDepartures = mysqlTable(
  'tour_departures',
  {
    id: bigint('id', { mode: 'number', unsigned: true }).autoincrement().primaryKey(),
    tourCode: varchar('tour_code', { length: 64 }).notNull(),
    departDate: date('depart_date', { mode: 'string' }).notNull(),
    currency: varchar('currency', { length: 8 }),
    adultCents: int('adult_cents'),
    childCents: int('child_cents'),
    infantCents: int('infant_cents'),
    displayPriceCents: int('display_price_cents'),
    displayPriceNote: varchar('display_price_note', { length: 255 }),
    minPax: int('min_pax'),
    bookedPax: int('booked_pax'),
    /** 源状态值 */
    statusCode: varchar('status_code', { length: 32 }),
    /** 经 status_dictionaries 映射后的展示文案，未识别为 null 并告警 */
    statusLabel: varchar('status_label', { length: 64 }),
    sourceUpdatedAt: ts('source_updated_at'),
    syncedAt: ts('synced_at'),
    removedAt: ts('removed_at')
  },
  (t) => [
    uniqueIndex('tour_departures_tour_date_uniq').on(t.tourCode, t.departDate),
    index('tour_departures_date_idx').on(t.departDate)
  ]
)

// ---------------------------------------------------------------------------
// 网站侧营销信息（可自由编辑，不写回老系统）
// ---------------------------------------------------------------------------

export const tourMarketing = mysqlTable('tour_marketing', {
  tourCode: varchar('tour_code', { length: 64 }).primaryKey(),
  titleOverride: varchar('title_override', { length: 255 }),
  subtitle: varchar('subtitle', { length: 255 }),
  isFeatured: boolean('is_featured').notNull().default(false),
  recommendWeight: int('recommend_weight').notNull().default(0),
  sort: int('sort').notNull().default(0),
  badge: varchar('badge', { length: 64 }),
  seoTitle: varchar('seo_title', { length: 191 }),
  seoDesc: varchar('seo_desc', { length: 500 }),
  ogMediaId: uuid('og_media_id'),
  /** 各字段 source|override 开关 */
  contentSource: json('content_source'),
  relatedGuideIds: json('related_guide_ids'),
  updatedBy: uuid('updated_by'),
  updatedAt: updatedAt()
})

export const taxonomies = mysqlTable(
  'taxonomies',
  {
    id: uuid('id').primaryKey(),
    /** website_category | service_tag | destination_tag | guide_tag */
    type: varchar('type', { length: 32 }).notNull(),
    key: varchar('key', { length: 64 }).notNull(),
    name: varchar('name', { length: 128 }).notNull(),
    nameEn: varchar('name_en', { length: 128 }),
    sort: int('sort').notNull().default(0),
    enabled: boolean('enabled').notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt()
  },
  (t) => [uniqueIndex('taxonomies_type_key_uniq').on(t.type, t.key)]
)

export const tourMarketingTags = mysqlTable(
  'tour_marketing_tags',
  {
    tourCode: varchar('tour_code', { length: 64 }).notNull(),
    tagId: uuid('tag_id').notNull()
  },
  (t) => [
    primaryKey({ columns: [t.tourCode, t.tagId] }),
    index('tour_marketing_tags_tag_idx').on(t.tagId)
  ]
)

export const productTypeMappings = mysqlTable(
  'product_type_mappings',
  {
    id: bigint('id', { mode: 'number', unsigned: true }).autoincrement().primaryKey(),
    sourceValue: varchar('source_value', { length: 128 }).notNull(),
    websiteCategoryKey: varchar('website_category_key', { length: 64 }).notNull(),
    enabled: boolean('enabled').notNull().default(true),
    note: varchar('note', { length: 255 }),
    updatedBy: uuid('updated_by'),
    updatedAt: updatedAt()
  },
  (t) => [uniqueIndex('product_type_mappings_source_value_uniq').on(t.sourceValue)]
)

export const statusDictionaries = mysqlTable(
  'status_dictionaries',
  {
    id: bigint('id', { mode: 'number', unsigned: true }).autoincrement().primaryKey(),
    /** product_status | audit_status | sale_status | operate_status | departure_status */
    kind: varchar('kind', { length: 32 }).notNull(),
    sourceCode: varchar('source_code', { length: 64 }).notNull(),
    sourceLabel: varchar('source_label', { length: 128 }),
    frontendLabel: varchar('frontend_label', { length: 128 }),
    isVisible: boolean('is_visible').notNull().default(false),
    enabled: boolean('enabled').notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt()
  },
  (t) => [uniqueIndex('status_dictionaries_kind_code_uniq').on(t.kind, t.sourceCode)]
)

// ---------------------------------------------------------------------------
// 系统表
// ---------------------------------------------------------------------------

export const users = mysqlTable(
  'users',
  {
    id: uuid('id').primaryKey(),
    username: varchar('username', { length: 64 }).notNull(),
    passwordHash: varchar('password_hash', { length: 255 }).notNull(),
    displayName: varchar('display_name', { length: 128 }),
    /** super_admin | ops_admin | editor | viewer */
    role: varchar('role', { length: 32 }).notNull(),
    /** active | disabled */
    status: varchar('status', { length: 16 }).notNull().default('active'),
    failedAttempts: int('failed_attempts').notNull().default(0),
    lockedUntil: ts('locked_until'),
    lastLoginAt: ts('last_login_at'),
    /** TOTP 二次驗證密鑰（base32）；totpEnabledAt 為空表示尚未啟用 */
    totpSecret: varchar('totp_secret', { length: 64 }),
    /** 二次驗證啟用時間；為空表示未啟用 */
    totpEnabledAt: ts('totp_enabled_at'),
    /** 已雜湊的一次性恢復碼（sha256 hex 陣列），用一條刪一條 */
    mfaRecoveryCodes: json('mfa_recovery_codes').$type<string[]>(),
    createdAt: createdAt(),
    createdBy: uuid('created_by'),
    updatedAt: updatedAt(),
    updatedBy: uuid('updated_by')
  },
  (t) => [uniqueIndex('users_username_uniq').on(t.username)]
)

export const sessions = mysqlTable(
  'sessions',
  {
    tokenHash: varchar('token_hash', { length: 64 }).primaryKey(),
    userId: uuid('user_id').notNull(),
    createdAt: createdAt(),
    lastSeenAt: ts('last_seen_at').notNull(),
    expiresAt: ts('expires_at').notNull(),
    ip: varchar('ip', { length: 64 }),
    ua: varchar('ua', { length: 255 })
  },
  (t) => [
    index('sessions_user_idx').on(t.userId),
    index('sessions_expires_idx').on(t.expiresAt)
  ]
)

export const operationLogs = mysqlTable(
  'operation_logs',
  {
    id: bigint('id', { mode: 'number', unsigned: true }).autoincrement().primaryKey(),
    userId: uuid('user_id'),
    ip: varchar('ip', { length: 64 }),
    action: varchar('action', { length: 64 }).notNull(),
    domain: varchar('domain', { length: 32 }),
    entityId: varchar('entity_id', { length: 128 }),
    summaryBefore: json('summary_before'),
    summaryAfter: json('summary_after'),
    createdAt: createdAt()
  },
  (t) => [
    index('operation_logs_created_idx').on(t.createdAt),
    index('operation_logs_entity_idx').on(t.domain, t.entityId),
    index('operation_logs_user_idx').on(t.userId)
  ]
)

export const systemSettings = mysqlTable('system_settings', {
  key: varchar('key', { length: 64 }).primaryKey(),
  value: json('value').notNull(),
  updatedBy: uuid('updated_by'),
  updatedAt: updatedAt()
})

export const cacheTags = mysqlTable('cache_tags', {
  tag: varchar('tag', { length: 64 }).primaryKey(),
  version: bigint('version', { mode: 'number', unsigned: true }).notNull().default(0),
  updatedAt: updatedAt()
})

export const redirects = mysqlTable(
  'redirects',
  {
    id: bigint('id', { mode: 'number', unsigned: true }).autoincrement().primaryKey(),
    sourcePath: varchar('source_path', { length: 512 }).notNull(),
    targetPath: varchar('target_path', { length: 512 }).notNull(),
    statusCode: int('status_code').notNull().default(301),
    note: varchar('note', { length: 255 }),
    /** auto（slug 变更自动生成）| manual（人工维护） */
    origin: varchar('origin', { length: 16 }).notNull().default('manual'),
    enabled: boolean('enabled').notNull().default(true),
    createdBy: uuid('created_by'),
    createdAt: createdAt()
  },
  (t) => [uniqueIndex('redirects_source_path_uniq').on(t.sourcePath)]
)

export const media = mysqlTable(
  'media',
  {
    id: uuid('id').primaryKey(),
    originalName: varchar('original_name', { length: 255 }),
    storageKey: varchar('storage_key', { length: 512 }).notNull(),
    mime: varchar('mime', { length: 64 }),
    size: int('size'),
    width: int('width'),
    height: int('height'),
    alt: varchar('alt', { length: 255 }),
    title: varchar('title', { length: 255 }),
    isDecorative: boolean('is_decorative').notNull().default(false),
    /** upload | legacy（现有 /images/** 静态资源登记） */
    source: varchar('source', { length: 16 }).notNull().default('upload'),
    /** active | disabled */
    status: varchar('status', { length: 16 }).notNull().default('active'),
    uploadedBy: uuid('uploaded_by'),
    createdAt: createdAt()
  },
  (t) => [
    uniqueIndex('media_storage_key_uniq').on(t.storageKey),
    index('media_created_idx').on(t.createdAt)
  ]
)

export const mediaRefs = mysqlTable(
  'media_refs',
  {
    id: bigint('id', { mode: 'number', unsigned: true }).autoincrement().primaryKey(),
    mediaId: uuid('media_id').notNull(),
    domain: varchar('domain', { length: 32 }).notNull(),
    entityId: varchar('entity_id', { length: 128 }).notNull(),
    field: varchar('field', { length: 64 }).notNull()
  },
  (t) => [
    index('media_refs_media_idx').on(t.mediaId),
    index('media_refs_entity_idx').on(t.domain, t.entityId)
  ]
)

export const publishRevisions = mysqlTable(
  'publish_revisions',
  {
    id: bigint('id', { mode: 'number', unsigned: true }).autoincrement().primaryKey(),
    domain: varchar('domain', { length: 32 }).notNull(),
    entityId: uuid('entity_id').notNull(),
    version: int('version').notNull(),
    /** publish | retract */
    action: varchar('action', { length: 16 }).notNull(),
    snapshot: json('snapshot'),
    operatorId: uuid('operator_id'),
    createdAt: createdAt()
  },
  (t) => [index('publish_revisions_entity_idx').on(t.domain, t.entityId, t.createdAt)]
)

// ---------------------------------------------------------------------------
// 定時發佈（需求文檔 §6.4 P1）：預約在未來某個時間點自動發佈當前草稿
// ---------------------------------------------------------------------------

export const scheduledPublishes = mysqlTable(
  'scheduled_publishes',
  {
    id: bigint('id', { mode: 'number', unsigned: true }).autoincrement().primaryKey(),
    /** 內容實體類型（pages/...）或 'module'（模組配置） */
    domain: varchar('domain', { length: 32 }).notNull(),
    /** 實體 id（uuid）或模組 key，統一以字串保存 */
    entityId: varchar('entity_id', { length: 128 }).notNull(),
    /** 預約發布時間（到點自動發佈） */
    scheduledAt: ts('scheduled_at').notNull(),
    /** pending（待執行）| processing（執行中）| published（已發佈）| failed（失敗）| cancelled（已取消） */
    status: varchar('status', { length: 16 }).notNull().default('pending'),
    /** 預約人 */
    operatorId: uuid('operator_id').notNull(),
    /** 實際發佈後的版本號（成功時寫入） */
    publishedVersion: int('published_version'),
    /** 自動發佈失敗時的原因 */
    errorMessage: text('error_message'),
    createdAt: createdAt(),
    updatedAt: updatedAt()
  },
  (t) => [
    index('scheduled_publishes_due_idx').on(t.status, t.scheduledAt),
    index('scheduled_publishes_entity_idx').on(t.domain, t.entityId, t.status)
  ]
)

// ---------------------------------------------------------------------------
// 同步流水线
// ---------------------------------------------------------------------------

export const syncSources = mysqlTable('sync_sources', {
  id: uuid('id').primaryKey(),
  name: varchar('name', { length: 128 }).notNull(),
  /** csv | mysql | api */
  type: varchar('type', { length: 16 }).notNull(),
  config: json('config'),
  frequencyMinutes: int('frequency_minutes'),
  staleThresholdMinutes: int('stale_threshold_minutes'),
  enabled: boolean('enabled').notNull().default(true),
  lastSuccessAt: ts('last_success_at'),
  lastStatus: varchar('last_status', { length: 16 }),
  createdAt: createdAt(),
  updatedAt: updatedAt()
})

/**
 * API 增量來源的同步狀態（每個來源一行）。
 *
 * 單獨成表而不寫進 system_settings：全量快照可能達數 MB，混在全局配置表裡會帶來寫放大與行鎖競爭，
 * 也讓所有讀配置的請求都被這條大記錄拖累。內容僅在投影成功後更新（見 services/sync/index.ts 的 commit）。
 */
export const syncApiStates = mysqlTable('sync_api_states', {
  sourceId: uuid('source_id').primaryKey(),
  /** 上次成功同步後推算的增量起點（保留來源原格式字串） */
  updatedSince: varchar('updated_since', { length: 64 }),
  /** 上次全量拉取時間（用於定時全量對賬） */
  lastFullAt: ts('last_full_at'),
  /** 上次的全量快照：{ products, departures, portal }，各為「主鍵 → 契約列行」的映射 */
  snapshot: json('snapshot'),
  updatedAt: updatedAt()
})

export const syncRuns = mysqlTable(
  'sync_runs',
  {
    id: bigint('id', { mode: 'number', unsigned: true }).autoincrement().primaryKey(),
    sourceId: uuid('source_id'),
    /** manual | schedule */
    triggerMode: varchar('trigger_mode', { length: 16 }).notNull(),
    /** running | success | failed | rejected */
    status: varchar('status', { length: 16 }).notNull(),
    startedAt: ts('started_at').notNull(),
    finishedAt: ts('finished_at'),
    durationMs: int('duration_ms'),
    readCount: int('read_count').notNull().default(0),
    inserted: int('inserted').notNull().default(0),
    updated: int('updated').notNull().default(0),
    removed: int('removed').notNull().default(0),
    failed: int('failed').notNull().default(0),
    errorSummary: text('error_summary'),
    errorDetail: json('error_detail'),
    operatorId: uuid('operator_id')
  },
  (t) => [
    index('sync_runs_source_idx').on(t.sourceId, t.startedAt),
    index('sync_runs_started_idx').on(t.startedAt)
  ]
)

export const syncImports = mysqlTable(
  'sync_imports',
  {
    id: bigint('id', { mode: 'number', unsigned: true }).autoincrement().primaryKey(),
    sourceId: uuid('source_id'),
    runId: bigint('run_id', { mode: 'number', unsigned: true }),
    filename: varchar('filename', { length: 255 }),
    fileKey: varchar('file_key', { length: 512 }),
    columns: json('columns'),
    rowCount: int('row_count').notNull().default(0),
    /** previewed | committed | rejected */
    status: varchar('status', { length: 16 }).notNull().default('previewed'),
    uploadedBy: uuid('uploaded_by'),
    createdAt: createdAt()
  },
  (t) => [index('sync_imports_source_idx').on(t.sourceId, t.createdAt)]
)

export const syncStageRows = mysqlTable(
  'sync_stage_rows',
  {
    id: bigint('id', { mode: 'number', unsigned: true }).autoincrement().primaryKey(),
    importId: bigint('import_id', { mode: 'number', unsigned: true }).notNull(),
    /** product | departure */
    entity: varchar('entity', { length: 16 }).notNull(),
    rowNo: int('row_no').notNull(),
    payload: json('payload'),
    status: varchar('status', { length: 16 }).notNull().default('pending'),
    errors: json('errors')
  },
  (t) => [index('sync_stage_rows_import_idx').on(t.importId)]
)
