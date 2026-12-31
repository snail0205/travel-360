/**
 * 内容日期分散脚本（工作台「内容发佈趋势」柱状图美化用）。
 *
 * 背景：scripts/seed-content.ts 是幂等写入，6 类内容实体（pages / destinations / guides /
 * faq_groups / branches / banners）建行时 published_at / updated_at / created_at 全部取「当下时间」，
 * 于是工作台的「内容发佈趋势」柱状图全部堆在同一天，看不出趋势。
 *
 * 本脚本把这 6 类内容的日期按「最近 7 天」重新分散：
 *   - published_at：按固定权重给每天分配不同条数，让柱子呈现自然的每日起伏；
 *   - updated_at：落在「发佈时刻 ~ 当下」之间，天然晚于发佈、且不会出现未来时间；
 *   - created_at：与 published_at 对齐（避免出现「创建时间晚于发佈时间」的倒挂）。
 *
 * 确定性：每行的落点由 id 的 sha256 决定，重复执行结果完全一致，不会每次都变。
 * 影响范围：只改这 6 类内容实体，不碰 tours / media / 系统设置等其它表。
 *
 * 用法（在 travel360 目录）：
 *   npx tsx scripts/spread-content-dates.ts           # 预览：只打印将要生成的分佈，不写库
 *   npx tsx scripts/spread-content-dates.ts --apply   # 实际写入
 */

import 'dotenv/config'
import { createHash } from 'node:crypto'
import { eq } from 'drizzle-orm'
import { getDb, closeDb } from '../server/db/client'
import { ENTITY_DOMAINS, ENTITY_TYPES } from '../server/services/domains'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>

const APPLY = process.argv.includes('--apply')

/** 最近 7 天的目标条数权重（下标 0 = 6 天前，下标 6 = 今天）；只决定形状，总数仍等于实际行数 */
const DAY_WEIGHTS = [5, 9, 7, 12, 8, 13, 7]

const HOUR_MS = 3_600_000
const DAY_MS = 24 * HOUR_MS

/** 由字符串取一个稳定的正整数：同一 id 永远得到同一个值，保证脚本可重复执行 */
function hashInt(key: string, salt: string): number {
  const hex = createHash('sha256').update(`${salt}:${key}`).digest('hex')
  return parseInt(hex.slice(0, 13), 16)
}

/** 按权重把 total 拆成各项数量，用「最大余数法」补齐取整误差，保证各项之和恰好等于 total */
function allocate(total: number, weights: number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0)
  const exact = weights.map(w => (total * w) / sum)
  const counts = exact.map(v => Math.floor(v))
  let rest = total - counts.reduce((a, b) => a + b, 0)
  const byFraction = exact
    .map((v, i) => ({ i, frac: v - Math.floor(v) }))
    .sort((a, b) => b.frac - a.frac)
  for (let k = 0; rest > 0 && k < byFraction.length; k += 1) {
    counts[byFraction[k].i] += 1
    rest -= 1
  }
  return counts
}

/** 统计「最近 7 天」每天的条数，用于打印前后对比（下标 0 = 6 天前，下标 6 = 今天） */
function bucket(rows: { publishedAt: Date | null; updatedAt: Date | null }[], now: Date) {
  const dayStart = (offset: number) =>
    new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset).getTime()
  const published = new Array(7).fill(0)
  const updated = new Array(7).fill(0)
  for (const row of rows) {
    for (let d = 0; d < 7; d += 1) {
      const start = dayStart(d - 6)
      const end = start + 24 * HOUR_MS
      const p = row.publishedAt ? new Date(row.publishedAt).getTime() : NaN
      const u = row.updatedAt ? new Date(row.updatedAt).getTime() : NaN
      if (p >= start && p < end) published[d] += 1
      if (u >= start && u < end) updated[d] += 1
    }
  }
  return { published, updated }
}

function printDistribution(title: string, dist: { published: number[]; updated: number[] }, now: Date) {
  const labels = ['6天前', '5天前', '4天前', '3天前', '前天', '昨天', '今天']
  console.log(`\n${title}`)
  for (let d = 0; d < 7; d += 1) {
    const p = String(dist.published[d]).padStart(3)
    const u = String(dist.updated[d]).padStart(3)
    console.log(`  ${labels[d].padEnd(4)}  已发佈 ${p}   已更新 ${u}`)
  }
}

async function main() {
  const db = getDb()
  const now = new Date()

  // 1. 收集这 6 类内容实体的全部行
  const rows: { table: Row; id: string; publishedAt: Date | null; updatedAt: Date | null }[] = []
  for (const type of ENTITY_TYPES) {
    const table = ENTITY_DOMAINS[type].table
    const found = (await db
      .select({ id: table.id, publishedAt: table.publishedAt, updatedAt: table.updatedAt })
      .from(table)) as Row[]
    for (const r of found) {
      rows.push({
        table,
        id: r.id as string,
        publishedAt: (r.publishedAt as Date | null) ?? null,
        updatedAt: (r.updatedAt as Date | null) ?? null
      })
    }
    console.log(`  ${ENTITY_DOMAINS[type].label}(${type})：${found.length} 条`)
  }
  console.log(`\n合计 ${rows.length} 条内容实体`)

  if (!rows.length) {
    console.log('没有可处理的行，退出。')
    return
  }

  printDistribution('【修改前】最近 7 天分佈', bucket(rows, now), now)

  // 2. 打散顺序（按 id 哈希），让日期分配与内容类型无关
  rows.sort((a, b) => hashInt(a.id, 'order') - hashInt(b.id, 'order'))

  // 3. 按权重算出每天要放多少条，展开成「待分配的日期偏移」列表
  const offsets: number[] = []
  {
    const counts = allocate(rows.length, DAY_WEIGHTS)
    for (let d = 0; d < 7; d += 1) {
      for (let n = 0; n < counts[d]; n += 1) offsets.push(d - 6)
    }
  }

  // 3.5 更新时刻：在发佈之后 0～3 天内错开（越早发佈的可错得越开），
  //     这样「已更新」既不会早于「已发佈」，也不会像「取当下时间」那样全部堆在今天。
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()

  // 4. 逐行生成新的发佈 / 更新 / 创建时间
  const plan = rows.map((row, index) => {
    const dayOffset = offsets[index]
    const hour = 9 + (hashInt(row.id, 'hour') % 9) // 09:00–17:59，避开跨越日界
    const minute = hashInt(row.id, 'minute') % 60
    const publishedAt = new Date(now.getFullYear(), now.getMonth(), now.getDate() + dayOffset, hour, minute, 0)

    // 可顺延的最大天数：不能超过今天
    const maxDelta = Math.round((todayStart - new Date(publishedAt).setHours(0, 0, 0, 0)) / DAY_MS)
    const deltaDays = Math.min(hashInt(row.id, 'update') % 2, Math.max(0, maxDelta))
    const updateHour = 9 + (hashInt(row.id, 'up-hour') % 9)
    const updateMinute = hashInt(row.id, 'up-minute') % 60
    let updatedAt = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + dayOffset + deltaDays,
      updateHour,
      updateMinute,
      0
    )
    // 同一天时更新时刻可能早于发佈时刻，兜底顺延到发佈时刻
    if (updatedAt.getTime() < publishedAt.getTime()) updatedAt = publishedAt

    return { table: row.table, id: row.id, publishedAt, updatedAt, createdAt: publishedAt }
  })

  printDistribution(
    '【修改后】最近 7 天分佈',
    bucket(plan.map(p => ({ publishedAt: p.publishedAt, updatedAt: p.updatedAt })), now),
    now
  )

  if (!APPLY) {
    console.log('\n预览模式：未写库。确认无误后加 --apply 实际写入。')
    return
  }

  let done = 0
  for (const item of plan) {
    await db
      .update(item.table)
      .set({ publishedAt: item.publishedAt, updatedAt: item.updatedAt, createdAt: item.createdAt })
      .where(eq(item.table.id, item.id))
    done += 1
  }
  console.log(`\n已写入 ${done} 行。`)
}

main()
  .catch((err) => {
    console.error('[spread-content-dates] 失败:', err)
    process.exitCode = 1
  })
  .finally(async () => {
    await closeDb()
  })
