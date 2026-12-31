/**
 * POST /api/admin/sync/csv/preview
 * CSV 上傳解析 + 校驗 + 差異預覽（不落投影）。需 sync.csv。
 * body：{ products, departures, portal?, sourceId? }（UTF-8 文字內容）
 * 列契約不符返回 422（CSV_CONTRACT），錯誤摘要列明缺失 / 多餘 / 順序問題。
 */

import { readBody } from 'h3'
import { z } from 'zod'
import { previewCsvImport } from '../../../../services/sync'
import { CmsError } from '../../../../services/errors'
import { ok, fail } from '../../../../utils/api'

const bodySchema = z.object({
  products: z.string(),
  departures: z.string(),
  portal: z.string().optional(),
  sourceId: z.string().max(36).optional()
})

export default defineEventHandler(async (event) => {
  try {
    const ctx = requirePermission(event, 'sync.csv')
    const parsed = bodySchema.safeParse(await readBody(event))
    if (!parsed.success) throw new CmsError(400, 'INVALID_BODY', '請提供 products 與 departures 兩份 CSV 內容')
    const data = await previewCsvImport({
      files: {
        products: parsed.data.products,
        departures: parsed.data.departures,
        portal: parsed.data.portal
      },
      sourceId: parsed.data.sourceId ?? null,
      uploadedBy: ctx.user.id
    })
    return ok(data)
  } catch (err) {
    return fail(event, err)
  }
})
