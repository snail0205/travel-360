/**
 * 一次性資料遷移：把 pages 表的舊結構化文檔（about / legal / content / contact / campaign / faq-page）
 * 轉成區塊文檔（template = 'blocks'），draft 與 published 快照同步轉換。
 *
 * - 冪等：template 已是 blocks 且 draft 帶 blocks 陣列者直接跳過
 * - 寫入前對 paragraph / quote 的 html 過一次 sanitize-html 白名單（與後台保存一致）
 * - 轉換後 version + 1；前台快取（Nitro memory）重啟或重啟 dev server 後自動生效
 *
 * 用法（在 travel360 目錄）：
 *   npx tsx scripts/migrate-pages-blocks.ts
 */

import 'dotenv/config'
import { eq } from 'drizzle-orm'
import { getDb, closeDb } from '../server/db/client'
import { pages as pagesTable } from '../server/db/schema'
import { legacyPageToBlocks } from '../shared/cms/page-migrate'
import { normalizePageDoc } from '../shared/cms/pages'
import { sanitizeRichText } from '../server/services/richtext'

const db = getDb()

function cleanHtml(html: unknown): string {
  return sanitizeRichText(html)
}

async function main() {
  const rows = await db
    .select({
      id: pagesTable.id,
      code: pagesTable.code,
      slug: pagesTable.slug,
      publishedSlug: pagesTable.publishedSlug,
      template: pagesTable.template,
      draft: pagesTable.draft,
      published: pagesTable.published,
      version: pagesTable.version,
      status: pagesTable.status
    })
    .from(pagesTable)

  let migrated = 0
  let skipped = 0

  for (const row of rows) {
    const draft = legacyPageToBlocks(row.draft)
    const alreadyBlocks = row.template === 'blocks' && draft.blocks.length > 0 && Array.isArray((row.draft as { blocks?: unknown })?.blocks)
    if (alreadyBlocks) {
      skipped += 1
      continue
    }

    const nextDraft = normalizePageDoc(draft, row.code, row.slug)
    nextDraft.blocks = nextDraft.blocks.map((block) =>
      block.type === 'paragraph' || block.type === 'quote' ? { ...block, html: cleanHtml(block.html) } : block
    )

    const nextPublished = row.published
      ? (() => {
          const published = legacyPageToBlocks(row.published)
          const normalized = normalizePageDoc(published, row.code, row.publishedSlug || row.slug)
          normalized.blocks = normalized.blocks.map((block) =>
            block.type === 'paragraph' || block.type === 'quote' ? { ...block, html: cleanHtml(block.html) } : block
          )
          return normalized
        })()
      : null

    await db
      .update(pagesTable)
      .set({
        template: 'blocks',
        draft: nextDraft,
        published: nextPublished,
        version: row.version + 1,
        updatedAt: new Date()
      })
      .where(eq(pagesTable.id, row.id))

    migrated += 1
    console.log(
      `✓ ${row.code}（${row.template} → blocks）：草稿 ${nextDraft.blocks.length} 區塊` +
        (nextPublished ? ` / 已發佈 ${nextPublished.blocks.length} 區塊` : ' / 未發佈')
    )
  }

  console.log(`\n完成：轉換 ${migrated} 頁，略過 ${skipped} 頁（已是區塊文檔）。`)
}

try {
  await main()
} finally {
  await closeDb()
}
