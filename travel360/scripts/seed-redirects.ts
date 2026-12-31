/**
 * 舊站 URL → 新站路徑 301 種子腳本（方案 §15.1 / §16；驗收 A17）。
 *
 * 來源依據：
 * - 業務說明書 §16 已明確的舊站地址（隱私政策、條款、分行、公司簡介、產品詳情）
 * - 產品詳情按「現有全部團號」生成前綴規則：/tourist-pc/package-detail/<團號> → /tour/<團號>
 *
 * 原則：
 * - 只做內容相同的 301，不整站導首頁，不產生重定向鏈與循環
 * - 冪等：以 source_path 去重，已存在的來源路徑跳過（不覆蓋後台人工維護的記錄）
 * - 後續拿到 T360／SEO 的完整舊 URL 對照表後，可在此檔追加，或直接在後台「重定向」維護
 *
 * 用法：npm run seed:redirects
 */

import 'dotenv/config'
import { eq, like } from 'drizzle-orm'
import { getDb, closeDb } from '../server/db/client'
import { redirects, tours as toursTable } from '../server/db/schema'

const db = getDb()

/** 舊站共同前綴（舊域名為 t360.com.hk/tourist-pc/**） */
const OLD_PREFIX = '/tourist-pc'

/** 逐條對照：舊站固定頁 → 新站頁面（內容相同才 301） */
const STATIC_REDIRECTS: { source: string; target: string; note: string }[] = [
  { source: `${OLD_PREFIX}/page/privacy`, target: '/privacy', note: '舊站隱私政策頁' },
  { source: `${OLD_PREFIX}/page/Terms&conditions`, target: '/terms', note: '舊站用戶協議頁' },
  { source: `${OLD_PREFIX}/page/terms`, target: '/terms', note: '舊站用戶協議頁（小寫別名）' },
  { source: `${OLD_PREFIX}/branch`, target: '/branches', note: '舊站分行地址頁' },
  { source: `${OLD_PREFIX}/branches`, target: '/branches', note: '舊站分行地址頁（複數別名）' },
  { source: `${OLD_PREFIX}/CompanyInformation`, target: '/about-us', note: '舊站公司簡介頁' },
  { source: `${OLD_PREFIX}/about-us`, target: '/about-us', note: '舊站公司簡介頁（新式別名）' },
  { source: `${OLD_PREFIX}/home`, target: '/', note: '舊站首頁路徑' },
  { source: OLD_PREFIX, target: '/', note: '舊站根路徑' },
  { source: `${OLD_PREFIX}/faq`, target: '/faq', note: '舊站常見問題頁' }
]

function normalize(raw: string): string {
  const trimmed = raw.trim()
  return trimmed.length > 1 ? trimmed.replace(/\/+$/, '') : trimmed
}

async function main() {
  const existing = await db.select({ sourcePath: redirects.sourcePath }).from(redirects)
  const exists = new Set(existing.map(row => normalize(row.sourcePath)))

  // 1) 舊站固定頁
  const rows: { sourcePath: string; targetPath: string; statusCode: number; note: string; origin: string; enabled: boolean }[] = []
  let skipped = 0

  for (const item of STATIC_REDIRECTS) {
    const source = normalize(item.source)
    if (exists.has(source)) {
      skipped++
      continue
    }
    exists.add(source)
    rows.push({
      sourcePath: source,
      targetPath: item.target,
      statusCode: 301,
      note: item.note,
      origin: 'manual',
      enabled: true
    })
  }

  // 2) 產品詳情前綴規則：/tourist-pc/package-detail/<團號> → /tour/<團號>
  const tourRows = await db.select({ tourCode: toursTable.tourCode }).from(toursTable)
  for (const { tourCode } of tourRows) {
    const code = String(tourCode || '').trim()
    if (!code) continue
    const source = normalize(`${OLD_PREFIX}/package-detail/${code}`)
    if (exists.has(source)) {
      skipped++
      continue
    }
    exists.add(source)
    rows.push({
      sourcePath: source,
      targetPath: `/tour/${code}`,
      statusCode: 301,
      note: '舊站產品詳情頁',
      origin: 'manual',
      enabled: true
    })
  }

  // 3) 寫入（分批，避免單次 SQL 過大）
  const chunkSize = 100
  let inserted = 0
  for (let i = 0; i < rows.length; i += chunkSize) {
    const chunk = rows.slice(i, i + chunkSize)
    if (chunk.length) {
      await db.insert(redirects).values(chunk)
      inserted += chunk.length
    }
  }

  // 4) 自檢：不應出現指向不存在路徑的重定向鏈（source 不在其它 target 之中）
  const all = await db.select({ sourcePath: redirects.sourcePath, targetPath: redirects.targetPath }).from(redirects)
  const sources = new Set(all.map(row => normalize(row.sourcePath)))
  const chained = all.filter(row => sources.has(normalize(row.targetPath)))
  const looped = all.filter(row => normalize(row.sourcePath) === normalize(row.targetPath))

  console.log(`[seed-redirects] 新增 ${inserted} 條，跳過已存在 ${skipped} 條，現有共 ${all.length} 條重定向。`)
  if (chained.length) {
    console.warn(`[seed-redirects] 注意：有 ${chained.length} 條目標本身也是重定向來源（可能形成鏈）：`)
    for (const row of chained.slice(0, 10)) console.warn(`  ${row.sourcePath} → ${row.targetPath}`)
  }
  if (looped.length) {
    console.warn(`[seed-redirects] 注意：有 ${looped.length} 條源與目標相同（無效重定向）。`)
  }

  // 統計前綴規則覆蓋情況
  const packageCount = await db
    .select({ sourcePath: redirects.sourcePath })
    .from(redirects)
    .where(like(redirects.sourcePath, `${OLD_PREFIX}/package-detail/%`))
  console.log(`[seed-redirects] 產品詳情前綴規則共覆蓋 ${packageCount.length} 個團號。`)
}

main()
  .catch((err) => {
    console.error('[seed-redirects] 執行失敗：', err)
    process.exitCode = 1
  })
  .finally(async () => {
    await closeDb()
  })
