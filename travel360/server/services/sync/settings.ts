/**
 * 同步子系統的設定與來源存取（方案 §8.3 / §8.4）。
 *
 * - system_settings：同步告警地址、下架保護閾值、可見性規則、價格口徑
 * - sync_sources：來源清單（type / config / frequency / stale_threshold / enabled / last_success_at）
 *
 * 這兩張表屬「系統配置」，非內容實體，改動即時生效並寫審計。
 * 來源 config 裡不放任何憑證（只讀連線串走環境變數 LEGACY_DB_URL），
 * 對外輸出時仍做一次打碼，避免日後誤填敏感值。
 */

import { asc, eq } from 'drizzle-orm'
import { getDb } from '../../db/client'
import { syncSources, systemSettings } from '../../db/schema'
import { CmsError } from '../errors'
import { writeAuditLog } from '../audit'
import { bumpCacheTags } from '../cache-tags'
import { asString } from '../../repositories/resolve'

// ---------------------------------------------------------------------------
// system_settings
// ---------------------------------------------------------------------------

export const SETTINGS_KEYS = {
  alertUrl: 'sync_alert_url',
  guardrails: 'sync_guardrails',
  visibilityRules: 'tour_visibility_rules',
  priceDisplayMode: 'price_display_mode'
} as const

export interface Guardrails {
  /** 總數驟降比例閾值（0~1），超過即整次拒絕 */
  maxDropRatio: number
  /** 絕對下限：來源條數低於此值一律拒絕（避免「清空」誤操作） */
  minAbsolute: number
}

export interface VisibilityRules {
  /** 必須已映射到網站分類才可見 */
  requireCategory: boolean
  /** 必須有完整門戶詳情才可見 */
  requirePortalComplete: boolean
}

export const DEFAULT_GUARDRAILS: Guardrails = { maxDropRatio: 0.3, minAbsolute: 20 }
export const DEFAULT_VISIBILITY_RULES: VisibilityRules = { requireCategory: true, requirePortalComplete: false }

async function readRaw(key: string): Promise<unknown> {
  const rows = await getDb()
    .select({ value: systemSettings.value })
    .from(systemSettings)
    .where(eq(systemSettings.key, key))
    .limit(1)
  return rows[0]?.value ?? null
}

function asBool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback
}

function asRatio(value: unknown, fallback: number): number {
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(n)) return fallback
  return Math.min(1, Math.max(0, n))
}

function asInt(value: unknown, fallback: number): number {
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(n) ? Math.trunc(n) : fallback
}

export async function getAlertUrl(): Promise<string> {
  return asString(await readRaw(SETTINGS_KEYS.alertUrl))
}

export function priceDisplayModeValue(value: unknown): 'pending_confirm' | 'confirmed_only' {
  return value === 'confirmed_only' ? 'confirmed_only' : 'pending_confirm'
}

export async function getPriceDisplayMode(): Promise<'pending_confirm' | 'confirmed_only'> {
  return priceDisplayModeValue(await readRaw(SETTINGS_KEYS.priceDisplayMode))
}

export async function getGuardrails(): Promise<Guardrails> {
  const raw = await readRaw(SETTINGS_KEYS.guardrails)
  const doc = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  return {
    maxDropRatio: asRatio(doc.maxDropRatio, DEFAULT_GUARDRAILS.maxDropRatio),
    minAbsolute: asInt(doc.minAbsolute, DEFAULT_GUARDRAILS.minAbsolute)
  }
}

export async function getVisibilityRules(): Promise<VisibilityRules> {
  const raw = await readRaw(SETTINGS_KEYS.visibilityRules)
  const doc = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  return {
    requireCategory: asBool(doc.requireCategory, DEFAULT_VISIBILITY_RULES.requireCategory),
    requirePortalComplete: asBool(doc.requirePortalComplete, DEFAULT_VISIBILITY_RULES.requirePortalComplete)
  }
}

export interface SettingsDto {
  alertUrl: string
  priceDisplayMode: 'pending_confirm' | 'confirmed_only'
  guardrails: Guardrails
  visibilityRules: VisibilityRules
}

export async function getSettings(): Promise<SettingsDto> {
  const [alertUrl, priceDisplayMode, guardrails, visibilityRules] = await Promise.all([
    getAlertUrl(),
    getPriceDisplayMode(),
    getGuardrails(),
    getVisibilityRules()
  ])
  return { alertUrl, priceDisplayMode, guardrails, visibilityRules }
}

async function upsertSetting(key: string, value: unknown, userId: string): Promise<void> {
  const now = new Date()
  await getDb()
    .insert(systemSettings)
    .values({ key, value: value as never, updatedBy: userId, updatedAt: now })
    .onDuplicateKeyUpdate({ set: { value: value as never, updatedBy: userId, updatedAt: now } })
}

export interface SettingsInput {
  alertUrl?: string
  priceDisplayMode?: string
  guardrails?: Partial<Guardrails>
  visibilityRules?: Partial<VisibilityRules>
}

export async function updateSettings(input: SettingsInput, userId: string): Promise<SettingsDto> {
  const before = await getSettings()

  if (input.alertUrl !== undefined) {
    const url = input.alertUrl.trim()
    if (url && !/^https?:\/\//i.test(url)) {
      throw new CmsError(400, 'INVALID_ALERT_URL', '告警地址必須是 http(s) 開頭的網址', [
        { level: 'error', field: 'alertUrl', message: '請填寫合法的 Webhook 網址' }
      ])
    }
    await upsertSetting(SETTINGS_KEYS.alertUrl, url, userId)
  }
  if (input.priceDisplayMode !== undefined) {
    const nextMode = priceDisplayModeValue(input.priceDisplayMode)
    await upsertSetting(SETTINGS_KEYS.priceDisplayMode, nextMode, userId)
    if (nextMode !== before.priceDisplayMode) {
      // 價格口徑影響公開產品列表 / 詳情 / 首頁與 SEO 產物，遞增對應標籤讓快取立即失效
      await getDb().transaction(async (tx) => {
        await bumpCacheTags(tx, ['tour-list', 'tours', 'sitemap', 'home'])
      })
    }
  }
  if (input.guardrails) {
    await upsertSetting(
      SETTINGS_KEYS.guardrails,
      {
        maxDropRatio: asRatio(input.guardrails.maxDropRatio, before.guardrails.maxDropRatio),
        minAbsolute: asInt(input.guardrails.minAbsolute, before.guardrails.minAbsolute)
      },
      userId
    )
  }
  if (input.visibilityRules) {
    await upsertSetting(
      SETTINGS_KEYS.visibilityRules,
      {
        requireCategory: asBool(input.visibilityRules.requireCategory, before.visibilityRules.requireCategory),
        requirePortalComplete: asBool(input.visibilityRules.requirePortalComplete, before.visibilityRules.requirePortalComplete)
      },
      userId
    )
  }

  const after = await getSettings()
  await writeAuditLog({ userId, action: 'sync.settings', domain: 'sync', before, after })
  return after
}

// ---------------------------------------------------------------------------
// sync_sources
// ---------------------------------------------------------------------------

export type SyncSourceType = 'csv' | 'mysql' | 'api'

export interface SyncSourceRow {
  id: string
  name: string
  type: SyncSourceType
  config: Record<string, unknown>
  /** 對外輸出用的打碼版本（介面展示） */
  maskedConfig: Record<string, string>
  frequencyMinutes: number | null
  staleThresholdMinutes: number | null
  enabled: boolean
  lastSuccessAt: string | null
  lastStatus: string | null
  createdAt: string | null
  updatedAt: string | null
}

const SENSITIVE_KEY_RE = /pass|secret|token|credential|key/i
const LOCATION_KEY_RE = /url|dsn|host|path|file|account|user/i
/** 存放憑證的環境變數「名」（如 tokenEnv）：只是指針、不含明文，不應打碼 */
const ENV_NAME_KEY_RE = /env$/i

function maskConfig(config: Record<string, unknown>): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [k, v] of Object.entries(config)) {
    const text = typeof v === 'string' ? v : JSON.stringify(v)
    if (SENSITIVE_KEY_RE.test(k) && !ENV_NAME_KEY_RE.test(k)) out[k] = text ? '••••••' : ''
    else if (LOCATION_KEY_RE.test(k)) out[k] = text.replace(/(:\/\/[^@/]*@)/, '://***@')
    else out[k] = text
  }
  return out
}

function iso(value: Date | null | undefined): string | null {
  if (!value) return null
  return value instanceof Date ? value.toISOString() : String(value)
}

function toRow(row: typeof syncSources.$inferSelect): SyncSourceRow {
  const config = (row.config && typeof row.config === 'object' ? row.config : {}) as Record<string, unknown>
  return {
    id: row.id,
    name: row.name,
    type: row.type as SyncSourceType,
    config,
    maskedConfig: maskConfig(config),
    frequencyMinutes: row.frequencyMinutes,
    staleThresholdMinutes: row.staleThresholdMinutes,
    enabled: row.enabled,
    lastSuccessAt: iso(row.lastSuccessAt),
    lastStatus: row.lastStatus,
    createdAt: iso(row.createdAt),
    updatedAt: iso(row.updatedAt)
  }
}

export async function listSyncSources(): Promise<SyncSourceRow[]> {
  const rows = await getDb().select().from(syncSources).orderBy(asc(syncSources.createdAt))
  return rows.map(toRow)
}

export async function getSyncSource(id: string): Promise<SyncSourceRow | null> {
  const rows = await getDb().select().from(syncSources).where(eq(syncSources.id, id)).limit(1)
  return rows[0] ? toRow(rows[0]) : null
}

/** 取啟用中的來源：優先手動指定 type，否則取建立最早的一條 */
export async function getActiveSource(type?: SyncSourceType): Promise<SyncSourceRow | null> {
  const all = await listSyncSources()
  const pool = all.filter(s => s.enabled && (!type || s.type === type))
  return pool[0] ?? null
}

/** 取需要定時同步的啟用來源（mysql / api） */
export async function listSchedulableSources(): Promise<SyncSourceRow[]> {
  const all = await listSyncSources()
  return all.filter(s => s.enabled && s.type !== 'csv')
}

export interface SyncSourceInput {
  name?: string
  frequencyMinutes?: number | null
  staleThresholdMinutes?: number | null
  enabled?: boolean
  config?: Record<string, unknown>
}

/** 各類型的必填 config 欄位（值須為非空字串） */
const REQUIRED_CONFIG_KEYS: Record<SyncSourceType, readonly string[]> = {
  csv: [],
  mysql: ['productsView', 'departuresView'],
  api: ['baseUrl']
}

/** mysql 視圖名：安全識別符（table 或 schema.table），與 mysql.ts 的 IDENT_RE 一致 */
const VIEW_IDENT_RE = /^[A-Za-z0-9_$]+(\.[A-Za-z0-9_$]+)?$/

/**
 * 落盤前校驗來源 config：否則缺必填欄位 / 型別錯誤的配置會被存下來，
 * 直到下次同步才在適配器裡失敗（錯誤延後且變成整次同步失敗）。
 */
function validateSourceConfig(type: SyncSourceType, config: Record<string, unknown>): void {
  const issues: { level: 'error'; field: string; message: string }[] = []
  for (const key of REQUIRED_CONFIG_KEYS[type]) {
    const value = config[key]
    if (typeof value !== 'string' || !value.trim()) {
      issues.push({ level: 'error', field: key, message: `請填寫 ${key}` })
    }
  }
  if (type === 'api') {
    const baseUrl = config.baseUrl
    if (typeof baseUrl === 'string' && baseUrl.trim() && !/^https?:\/\//i.test(baseUrl.trim())) {
      issues.push({ level: 'error', field: 'baseUrl', message: 'baseUrl 需為 http/https 開頭的網址' })
    }
  }
  if (type === 'mysql') {
    for (const key of ['productsView', 'departuresView', 'portalView']) {
      const value = config[key]
      if (value === undefined || value === null || value === '') continue
      if (typeof value !== 'string' || !VIEW_IDENT_RE.test(value.trim())) {
        issues.push({ level: 'error', field: key, message: `${key} 只能為字母、數字、_、$（可帶 schema 前綴）` })
      }
    }
  }
  if (issues.length) throw new CmsError(400, 'INVALID_CONFIG', '來源配置不正確', issues)
}

export async function updateSyncSource(id: string, input: SyncSourceInput, userId: string): Promise<SyncSourceRow> {
  const db = getDb()
  const existing = await db.select().from(syncSources).where(eq(syncSources.id, id)).limit(1)
  const row = existing[0]
  if (!row) throw new CmsError(404, 'NOT_FOUND', '同步來源不存在')

  const set: Partial<typeof syncSources.$inferInsert> = { updatedAt: new Date() }
  if (input.name !== undefined) {
    const name = input.name.trim()
    if (!name) throw new CmsError(400, 'INVALID_NAME', '來源名稱不能為空', [
      { level: 'error', field: 'name', message: '來源名稱不能為空' }
    ])
    set.name = name.slice(0, 128)
  }
  if (input.frequencyMinutes !== undefined) set.frequencyMinutes = normalizePositive(input.frequencyMinutes)
  if (input.staleThresholdMinutes !== undefined) set.staleThresholdMinutes = normalizePositive(input.staleThresholdMinutes)
  if (input.enabled !== undefined) set.enabled = input.enabled
  if (input.config !== undefined) {
    validateSourceConfig(row.type as SyncSourceType, input.config)
    set.config = input.config as never
  }

  await db.update(syncSources).set(set).where(eq(syncSources.id, id))
  await writeAuditLog({
    userId,
    action: 'sync.source',
    domain: 'sync',
    entityId: id,
    before: { name: row.name, enabled: row.enabled, frequencyMinutes: row.frequencyMinutes, staleThresholdMinutes: row.staleThresholdMinutes },
    after: { name: set.name, enabled: set.enabled, frequencyMinutes: set.frequencyMinutes, staleThresholdMinutes: set.staleThresholdMinutes }
  })

  const updated = await getSyncSource(id)
  return updated!
}

function normalizePositive(value: number | null): number | null {
  if (value === null) return null
  const n = Number(value)
  if (!Number.isFinite(n) || n <= 0) return null
  return Math.trunc(n)
}

/** 更新來源的最後狀態（每次同步結束時呼叫；不寫審計，屬運行時欄位） */
export async function touchSourceStatus(
  id: string,
  status: string,
  successAt?: Date | null
): Promise<void> {
  const set: Partial<typeof syncSources.$inferInsert> = { lastStatus: status, updatedAt: new Date() }
  if (successAt) set.lastSuccessAt = successAt
  await getDb().update(syncSources).set(set).where(eq(syncSources.id, id))
}
