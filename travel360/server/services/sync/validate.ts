/**
 * 同步行校驗與規範化（方案 §8.3 步驟 ②）。
 *
 * 輸入是適配器輸出的原始行（字串），輸出是可直接投影的 ProductRecord / DepartureRecord：
 *   - 價格：十進位字串 → 分（"1299.00" → 129900），空 / null → null，非法記行級錯誤
 *   - 時間：必須帶時區（Z 或 ±hh:mm）；departDate 必須 YYYY-MM-DD
 *   - 狀態：經 status_dictionaries 解析（同時接受代碼與中文標籤）；未識別保留原值 + warning
 *   - 鍵唯一：產品鍵 tourCode、團期鍵 (tourCode, departDate) 衝突記行級錯誤
 *   - 產品編號與團號衝突檢測
 *
 * 行級錯誤定位 row_no + field，進入 sync_runs.error_detail；不可靜默跳過。
 */

import { eq } from 'drizzle-orm'
import { getDb } from '../../db/client'
import { productTypeMappings, statusDictionaries } from '../../db/schema'
import type { RawFetchResult, SyncRawRow } from './adapter'

export interface RowIssue {
  rowNo: number
  entity: 'product' | 'departure' | 'portal'
  level: 'error' | 'warning'
  field: string
  message: string
}

export interface ProductRecord {
  rowNo: number
  tourCode: string
  productNo: string | null
  name: string
  productType: string | null
  productNature: string | null
  productStatusCode: string | null
  auditStatusCode: string | null
  saleStatusCode: string | null
  operateStatusCode: string | null
  sourceUpdatedAt: Date | null
  raw: SyncRawRow
}

export interface DepartureRecord {
  rowNo: number
  tourCode: string
  departDate: string
  currency: string | null
  adultCents: number | null
  childCents: number | null
  infantCents: number | null
  displayPriceCents: number | null
  displayPriceNote: string | null
  minPax: number | null
  bookedPax: number | null
  statusCode: string | null
  statusLabel: string | null
  sourceUpdatedAt: Date | null
  raw: SyncRawRow
}

export interface PortalRecord {
  rowNo: number
  tourCode: string
  portal: Record<string, unknown>
}

export interface DictEntry {
  code: string
  label: string | null
  isVisible: boolean
}

export interface StatusDicts {
  /** kind → (代碼 → 條目)，用於可見性判定 */
  byKind: Record<string, Map<string, DictEntry>>
  /** 已配置（≥1 條啟用）的 kind，未配置時不做「未識別」告警，避免誤報 */
  configured: Set<string>
}

export interface NormalizeResult {
  products: ProductRecord[]
  departures: DepartureRecord[]
  portals: PortalRecord[]
  issues: RowIssue[]
  dicts: StatusDicts
  categoryByType: Map<string, string>
}

// ---------------------------------------------------------------------------
// 基礎解析
// ---------------------------------------------------------------------------

function emptyish(value: string | undefined): boolean {
  const s = (value ?? '').trim()
  return !s || s.toLowerCase() === 'null'
}

export function parseCents(input: string | undefined): { ok: boolean; value: number | null } {
  if (emptyish(input)) return { ok: true, value: null }
  const s = (input ?? '').trim()
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return { ok: false, value: null }
  const n = Number(s)
  if (!Number.isFinite(n)) return { ok: false, value: null }
  return { ok: true, value: Math.round(n * 100) }
}

export function parseSourceTime(input: string | undefined): { ok: boolean; value: Date | null } {
  if (emptyish(input)) return { ok: true, value: null }
  const s = (input ?? '').trim()
  if (!/(Z|[+-]\d{2}:\d{2})$/.test(s)) return { ok: false, value: null }
  const d = new Date(s)
  if (Number.isNaN(d.getTime())) return { ok: false, value: null }
  return { ok: true, value: d }
}

export function isDateString(value: string | undefined): boolean {
  const s = (value ?? '').trim()
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false
  const d = new Date(`${s}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s
}

function parseInteger(input: string | undefined): { ok: boolean; value: number | null } {
  if (emptyish(input)) return { ok: true, value: null }
  const s = (input ?? '').trim()
  if (!/^\d+$/.test(s)) return { ok: false, value: null }
  return { ok: true, value: Number(s) }
}

function nullableText(input: string | undefined): string | null {
  const s = (input ?? '').trim()
  return s ? s : null
}

// ---------------------------------------------------------------------------
// 狀態字典
// ---------------------------------------------------------------------------

const DICT_KINDS = ['product_status', 'audit_status', 'sale_status', 'operate_status', 'departure_status'] as const

export async function loadStatusDicts(): Promise<StatusDicts> {
  const { dicts } = await loadDictContext()
  return dicts
}

/** 產品類型 → 網站分類 key（僅啟用中的映射）；key 以小寫比對 */
export async function loadCategoryMap(): Promise<Map<string, string>> {
  const rows = await getDb()
    .select({ sourceValue: productTypeMappings.sourceValue, websiteCategoryKey: productTypeMappings.websiteCategoryKey })
    .from(productTypeMappings)
    .where(eq(productTypeMappings.enabled, true))
  return new Map(rows.map(r => [r.sourceValue.trim().toLowerCase(), r.websiteCategoryKey]))
}

async function loadDictContext(): Promise<{ dicts: StatusDicts; lookup: Record<string, Map<string, DictEntry>> }> {
  const rows = await getDb()
    .select({
      kind: statusDictionaries.kind,
      sourceCode: statusDictionaries.sourceCode,
      sourceLabel: statusDictionaries.sourceLabel,
      frontendLabel: statusDictionaries.frontendLabel,
      isVisible: statusDictionaries.isVisible
    })
    .from(statusDictionaries)
    .where(eq(statusDictionaries.enabled, true))

  const byKind: Record<string, Map<string, DictEntry>> = {}
  const lookup: Record<string, Map<string, DictEntry>> = {}
  const configured = new Set<string>()

  for (const row of rows) {
    const entry: DictEntry = {
      code: row.sourceCode,
      label: (row.frontendLabel || row.sourceLabel || '').trim() || null,
      isVisible: row.isVisible === true
    }
    ;(byKind[row.kind] ??= new Map()).set(row.sourceCode, entry)
    const lk = (lookup[row.kind] ??= new Map())
    lk.set(row.sourceCode.toLowerCase(), entry)
    const label = (row.sourceLabel || '').trim().toLowerCase()
    if (label) lk.set(label, entry)
    configured.add(row.kind)
  }

  return { dicts: { byKind, configured }, lookup }
}

interface ResolvedStatus {
  code: string | null
  label: string | null
  recognized: boolean
}

function resolveStatus(
  kind: string,
  raw: string | undefined,
  lookup: Record<string, Map<string, DictEntry>>,
  configured: Set<string>
): ResolvedStatus {
  const value = (raw ?? '').trim()
  if (!value) return { code: null, label: null, recognized: true }
  const hit = lookup[kind]?.get(value.toLowerCase())
  if (hit) return { code: hit.code, label: hit.label ?? value, recognized: true }
  // 字典尚未配置此類別時，接受原值但不告警；已配置但未命中 → 未識別
  return { code: value, label: value, recognized: !configured.has(kind) }
}

// ---------------------------------------------------------------------------
// 主流程
// ---------------------------------------------------------------------------

export async function normalizeAndValidate(raw: RawFetchResult): Promise<NormalizeResult> {
  const issues: RowIssue[] = []
  const { dicts, lookup } = await loadDictContext()
  const categoryByType = await loadCategoryMap()

  // -------- products --------
  const products: ProductRecord[] = []
  const seenTour = new Map<string, number>()
  const productNoToTour = new Map<string, string>()

  raw.products.forEach((row, idx) => {
    const rowNo = idx + 2 // 表頭為第 1 行
    const tourCode = (row.tourCode ?? '').trim()
    if (!tourCode) {
      issues.push({ rowNo, entity: 'product', level: 'error', field: 'tourCode', message: '缺少團號（tourCode）' })
      return
    }
    if (seenTour.has(tourCode)) {
      issues.push({ rowNo, entity: 'product', level: 'error', field: 'tourCode', message: `團號「${tourCode}」重複（首見於第 ${seenTour.get(tourCode)} 行）` })
      return
    }
    seenTour.set(tourCode, rowNo)

    const updated = parseSourceTime(row.updatedAt)
    if (!updated.ok) {
      issues.push({ rowNo, entity: 'product', level: 'error', field: 'updatedAt', message: 'updatedAt 需帶時區（Z 或 +08:00）' })
    }

    const productStatus = resolveStatus('product_status', row.productStatus, lookup, dicts.configured)
    const auditStatus = resolveStatus('audit_status', row.auditStatus, lookup, dicts.configured)
    const saleStatus = resolveStatus('sale_status', row.saleStatus, lookup, dicts.configured)
    const operateStatus = resolveStatus('operate_status', row.operateStatus, lookup, dicts.configured)
    for (const [field, status] of [
      ['productStatus', productStatus],
      ['auditStatus', auditStatus],
      ['saleStatus', saleStatus],
      ['operateStatus', operateStatus]
    ] as const) {
      if (!status.recognized) {
        issues.push({ rowNo, entity: 'product', level: 'warning', field, message: `未識別的狀態值「${row[field]}」，已保留原值` })
      }
    }

    const productNo = nullableText(row.productNo)
    if (productNo) {
      const prev = productNoToTour.get(productNo)
      if (prev && prev !== tourCode) {
        issues.push({ rowNo, entity: 'product', level: 'warning', field: 'productNo', message: `產品編號「${productNo}」同時對應團號「${prev}」與「${tourCode}」` })
      } else {
        productNoToTour.set(productNo, tourCode)
      }
    }

    products.push({
      rowNo,
      tourCode,
      productNo,
      name: (row.name ?? '').trim(),
      productType: nullableText(row.productType),
      productNature: nullableText(row.productNature),
      productStatusCode: productStatus.code,
      auditStatusCode: auditStatus.code,
      saleStatusCode: saleStatus.code,
      operateStatusCode: operateStatus.code,
      sourceUpdatedAt: updated.value,
      raw: row
    })
  })

  // -------- departures --------
  const departures: DepartureRecord[] = []
  const seenDeparture = new Map<string, number>()

  raw.departures.forEach((row, idx) => {
    const rowNo = idx + 2
    const tourCode = (row.tourCode ?? '').trim()
    const departDate = (row.departDate ?? '').trim()
    if (!tourCode) {
      issues.push({ rowNo, entity: 'departure', level: 'error', field: 'tourCode', message: '缺少團號（tourCode）' })
      return
    }
    if (!isDateString(departDate)) {
      issues.push({ rowNo, entity: 'departure', level: 'error', field: 'departDate', message: 'departDate 必須為 YYYY-MM-DD' })
      return
    }
    const key = `${tourCode}|${departDate}`
    if (seenDeparture.has(key)) {
      issues.push({ rowNo, entity: 'departure', level: 'error', field: 'departDate', message: `團期重複：${tourCode} / ${departDate}（首見於第 ${seenDeparture.get(key)} 行）` })
      return
    }
    seenDeparture.set(key, rowNo)

    const priceFields = [
      ['adultCents', 'adultPrice', row.adultPrice],
      ['childCents', 'childPrice', row.childPrice],
      ['infantCents', 'infantPrice', row.infantPrice],
      ['displayPriceCents', 'displayPrice', row.displayPrice]
    ] as const
    const cents: Record<'adultCents' | 'childCents' | 'infantCents' | 'displayPriceCents', number | null> = {
      adultCents: null,
      childCents: null,
      infantCents: null,
      displayPriceCents: null
    }
    let priceBad = false
    for (const [target, field, value] of priceFields) {
      const parsed = parseCents(value)
      if (!parsed.ok) {
        priceBad = true
        issues.push({ rowNo, entity: 'departure', level: 'error', field, message: `價格格式不正確：「${value}」` })
      }
      cents[target] = parsed.value
    }
    if (priceBad) return

    const minPax = parseInteger(row.minPax)
    const bookedPax = parseInteger(row.bookedPax)
    if (!minPax.ok) issues.push({ rowNo, entity: 'departure', level: 'error', field: 'minPax', message: 'minPax 必須為整數' })
    if (!bookedPax.ok) issues.push({ rowNo, entity: 'departure', level: 'error', field: 'bookedPax', message: 'bookedPax 必須為整數' })
    if (!minPax.ok || !bookedPax.ok) return

    const updated = parseSourceTime(row.updatedAt)
    if (!updated.ok) {
      issues.push({ rowNo, entity: 'departure', level: 'error', field: 'updatedAt', message: 'updatedAt 需帶時區（Z 或 +08:00）' })
    }

    const status = resolveStatus('departure_status', row.status, lookup, dicts.configured)
    if (!status.recognized) {
      issues.push({ rowNo, entity: 'departure', level: 'warning', field: 'status', message: `未識別的團期狀態「${row.status}」，已保留原值` })
    }

    if (!seenTour.has(tourCode)) {
      issues.push({ rowNo, entity: 'departure', level: 'warning', field: 'tourCode', message: `團期所屬團號「${tourCode}」不在本次產品檔案中` })
    }

    departures.push({
      rowNo,
      tourCode,
      departDate,
      currency: nullableText(row.currency),
      adultCents: cents.adultCents,
      childCents: cents.childCents,
      infantCents: cents.infantCents,
      displayPriceCents: cents.displayPriceCents,
      displayPriceNote: nullableText(row.displayPriceNote),
      minPax: minPax.value,
      bookedPax: bookedPax.value,
      statusCode: status.code,
      statusLabel: status.label,
      sourceUpdatedAt: updated.value,
      raw: row
    })
  })

  // -------- portal（可選） --------
  const portals: PortalRecord[] = []
  const seenPortal = new Map<string, number>()
  raw.portal.forEach((row, idx) => {
    const rowNo = idx + 2
    const tourCode = (row.tourCode ?? '').trim()
    if (!tourCode) {
      issues.push({ rowNo, entity: 'portal', level: 'error', field: 'tourCode', message: '缺少團號（tourCode）' })
      return
    }
    if (seenPortal.has(tourCode)) {
      issues.push({ rowNo, entity: 'portal', level: 'error', field: 'tourCode', message: `門戶詳情重複：${tourCode}（首見於第 ${seenPortal.get(tourCode)} 行）` })
      return
    }
    seenPortal.set(tourCode, rowNo)

    const text = (row.portalJson ?? '').trim()
    if (!text) {
      portals.push({ rowNo, tourCode, portal: {} })
      return
    }
    try {
      const parsed = JSON.parse(text)
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('not-object')
      }
      portals.push({ rowNo, tourCode, portal: parsed as Record<string, unknown> })
    } catch {
      issues.push({ rowNo, entity: 'portal', level: 'error', field: 'portalJson', message: 'portalJson 不是合法的 JSON 物件' })
    }
  })

  return { products, departures, portals, issues, dicts, categoryByType }
}

export function summarizeIssues(issues: RowIssue[]): { errors: number; warnings: number; failedRows: number } {
  const errors = issues.filter(i => i.level === 'error').length
  const warnings = issues.filter(i => i.level === 'warning').length
  const failedRows = new Set(issues.filter(i => i.level === 'error').map(i => `${i.entity}:${i.rowNo}`)).size
  return { errors, warnings, failedRows }
}

export { DICT_KINDS }
