/**
 * MySQL 只讀適配器（方案 §8.1 首選）。
 *
 * 向母公司申請只讀帳號後，用獨立 mysql2 連接池（環境變數 LEGACY_DB_URL）連其從庫 / 只讀視圖，
 * 與 CMS 業務庫完全分離；本檔案只執行 SELECT，代碼層不提供任何寫入口。
 *
 * config（sync_sources.config）：
 *   { productsView: 'v_products', departuresView: 'v_departures', portalView?: 'v_portal' }
 * 視圖列名允許 camelCase 或 snake_case，這裡做一次容錯映射成契約列名。
 */

import mysql from 'mysql2/promise'
import type { RawFetchResult, SyncAdapter, SyncInput, SyncRawRow } from './adapter'
import { registerAdapter } from './adapter'
import { DEPARTURE_COLUMNS, PORTAL_COLUMNS, PRODUCT_COLUMNS } from './csv'

interface LegacyPoolGlobal {
  __t360LegacyPool?: mysql.Pool
}
declare global {
  // eslint-disable-next-line no-var
  var __t360LegacyPool: mysql.Pool | undefined
}

export class LegacyUnavailableError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'LegacyUnavailableError'
  }
}

export function getLegacyPool(): mysql.Pool {
  if (!globalThis.__t360LegacyPool) {
    const url = process.env.LEGACY_DB_URL
    if (!url) {
      throw new LegacyUnavailableError('未配置老系統只讀連線（LEGACY_DB_URL），請改用 CSV 上傳導入')
    }
    globalThis.__t360LegacyPool = mysql.createPool({
      uri: url,
      connectionLimit: 4,
      charset: 'utf8mb4',
      timezone: 'Z',
      allowPublicKeyRetrieval: true
    })
  }
  return globalThis.__t360LegacyPool
}

export async function closeLegacyPool(): Promise<void> {
  const pool = globalThis.__t360LegacyPool
  if (!pool) return
  globalThis.__t360LegacyPool = undefined
  await pool.end()
}

/** 只允許安全識別符（schema.table / table），避免拼接注入 */
const IDENT_RE = /^[A-Za-z0-9_$]+(\.[A-Za-z0-9_$]+)?$/

function safeIdent(name: unknown, label: string): string {
  const value = typeof name === 'string' ? name.trim() : ''
  if (!value || !IDENT_RE.test(value)) {
    throw new LegacyUnavailableError(`老系統來源未正確配置「${label}」視圖名稱`)
  }
  return value
}

function toCell(value: unknown): string {
  if (value === null || value === undefined) return ''
  if (value instanceof Date) return value.toISOString()
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}

function pick(row: Record<string, unknown>, candidates: string[]): string {
  for (const key of candidates) {
    if (key in row) return toCell(row[key])
  }
  return ''
}

function mapRow(row: Record<string, unknown>, columns: readonly string[]): SyncRawRow {
  const out: SyncRawRow = {}
  for (const col of columns) out[col] = pick(row, [col, camelToSnake(col), col.toUpperCase()])
  return out
}

function camelToSnake(value: string): string {
  return value.replace(/[A-Z]/g, ch => `_${ch.toLowerCase()}`)
}

async function selectAll(view: unknown, label: string): Promise<Record<string, unknown>[]> {
  const ident = safeIdent(view, label)
  const pool = getLegacyPool()
  const [rows] = await pool.query(`SELECT * FROM ${ident}`)
  return (Array.isArray(rows) ? rows : []) as Record<string, unknown>[]
}

export const mysqlAdapter: SyncAdapter = {
  name: 'mysql',
  type: 'mysql',
  async fetch(input: SyncInput): Promise<RawFetchResult> {
    const config = input.config ?? {}
    const productsView = config.productsView
    const departuresView = config.departuresView
    const portalView = config.portalView

    const [productRows, departureRows, portalRows] = await Promise.all([
      selectAll(productsView, 'productsView'),
      selectAll(departuresView, 'departuresView'),
      portalView ? selectAll(portalView, 'portalView') : Promise.resolve<Record<string, unknown>[]>([])
    ])

    return {
      products: productRows.map(r => mapRow(r, PRODUCT_COLUMNS)),
      departures: departureRows.map(r => mapRow(r, DEPARTURE_COLUMNS)),
      portal: portalRows.map(r => mapRow(r, PORTAL_COLUMNS)),
      sourceTime: new Date().toISOString(),
      columns: {
        products: [...PRODUCT_COLUMNS],
        departures: [...DEPARTURE_COLUMNS],
        portal: portalView ? [...PORTAL_COLUMNS] : null
      }
    }
  }
}

registerAdapter(mysqlAdapter)
