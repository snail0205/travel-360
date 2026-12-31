/**
 * CSV 適配器（方案 §8.2）。
 *
 * 兩份固定列檔案，缺列或列順序變化直接拒絕整份：
 *   products.csv    productNo, tourCode, name, productType, productNature, productStatus, auditStatus, saleStatus, operateStatus, updatedAt
 *   departures.csv  tourCode, departDate, currency, adultPrice, childPrice, infantPrice, displayPrice, displayPriceNote, minPax, bookedPax, status, updatedAt
 *   portal.csv      tourCode, portalJson（可選）
 *
 * 價格 / 時間 / 日期解析與狀態字典匹配統一放在 validate.ts，
 * 這裡只負責「列契約校驗」與「模板生成」。
 */

import { parse } from 'csv-parse/sync'
import type { RawFetchResult, SyncAdapter, SyncInput, SyncRawRow } from './adapter'
import { registerAdapter } from './adapter'

export const PRODUCT_COLUMNS = [
  'productNo',
  'tourCode',
  'name',
  'productType',
  'productNature',
  'productStatus',
  'auditStatus',
  'saleStatus',
  'operateStatus',
  'updatedAt'
] as const

export const DEPARTURE_COLUMNS = [
  'tourCode',
  'departDate',
  'currency',
  'adultPrice',
  'childPrice',
  'infantPrice',
  'displayPrice',
  'displayPriceNote',
  'minPax',
  'bookedPax',
  'status',
  'updatedAt'
] as const

export const PORTAL_COLUMNS = ['tourCode', 'portalJson'] as const

/** 列契約不符：整個檔案拒絕，錯誤摘要列明缺失 / 多餘 / 順序問題 */
export class CsvContractError extends Error {
  constructor(
    public file: string,
    public readonly detail: { missing: string[]; extra: string[]; orderMismatch: boolean; expected: string[]; actual: string[] }
  ) {
    const parts: string[] = []
    if (detail.missing.length) parts.push(`缺少欄位：${detail.missing.join('、')}`)
    if (detail.extra.length) parts.push(`多餘欄位：${detail.extra.join('、')}`)
    if (detail.orderMismatch && !detail.missing.length && !detail.extra.length) parts.push('欄位順序與契約不符')
    super(`${file} 欄位不符（${parts.join('；') || '未知'}）`)
    this.name = 'CsvContractError'
  }
}

interface ParsedTable {
  header: string[]
  rows: SyncRawRow[]
}

function parseTable(text: string, expected: readonly string[], file: string): ParsedTable {
  const records = parse(text, {
    bom: true,
    skip_empty_lines: true,
    trim: true,
    relax_column_count: false
  }) as string[][]

  if (!records.length) {
    throw new CsvContractError(file, { missing: [...expected], extra: [], orderMismatch: false, expected: [...expected], actual: [] })
  }

  const header = (records[0] ?? []).map(h => h.trim())
  const expectedList = [...expected]
  const missing = expectedList.filter(c => !header.includes(c))
  const extra = header.filter(c => !expectedList.includes(c))
  const orderMismatch = !missing.length && !extra.length && header.join(',') !== expectedList.join(',')
  if (missing.length || extra.length || orderMismatch) {
    throw new CsvContractError(file, { missing, extra, orderMismatch, expected: expectedList, actual: header })
  }

  const index = new Map(header.map((h, i) => [h, i]))
  const rows: SyncRawRow[] = []
  for (let i = 1; i < records.length; i++) {
    const cells = records[i] ?? []
    const row: SyncRawRow = {}
    for (const col of expectedList) {
      row[col] = (cells[index.get(col)!] ?? '').trim()
    }
    rows.push(row)
  }
  return { header, rows }
}

export interface CsvParseResult {
  result: RawFetchResult
}

/** 解析三份 CSV 文字（缺 products / departures 視為空檔案 → 交由上層拒絕整份） */
export function parseCsvFiles(files: { products?: string; departures?: string; portal?: string }): CsvParseResult {
  const products = parseTable(files.products ?? '', PRODUCT_COLUMNS, 'products.csv')
  const departures = parseTable(files.departures ?? '', DEPARTURE_COLUMNS, 'departures.csv')
  const portal = files.portal && files.portal.trim()
    ? parseTable(files.portal, PORTAL_COLUMNS, 'portal.csv')
    : null

  return {
    result: {
      products: products.rows,
      departures: departures.rows,
      portal: portal?.rows ?? [],
      sourceTime: new Date().toISOString(),
      columns: {
        products: products.header,
        departures: departures.header,
        portal: portal?.header ?? null
      }
    }
  }
}

/** CSV 適配器的 fetch：直接解析上傳內容（commit 階段改讀 sync_stage_rows，不走此路徑） */
export const csvAdapter: SyncAdapter = {
  name: 'csv',
  type: 'csv',
  async fetch(input: SyncInput): Promise<RawFetchResult> {
    return parseCsvFiles(input.files ?? {}).result
  }
}

registerAdapter(csvAdapter)

// ---------------------------------------------------------------------------
// 模板生成（含表頭與示例列）
// ---------------------------------------------------------------------------

function exampleRow(columns: readonly string[], values: Record<string, string>): string {
  return columns.map(c => {
    const v = values[c] ?? ''
    return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v
  }).join(',')
}

export interface CsvTemplate {
  products: string
  departures: string
  portal: string
  /** 供介面展示的下載檔名 */
  filenames: { products: string; departures: string; portal: string }
  instructions: string[]
}

export function buildCsvTemplate(): CsvTemplate {
  const products = [
    PRODUCT_COLUMNS.join(','),
    exampleRow(PRODUCT_COLUMNS, {
      productNo: 'P000001',
      tourCode: 'T360-0001',
      name: '示例團名（可留空由來源覆蓋）',
      productType: 'GROUP_TOUR',
      productNature: 'GROUP',
      productStatus: 'ON_SALE',
      auditStatus: 'APPROVED',
      saleStatus: 'SELLING',
      operateStatus: 'NORMAL',
      updatedAt: '2026-01-01T08:00:00+08:00'
    })
  ].join('\n')

  const departures = [
    DEPARTURE_COLUMNS.join(','),
    exampleRow(DEPARTURE_COLUMNS, {
      tourCode: 'T360-0001',
      departDate: '2026-02-01',
      currency: 'HKD',
      adultPrice: '1299.00',
      childPrice: '',
      infantPrice: '',
      displayPrice: '1299.00',
      displayPriceNote: '',
      minPax: '10',
      bookedPax: '3',
      status: 'AVAILABLE',
      updatedAt: '2026-01-01T08:00:00+08:00'
    })
  ].join('\n')

  const portal = [
    PORTAL_COLUMNS.join(','),
    exampleRow(PORTAL_COLUMNS, {
      tourCode: 'T360-0001',
      portalJson: '{"subtitle":"示例副標","highlights":["亮點一"]}'
    })
  ].join('\n')

  return {
    products,
    departures,
    portal,
    filenames: { products: 'products.csv', departures: 'departures.csv', portal: 'portal.csv' },
    instructions: [
      'products.csv 與 departures.csv 為必填，portal.csv 可選。',
      '欄位名稱、數量與順序必須與模板完全一致，否則整份拒絕。',
      '價格以十進位字串填寫（如 1299.00），空值或 null 視為未提供。',
      '日期時間必須帶時區（Z 或 +08:00），departDate 必須為 YYYY-MM-DD。',
      '狀態值可填來源代碼或中文標籤，未識別的值保留原值並告警，不中斷其他行。'
    ]
  }
}
