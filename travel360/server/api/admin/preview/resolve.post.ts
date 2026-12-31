/**
 * POST /api/admin/preview/resolve
 * 後台編輯器「即時預覽」用：把目前的首頁草稿文檔（{ blocks }）在服務端解析成前台渲染資料。
 *
 * 僅登入且具 content.edit 權限的管理員可用；不落庫、不寫快照、不走快取（no-store / noindex）。
 * 回傳 { blocks: ResolvedSection[], warnings: PreviewWarning[] }，
 * 由編輯器透過 postMessage（cms:render）推回畫布 iframe 重繪。
 */

import { readBody, setResponseHeader } from 'h3'
import { z } from 'zod'
import { CmsError } from '../../../services/errors'
import { resolveHomePreview } from '../../../services/preview-resolve'
import { fail, ok } from '../../../utils/api'

const bodySchema = z.object({
  blocks: z.array(z.record(z.string(), z.unknown())).max(80)
})

export default defineEventHandler(async (event) => {
  try {
    requirePermission(event, 'content.edit')
    setResponseHeader(event, 'Cache-Control', 'no-store')
    setResponseHeader(event, 'X-Robots-Tag', 'noindex, nofollow')

    const parsed = bodySchema.safeParse(await readBody(event))
    if (!parsed.success) {
      throw new CmsError(400, 'INVALID_BODY', '請求參數不正確，需要 blocks 陣列')
    }

    return ok(await resolveHomePreview(parsed.data.blocks))
  } catch (err) {
    return fail(event, err)
  }
})
