/**
 * GET /api/admin/tours/picker
 * 首頁 Page Builder「更換產品」的產品選擇器：只列出已上架且有多媒體封面圖的產品。
 *
 * 與 GET /api/admin/tours 的差別：回傳欄位對齊前台卡片（封面圖、天數、最低價、出發日期），
 * 供右欄卡片摘要與畫布直接替換使用。支援關鍵字 q、分類 categoryKey、分頁。
 */

import { getQuery } from 'h3'
import { listPickerTours } from '../../../repositories/tour'
import { fail, ok, toPositiveInt } from '../../../utils/api'

export default defineEventHandler(async (event) => {
  try {
    requirePermission(event, 'content.view')
    const query = getQuery(event)
    const data = await listPickerTours({
      q: typeof query.q === 'string' ? query.q : undefined,
      categoryKey: typeof query.categoryKey === 'string' ? query.categoryKey : undefined,
      page: toPositiveInt(query.page),
      pageSize: toPositiveInt(query.pageSize)
    })
    return ok(data)
  } catch (err) {
    return fail(event, err)
  }
})
