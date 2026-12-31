/**
 * GET /api/admin/sync/runs/:id
 * 單次同步詳情（含 error_detail 逐行錯誤，供運營複製錯誤文本）。
 */

import { getRunDetail } from '../../../../../services/sync/stage'
import { CmsError } from '../../../../../services/errors'
import { ok, fail, toPositiveInt } from '../../../../../utils/api'

export default defineEventHandler(async (event) => {
  try {
    requirePermission(event, 'sync.view')
    const id = toPositiveInt(getRouterParam(event, 'id'))
    if (!id) throw new CmsError(400, 'INVALID_ID', '運行記錄標識不正確')
    const data = await getRunDetail(id)
    if (!data) throw new CmsError(404, 'NOT_FOUND', '找不到該運行記錄')
    return ok(data)
  } catch (err) {
    return fail(event, err)
  }
})
