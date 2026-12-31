/**
 * POST /api/admin/entities/:type/:id/versions/:revisionId/rollback
 * 還原到指定歷史版本並立即發佈（走一次發佈前校驗；有阻斷級問題返回 422）。
 */

import { getRouterParam } from 'h3'
import { isEntityType } from '../../../../../../../services/domains'
import { rollbackEntity } from '../../../../../../../services/publish'
import { CmsError } from '../../../../../../../services/errors'
import { ok, fail } from '../../../../../../../utils/api'

export default defineEventHandler(async (event) => {
  try {
    const ctx = requirePermission(event, 'content.publish')
    const type = getRouterParam(event, 'type') || ''
    const id = getRouterParam(event, 'id') || ''
    if (!isEntityType(type)) throw new CmsError(404, 'UNKNOWN_TYPE', '未知的內容類型')

    const revisionId = Number(getRouterParam(event, 'revisionId'))
    if (!Number.isInteger(revisionId) || revisionId <= 0) {
      throw new CmsError(400, 'INVALID_REVISION', '版本編號不正確')
    }

    const data = await rollbackEntity({ type, id, revisionId, userId: ctx.user.id })
    return ok(data)
  } catch (err) {
    return fail(event, err)
  }
})
