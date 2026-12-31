/**
 * GET /api/admin/entities/:type/:id/versions/:revisionId
 * 查看某個歷史版本的完整內容快照（供後台檢視後決定是否還原）。
 */

import { getRouterParam } from 'h3'
import { isEntityType } from '../../../../../../../services/domains'
import { getRevision } from '../../../../../../../services/publish'
import { CmsError } from '../../../../../../../services/errors'
import { ok, fail } from '../../../../../../../utils/api'

export default defineEventHandler(async (event) => {
  try {
    requirePermission(event, 'content.view')
    const type = getRouterParam(event, 'type') || ''
    const id = getRouterParam(event, 'id') || ''
    if (!isEntityType(type)) throw new CmsError(404, 'UNKNOWN_TYPE', '未知的內容類型')

    const revisionId = Number(getRouterParam(event, 'revisionId'))
    if (!Number.isInteger(revisionId) || revisionId <= 0) {
      throw new CmsError(400, 'INVALID_REVISION', '版本編號不正確')
    }

    const row = await getRevision({ domain: type, entityId: id, revisionId })
    if (!row) throw new CmsError(404, 'REVISION_NOT_FOUND', '找不到該版本記錄')
    return ok(row)
  } catch (err) {
    return fail(event, err)
  }
})
