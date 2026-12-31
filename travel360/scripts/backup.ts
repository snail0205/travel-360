/**
 * CMS 資料備份腳本（方案 §11 D20）。
 *
 * 備份內容：
 *   1. MySQL 業務庫：結構 + 資料，輸出與 mysqldump 相容的 cms.sql
 *   2. 媒體檔：僅當使用本地檔案系統儲存（MEDIA_LOCAL_DIR）時整目錄複製；
 *      生產用物件存儲（S3 / COS）時跳過，並在 manifest 標明（依賴對象存儲自身的版本與生命週期）
 *   3. manifest.json：時間、來源、檔案清單、還原說明
 *
 * 為何不用 mysqldump：開發機（Windows）與容器環境不一定有該執行檔，且 CMS 資料量小。
 * 這裡用 mysql2 走 SHOW CREATE TABLE + SELECT 做邏輯匯出，產出仍可用 `mysql < cms.sql` 還原。
 *
 * 用法（在 travel360 目錄）：
 *   npm run backup                    # 備份到 ./storage/backups/<時間戳>
 *   npm run backup -- --out D:\bak    # 指定輸出根目錄（亦可用環境變數 BACKUP_DIR）
 *   npm run backup -- --keep 7        # 備份後只保留最近 7 份（預設 14；0 表示不清理）
 *   npm run backup -- --no-media      # 跳過媒體檔（只備份資料庫）
 */

import 'dotenv/config'
import { cp, mkdir, readdir, rm, stat, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import mysql from 'mysql2/promise'
import type { Connection } from 'mysql2/promise'

// ---------------------------------------------------------------------------
// 參數
// ---------------------------------------------------------------------------

function argValue(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag)
  if (idx === -1) return undefined
  const next = process.argv[idx + 1]
  return next && !next.startsWith('--') ? next : ''
}

const outRoot = resolve(process.cwd(), argValue('--out') || process.env.BACKUP_DIR || './storage/backups')
const keepArg = argValue('--keep')
const keepRaw = Number(keepArg === undefined || keepArg === '' ? '14' : keepArg)
const keep = Number.isFinite(keepRaw) && keepRaw >= 0 ? Math.trunc(keepRaw) : 14
const withMedia = !process.argv.includes('--no-media')

// ---------------------------------------------------------------------------
// 工具
// ---------------------------------------------------------------------------

function timestamp(now = new Date()): string {
  const p = (n: number, len = 2) => String(n).padStart(len, '0')
  return `${now.getFullYear()}${p(now.getMonth() + 1)}${p(now.getDate())}-${p(now.getHours())}${p(now.getMinutes())}${p(now.getSeconds())}`
}

/** 逐值轉為 SQL 字面量。連線以 dateStrings/jsonStrings=true 讀取，日期與 JSON 皆為原始字串。 */
function toSql(conn: Connection, value: unknown): string {
  if (value === null || value === undefined) return 'NULL'
  if (Buffer.isBuffer(value)) return `X'${value.toString('hex')}'`
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : 'NULL'
  if (typeof value === 'boolean') return value ? '1' : '0'
  if (typeof value === 'bigint') return String(value)
  if (typeof value === 'object') return conn.escape(JSON.stringify(value))
  return conn.escape(String(value))
}

interface TableReport {
  name: string
  rows: number
  insertStatements: number
}

// ---------------------------------------------------------------------------
// 備份主流程
// ---------------------------------------------------------------------------

async function dumpDatabase(dir: string): Promise<{ file: string; tables: TableReport[] }> {
  const url = process.env.DATABASE_URL
  if (!url) throw new Error('DATABASE_URL 未配置，請檢查 .env')

  const conn = await mysql.createConnection({
    uri: url,
    charset: 'utf8mb4',
    timezone: 'Z',
    dateStrings: true,
    jsonStrings: true,
    allowPublicKeyRetrieval: true
  })

  try {
    const parsed = new URL(url)
    const database = parsed.pathname.replace(/^\//, '')

    const [tableRows] = await conn.query(
      "SELECT table_name AS name FROM information_schema.tables WHERE table_schema = ? AND table_type = 'BASE TABLE' ORDER BY table_name",
      [database]
    )
    const tables = (tableRows as { name: string }[]).map(r => r.name)

    const chunks: string[] = []
    chunks.push(`-- 旅遊360 CMS 資料庫備份`)
    chunks.push(`-- 來源: ${parsed.host}/${database}`)
    chunks.push(`-- 產生時間: ${new Date().toISOString()}`)
    chunks.push(`-- 還原: mysql -h <host> -P <port> -u <user> -p <database> < cms.sql`)
    chunks.push('SET NAMES utf8mb4;')
    chunks.push('SET FOREIGN_KEY_CHECKS=0;')
    chunks.push('')

    const reports: TableReport[] = []
    const batchSize = 200

    for (const name of tables) {
      const id = conn.escapeId(name)
      const [createRows] = await conn.query(`SHOW CREATE TABLE ${id}`)
      const ddl = (createRows as Record<string, string>[])[0]?.['Create Table'] || ''

      chunks.push(`-- ---------- ${name} ----------`)
      chunks.push(`DROP TABLE IF EXISTS ${id};`)
      if (ddl) chunks.push(`${ddl};`)

      const [rows] = await conn.query(`SELECT * FROM ${id}`)
      const records = rows as Record<string, unknown>[]
      let insertStatements = 0

      if (records.length) {
        const columns = Object.keys(records[0]!)
        const columnList = columns.map(c => conn.escapeId(c)).join(', ')
        for (let i = 0; i < records.length; i += batchSize) {
          const slice = records.slice(i, i + batchSize)
          const values = slice
            .map(row => `(${columns.map(c => toSql(conn, row[c])).join(', ')})`)
            .join(',\n  ')
          chunks.push(`INSERT INTO ${id} (${columnList}) VALUES\n  ${values};`)
          insertStatements++
        }
      } else {
        chunks.push(`-- （空表，無資料）`)
      }
      chunks.push('')
      reports.push({ name, rows: records.length, insertStatements })
    }

    chunks.push('SET FOREIGN_KEY_CHECKS=1;')

    const file = join(dir, 'cms.sql')
    await writeFile(file, chunks.join('\n'), 'utf8')
    return { file, tables: reports }
  } finally {
    await conn.end()
  }
}

async function copyMedia(dir: string): Promise<{ copied: boolean; note: string; dest?: string }> {
  const localDir = process.env.MEDIA_LOCAL_DIR || './storage/media'
  const s3Configured = Boolean(process.env.S3_BUCKET && process.env.S3_ENDPOINT)

  if (s3Configured && !process.env.MEDIA_LOCAL_DIR) {
    return { copied: false, note: '媒體存於物件存儲（S3/COS），請依對象存儲的版本與生命週期策略備份' }
  }

  const src = resolve(process.cwd(), localDir)
  try {
    const info = await stat(src)
    if (!info.isDirectory()) return { copied: false, note: `MEDIA_LOCAL_DIR 非目錄：${src}` }
  } catch {
    return { copied: false, note: `本地媒體目錄不存在，略過：${src}` }
  }

  const dest = join(dir, 'media')
  await cp(src, dest, { recursive: true })
  return { copied: true, note: `已複製本地媒體目錄：${src}`, dest }
}

async function pruneOldBackups(): Promise<string[]> {
  if (keep <= 0) return []
  let entries: string[]
  try {
    entries = await readdir(outRoot)
  } catch {
    return []
  }
  const backups = entries
    .filter(name => /^\d{8}-\d{6}$/.test(name))
    .sort()
    .reverse()
  const victims = backups.slice(keep)
  for (const name of victims) {
    await rm(join(outRoot, name), { recursive: true, force: true })
  }
  return victims
}

async function main() {
  const startedAt = new Date()
  const dir = join(outRoot, timestamp(startedAt))
  await mkdir(dir, { recursive: true })

  const { file, tables } = await dumpDatabase(dir)
  const sqlSize = (await stat(file)).size
  const totalRows = tables.reduce((sum, t) => sum + t.rows, 0)

  const media = withMedia ? await copyMedia(dir) : { copied: false, note: '依 --no-media 跳過媒體檔' }

  const manifest = {
    createdAt: startedAt.toISOString(),
    site: process.env.NUXT_PUBLIC_SITE_URL || '',
    database: process.env.DATABASE_URL ? new URL(process.env.DATABASE_URL).pathname.replace(/^\//, '') : '',
    sql: { file: 'cms.sql', bytes: sqlSize, tables: tables.length, rows: totalRows },
    media,
    restore: 'mysql -h <host> -P <port> -u <user> -p <database> < cms.sql',
    notes: [
      'cms.sql 為完整結構 + 資料；還原前請確認目標庫已存在且為空庫或可覆蓋。',
      '媒體檔若存物件存儲，不在本備份內，請另行採用對象存儲的版本/複製策略。'
    ]
  }
  await writeFile(join(dir, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8')

  const pruned = await pruneOldBackups()

  console.log('[backup] 備份完成')
  console.log(`  目錄：${dir}`)
  console.log(`  資料庫：${tables.length} 張表 / ${totalRows} 行 → cms.sql (${(sqlSize / 1024).toFixed(1)} KB)`)
  console.log(`  媒體：${media.note}`)
  if (pruned.length) console.log(`  清理舊備份 ${pruned.length} 份（保留最近 ${keep} 份）`)
  console.log(`  還原：mysql -h <host> -P <port> -u <user> -p <database> < "${join(dir, 'cms.sql')}"`)
}

main()
  .catch((err) => {
    console.error('[backup] 失敗：', err instanceof Error ? err.message : err)
    process.exitCode = 1
  })
